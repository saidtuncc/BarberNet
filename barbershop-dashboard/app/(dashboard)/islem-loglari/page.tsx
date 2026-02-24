'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useFilters } from '@/lib/filters-context';
import { fetchTransactionLogs, fetchExpenseLogs, fetchDashboardKPIs } from '@/lib/reporting';
import { formatTL } from '@/lib/money';
import { createClient } from '@/lib/supabase/client';
import type {
    TransactionWithDetails,
    ExpenseWithDetails,
    DashboardKPIs,
    KeysetCursor,
    PaymentMethod,
    Barber,
} from '@/types/db';

type LogType = 'all' | 'sale' | 'expense';
type UnifiedEntry = {
    id: string;
    type: 'sale' | 'expense';
    created_at: string;
    branch_name: string;
    barber_name?: string;
    amount_kurus: number;
    pay_method: PaymentMethod;
    tx_type?: string;
    extra_amount_kurus?: number | null;
    packages_summary?: string;
    note?: string | null;
};

export default function IslemLoglariPage() {
    const { currentOrg, allowedBranches } = useAuth();
    const { selectedBranchId, dateRange, searchQuery } = useFilters();
    const [logType, setLogType] = useState<LogType>('all');
    const [payMethodFilter, setPayMethodFilter] = useState<string>('');
    const [txTypeFilter, setTxTypeFilter] = useState<string>('');
    const [barberFilter, setBarberFilter] = useState<string>('');
    const [barbers, setBarbers] = useState<Barber[]>([]);
    const [entries, setEntries] = useState<UnifiedEntry[]>([]);
    const [kpis, setKpis] = useState<DashboardKPIs | null>(null);
    const [loading, setLoading] = useState(true);
    const [txCursor, setTxCursor] = useState<KeysetCursor | null>(null);
    const [expCursor, setExpCursor] = useState<KeysetCursor | null>(null);
    const [hasMoreTx, setHasMoreTx] = useState(false);
    const [hasMoreExp, setHasMoreExp] = useState(false);

    // Load barbers for filter
    useEffect(() => {
        if (!currentOrg) return;
        const supabase = createClient();
        (async () => {
            let q = supabase
                .from('barbers')
                .select('id, org_id, branch_id, name, is_active, created_at')
                .eq('org_id', currentOrg.id)
                .eq('is_active', true)
                .order('name');
            if (selectedBranchId) q = q.eq('branch_id', selectedBranchId);
            const { data } = await q;
            setBarbers((data || []) as Barber[]);
        })();
    }, [currentOrg, selectedBranchId]);

    const loadData = useCallback(async (append = false) => {
        if (!currentOrg) return;
        setLoading(true);

        const baseFilters = {
            orgId: currentOrg.id,
            branchId: selectedBranchId,
            date: { from: dateRange.from, to: dateRange.to },
        };

        const promises: Promise<unknown>[] = [];

        // Transactions
        if (logType !== 'expense') {
            promises.push(
                fetchTransactionLogs({
                    ...baseFilters,
                    txType: txTypeFilter || undefined,
                    payMethod: payMethodFilter || undefined,
                    barberId: barberFilter || undefined,
                    search: searchQuery || undefined,
                    cursor: append ? txCursor : null,
                })
            );
        } else {
            promises.push(Promise.resolve({ data: [], hasMore: false }));
        }

        // Expenses
        if (logType !== 'sale') {
            promises.push(
                fetchExpenseLogs({
                    ...baseFilters,
                    payMethod: payMethodFilter || undefined,
                    cursor: append ? expCursor : null,
                })
            );
        } else {
            promises.push(Promise.resolve({ data: [], hasMore: false }));
        }

        // KPIs for summary
        if (!append) {
            promises.push(fetchDashboardKPIs(baseFilters));
        }

        const results = await Promise.all(promises);
        const txResult = results[0] as { data: TransactionWithDetails[]; hasMore: boolean };
        const expResult = results[1] as { data: ExpenseWithDetails[]; hasMore: boolean };

        // Map to unified entries
        const txEntries: UnifiedEntry[] = txResult.data.map((tx) => ({
            id: tx.id,
            type: 'sale' as const,
            created_at: tx.created_at,
            branch_name: tx.branch_name || '',
            barber_name: tx.barber_name,
            amount_kurus: tx.amount_kurus,
            pay_method: tx.pay_method,
            tx_type: tx.tx_type,
            extra_amount_kurus: tx.extra_amount_kurus,
            packages_summary: tx.packages?.map((p) => p.package_name).filter(Boolean).join(', ') || undefined,
        }));

        const expEntries: UnifiedEntry[] = expResult.data.map((ex) => ({
            id: ex.id,
            type: 'expense' as const,
            created_at: ex.created_at,
            branch_name: ex.branch_name || '',
            amount_kurus: ex.amount_kurus,
            pay_method: ex.pay_method,
            note: ex.note,
        }));

        // Merge and sort
        const merged = [...txEntries, ...expEntries].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

        if (append) {
            setEntries((prev) => [...prev, ...merged]);
        } else {
            setEntries(merged);
        }

        // Update cursors
        if (txResult.data.length > 0) {
            const last = txResult.data[txResult.data.length - 1];
            setTxCursor({ created_at: last.created_at, id: last.id });
        }
        if (expResult.data.length > 0) {
            const last = expResult.data[expResult.data.length - 1];
            setExpCursor({ created_at: last.created_at, id: last.id });
        }

        setHasMoreTx(txResult.hasMore);
        setHasMoreExp(expResult.hasMore);

        if (!append && results[2]) {
            setKpis(results[2] as DashboardKPIs);
        }

        setLoading(false);
    }, [currentOrg, selectedBranchId, dateRange, logType, payMethodFilter, txTypeFilter, barberFilter, searchQuery, txCursor, expCursor]);

    useEffect(() => {
        setTxCursor(null);
        setExpCursor(null);
        loadData(false);
    }, [currentOrg, selectedBranchId, dateRange, logType, payMethodFilter, txTypeFilter, barberFilter, searchQuery]); // eslint-disable-line react-hooks/exhaustive-deps

    const hasMore = hasMoreTx || hasMoreExp;

    const formatDate = (iso: string) => {
        return new Date(iso).toLocaleString('tr-TR', {
            timeZone: 'Europe/Istanbul',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const payMethodLabel = (pm: string) => {
        switch (pm) {
            case 'cash': return 'Nakit';
            case 'pos': return 'POS';
            case 'iban': return 'IBAN';
            default: return pm;
        }
    };

    const txTypeLabel = (tt: string) => {
        switch (tt) {
            case 'sale': return 'Satış';
            case 'refund': return 'İade';
            case 'void': return 'İptal';
            default: return tt;
        }
    };

    const txTypeBadge = (tt: string) => {
        switch (tt) {
            case 'sale': return 'badge-green';
            case 'refund': return 'badge-orange';
            case 'void': return 'badge-red';
            default: return 'badge-blue';
        }
    };

    return (
        <div>
            <div className="page-header">
                <h1>İşlem Logları</h1>
                <p>Satış ve gider işlemlerinin birleşik zaman akışı</p>
            </div>

            {/* Summary KPIs */}
            {kpis && (
                <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                    <div className="kpi-card">
                        <div className="kpi-label">Net Ciro</div>
                        <div className="kpi-value" style={{ color: 'var(--green)', fontSize: '1.2rem' }}>{formatTL(kpis.net_revenue_kurus)}</div>
                    </div>
                    <div className="kpi-card">
                        <div className="kpi-label">Gider</div>
                        <div className="kpi-value" style={{ color: 'var(--red)', fontSize: '1.2rem' }}>{formatTL(kpis.total_expenses_kurus)}</div>
                    </div>
                    <div className="kpi-card">
                        <div className="kpi-label">Kâr</div>
                        <div className="kpi-value" style={{ color: kpis.net_profit_kurus >= 0 ? 'var(--green)' : 'var(--red)', fontSize: '1.2rem' }}>
                            {formatTL(kpis.net_profit_kurus)}
                        </div>
                    </div>
                    <div className="kpi-card">
                        <div className="kpi-label">İşlem Sayısı</div>
                        <div className="kpi-value" style={{ fontSize: '1.2rem' }}>{kpis.sales_count}</div>
                    </div>
                </div>
            )}

            {/* Filters */}
            <div className="filters-bar">
                <select className="select" value={logType} onChange={(e) => setLogType(e.target.value as LogType)}>
                    <option value="all">Tümü</option>
                    <option value="sale">Satış</option>
                    <option value="expense">Gider</option>
                </select>

                <select className="select" value={payMethodFilter} onChange={(e) => setPayMethodFilter(e.target.value)}>
                    <option value="">Tüm Ödeme</option>
                    <option value="cash">Nakit</option>
                    <option value="pos">POS</option>
                    <option value="iban">IBAN</option>
                </select>

                {logType !== 'expense' && (
                    <>
                        <select className="select" value={txTypeFilter} onChange={(e) => setTxTypeFilter(e.target.value)}>
                            <option value="">Tüm Tip</option>
                            <option value="sale">Satış</option>
                            <option value="refund">İade</option>
                            <option value="void">İptal</option>
                        </select>

                        <select className="select" value={barberFilter} onChange={(e) => setBarberFilter(e.target.value)}>
                            <option value="">Tüm Berberler</option>
                            {barbers.map((b) => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    </>
                )}
            </div>

            {/* Table */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-wrapper">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Tarih</th>
                                <th>Şube</th>
                                <th>Tür</th>
                                <th>Berber</th>
                                <th>Ödeme</th>
                                <th>Tutar</th>
                                <th>Detay</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && entries.length === 0 ? (
                                Array.from({ length: 8 }).map((_, i) => (
                                    <tr key={i}>
                                        {Array.from({ length: 7 }).map((_, j) => (
                                            <td key={j}><div className="skeleton" style={{ height: '16px', width: '80px' }} /></td>
                                        ))}
                                    </tr>
                                ))
                            ) : entries.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        <div className="empty-state">
                                            <p>Kayıt bulunamadı</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                entries.map((entry) => (
                                    <tr key={`${entry.type}-${entry.id}`}>
                                        <td style={{ fontSize: '0.8rem' }}>{formatDate(entry.created_at)}</td>
                                        <td>{entry.branch_name}</td>
                                        <td>
                                            {entry.type === 'sale' ? (
                                                <span className={`badge ${txTypeBadge(entry.tx_type || 'sale')}`}>
                                                    {txTypeLabel(entry.tx_type || 'sale')}
                                                </span>
                                            ) : (
                                                <span className="badge badge-red">Gider</span>
                                            )}
                                        </td>
                                        <td style={{ color: entry.barber_name ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                                            {entry.barber_name || '—'}
                                        </td>
                                        <td>
                                            <span className="badge badge-blue">{payMethodLabel(entry.pay_method)}</span>
                                        </td>
                                        <td style={{
                                            fontWeight: 600,
                                            color: entry.type === 'expense' || entry.tx_type === 'refund' || entry.tx_type === 'void'
                                                ? 'var(--red)' : 'var(--green)',
                                        }}>
                                            {entry.type === 'expense' || entry.tx_type === 'refund' || entry.tx_type === 'void' ? '−' : '+'}
                                            {formatTL(entry.amount_kurus)}
                                        </td>
                                        <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {entry.type === 'sale' ? (
                                                <>
                                                    {entry.packages_summary || ''}
                                                    {entry.extra_amount_kurus ? ` (+${formatTL(entry.extra_amount_kurus)})` : ''}
                                                </>
                                            ) : (
                                                entry.note || '—'
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {hasMore && (
                    <div style={{ padding: '1rem', textAlign: 'center' }}>
                        <button
                            className="btn btn-secondary"
                            onClick={() => loadData(true)}
                            disabled={loading}
                        >
                            {loading ? 'Yükleniyor...' : 'Daha Fazla Yükle'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
