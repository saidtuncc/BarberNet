/* ============================================================
 * Database type definitions — mirrors public schema exactly.
 * DO NOT rename columns; keep in sync with Supabase.
 * ============================================================ */

// ── Enums ──────────────────────────────────────────────────
export type PaymentMethod = 'cash' | 'pos' | 'iban';
export type TxType = 'sale' | 'refund' | 'void';
export type TxSource = 'tablet' | 'dashboard';
export type UserRole = 'org_admin' | 'branch_manager' | 'terminal';

// ── Row types ──────────────────────────────────────────────
export interface Organization {
  id: string;
  name: string;
  created_at: string;
}

export interface Branch {
  id: string;
  org_id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface Barber {
  id: string;
  org_id: string;
  branch_id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface UserMembership {
  user_id: string;
  org_id: string;
  branch_id: string | null;
  role: UserRole;
  created_at: string;
}

export interface Transaction {
  id: string;
  org_id: string;
  branch_id: string;
  barber_id: string;
  client_tx_id: string;
  amount_kurus: number;
  extra_amount_kurus: number | null;
  pay_method: PaymentMethod;
  tx_type: TxType;
  source: TxSource;
  created_at: string;
  created_by: string | null;
  note: string | null;
}

export interface Expense {
  id: string;
  org_id: string;
  branch_id: string;
  amount_kurus: number;
  pay_method: PaymentMethod;
  source: TxSource;
  created_at: string;
  created_by: string | null;
  note: string | null;
}

export interface ServicePackage {
  id: string;
  org_id: string;
  name: string;
  price_kurus: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface TransactionPackage {
  transaction_id: string;
  package_id: string;
  qty: number;
  unit_price_kurus: number;
  created_at: string;
}

// ── Joined / view types used in UI ─────────────────────────
export interface TransactionWithDetails extends Transaction {
  branch_name?: string;
  barber_name?: string;
  packages?: {
    package_id: string;
    package_name: string;
    qty: number;
    unit_price_kurus: number;
  }[];
}

export interface ExpenseWithDetails extends Expense {
  branch_name?: string;
}

/** Unified log entry for the İşlem Logları page */
export interface LogEntry {
  id: string;
  type: 'sale' | 'expense';
  created_at: string;
  branch_id: string;
  branch_name: string;
  amount_kurus: number;
  pay_method: PaymentMethod;
  // sale-specific
  barber_id?: string;
  barber_name?: string;
  tx_type?: TxType;
  extra_amount_kurus?: number | null;
  packages_summary?: string;
  // expense-specific
  note?: string | null;
}

// ── KPI / aggregate types ──────────────────────────────────
export interface DashboardKPIs {
  net_revenue_kurus: number;
  total_sales_kurus: number;
  total_refunds_kurus: number;
  total_voids_kurus: number;
  total_expenses_kurus: number;
  net_profit_kurus: number;
  cash_revenue_kurus: number;
  pos_revenue_kurus: number;
  iban_revenue_kurus: number;
  cash_expense_kurus: number;
  pos_expense_kurus: number;
  iban_expense_kurus: number;
  sales_count: number;
}

export interface BranchPerformance {
  branch_id: string;
  branch_name: string;
  net_revenue_kurus: number;
  sales_count: number;
  total_expenses_kurus: number;
  profit_kurus: number;
}

export interface BarberPerformance {
  barber_id: string;
  barber_name: string;
  branch_name: string;
  net_revenue_kurus: number;
  sales_count: number;
  avg_ticket_kurus: number;
}

export interface DailyRevenue {
  date: string;  // YYYY-MM-DD
  net_revenue_kurus: number;
}

// ── Pagination ─────────────────────────────────────────────
export interface KeysetCursor {
  created_at: string;
  id: string;
}
