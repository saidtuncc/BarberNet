/**
 * Canonical reporting query functions.
 * All monetary aggregates are done server-side via Supabase.
 * Date filtering uses Istanbul timezone boundaries.
 */

import { createClient } from '@/lib/supabase/client';
import type {
    DashboardKPIs,
    BranchPerformance,
    BarberPerformance,
    DailyRevenue,
    TransactionWithDetails,
    ExpenseWithDetails,
    KeysetCursor,
} from '@/types/db';

const PAGE_SIZE = 30;

interface DateFilter {
    from: string;
    to: string;
}

interface BaseFilters {
    orgId: string;
    branchId?: string | null;
    date: DateFilter;
}

// ── Dashboard KPIs ─────────────────────────────────────────
export async function fetchDashboardKPIs(
    filters: BaseFilters
): Promise<DashboardKPIs> {
    const supabase = createClient();

    // Transaction aggregates
    let txQuery = supabase
        .from('transactions')
        .select('amount_kurus, tx_type, pay_method')
        .eq('org_id', filters.orgId)
        .gte('created_at', filters.date.from)
        .lte('created_at', filters.date.to);

    if (filters.branchId) {
        txQuery = txQuery.eq('branch_id', filters.branchId);
    }

    const { data: txData } = await txQuery;

    // Expense aggregates
    let expQuery = supabase
        .from('expenses')
        .select('amount_kurus, pay_method')
        .eq('org_id', filters.orgId)
        .gte('created_at', filters.date.from)
        .lte('created_at', filters.date.to);

    if (filters.branchId) {
        expQuery = expQuery.eq('branch_id', filters.branchId);
    }

    const { data: expData } = await expQuery;

    // Compute aggregates in JS (Supabase JS client doesn't support SQL SUM directly)
    // This is acceptable for KPIs as the data is already filtered by date range
    const txRows = txData || [];
    const expRows = expData || [];

    let totalSales = 0, totalRefunds = 0, totalVoids = 0;
    let cashRev = 0, posRev = 0, ibanRev = 0;
    let salesCount = 0;

    for (const tx of txRows) {
        const amt = tx.amount_kurus;
        if (tx.tx_type === 'sale') {
            totalSales += amt;
            salesCount++;
            if (tx.pay_method === 'cash') cashRev += amt;
            else if (tx.pay_method === 'pos') posRev += amt;
            else ibanRev += amt;
        } else if (tx.tx_type === 'refund') {
            totalRefunds += amt;
            if (tx.pay_method === 'cash') cashRev -= amt;
            else if (tx.pay_method === 'pos') posRev -= amt;
            else ibanRev -= amt;
        } else {
            totalVoids += amt;
            if (tx.pay_method === 'cash') cashRev -= amt;
            else if (tx.pay_method === 'pos') posRev -= amt;
            else ibanRev -= amt;
        }
    }

    let totalExpenses = 0;
    let cashExp = 0, posExp = 0, ibanExp = 0;
    for (const ex of expRows) {
        totalExpenses += ex.amount_kurus;
        if (ex.pay_method === 'cash') cashExp += ex.amount_kurus;
        else if (ex.pay_method === 'pos') posExp += ex.amount_kurus;
        else ibanExp += ex.amount_kurus;
    }

    const netRevenue = totalSales - totalRefunds - totalVoids;

    return {
        net_revenue_kurus: netRevenue,
        total_sales_kurus: totalSales,
        total_refunds_kurus: totalRefunds,
        total_voids_kurus: totalVoids,
        total_expenses_kurus: totalExpenses,
        net_profit_kurus: netRevenue - totalExpenses,
        cash_revenue_kurus: cashRev,
        pos_revenue_kurus: posRev,
        iban_revenue_kurus: ibanRev,
        cash_expense_kurus: cashExp,
        pos_expense_kurus: posExp,
        iban_expense_kurus: ibanExp,
        sales_count: salesCount,
    };
}

// ── Transaction Logs with keyset pagination ────────────────
interface TransactionLogFilters extends BaseFilters {
    txType?: string;
    payMethod?: string;
    barberId?: string;
    search?: string;
    cursor?: KeysetCursor | null;
}

