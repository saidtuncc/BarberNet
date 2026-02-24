'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { fetchConfig, submitSale } from '@/lib/api';
import {
    getBranchConfig,
    getCachedBarbers, setCachedBarbers,
    getCachedPackages, setCachedPackages,
} from '@/lib/store';
import { enqueue, getPendingCount, startQueueProcessor } from '@/lib/offline-queue';
import { formatTL } from '@/lib/money';
import type { Barber, ServicePackage, PaymentMethod, BranchConfig, SubmitSalePayload } from '@/lib/types';

export default function KioskPage() {
    const [config, setConfig] = useState<BranchConfig | null>(null);
    const [configChecked, setConfigChecked] = useState(false);

    const [barbers, setBarbers] = useState<Barber[]>([]);
    const [packages, setPackages] = useState<ServicePackage[]>([]);

    const [selectedBarber, setSelectedBarber] = useState<string | null>(null);
    const [selectedPackages, setSelectedPackages] = useState<Set<string>>(new Set());
    const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
    const [barberSearch, setBarberSearch] = useState('');

    const [showExpense, setShowExpense] = useState(false);
    const [expenseNote, setExpenseNote] = useState('');
    const [expenseAmountStr, setExpenseAmountStr] = useState('');
    const [hasExpense, setHasExpense] = useState(false);
    const [savedNote, setSavedNote] = useState('');
    const [savedAmount, setSavedAmount] = useState(0);

    const [submitting, setSubmitting] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [showToast, setShowToast] = useState('');
    const [pendingCount, setPendingCount] = useState(0);
    const [isOnline, setIsOnline] = useState(true);

    /* ===== Init ===== */
    useEffect(() => {
        const cfg = getBranchConfig();
        setConfig(cfg);
        setConfigChecked(true);
        if (!cfg) return;

        // Load cached data immediately
        setBarbers(getCachedBarbers());
        setPackages(getCachedPackages());

        // Refresh from Edge Function
        refreshData(cfg.token);

        // Online status
        setIsOnline(navigator.onLine);
        const onOn = () => setIsOnline(true);
        const onOff = () => setIsOnline(false);
        window.addEventListener('online', onOn);
        window.addEventListener('offline', onOff);

        // Queue processor
        getPendingCount().then(setPendingCount);
        startQueueProcessor(setPendingCount);

        // Service worker
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js').catch(() => { });
        }

        return () => {
            window.removeEventListener('online', onOn);
            window.removeEventListener('offline', onOff);
        };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const refreshData = useCallback(async (token: string) => {
        try {
            const result = await fetchConfig(token);
            if (result.ok && result.barbers && result.packages) {
                const b = result.barbers as Barber[];
                const p = result.packages as ServicePackage[];
                setBarbers(b);
                setPackages(p);
                setCachedBarbers(b);
                setCachedPackages(p);
            }
        } catch {
            console.warn('[Kiosk] get_config başarısız — cache kullanılıyor');
        }
    }, []);

    /* Redirect to setup */
    useEffect(() => {
        if (configChecked && !config) {
            window.location.href = '/setup';
        }
    }, [configChecked, config]);

    /* ===== Computed ===== */
    const totalKurus = Array.from(selectedPackages).reduce((sum, id) => {
        const pkg = packages.find((p) => p.id === id);
        return sum + (pkg?.price_kurus || 0);
    }, 0);

    const canSubmit = !!selectedBarber && selectedPackages.size > 0 && !submitting;

    const filteredBarbers = barberSearch
        ? barbers.filter((b) => b.name.toLowerCase().includes(barberSearch.toLowerCase()))
        : barbers;

    /* ===== Package toggle ===== */
    const togglePkg = (id: string) => {
        setSelectedPackages((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    /* ===== Expense modal ===== */
    const openExpense = () => {
        setExpenseNote(savedNote);
        setExpenseAmountStr(savedAmount > 0 ? String(savedAmount) : '');
        setShowExpense(true);
    };

    const saveExpense = () => {
        const amt = parseInt(expenseAmountStr, 10);
        const note = expenseNote.trim();
        const amount = isNaN(amt) || amt <= 0 ? 0 : amt;
        setSavedNote(note);
        setSavedAmount(amount);
        setHasExpense(amount > 0 || note.length > 0);
        setShowExpense(false);
    };

    const clearExpense = () => {
        setSavedNote('');
        setSavedAmount(0);
        setHasExpense(false);
        setExpenseNote('');
        setExpenseAmountStr('');
        setShowExpense(false);
    };

    /* ===== TAMAM ===== */
    const handleSubmit = async () => {
        if (!canSubmit || !config) return;
        setSubmitting(true);

        const clientTxId = crypto.randomUUID();
        const clientExpenseId = hasExpense ? crypto.randomUUID() : null;

        const payload: SubmitSalePayload = {
            token: config.token,
            client_tx_id: clientTxId,
            barber_id: selectedBarber!,
            package_ids: Array.from(selectedPackages),
            pay_method: payMethod,
        };

        if (hasExpense && savedAmount > 0) {
            payload.expense = {
                client_expense_id: clientExpenseId!,
                amount_tl: savedAmount,
                note: savedNote || 'Gider',
            };
        }

        try {
            const result = await submitSale(payload);
            if (result.ok || result.duplicate) {
                flashSuccess();
            } else {
                await enqueue(clientTxId, clientExpenseId, payload);
                const c = await getPendingCount();
                setPendingCount(c);
                flashSuccess();
                toast('Kaydedildi (Beklemede)');
            }
        } catch {
            await enqueue(clientTxId, clientExpenseId, payload);
            const c = await getPendingCount();
            setPendingCount(c);
            flashSuccess();
            toast('Kaydedildi (Beklemede)');
        }

        setSubmitting(false);
    };

    const flashSuccess = () => {
        setShowSuccess(true);
        setSelectedBarber(null);
        setSelectedPackages(new Set());
        setPayMethod('cash');
        setHasExpense(false);
        setSavedNote('');
        setSavedAmount(0);
        setBarberSearch('');
        setTimeout(() => setShowSuccess(false), 1000);
    };

    const toast = (msg: string) => {
        setShowToast(msg);
        setTimeout(() => setShowToast(''), 2500);
    };

    /* ===== Loading ===== */
    if (!configChecked || !config) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--text-dim)', fontSize: '1.1rem' }}>
                Yükleniyor...
            </div>
        );
    }

    /* ===== RENDER ===== */
    return (
        <div className="kiosk">
            {/* Header */}
            <div className="header">
                <div className="header-branch">✂️ {config.branch_name}</div>
                <div className="header-right">
                    {pendingCount > 0 && <span className="pending-badge">Bekleyen: {pendingCount}</span>}
                    <div className={`online-dot ${isOnline ? '' : 'offline'}`} />
                </div>
            </div>

            {/* Body */}
            <div className="kiosk-body">
                {/* Barber */}
                <div>
                    <div className="section-label">Berber Seç</div>
                    {barbers.length > 6 && (
                        <input
                            className="barber-search"
                            type="text"
                            placeholder="Ara..."
                            value={barberSearch}
                            onChange={(e) => setBarberSearch(e.target.value)}
                        />
                    )}
                    <div className="barber-grid">
                        {filteredBarbers.map((b) => (
                            <button
                                key={b.id}
                                className={`barber-btn ${selectedBarber === b.id ? 'selected' : ''}`}
                                onClick={() => setSelectedBarber(b.id)}
                            >
                                {b.name}
                            </button>
                        ))}
                        {filteredBarbers.length === 0 && (
                            <div style={{ color: 'var(--text-dim)', fontSize: '0.9rem', padding: '12px' }}>
                                Berber bulunamadı
                            </div>
                        )}
                    </div>
                </div>

                {/* Packages */}
                <div>
                    <div className="section-label">Hizmet Seç</div>
                    <div className="package-grid">
                        {packages.map((p) => (
                            <button
                                key={p.id}
                                className={`package-btn ${selectedPackages.has(p.id) ? 'selected' : ''}`}
                                onClick={() => togglePkg(p.id)}
                            >
                                <div className="package-name">{p.name}</div>
                                <div className="package-price">{formatTL(p.price_kurus)}</div>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Payment */}
                <div>
                    <div className="section-label">Ödeme</div>
                    <div className="pay-row">
                        <button
                            className={`pay-btn ${payMethod === 'cash' ? 'selected' : ''}`}
                            onClick={() => setPayMethod('cash')}
                        >
                            💵 Nakit
                        </button>
                        <button
                            className={`pay-btn ${payMethod === 'pos' ? 'selected' : ''}`}
                            onClick={() => setPayMethod('pos')}
                        >
                            💳 POS / Kredi Kartı
                        </button>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="footer">
                <div className="footer-top">
                    <div className="total">Toplam: {formatTL(totalKurus)}</div>
                    <button
                        className={`expense-btn ${hasExpense ? 'has-expense' : ''}`}
                        onClick={openExpense}
                    >
                        {hasExpense ? '📝 Gider Var' : '📝 GİDER YAZ'}
                    </button>
                </div>
                <button className="tamam-btn" disabled={!canSubmit} onClick={handleSubmit}>
                    {submitting ? 'GÖNDERİLİYOR...' : 'TAMAM'}
                </button>
            </div>

            {/* Success overlay */}
            {showSuccess && (
                <div className="success-overlay">
                    <div className="success-icon">✅</div>
                </div>
            )}

            {/* Toast */}
            {showToast && <div className="toast">{showToast}</div>}

            {/* Expense modal */}
            {showExpense && (
                <div className="modal-overlay" onClick={() => setShowExpense(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <h2>📝 Gider Yaz</h2>
                        <input
                            className="input"
                            type="text"
                            placeholder="Açıklama (opsiyonel)"
                            value={expenseNote}
                            onChange={(e) => setExpenseNote(e.target.value)}
                        />
                        <input
                            className="input"
                            type="text"
                            inputMode="numeric"
                            placeholder="Tutar (₺)"
                            value={expenseAmountStr}
                            onChange={(e) => setExpenseAmountStr(e.target.value.replace(/[^0-9]/g, ''))}
                        />
                        <div className="modal-actions">
                            <button className="btn-secondary" onClick={clearExpense}>Temizle</button>
                            <button className="btn-primary" onClick={saveExpense}>Kaydet</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
