'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useFilters } from '@/lib/filters-context';
import { fetchExpenseLogs } from '@/lib/reporting';
import { createClient } from '@/lib/supabase/client';
import { formatTL, tlStringToKurus } from '@/lib/money';
import type { ExpenseWithDetails, PaymentMethod, KeysetCursor } from '@/types/db';

export default function GiderlerPage() {
    const { currentOrg, allowedBranches, currentRole } = useAuth();
    const { selectedBranchId, dateRange } = useFilters();
    const [expenses, setExpenses] = useState<ExpenseWithDetails[]>([]);
    const [loading, setLoading] = useState(true);
    const [cursor, setCursor] = useState<KeysetCursor | null>(null);
    const [hasMore, setHasMore] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [totals, setTotals] = useState({ cash: 0, pos: 0, iban: 0, total: 0 });

    const loadData = useCallback(async (append = false) => {
        if (!currentOrg) return;
        setLoading(true);

        const result = await fetchExpenseLogs({
            orgId: currentOrg.id,
            branchId: selectedBranchId,
            date: { from: dateRange.from, to: dateRange.to },
            cursor: append ? cursor : null,
        });

        if (append) {
            setExpenses((prev) => [...prev, ...result.data]);
        } else {
            setExpenses(result.data);
        }

        if (result.data.length > 0) {
            const last = result.data[result.data.length - 1];
            setCursor({ created_at: last.created_at, id: last.id });
        }
        setHasMore(result.hasMore);

        // Compute totals from ALL data (not paginated — for display)
        if (!append) {
            const supabase = createClient();
            let q = supabase
                .from('expenses')
                .select('amount_kurus, pay_method')
                .eq('org_id', currentOrg.id)
                .gte('created_at', dateRange.from)
                .lte('created_at', dateRange.to);
            if (selectedBranchId) q = q.eq('branch_id', selectedBranchId);

            const { data: allExp } = await q;
            let cash = 0, pos = 0, iban = 0;
            for (const ex of allExp || []) {
                if (ex.pay_method === 'cash') cash += ex.amount_kurus;
                else if (ex.pay_method === 'pos') pos += ex.amount_kurus;
                else iban += ex.amount_kurus;
            }
            setTotals({ cash, pos, iban, total: cash + pos + iban });
        }

        setLoading(false);
    }, [currentOrg, selectedBranchId, dateRange, cursor]);

    useEffect(() => {
        setCursor(null);
        loadData(false);
    }, [currentOrg, selectedBranchId, dateRange]); // eslint-disable-line react-hooks/exhaustive-deps

    const formatDate = (iso: string) =>
        new Date(iso).toLocaleString('tr-TR', {
            timeZone: 'Europe/Istanbul',
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
        });

    return (
        <div>
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <h1>Giderler</h1>
                    <p>Şube gider kayıtları</p>
                </div>
                <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                    + Gider Ekle
                </button>
            </div>

            {/* Totals summary */}
            <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                <div className="kpi-card">
                    <div className="kpi-label">Toplam Gider</div>
                    <div className="kpi-value" style={{ color: 'var(--red)', fontSize: '1.2rem' }}>{formatTL(totals.total)}</div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-label">Nakit</div>
                    <div className="kpi-value" style={{ fontSize: '1.1rem' }}>{formatTL(totals.cash)}</div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-label">POS</div>
                    <div className="kpi-value" style={{ fontSize: '1.1rem' }}>{formatTL(totals.pos)}</div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-label">IBAN</div>
                    <div className="kpi-value" style={{ fontSize: '1.1rem' }}>{formatTL(totals.iban)}</div>
                </div>
            </div>

            {/* Table */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-wrapper">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Tarih</th>
                                <th>Şube</th>
                                <th>Ödeme</th>
                                <th style={{ textAlign: 'right' }}>Tutar</th>
                                <th>Açıklama</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && expenses.length === 0 ? (
                                Array.from({ length: 5 }).map((_, i) => (
                                    <tr key={i}>
                                        {Array.from({ length: 5 }).map((_, j) => (
                                            <td key={j}><div className="skeleton" style={{ height: '16px', width: '80px' }} /></td>
                                        ))}
                                    </tr>
                                ))
                            ) : expenses.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <div className="empty-state"><p>Gider kaydı bulunamadı</p></div>
                                    </td>
                                </tr>
                            ) : (
                                expenses.map((ex) => (
                                    <tr key={ex.id}>
                                        <td style={{ fontSize: '0.8rem' }}>{formatDate(ex.created_at)}</td>
                                        <td>{ex.branch_name}</td>
                                        <td>
                                            <span className="badge badge-blue">
                                                {ex.pay_method === 'cash' ? 'Nakit' : ex.pay_method === 'pos' ? 'POS' : 'IBAN'}
                                            </span>
                                        </td>
                                        <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--red)' }}>
                                            {formatTL(ex.amount_kurus)}
                                        </td>
                                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {ex.note || '—'}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                {hasMore && (
                    <div style={{ padding: '1rem', textAlign: 'center' }}>
                        <button className="btn btn-secondary" onClick={() => loadData(true)} disabled={loading}>
                            {loading ? 'Yükleniyor...' : 'Daha Fazla'}
                        </button>
                    </div>
                )}
            </div>

            {/* Add Expense Modal */}
            {showModal && (
                <AddExpenseModal
                    orgId={currentOrg?.id || ''}
                    branches={allowedBranches}
                    defaultBranchId={selectedBranchId || allowedBranches[0]?.id || ''}
                    isAdmin={currentRole === 'org_admin'}
                    onClose={() => setShowModal(false)}
                    onSaved={() => {
                        setShowModal(false);
                        setCursor(null);
                        loadData(false);
                    }}
                />
            )}
        </div>
    );
}

function AddExpenseModal({
    orgId,
    branches,
    defaultBranchId,
    isAdmin,
    onClose,
    onSaved,
}: {
    orgId: string;
    branches: { id: string; name: string }[];
    defaultBranchId: string;
    isAdmin: boolean;
    onClose: () => void;
    onSaved: () => void;
}) {
    const [branchId, setBranchId] = useState(defaultBranchId);
    const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
    const [amountStr, setAmountStr] = useState('');
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        const kurus = tlStringToKurus(amountStr);
        if (kurus <= 0) {
            setError('Geçerli bir tutar girin.');
            return;
        }
        if (!branchId) {
            setError('Şube seçin.');
            return;
        }

        setSaving(true);
        setError('');

        const supabase = createClient();
        const { error: insertError } = await supabase.from('expenses').insert({
            org_id: orgId,
            branch_id: branchId,
            amount_kurus: kurus,
            pay_method: payMethod,
            source: 'dashboard' as const,
            note: note.trim() || null,
        });

        if (insertError) {
            setError(insertError.message);
            setSaving(false);
            return;
        }

        onSaved();
    }

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
                <h2>Gider Ekle</h2>
                <form onSubmit={handleSubmit}>
                    {error && (
                        <div style={{ background: 'var(--red-soft)', color: 'var(--red)', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', marginBottom: '1rem' }}>
                            {error}
                        </div>
                    )}

                    {isAdmin && (
                        <div className="form-group">
                            <label>Şube</label>
                            <select className="select" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                                {branches.map((b) => (
                                    <option key={b.id} value={b.id}>{b.name}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="form-group">
                        <label>Ödeme Yöntemi</label>
                        <select className="select" value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
                            <option value="cash">Nakit</option>
                            <option value="pos">POS</option>
                            <option value="iban">IBAN</option>
                        </select>
                    </div>

                    <div className="form-group">
                        <label>Tutar (₺)</label>
                        <input
                            className="input"
                            type="text"
                            placeholder="0,00"
                            value={amountStr}
                            onChange={(e) => setAmountStr(e.target.value)}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label>Açıklama</label>
                        <input
                            className="input"
                            type="text"
                            placeholder="Opsiyonel not..."
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                        <button type="button" className="btn btn-secondary" onClick={onClose}>İptal</button>
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                            {saving ? 'Kaydediliyor...' : 'Kaydet'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
