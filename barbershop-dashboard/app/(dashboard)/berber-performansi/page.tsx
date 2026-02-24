'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useFilters } from '@/lib/filters-context';
import { fetchBarberPerformance } from '@/lib/reporting';
import { createClient } from '@/lib/supabase/client';
import { formatTL } from '@/lib/money';
import type { BarberPerformance, Barber } from '@/types/db';

export default function BerberPerformansiPage() {
    const { currentOrg, allBranches, allowedBranches, currentRole } = useAuth();
    const { selectedBranchId, dateRange } = useFilters();
    const [data, setData] = useState<BarberPerformance[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!currentOrg) return;
        setLoading(true);

        const supabase = createClient();
        const branches = currentRole === 'org_admin' ? allBranches : allowedBranches;
        const branchNames = new Map(branches.map((b) => [b.id, b.name]));

        (async () => {
            let barberQuery = supabase
                .from('barbers')
                .select('id, org_id, branch_id, name, is_active, created_at')
                .eq('org_id', currentOrg.id)
                .eq('is_active', true);
            if (selectedBranchId) barberQuery = barberQuery.eq('branch_id', selectedBranchId);

            const { data: barberData } = await barberQuery;
            const barbers = (barberData || []) as Barber[];

            const result = await fetchBarberPerformance(
                {
                    orgId: currentOrg.id,
                    branchId: selectedBranchId,
                    date: { from: dateRange.from, to: dateRange.to },
                    barbers: barbers.map((b) => ({ id: b.id, name: b.name, branch_id: b.branch_id })),
                },
                branchNames
            );
            setData(result);
            setLoading(false);
        })();
    }, [currentOrg, allBranches, allowedBranches, currentRole, selectedBranchId, dateRange]);

    return (
        <div>
            <div className="page-header">
                <h1>Berber Performansı</h1>
                <p>Berberlerin satış katkısı ve ortalama fiş tutarı</p>
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-wrapper">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Berber</th>
                                <th>Şube</th>
                                <th style={{ textAlign: 'right' }}>Net Ciro</th>
                                <th style={{ textAlign: 'right' }}>Satış Sayısı</th>
                                <th style={{ textAlign: 'right' }}>Ort. Fiş</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                Array.from({ length: 6 }).map((_, i) => (
                                    <tr key={i}>
                                        {Array.from({ length: 5 }).map((_, j) => (
                                            <td key={j}><div className="skeleton" style={{ height: '16px', width: '80px' }} /></td>
                                        ))}
                                    </tr>
                                ))
                            ) : data.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <div className="empty-state"><p>Veri bulunamadı</p></div>
                                    </td>
                                </tr>
                            ) : (
                                data.map((barber, idx) => (
                                    <tr key={barber.barber_id}>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <div style={{
                                                    width: '28px',
                                                    height: '28px',
                                                    borderRadius: '50%',
                                                    background: 'var(--accent-soft)',
                                                    color: 'var(--accent)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    fontSize: '0.7rem',
                                                    fontWeight: 700,
                                                }}>
                                                    {idx + 1}
                                                </div>
                                                <span style={{ fontWeight: 500 }}>{barber.barber_name}</span>
                                            </div>
                                        </td>
                                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{barber.branch_name}</td>
                                        <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--green)' }}>
                                            {formatTL(barber.net_revenue_kurus)}
                                        </td>
                                        <td style={{ textAlign: 'right' }}>{barber.sales_count}</td>
                                        <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>
                                            {formatTL(barber.avg_ticket_kurus)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Note */}
            <p style={{ marginTop: '1rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                💡 Giderler şube bazında hesaplanır, berbere atfedilmez.
            </p>
        </div>
    );
}
