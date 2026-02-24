'use client';

import { useState, useEffect } from 'react';
import { fetchConfig } from '@/lib/api';
import { setBranchConfig, getBranchConfig, clearBranchConfig, setCachedBarbers, setCachedPackages } from '@/lib/store';
import type { BranchConfig } from '@/lib/types';

const SETUP_PIN = process.env.NEXT_PUBLIC_SETUP_PIN || '0000';

export default function SetupPage() {
    const [step, setStep] = useState<'pin' | 'form'>('pin');
    const [pin, setPin] = useState('');
    const [token, setToken] = useState('');
    const [deviceName, setDeviceName] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [hasExisting, setHasExisting] = useState(false);

    useEffect(() => {
        setHasExisting(!!getBranchConfig());
    }, []);

    /* ----- PIN step ----- */
    const handlePin = () => {
        if (pin.trim() === SETUP_PIN) {
            setStep('form');
            setError('');
        } else {
            setError('Yanlış PIN');
        }
    };

    /* ----- Save step ----- */
    const handleSave = async () => {
        const t = token.trim();
        if (!t) { setError('Token girin'); return; }

        setSaving(true);
        setError('');

        try {
            const result = await fetchConfig(t);

            if (!result.ok) {
                setError(result.error === 'invalid_token' ? 'Token geçersiz' : `Hata: ${result.error}`);
                setSaving(false);
                return;
            }

            const cfg: BranchConfig = {
                token: t,
                org_id: result.org_id!,
                branch_id: result.branch_id!,
                branch_name: result.branch_name!,
                device_name: deviceName.trim() || undefined,
                configured_at: new Date().toISOString(),
            };
            setBranchConfig(cfg);

            if (result.barbers) setCachedBarbers(result.barbers);
            if (result.packages) setCachedPackages(result.packages);

            setSuccess(true);
            setSaving(false);
            setTimeout(() => { window.location.href = '/'; }, 1200);
        } catch {
            setError('Bağlantı hatası. İnternet bağlantınızı kontrol edin.');
            setSaving(false);
        }
    };

    /* ----- Reset ----- */
    const handleReset = () => {
        clearBranchConfig();
        setHasExisting(false);
        setStep('pin');
        setPin('');
        setToken('');
        setSuccess(false);
        setError('');
    };

    /* ----- Success screen ----- */
    if (success) {
        return (
            <div className="setup-container">
                <div className="setup-card" style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '3.5rem', marginBottom: '14px' }}>✅</div>
                    <h1>Kurulum Tamamlandı</h1>
                    <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>Ana ekrana yönlendiriliyorsunuz...</p>
                </div>
            </div>
        );
    }

    /* ----- PIN screen ----- */
    if (step === 'pin') {
        return (
            <div className="setup-container">
                <div className="setup-card">
                    <h1>🔧 Tablet Kurulumu</h1>
                    {error && <div className="error-msg">{error}</div>}
                    <div className="form-group">
                        <label>Kurulum PIN</label>
                        <input
                            className="input"
                            type="password"
                            inputMode="numeric"
                            placeholder="PIN girin"
                            value={pin}
                            onChange={(e) => { setPin(e.target.value); setError(''); }}
                            onKeyDown={(e) => e.key === 'Enter' && handlePin()}
                            autoFocus
                        />
                    </div>
                    <button className="btn-primary" style={{ width: '100%', padding: '16px' }} onClick={handlePin}>
                        Giriş
                    </button>
                </div>
            </div>
        );
    }

    /* ----- Token form ----- */
    return (
        <div className="setup-container">
            <div className="setup-card">
                <h1>🔧 Tablet Kurulumu</h1>
                {error && <div className="error-msg">{error}</div>}

                <div className="form-group">
                    <label>Kiosk Token</label>
                    <input
                        className="input"
                        type="text"
                        placeholder="Token yapıştırın"
                        value={token}
                        onChange={(e) => { setToken(e.target.value); setError(''); }}
                        autoFocus
                    />
                </div>

                <div className="form-group">
                    <label>Cihaz Adı (opsiyonel)</label>
                    <input
                        className="input"
                        type="text"
                        placeholder="Ör: Tablet-1"
                        value={deviceName}
                        onChange={(e) => setDeviceName(e.target.value)}
                    />
                </div>

                <button
                    className="btn-primary"
                    style={{ width: '100%', padding: '16px', marginBottom: '12px' }}
                    onClick={handleSave}
                    disabled={saving}
                >
                    {saving ? 'Doğrulanıyor...' : 'Kaydet ve Başla'}
                </button>

                {hasExisting && (
                    <button
                        className="btn-secondary"
                        style={{ width: '100%', padding: '14px' }}
                        onClick={handleReset}
                    >
                        Mevcut Kurulumu Sıfırla
                    </button>
                )}
            </div>
        </div>
    );
}
