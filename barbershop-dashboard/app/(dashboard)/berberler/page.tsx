'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { createClient } from '@/lib/supabase/client';
import type { Barber, Branch } from '@/types/db';

export default function BerberlerPage() {
    const { currentOrg, currentRole, allBranches } = useAuth();
    const [barbers, setBarbers] = useState<Barber[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editBarber, setEditBarber] = useState<Barber | null>(null);
    const [filterBranch, setFilterBranch] = useState<string>('');

    const isAdmin = currentRole === 'org_admin';
    const branchMap = new Map(allBranches.map((b) => [b.id, b.name]));

    const loadBarbers = async () => {
        if (!currentOrg) return;
        setLoading(true);
        const supabase = createClient();
        let q = supabase
            .from('barbers')
            .select('id, org_id, branch_id, name, is_active, created_at')
            .eq('org_id', currentOrg.id)
            .order('name');
        if (filterBranch) q = q.eq('branch_id', filterBranch);
        const { data } = await q;
        setBarbers((data || []) as Barber[]);
        setLoading(false);
    };

    useEffect(() => {
        loadBarbers();
    }, [currentOrg, filterBranch]); // eslint-disable-line react-hooks/exhaustive-deps

    const toggleActive = async (barber: Barber) => {
        if (!isAdmin) return;
        const supabase = createClient();
        await supabase
            .from('barbers')
            .update({ is_active: !barber.is_active })
            .eq('id', barber.id);
        loadBarbers();
    };

    // Admin guard
    if (!isAdmin) {
        return (
            <div>
                <div className="page-header">
                    <h1>Berberler</h1>
                </div>
                <div className="card">
                    <div className="empty-state">
                        <p>Bu sayfaya erişim yetkiniz yok.</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div>
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <h1>Berberler</h1>
                    <p>Berber ekleme, düzenleme ve yönetimi</p>
                </div>
                <button className="btn btn-primary" onClick={() => { setEditBarber(null); setShowModal(true); }}>
                    + Berber Ekle
                </button>
            </div>

            {/* Branch filter */}
            <div style={{ marginBottom: '1rem' }}>
                <select
                    className="select"
                    value={filterBranch}
                    onChange={(e) => setFilterBranch(e.target.value)}
                    style={{ minWidth: '180px' }}
                >
                    <option value="">Tüm Şubeler</option>
                    {allBranches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                </select>
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-wrapper">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Berber Adı</th>
                                <th>Şube</th>
                                <th style={{ textAlign: 'center' }}>Durum</th>
                                <th>Eklenme</th>
                                <th style={{ textAlign: 'right' }}>İşlem</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                Array.from({ length: 4 }).map((_, i) => (
                                    <tr key={i}>
                                        {Array.from({ length: 5 }).map((_, j) => (
                                            <td key={j}><div className="skeleton" style={{ height: '16px', width: '80px' }} /></td>
                                        ))}
                                    </tr>
                                ))
                            ) : barbers.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <div className="empty-state"><p>Berber bulunamadı</p></div>
                                    </td>
                                </tr>
                            ) : (
                                barbers.map((barber) => (
                                    <tr key={barber.id}>
                                        <td style={{ fontWeight: 500 }}>{barber.name}</td>
                                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                            {branchMap.get(barber.branch_id) || '—'}
                                        </td>
                                        <td style={{ textAlign: 'center' }}>
                                            <label className="toggle">
                                                <input
                                                    type="checkbox"
                                                    checked={barber.is_active}
                                                    onChange={() => toggleActive(barber)}
                                                />
                                                <span className="toggle-slider" />
                                            </label>
                                        </td>
                                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                            {new Date(barber.created_at).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })}
                                        </td>
                                        <td style={{ textAlign: 'right' }}>
                                            <button
                                                className="btn btn-ghost btn-sm"
                                                onClick={() => { setEditBarber(barber); setShowModal(true); }}
                                            >
                                                Düzenle
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Barber modal */}
            {showModal && currentOrg && (
                <BarberModal
                    orgId={currentOrg.id}
                    branches={allBranches}
                    editBarber={editBarber}
                    onClose={() => setShowModal(false)}
                    onSaved={() => {
                        setShowModal(false);
                        loadBarbers();
                    }}
                />
            )}
        </div>
    );
}

function BarberModal({
    orgId,
    branches,
    editBarber,
    onClose,
    onSaved,
}: {
    orgId: string;
    branches: Branch[];
    editBarber: Barber | null;
    onClose: () => void;
    onSaved: () => void;
}) {
    const [name, setName] = useState(editBarber?.name || '');
    const [branchId, setBranchId] = useState(editBarber?.branch_id || branches[0]?.id || '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!name.trim()) {
            setError('Berber adı gerekli.');
            return;
        }
        if (!branchId) {
            setError('Şube seçin.');
            return;
        }

        setSaving(true);
        setError('');
        const supabase = createClient();

        if (editBarber) {
            const { error: updateError } = await supabase
                .from('barbers')
                .update({ name: name.trim(), branch_id: branchId })
                .eq('id', editBarber.id);

            if (updateError) {
                setError(updateError.message);
                setSaving(false);
                return;
            }
        } else {
            const { error: insertError } = await supabase
                .from('barbers')
                .insert({
                    org_id: orgId,
                    branch_id: branchId,
                    name: name.trim(),
                });

            if (insertError) {
                setError(insertError.message);
                setSaving(false);
                return;
            }
        }

        onSaved();
    }

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
                <h2>{editBarber ? 'Berberi Düzenle' : 'Yeni Berber'}</h2>
                <form onSubmit={handleSubmit}>
                    {error && (
                        <div style={{ background: 'var(--red-soft)', color: 'var(--red)', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', marginBottom: '1rem' }}>
                            {error}
                        </div>
                    )}

                    <div className="form-group">
                        <label>Berber Adı</label>
                        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
                    </div>

                    <div className="form-group">
                        <label>Şube</label>
                        <select className="select" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                            {branches.map((b) => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                        <button type="button" className="btn btn-secondary" onClick={onClose}>İptal</button>
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                            {saving ? 'Kaydediliyor...' : editBarber ? 'Güncelle' : 'Ekle'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
