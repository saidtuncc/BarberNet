/* DB types matching existing schema */

export interface Barber {
  id: string;
  name: string;
  is_active: boolean;
}

export interface ServicePackage {
  id: string;
  name: string;
  price_kurus: number;
  is_active: boolean;
  sort_order: number;
}

export type PaymentMethod = 'cash' | 'pos';

/* ----- Submission Payload (matches submit_sale Edge Function) ----- */

export interface SubmitSalePayload {
  token: string;
  client_tx_id: string;
  barber_id: string;
  package_ids: string[];
  pay_method: PaymentMethod;
  expense?: {
    client_expense_id: string;
    amount_tl: number;
    note: string;
  };
}

/* ----- Offline Queue ----- */

export interface QueuedSubmission {
  id: string;
  client_tx_id: string;
  client_expense_id: string | null;
  payload: SubmitSalePayload;
  created_at_local: string;
  retry_count: number;
  status: 'pending' | 'synced' | 'failed';
}

/* ----- Branch Config (localStorage) ----- */

export interface BranchConfig {
  token: string;
  org_id: string;
  branch_id: string;
  branch_name: string;
  device_name?: string;
  configured_at: string;
}
