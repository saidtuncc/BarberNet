import type { SubmitSalePayload } from './types';

const EDGE_BASE = process.env.NEXT_PUBLIC_EDGE_FUNCTION_BASE_URL || '';

interface SubmitResult {
  ok: boolean;
  duplicate: boolean;
  transaction_id?: string;
  expense_id?: string;
  error?: string;
}

interface ConfigResult {
  ok: boolean;
  org_id?: string;
  branch_id?: string;
  branch_name?: string;
  barbers?: Array<{ id: string; name: string; is_active: boolean }>;
  packages?: Array<{ id: string; name: string; price_kurus: number; is_active: boolean; sort_order: number }>;
  error?: string;
}

/** Fetch branch config, barbers, packages via get_config Edge Function */
export async function fetchConfig(token: string): Promise<ConfigResult> {
  const url = `${EDGE_BASE}/functions/v1/get_config`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });

  const body = await res.json().catch(() => ({ ok: false, error: 'parse_error' }));

  if (!res.ok || !body.ok) {
    return { ok: false, error: body.error || `HTTP ${res.status}` };
  }

  return {
    ok: true,
    org_id: body.org_id,
    branch_id: body.branch_id,
    branch_name: body.branch_name,
    barbers: body.barbers,
    packages: body.packages,
  };
}

/** Submit sale via submit_sale Edge Function */
export async function submitSale(payload: SubmitSalePayload): Promise<SubmitResult> {
  const url = `${EDGE_BASE}/functions/v1/submit_sale`;

  const body: Record<string, unknown> = {
    token: payload.token,
    client_tx_id: payload.client_tx_id,
    barber_id: payload.barber_id,
    package_ids: payload.package_ids,
    pay_method: payload.pay_method,
  };

  if (payload.expense) {
    body.expense = {
      client_expense_id: payload.expense.client_expense_id,
      amount_tl: payload.expense.amount_tl,
      note: payload.expense.note,
    };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (res.ok) {
    const data = await res.json().catch(() => ({}));
    return { ok: true, duplicate: false, transaction_id: data.transaction_id, expense_id: data.expense_id };
  }

  if (res.status === 409) {
    return { ok: false, duplicate: true };
  }

  let errorMsg = `HTTP ${res.status}`;
  try {
    const data = await res.json();
    errorMsg = data.error || data.message || errorMsg;
  } catch { /* ignore */ }

  return { ok: false, duplicate: false, error: errorMsg };
}
