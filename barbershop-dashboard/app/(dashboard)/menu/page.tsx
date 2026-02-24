'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { createClient } from '@/lib/supabase/client';
import { formatTL, tlStringToKurus, kurusToTL } from '@/lib/money';
import type { ServicePackage } from '@/types/db';

export default function MenuPage() {
    const { currentOrg, currentRole } = useAuth();
    const [packages, setPackages] = useState<ServicePackage[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editPkg, setEditPkg] = useState<ServicePackage | null>(null);

    const isAdmin = currentRole === 'org_admin';

    const loadPackages = async () => {
        if (!currentOrg) return;
        setLoading(true);
        const supabase = createClient();
        const { data } = await supabase
            .from('service_packages')
            .select('*')
            .eq('org_id', currentOrg.id)
            .order('sort_order', { ascending: true })
            .order('name', { ascending: true });
        setPackages((data || []) as ServicePackage[]);
        setLoading(false);
    };

    useEffect(() => {
        loadPackages();
    }, [currentOrg]); // eslint-disable-line react-hooks/exhaustive-deps

    const toggleActive = async (pkg: ServicePackage) => {
        if (!isAdmin) return; // safety guard
        const supabase = createClient();
        await supabase
            .from('service_packages')
            .update({ is_active: !pkg.is_active })
            .eq('id', pkg.id);
        loadPackages();
    };

    return (
        <div>
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <h1>Menü / Paketler</h1>
                    <p>Hizmet paketleri ve fiyat yönetimi</p>
                </div>
                {isAdmin && (
                    <button className="btn btn-primary" onClick={() => { setEditPkg(null); setShowModal(true); }}>
                        + Paket Ekle
                    </button>
                )}
            </div>

            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                💡 Fiyat değişiklikleri geçmiş işlemleri etkilemez (anlık fiyat kaydedilir).
            </p>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-wrapper">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Sıra</th>
                                <th>Paket Adı</th>
                                <th style={{ textAlign: 'right' }}>Fiyat</th>
                                <th style={{ textAlign: 'center' }}>Durum</th>
                                {isAdmin && <th style={{ textAlign: 'right' }}>İşlem</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                Array.from({ length: 4 }).map((_, i) => (
                                    <tr key={i}>
                                        {Array.from({ length: isAdmin ? 5 : 4 }).map((_, j) => (
                                            <td key={j}><div className="skeleton" style={{ height: '16px', width: '80px' }} /></td>
                                        ))}
                                    </tr>
                                ))
                            ) : packages.length === 0 ? (
                                <tr>
                                    <td colSpan={isAdmin ? 5 : 4}>
                                        <div className="empty-state"><p>Henüz paket eklenmemiş</p></div>
                                    </td>
                                </tr>
                            ) : (
                                packages.map((pkg, idx) => (
                                    <tr key={pkg.id}>
                                        <td style={{ color: 'var(--text-muted)', width: '50px' }}>{idx + 1}</td>
                                        <td style={{ fontWeight: 500 }}>{pkg.name}</td>
                                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatTL(pkg.price_kurus)}</td>
                                        <td style={{ textAlign: 'center' }}>
                                            {isAdmin ? (
                                                <label className="toggle">
                                                    <input
                                                        type="checkbox"
                                                        checked={pkg.is_active}
                                                        onChange={() => toggleActive(pkg)}
                                                    />
                                                    <span className="toggle-slider" />
                                                </label>
                                            ) : (
                                                <span className={`badge ${pkg.is_active ? 'badge-green' : 'badge-red'}`}>
                                                    {pkg.is_active ? 'Aktif' : 'Pasif'}
                                                </span>
                                            )}
                                        </td>
                                        {isAdmin && (
                                            <td style={{ textAlign: 'right' }}>
                                                <button
                                                    className="btn btn-ghost btn-sm"
                                                    onClick={() => { setEditPkg(pkg); setShowModal(true); }}
                                                >
                                                    Düzenle
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showModal && isAdmin && (
                <PackageModal
                    orgId={currentOrg?.id || ''}
                    editPkg={editPkg}
                    onClose={() => setShowModal(false)}
                    onSaved={() => {
                        setShowModal(false);
                        loadPackages();
                    }}
                />
            )}
        </div>
    );
}

function PackageModal({
    orgId,
    editPkg,
    onClose,
    onSaved,
}: {
    orgId: string;
    editPkg: ServicePackage | null;
    onClose: () => void;
    onSaved: () => void;
}) {
    const [name, setName] = useState(editPkg?.name || '');
    const [priceStr, setPriceStr] = useState(editPkg ? String(kurusToTL(editPkg.price_kurus)).replace('.', ',') : '');
    const [sortOrder, setSortOrder] = useState(editPkg?.sort_order || 0);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!name.trim()) {
            setError('Paket adı gerekli.');
            return;
        }
        const kurus = tlStringToKurus(priceStr);
        if (kurus < 0) {
            setError('Geçerli bir fiyat girin.');
            return;
        }

        setSaving(true);
        setError('');
        const supabase = createClient();

        if (editPkg) {
            const { error: updateError } = await supabase
                .from('service_packages')
                .update({ name: name.trim(), price_kurus: kurus, sort_order: sortOrder })
                .eq('id', editPkg.id);

            if (updateError) {
                setError(updateError.message);
                setSaving(false);
                return;
            }
        } else {
            const { error: insertError } = await supabase
                .from('service_packages')
                .insert({
                    org_id: orgId,
                    name: name.trim(),
                    price_kurus: kurus,
                    sort_order: sortOrder,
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
                <h2>{editPkg ? 'Paketi Düzenle' : 'Yeni Paket'}</h2>
                <form onSubmit={handleSubmit}>
                    {error && (
                        <div style={{ background: 'var(--red-soft)', color: 'var(--red)', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', marginBottom: '1rem' }}>
                            {error}
                        </div>
                    )}

                    <div className="form-group">
                        <label>Paket Adı</label>
                        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
                    </div>

                    <div className="form-group">
                        <label>Fiyat (₺)</label>
                        <input className="input" value={priceStr} onChange={(e) => setPriceStr(e.target.value)} placeholder="0,00" />
                    </div>

                    <div className="form-group">
                        <label>Sıralama</label>
                        <input
                            className="input"
                            type="number"
                            value={sortOrder}
                            onChange={(e) => setSortOrder(parseInt(e.target.value) || 0)}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                        <button type="button" className="btn btn-secondary" onClick={onClose}>İptal</button>
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                            {saving ? 'Kaydediliyor...' : editPkg ? 'Güncelle' : 'Ekle'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
