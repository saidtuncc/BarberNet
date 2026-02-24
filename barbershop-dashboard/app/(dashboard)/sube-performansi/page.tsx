'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useFilters } from '@/lib/filters-context';
import { fetchBranchPerformance } from '@/lib/reporting';
import { formatTL } from '@/lib/money';
import type { BranchPerformance } from '@/types/db';

export default function SubePerformansiPage() {
    const { currentOrg, allBranches, allowedBranches, currentRole } = useAuth();
    const { selectedBranchId, dateRange } = useFilters();
    const [data, setData] = useState<BranchPerformance[]>([]);
    const [loading, setLoading] = useState(true);
    const [expandedId, setExpandedId] = useState<string | null>(null);

    useEffect(() => {
        if (!currentOrg) return;
        setLoading(true);

        const branches = currentRole === 'org_admin' ? allBranches : allowedBranches;
        const activeBranches = branches.filter((b) => b.is_active);

        fetchBranchPerformance({
            orgId: currentOrg.id,
            branchId: selectedBranchId,
            date: { from: dateRange.from, to: dateRange.to },
            branches: activeBranches.map((b) => ({ id: b.id, name: b.name })),
        }).then((result) => {
            setData(result);
            setLoading(false);
        });
    }, [currentOrg, allBranches, allowedBranches, currentRole, selectedBranchId, dateRange]);

    return (
        <div>
            <div className="page-header">
                <h1>Şube Performansı</h1>
                <p>Şubelere göre gelir, gider ve kâr karşılaştırması</p>
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-wrapper">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Şube</th>
                                <th style={{ textAlign: 'right' }}>Net Ciro</th>
                                <th style={{ textAlign: 'right' }}>Satış Sayısı</th>
                                <th style={{ textAlign: 'right' }}>Gider</th>
                                <th style={{ textAlign: 'right' }}>Kâr</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                Array.from({ length: 5 }).map((_, i) => (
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
                                data.map((branch) => (
                                    <tr
                                        key={branch.branch_id}
                                        onClick={() => setExpandedId(expandedId === branch.branch_id ? null : branch.branch_id)}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        <td>
                                            <span style={{ fontWeight: 500 }}>{branch.branch_name}</span>
                                        </td>
                                        <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--green)' }}>
                                            {formatTL(branch.net_revenue_kurus)}
                                        </td>
                                        <td style={{ textAlign: 'right' }}>{branch.sales_count}</td>
                                        <td style={{ textAlign: 'right', color: 'var(--red)' }}>
                                            {formatTL(branch.total_expenses_kurus)}
                                        </td>
                                        <td style={{
                                            textAlign: 'right',
                                            fontWeight: 600,
                                            color: branch.profit_kurus >= 0 ? 'var(--green)' : 'var(--red)',
                                        }}>
                                            {formatTL(branch.profit_kurus)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                        {!loading && data.length > 0 && (
                            <tfoot>
                                <tr style={{ borderTop: '2px solid var(--border-light)' }}>
                                    <td style={{ fontWeight: 700 }}>Toplam</td>
                                    <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--green)' }}>
                                        {formatTL(data.reduce((s, b) => s + b.net_revenue_kurus, 0))}
                                    </td>
                                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                                        {data.reduce((s, b) => s + b.sales_count, 0)}
                                    </td>
                                    <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--red)' }}>
                                        {formatTL(data.reduce((s, b) => s + b.total_expenses_kurus, 0))}
                                    </td>
                                    <td style={{
                                        textAlign: 'right', fontWeight: 700,
                                        color: data.reduce((s, b) => s + b.profit_kurus, 0) >= 0 ? 'var(--green)' : 'var(--red)',
                                    }}>
                                        {formatTL(data.reduce((s, b) => s + b.profit_kurus, 0))}
                                    </td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>
        </div>
    );
}
