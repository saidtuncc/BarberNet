'use client';

import { useState, FormEvent } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setError('');
        setLoading(true);

        const supabase = createClient();
        const { error: authError } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        if (authError) {
            setError(authError.message === 'Invalid login credentials'
                ? 'E-posta veya şifre hatalı.'
                : authError.message);
            setLoading(false);
            return;
        }

        router.push('/');
        router.refresh();
    }

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-primary)',
            padding: '1rem',
        }}>
            <div style={{
                width: '100%',
                maxWidth: '380px',
            }}>
                {/* Logo / Branding */}
                <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                    <div style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: 'var(--radius-lg)',
                        background: 'linear-gradient(135deg, var(--accent), #a29bfe)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 1rem',
                        fontSize: '1.5rem',
                    }}>
                        ✂️
                    </div>
                    <h1 style={{
                        fontSize: '1.5rem',
                        fontWeight: 700,
                        letterSpacing: '-0.02em',
                        marginBottom: '0.35rem',
                    }}>
                        Yönetim Paneli
                    </h1>
                    <p style={{
                        color: 'var(--text-secondary)',
                        fontSize: '0.875rem',
                    }}>
                        Hesabınıza giriş yapın
                    </p>
                </div>

                {/* Login Form */}
                <form onSubmit={handleSubmit} style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-xl)',
                    padding: '1.5rem',
                }}>
                    {error && (
                        <div style={{
                            background: 'var(--red-soft)',
                            color: 'var(--red)',
                            padding: '0.6rem 0.75rem',
                            borderRadius: 'var(--radius-md)',
                            fontSize: '0.8rem',
                            marginBottom: '1rem',
                        }}>
                            {error}
                        </div>
                    )}

                    <div className="form-group">
                        <label htmlFor="email">E-posta</label>
                        <input
                            id="email"
                            type="email"
                            className="input"
                            placeholder="ornek@email.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            autoComplete="email"
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="password">Şifre</label>
                        <input
                            id="password"
                            type="password"
                            className="input"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            autoComplete="current-password"
                        />
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={loading}
                        style={{
                            width: '100%',
                            marginTop: '0.5rem',
                            padding: '0.65rem 1rem',
                            fontSize: '0.9rem',
                        }}
                    >
                        {loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
                    </button>
                </form>
            </div>
        </div>
    );
}
