import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { json, sha256HexFromHexString } from "../_shared/utils.ts";

type PayMethod = "cash" | "pos";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json(200, { ok: true });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const body = await req.json().catch(() => ({}));
    const token = String(body.token ?? "").trim();
    const client_tx_id = String(body.client_tx_id ?? "").trim();
    const barber_id = String(body.barber_id ?? "").trim();
    const pay_method = String(body.pay_method ?? "").trim() as PayMethod;
    const package_ids = Array.isArray(body.package_ids) ? body.package_ids.map(String) : [];

    const expense = body.expense ?? null;

    if (!token) return json(400, { ok: false, error: "token_required" });
    if (!client_tx_id) return json(400, { ok: false, error: "client_tx_id_required" });
    if (!barber_id) return json(400, { ok: false, error: "barber_id_required" });
    if (!["cash", "pos"].includes(pay_method)) return json(400, { ok: false, error: "invalid_pay_method" });
    if (package_ids.length < 1) return json(400, { ok: false, error: "package_ids_required" });

    // dedupe packages
    const pkgSet = [...new Set(package_ids)];

    // token -> hash
    const token_hash = await sha256HexFromHexString(token);

    // kiosk lookup
    const { data: kiosk, error: kErr } = await supabase
      .from("branch_kiosks")
      .select("id, org_id, branch_id, is_active")
      .eq("token_hash", token_hash)
      .eq("is_active", true)
      .maybeSingle();

    if (kErr) return json(500, { ok: false, error: "kiosk_lookup_failed", detail: kErr.message });
    if (!kiosk) return json(401, { ok: false, error: "invalid_token" });

    // Validate barber belongs to branch
    const { data: barber, error: brErr } = await supabase
      .from("barbers")
      .select("id, branch_id, org_id, is_active")
      .eq("id", barber_id)
      .maybeSingle();

    if (brErr) return json(500, { ok: false, error: "barber_lookup_failed", detail: brErr.message });
    if (!barber || !barber.is_active) return json(400, { ok: false, error: "barber_inactive_or_missing" });
    if (barber.branch_id !== kiosk.branch_id) return json(403, { ok: false, error: "barber_not_in_branch" });

    // Fetch packages snapshot
    const { data: pkgs, error: pErr } = await supabase
      .from("service_packages")
      .select("id, price_kurus, is_active")
      .eq("org_id", kiosk.org_id)
      .in("id", pkgSet);

    if (pErr) return json(500, { ok: false, error: "packages_lookup_failed", detail: pErr.message });
    if (!pkgs || pkgs.length !== pkgSet.length) return json(400, { ok: false, error: "some_packages_missing" });
    if (pkgs.some((p) => !p.is_active)) return json(400, { ok: false, error: "some_packages_inactive" });

    const total_kurus = pkgs.reduce((sum, p) => sum + (p.price_kurus ?? 0), 0);
    if (total_kurus <= 0) return json(400, { ok: false, error: "invalid_total" });

    // Try insert transaction (idempotent)
    let transaction_id: string | null = null;

    const { data: txIns, error: txErr } = await supabase
      .from("transactions")
      .insert({
        org_id: kiosk.org_id,
        branch_id: kiosk.branch_id,
        barber_id: barber_id,
        client_tx_id: client_tx_id,
        amount_kurus: total_kurus,
        pay_method: pay_method, // payment_method enum
        tx_type: "sale",
        source: "tablet",
        note: null,
      })
      .select("id")
      .maybeSingle();

    if (txErr) {
      // If duplicate, fetch existing
      const { data: existing, error: exErr } = await supabase
        .from("transactions")
        .select("id")
        .eq("org_id", kiosk.org_id)
        .eq("client_tx_id", client_tx_id)
        .maybeSingle();

      if (exErr || !existing) {
        return json(500, { ok: false, error: "tx_insert_failed", detail: txErr.message });
      }
      transaction_id = existing.id;
    } else {
      transaction_id = txIns?.id ?? null;
    }

    if (!transaction_id) return json(500, { ok: false, error: "tx_id_missing" });

    // Ensure transaction_packages exist (idempotent-ish)
    // If already present, don't duplicate
    const { data: existingTP, error: tpCheckErr } = await supabase
      .from("transaction_packages")
      .select("package_id")
      .eq("transaction_id", transaction_id);

    if (tpCheckErr) return json(500, { ok: false, error: "tp_check_failed", detail: tpCheckErr.message });

    const existingIds = new Set((existingTP ?? []).map((x: any) => x.package_id));
    const toInsert = pkgs
      .filter((p) => !existingIds.has(p.id))
      .map((p) => ({
        transaction_id,
        package_id: p.id,
        qty: 1,
        unit_price_kurus: p.price_kurus,
      }));

    if (toInsert.length > 0) {
      const { error: tpErr } = await supabase.from("transaction_packages").insert(toInsert);
      if (tpErr) return json(500, { ok: false, error: "tp_insert_failed", detail: tpErr.message });
    }

    // Optional expense
    let expense_id: string | null = null;
    if (expense && typeof expense === "object") {
      const client_expense_id = String(expense.client_expense_id ?? "").trim();
      const note = String(expense.note ?? "").trim();
      const amount_tl_raw = expense.amount_tl;

      // amount optional: if not provided or <=0, ignore expense
      const amount_tl = Number.isFinite(amount_tl_raw) ? Number(amount_tl_raw) : parseInt(String(amount_tl_raw ?? "0"), 10);
      const amount_tl_int = Number.isFinite(amount_tl) ? Math.max(0, Math.trunc(amount_tl)) : 0;

      if (client_expense_id && amount_tl_int > 0) {
        const amount_kurus = amount_tl_int * 100;

        const { data: expIns, error: expErr } = await supabase
          .from("expenses")
          .insert({
            org_id: kiosk.org_id,
            branch_id: kiosk.branch_id,
            amount_kurus,
            pay_method: pay_method, // same as sale to keep UI simple
            source: "tablet",
            note: note ? `Gider: ${note}` : "Gider",
            entered_by_barber_id: barber_id,
            related_transaction_id: transaction_id,
            client_expense_id: client_expense_id,
          })
          .select("id")
          .maybeSingle();

        if (expErr) {
          // if duplicate, fetch
          const { data: ex, error: ex2 } = await supabase
            .from("expenses")
            .select("id")
            .eq("org_id", kiosk.org_id)
            .eq("client_expense_id", client_expense_id)
            .maybeSingle();

          if (ex2 || !ex) {
            return json(500, { ok: false, error: "expense_insert_failed", detail: expErr.message });
          }
          expense_id = ex.id;
        } else {
          expense_id = expIns?.id ?? null;
        }
      }
    }

    return json(200, { ok: true, transaction_id, expense_id });
  } catch (e) {
    return json(500, { ok: false, error: "unexpected", detail: String(e?.message ?? e) });
  }
});