export async function fetchTransactionLogs(
    filters: TransactionLogFilters
): Promise<{ data: TransactionWithDetails[]; hasMore: boolean }> {
    const supabase = createClient();

    let query = supabase
        .from('transactions')
        .select(`
      id, org_id, branch_id, barber_id, client_tx_id,
      amount_kurus, extra_amount_kurus, pay_method, tx_type,
      source, created_at, created_by, note,
      branches!inner(name),
      barbers!inner(name),
      transaction_packages(
        qty, unit_price_kurus,
        service_packages(name)
      )
    `)
        .eq('org_id', filters.orgId)
        .gte('created_at', filters.date.from)
        .lte('created_at', filters.date.to)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(PAGE_SIZE + 1);

    if (filters.branchId) query = query.eq('branch_id', filters.branchId);
    if (filters.txType) query = query.eq('tx_type', filters.txType);
    if (filters.payMethod) query = query.eq('pay_method', filters.payMethod);
    if (filters.barberId) query = query.eq('barber_id', filters.barberId);

    // Keyset pagination
    if (filters.cursor) {
        query = query.or(
            `created_at.lt.${filters.cursor.created_at},and(created_at.eq.${filters.cursor.created_at},id.lt.${filters.cursor.id})`
        );
    }

    const { data, error } = await query;
    if (error) {
        console.error('fetchTransactionLogs error:', error);
        return { data: [], hasMore: false };
    }

    const rows = (data || []) as unknown as (Record<string, unknown>)[];
    const hasMore = rows.length > PAGE_SIZE;
    const pageRows = rows.slice(0, PAGE_SIZE);

    const mapped: TransactionWithDetails[] = pageRows.map((row) => {
        const branchRel = row.branches as { name: string } | null;
        const barberRel = row.barbers as { name: string } | null;
        const pkgs = row.transaction_packages as {
            qty: number;
            unit_price_kurus: number;
            service_packages: { name: string } | null;
        }[] | null;

        return {
            id: row.id as string,
            org_id: row.org_id as string,
            branch_id: row.branch_id as string,
            barber_id: row.barber_id as string,
            client_tx_id: row.client_tx_id as string,
            amount_kurus: row.amount_kurus as number,
            extra_amount_kurus: row.extra_amount_kurus as number | null,
            pay_method: row.pay_method as TransactionWithDetails['pay_method'],
            tx_type: row.tx_type as TransactionWithDetails['tx_type'],
            source: row.source as TransactionWithDetails['source'],
            created_at: row.created_at as string,
            created_by: row.created_by as string | null,
            note: row.note as string | null,
            branch_name: branchRel?.name,
            barber_name: barberRel?.name,
            packages: pkgs?.map((p) => ({
                package_id: '',
                package_name: p.service_packages?.name || '',
                qty: p.qty,
                unit_price_kurus: p.unit_price_kurus,
            })),
        };
    });

    return { data: mapped, hasMore };
}

// ── Expense Logs ───────────────────────────────────────────
interface ExpenseLogFilters extends BaseFilters {
    payMethod?: string;
    cursor?: KeysetCursor | null;
}

export async function fetchExpenseLogs(
    filters: ExpenseLogFilters
): Promise<{ data: ExpenseWithDetails[]; hasMore: boolean }> {
    const supabase = createClient();

    let query = supabase
        .from('expenses')
        .select(`
      id, org_id, branch_id, amount_kurus, pay_method,
      source, created_at, created_by, note,
      branches!inner(name)
    `)
        .eq('org_id', filters.orgId)
        .gte('created_at', filters.date.from)
        .lte('created_at', filters.date.to)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(PAGE_SIZE + 1);

    if (filters.branchId) query = query.eq('branch_id', filters.branchId);
    if (filters.payMethod) query = query.eq('pay_method', filters.payMethod);

    if (filters.cursor) {
        query = query.or(
            `created_at.lt.${filters.cursor.created_at},and(created_at.eq.${filters.cursor.created_at},id.lt.${filters.cursor.id})`
        );
    }

    const { data, error } = await query;
    if (error) {
        console.error('fetchExpenseLogs error:', error);
        return { data: [], hasMore: false };
    }

    const rows = (data || []) as unknown as (Record<string, unknown>)[];
    const hasMore = rows.length > PAGE_SIZE;
    const pageRows = rows.slice(0, PAGE_SIZE);

    const mapped: ExpenseWithDetails[] = pageRows.map((row) => {
        const branchRel = row.branches as { name: string } | null;
        return {
            id: row.id as string,
            org_id: row.org_id as string,
            branch_id: row.branch_id as string,
            amount_kurus: row.amount_kurus as number,
            pay_method: row.pay_method as ExpenseWithDetails['pay_method'],
            source: row.source as ExpenseWithDetails['source'],
            created_at: row.created_at as string,
            created_by: row.created_by as string | null,
            note: row.note as string | null,
            branch_name: branchRel?.name,
        };
    });

    return { data: mapped, hasMore };
}

