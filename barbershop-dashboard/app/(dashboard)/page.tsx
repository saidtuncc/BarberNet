'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useFilters } from '@/lib/filters-context';
import { fetchDashboardKPIs, fetchDailyRevenue } from '@/lib/reporting';
import { formatTL } from '@/lib/money';
import type { DashboardKPIs, DailyRevenue } from '@/types/db';

export default function DashboardPage() {
    const { currentOrg } = useAuth();
    const { selectedBranchId, dateRange } = useFilters();
    const [kpis, setKpis] = useState<DashboardKPIs | null>(null);
    const [daily, setDaily] = useState<DailyRevenue[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!currentOrg) return;
        setLoading(true);

        const filters = {
            orgId: currentOrg.id,
            branchId: selectedBranchId,
            date: { from: dateRange.from, to: dateRange.to },
        };

        Promise.all([
            fetchDashboardKPIs(filters),
            fetchDailyRevenue(filters),
        ]).then(([kpiData, dailyData]) => {
            setKpis(kpiData);
            setDaily(dailyData);
            setLoading(false);
        });
    }, [currentOrg, selectedBranchId, dateRange]);

    if (loading || !kpis) {
        return (
            <div>
                <div className="page-header">
                    <h1>Genel Bakış</h1>
                </div>
                <div className="kpi-grid">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="kpi-card">
                            <div className="skeleton" style={{ height: '14px', width: '80px', marginBottom: '8px' }} />
                            <div className="skeleton" style={{ height: '28px', width: '120px' }} />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div>
            <div className="page-header">
                <h1>Genel Bakış</h1>
                <p>Özet finansal göstergeler</p>
            </div>

            {/* Main KPIs */}
            <div className="kpi-grid">
                <KPICard label="Toplam Ciro (Net)" value={formatTL(kpis.net_revenue_kurus)} color="var(--green)" />
                <KPICard label="Toplam Satış" value={formatTL(kpis.total_sales_kurus)} />
                <KPICard label="İade" value={formatTL(kpis.total_refunds_kurus)} color="var(--orange)" />
                <KPICard label="İptal" value={formatTL(kpis.total_voids_kurus)} color="var(--red)" />
                <KPICard label="Toplam Gider" value={formatTL(kpis.total_expenses_kurus)} color="var(--red)" />
                <KPICard label="Net Kâr" value={formatTL(kpis.net_profit_kurus)} color={kpis.net_profit_kurus >= 0 ? 'var(--green)' : 'var(--red)'} />
            </div>

            {/* Payment breakdown */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                <div className="card">
                    <h3 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '1rem', color: 'var(--text-secondary)' }}>
                        Ciro Dağılımı
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <PayMethodRow label="Nakit" amount={kpis.cash_revenue_kurus} total={kpis.net_revenue_kurus} color="var(--green)" />
                        <PayMethodRow label="POS" amount={kpis.pos_revenue_kurus} total={kpis.net_revenue_kurus} color="var(--blue)" />
                        <PayMethodRow label="IBAN" amount={kpis.iban_revenue_kurus} total={kpis.net_revenue_kurus} color="var(--accent)" />
                    </div>
                </div>

                <div className="card">
                    <h3 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '1rem', color: 'var(--text-secondary)' }}>
                        Gider Dağılımı
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <PayMethodRow label="Nakit" amount={kpis.cash_expense_kurus} total={kpis.total_expenses_kurus} color="var(--green)" />
                        <PayMethodRow label="POS" amount={kpis.pos_expense_kurus} total={kpis.total_expenses_kurus} color="var(--blue)" />
                        <PayMethodRow label="IBAN" amount={kpis.iban_expense_kurus} total={kpis.total_expenses_kurus} color="var(--accent)" />
                    </div>
                </div>
            </div>

            {/* Daily Revenue Trend */}
            {daily.length > 0 && (
                <div className="card">
                    <h3 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '1rem', color: 'var(--text-secondary)' }}>
                        Günlük Net Ciro
                    </h3>
                    <SimpleBarChart data={daily} />
                </div>
            )}
        </div>
    );
}

function KPICard({ label, value, color }: { label: string; value: string; color?: string }) {
    return (
        <div className="kpi-card">
            <div className="kpi-label">{label}</div>
            <div className="kpi-value" style={{ color: color || 'var(--text-primary)' }}>
                {value}
            </div>
        </div>
    );
}

function PayMethodRow({ label, amount, total, color }: {
    label: string; amount: number; total: number; color: string;
}) {
    const pct = total > 0 ? Math.round((Math.abs(amount) / Math.abs(total)) * 100) : 0;
    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{label}</span>
                <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{formatTL(amount)}</span>
            </div>
            <div style={{
                height: '6px',
                background: 'var(--bg-primary)',
                borderRadius: '3px',
                overflow: 'hidden',
            }}>
                <div style={{
                    width: `${pct}%`,
                    height: '100%',
                    background: color,
                    borderRadius: '3px',
                    transition: 'width 0.3s ease',
                }} />
            </div>
        </div>
    );
}

function SimpleBarChart({ data }: { data: DailyRevenue[] }) {
    if (data.length === 0) return null;
    const maxVal = Math.max(...data.map((d) => Math.abs(d.net_revenue_kurus)), 1);

    return (
        <div style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: '3px',
            height: '120px',
            padding: '0.5rem 0',
        }}>
            {data.map((d) => {
                const height = Math.max((Math.abs(d.net_revenue_kurus) / maxVal) * 100, 2);
                const isNeg = d.net_revenue_kurus < 0;
                return (
                    <div
                        key={d.date}
                        title={`${d.date}: ${formatTL(d.net_revenue_kurus)}`}
                        style={{
                            flex: 1,
                            height: `${height}%`,
                            background: isNeg
                                ? 'var(--red)'
                                : 'linear-gradient(to top, var(--accent), #a29bfe)',
                            borderRadius: '3px 3px 0 0',
                            minWidth: '4px',
                            cursor: 'pointer',
                            transition: 'opacity var(--transition-fast)',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.8')}
                        onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
                    />
                );
            })}
        </div>
    );
}
