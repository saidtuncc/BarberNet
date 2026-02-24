'use client';

import { useAuth } from '@/lib/auth-context';
import { FiltersProvider } from '@/lib/filters-context';
import Sidebar from '@/components/sidebar';
import Topbar from '@/components/topbar';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { user, loading, noMemberships, signOut } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && !user) {
            router.push('/login');
        }
    }, [loading, user, router]);

    if (loading) {
        return (
            <div style={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-muted)',
            }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>✂️</div>
                    <span>Yükleniyor...</span>
                </div>
            </div>
        );
    }

    if (!user) return null;

    // CRITICAL: Blocking screen when user has no memberships
    if (noMemberships) {
        return (
            <div style={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--bg-primary)',
            }}>
                <div style={{
                    textAlign: 'center',
                    padding: '2.5rem',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-lg)',
                    maxWidth: '420px',
                }}>
                    <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>🔒</div>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.75rem' }}>
                        Yetkilendirme Bulunamadı
                    </h2>
                    <p style={{
                        fontSize: '0.85rem',
                        color: 'var(--text-secondary)',
                        lineHeight: 1.6,
                        marginBottom: '1.5rem',
                    }}>
                        Bu hesap için organizasyon veya şube ataması bulunamadı.
                        Lütfen yöneticiniz ile iletişime geçin.
                    </p>
                    <p style={{
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                        marginBottom: '1.5rem',
                    }}>
                        Giriş yapılan hesap: {user.email}
                    </p>
                    <button
                        className="btn btn-primary"
                        onClick={async () => {
                            await signOut();
                            router.push('/login');
                        }}
                        style={{ width: '100%' }}
                    >
                        Çıkış Yap
                    </button>
                </div>
                <DevBanner />
            </div>
        );
    }

    return (
        <FiltersProvider>
            <div style={{ display: 'flex', minHeight: '100vh' }}>
                <Sidebar />
                <div style={{
                    flex: 1,
                    marginLeft: 'var(--sidebar-width)',
                    display: 'flex',
                    flexDirection: 'column',
                }}>
                    <Topbar />
                    <main style={{
                        flex: 1,
                        padding: '1.5rem',
                        overflow: 'auto',
                    }}>
                        {children}
                    </main>
                </div>
            </div>
            <DevBanner />
        </FiltersProvider>
    );
}

/** Dev-only debug banner showing Supabase project URL (no keys) */
function DevBanner() {
    if (process.env.NODE_ENV === 'production') return null;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    let host = '';
    try {
        host = new URL(supabaseUrl).host;
    } catch {
        host = 'invalid-url';
    }

    return (
        <div style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            height: '24px',
            background: 'rgba(99, 102, 241, 0.9)',
            color: '#fff',
            fontSize: '0.65rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            zIndex: 9999,
            fontFamily: 'monospace',
        }}>
            <span>DEV</span>
            <span style={{ opacity: 0.6 }}>|</span>
            <span>Supabase: {host}</span>
            <span style={{ opacity: 0.6 }}>|</span>
            <span>{process.env.NODE_ENV}</span>
        </div>
    );
}
