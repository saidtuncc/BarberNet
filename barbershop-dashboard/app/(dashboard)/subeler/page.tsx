'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { createClient } from '@/lib/supabase/client';
import type { Branch } from '@/types/db';

export default function SubelerPage() {
    const { currentOrg, currentRole, allowedBranches, allBranches, user, refresh } = useAuth();
    const [branches, setBranches] = useState<Branch[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editBranch, setEditBranch] = useState<Branch | null>(null);

    const isAdmin = currentRole === 'org_admin';

    useEffect(() => {
        const list = isAdmin ? allBranches : allowedBranches;
        setBranches(list);
        setLoading(false);
    }, [isAdmin, allBranches, allowedBranches]);

    const toggleActive = async (branch: Branch) => {
        if (!isAdmin) return;
        const supabase = createClient();
        await supabase
            .from('branches')
            .update({ is_active: !branch.is_active })
            .eq('id', branch.id);
        await refresh();
    };

    // Non-admin guard
    if (!isAdmin) {
        return (
            <div>
                <div className="page-header">
                    <h1>Şubeler</h1>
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
                    <h1>Şubeler</h1>
                    <p>Şube yönetimi</p>
                </div>
                <button className="btn btn-primary" onClick={() => { setEditBranch(null); setShowModal(true); }}>
                    + Yeni Şube
                </button>
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-wrapper">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Şube Adı</th>
                                <th style={{ textAlign: 'center' }}>Durum</th>
                                <th>Oluşturulma</th>
                                <th style={{ textAlign: 'right' }}>İşlem</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                Array.from({ length: 3 }).map((_, i) => (
                                    <tr key={i}>
                                        {Array.from({ length: 4 }).map((_, j) => (
                                            <td key={j}><div className="skeleton" style={{ height: '16px', width: '80px' }} /></td>
                                        ))}
                                    </tr>
                                ))
                            ) : branches.length === 0 ? (
                                <tr>
                                    <td colSpan={4}>
                                        <div className="empty-state"><p>Şube bulunamadı</p></div>
                                    </td>
                                </tr>
                            ) : (
                                branches.map((branch) => (
                                    <tr key={branch.id}>
                                        <td style={{ fontWeight: 500 }}>{branch.name}</td>
                                        <td style={{ textAlign: 'center' }}>
                                            {isAdmin ? (
                                                <label className="toggle">
                                                    <input
                                                        type="checkbox"
                                                        checked={branch.is_active}
                                                        onChange={() => toggleActive(branch)}
                                                    />
                                                    <span className="toggle-slider" />
                                                </label>
                                            ) : (
                                                <span className={`badge ${branch.is_active ? 'badge-green' : 'badge-red'}`}>
                                                    {branch.is_active ? 'Aktif' : 'Pasif'}
                                                </span>
                                            )}
                                        </td>
                                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                            {new Date(branch.created_at).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })}
                                        </td>
                                        <td style={{ textAlign: 'right' }}>
                                            <button
                                                className="btn btn-ghost btn-sm"
                                                onClick={() => { setEditBranch(branch); setShowModal(true); }}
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

            {showModal && currentOrg && (
                <BranchModal
                    orgId={currentOrg.id}
                    userId={user?.id || ''}
                    isAdmin={isAdmin}
                    editBranch={editBranch}
                    onClose={() => setShowModal(false)}
                    onSaved={async () => {
                        setShowModal(false);
                        await refresh();
                    }}
                />
            )}
        </div>
    );
}

function BranchModal({
    orgId,
    userId,
    isAdmin,
    editBranch,
    onClose,
    onSaved,
}: {
    orgId: string;
    userId: string;
    isAdmin: boolean;
    editBranch: Branch | null;
    onClose: () => void;
    onSaved: () => void;
}) {
    const [name, setName] = useState(editBranch?.name || '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!name.trim()) {
            setError('Şube adı gerekli.');
            return;
        }

        setSaving(true);
        setError('');
        const supabase = createClient();

        if (editBranch) {
            const { error: updateError } = await supabase
                .from('branches')
                .update({ name: name.trim() })
                .eq('id', editBranch.id);

            if (updateError) {
                setError(updateError.message);
                setSaving(false);
                return;
            }
        } else {
            // Create branch
            const { data: newBranch, error: insertError } = await supabase
                .from('branches')
                .insert({ org_id: orgId, name: name.trim() })
                .select('id')
                .single();

            if (insertError) {
                setError(insertError.message);
                setSaving(false);
                return;
            }

            // If branch_manager created a new branch, auto-grant membership
            if (!isAdmin && newBranch) {
                const { error: membershipError } = await supabase
                    .from('user_memberships')
                    .insert({
                        user_id: userId,
                        org_id: orgId,
                        branch_id: newBranch.id,
                        role: 'branch_manager' as const,
                    });

                if (membershipError) {
                    setError(`Şube oluşturuldu ama yetki ataması başarısız: ${membershipError.message}`);
                    setSaving(false);
                    return;
                }
            }
        }

        onSaved();
    }

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
                <h2>{editBranch ? 'Şubeyi Düzenle' : 'Yeni Şube'}</h2>
                <form onSubmit={handleSubmit}>
                    {error && (
                        <div style={{ background: 'var(--red-soft)', color: 'var(--red)', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', marginBottom: '1rem' }}>
                            {error}
                        </div>
                    )}

                    <div className="form-group">
                        <label>Şube Adı</label>
                        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                        <button type="button" className="btn btn-secondary" onClick={onClose}>İptal</button>
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                            {saving ? 'Kaydediliyor...' : editBranch ? 'Güncelle' : 'Oluştur'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
