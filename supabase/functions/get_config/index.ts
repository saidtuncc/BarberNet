import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { json, sha256HexFromHexString } from "../_shared/utils.ts";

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
    if (!token) return json(400, { ok: false, error: "token_required" });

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

    // last_seen update (best-effort)
    await supabase.from("branch_kiosks").update({ last_seen_at: new Date().toISOString() }).eq("id", kiosk.id);

    // branch name
    const { data: branch, error: bErr } = await supabase
      .from("branches")
      .select("id, name")
      .eq("id", kiosk.branch_id)
      .maybeSingle();

    if (bErr) return json(500, { ok: false, error: "branch_lookup_failed", detail: bErr.message });

    // barbers (only branch)
    const { data: barbers, error: brErr } = await supabase
      .from("barbers")
      .select("id, name, is_active")
      .eq("branch_id", kiosk.branch_id)
      .eq("is_active", true)
      .order("name", { ascending: true });

    if (brErr) return json(500, { ok: false, error: "barbers_failed", detail: brErr.message });

    // packages (org-level, active)
    const { data: packages, error: pErr } = await supabase
      .from("service_packages")
      .select("id, name, price_kurus, is_active, sort_order")
      .eq("org_id", kiosk.org_id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });

    if (pErr) return json(500, { ok: false, error: "packages_failed", detail: pErr.message });

    return json(200, {
      ok: true,
      org_id: kiosk.org_id,
      branch_id: kiosk.branch_id,
      branch_name: branch?.name ?? "Şube",
      barbers: barbers ?? [],
      packages: packages ?? [],
    });
  } catch (e) {
    return json(500, { ok: false, error: "unexpected", detail: String(e?.message ?? e) });
  }
});