// ── Branch Performance ─────────────────────────────────────
export async function fetchBranchPerformance(
    filters: BaseFilters & { branches: { id: string; name: string }[] }
): Promise<BranchPerformance[]> {
    const supabase = createClient();

    // Fetch all transactions for the org in date range
    let txQuery = supabase
        .from('transactions')
        .select('branch_id, amount_kurus, tx_type')
        .eq('org_id', filters.orgId)
        .gte('created_at', filters.date.from)
        .lte('created_at', filters.date.to);

    if (filters.branchId) txQuery = txQuery.eq('branch_id', filters.branchId);

    const { data: txData } = await txQuery;

    let expQuery = supabase
        .from('expenses')
        .select('branch_id, amount_kurus')
        .eq('org_id', filters.orgId)
        .gte('created_at', filters.date.from)
        .lte('created_at', filters.date.to);

    if (filters.branchId) expQuery = expQuery.eq('branch_id', filters.branchId);

    const { data: expData } = await expQuery;

    // Aggregate per branch
    const branchMap = new Map<string, { rev: number; count: number; exp: number }>();
    for (const b of filters.branches) {
        branchMap.set(b.id, { rev: 0, count: 0, exp: 0 });
    }

    for (const tx of txData || []) {
        const entry = branchMap.get(tx.branch_id);
        if (!entry) continue;
        if (tx.tx_type === 'sale') {
            entry.rev += tx.amount_kurus;
            entry.count++;
        } else {
            entry.rev -= tx.amount_kurus;
        }
    }

    for (const ex of expData || []) {
        const entry = branchMap.get(ex.branch_id);
        if (entry) entry.exp += ex.amount_kurus;
    }

    return filters.branches.map((b) => {
        const entry = branchMap.get(b.id) || { rev: 0, count: 0, exp: 0 };
        return {
            branch_id: b.id,
            branch_name: b.name,
            net_revenue_kurus: entry.rev,
            sales_count: entry.count,
            total_expenses_kurus: entry.exp,
            profit_kurus: entry.rev - entry.exp,
        };
    });
}

// ── Barber Performance ─────────────────────────────────────
export async function fetchBarberPerformance(
    filters: BaseFilters & { barbers: { id: string; name: string; branch_id: string }[] },
    branchNames: Map<string, string>
): Promise<BarberPerformance[]> {
    const supabase = createClient();

    let txQuery = supabase
        .from('transactions')
        .select('barber_id, amount_kurus, tx_type')
        .eq('org_id', filters.orgId)
        .gte('created_at', filters.date.from)
        .lte('created_at', filters.date.to);

    if (filters.branchId) txQuery = txQuery.eq('branch_id', filters.branchId);

    const { data: txData } = await txQuery;

    const barberMap = new Map<string, { rev: number; count: number }>();
    for (const b of filters.barbers) {
        barberMap.set(b.id, { rev: 0, count: 0 });
    }

    for (const tx of txData || []) {
        const entry = barberMap.get(tx.barber_id);
        if (!entry) continue;
        if (tx.tx_type === 'sale') {
            entry.rev += tx.amount_kurus;
            entry.count++;
        } else {
            entry.rev -= tx.amount_kurus;
        }
    }

    return filters.barbers
        .map((b) => {
            const entry = barberMap.get(b.id) || { rev: 0, count: 0 };
            return {
                barber_id: b.id,
                barber_name: b.name,
                branch_name: branchNames.get(b.branch_id) || '',
                net_revenue_kurus: entry.rev,
                sales_count: entry.count,
                avg_ticket_kurus: entry.count > 0 ? Math.round(entry.rev / entry.count) : 0,
            };
        })
        .sort((a, b) => b.net_revenue_kurus - a.net_revenue_kurus);
}

// ── Daily Revenue Trend ────────────────────────────────────
export async function fetchDailyRevenue(
    filters: BaseFilters
): Promise<DailyRevenue[]> {
    const supabase = createClient();

    let query = supabase
        .from('transactions')
        .select('created_at, amount_kurus, tx_type')
        .eq('org_id', filters.orgId)
        .gte('created_at', filters.date.from)
        .lte('created_at', filters.date.to)
        .order('created_at', { ascending: true });

    if (filters.branchId) query = query.eq('branch_id', filters.branchId);

    const { data } = await query;

    // Group by Istanbul date
    const dayMap = new Map<string, number>();

    for (const tx of data || []) {
        const d = new Date(tx.created_at);
        const dateStr = d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
        const current = dayMap.get(dateStr) || 0;
        if (tx.tx_type === 'sale') {
            dayMap.set(dateStr, current + tx.amount_kurus);
        } else {
            dayMap.set(dateStr, current - tx.amount_kurus);
        }
    }

    return Array.from(dayMap.entries())
        .map(([date, net_revenue_kurus]) => ({ date, net_revenue_kurus }))
        .sort((a, b) => a.date.localeCompare(b.date));
}
