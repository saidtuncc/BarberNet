'use client';

import { useAuth } from '@/lib/auth-context';

export default function AyarlarPage() {
    const { user, currentOrg, currentRole, memberships, signOut } = useAuth();

    const roleLabel = currentRole === 'org_admin' ? 'Yönetici' : 'Şube Müdürü';

    return (
        <div>
            <div className="page-header">
                <h1>Ayarlar</h1>
                <p>Hesap bilgileri ve oturum yönetimi</p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', maxWidth: '800px' }}>
                {/* Account Info */}
                <div className="card">
                    <h3 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '1rem' }}>Hesap Bilgileri</h3>
                    <InfoRow label="E-posta" value={user?.email || '—'} />
                    <InfoRow label="Kullanıcı ID" value={user?.id?.slice(0, 8) + '...' || '—'} />
                    <InfoRow label="Organizasyon" value={currentOrg?.name || '—'} />
                    <InfoRow label="Rol" value={roleLabel} />
                </div>

                {/* Memberships */}
                <div className="card">
                    <h3 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '1rem' }}>Yetkiler</h3>
                    {memberships.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Yetki bulunamadı</p>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            {memberships.map((m, i) => (
                                <div key={i} style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '0.5rem 0',
                                    borderBottom: i < memberships.length - 1 ? '1px solid var(--border)' : 'none',
                                }}>
                                    <span style={{ fontSize: '0.85rem' }}>
                                        {m.role === 'org_admin' ? 'Yönetici' : 'Şube Müdürü'}
                                    </span>
                                    <span className={`badge ${m.role === 'org_admin' ? 'badge-purple' : 'badge-blue'}`}>
                                        {m.role === 'org_admin' ? 'Tüm Şubeler' : m.branch_id?.slice(0, 8) || '?'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Logout */}
            <div style={{ marginTop: '2rem' }}>
                <button className="btn btn-danger" onClick={signOut}>
                    🚪 Çıkış Yap
                </button>
            </div>
        </div>
    );
}

function InfoRow({ label, value }: { label: string; value: string }) {
    return (
        <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            padding: '0.4rem 0',
            borderBottom: '1px solid var(--border)',
            fontSize: '0.85rem',
        }}>
            <span style={{ color: 'var(--text-muted)' }}>{label}</span>
            <span style={{ fontWeight: 500 }}>{value}</span>
        </div>
    );
}
