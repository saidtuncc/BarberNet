'use client';

import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

// ── Date helpers (Istanbul timezone) ───────────────────────
const TZ = 'Europe/Istanbul';

function istanbulNow(): Date {
    return new Date(
        new Date().toLocaleString('en-US', { timeZone: TZ })
    );
}

function startOfDay(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}T00:00:00+03:00`;
}

function endOfDay(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}T23:59:59+03:00`;
}

export type DatePreset = 'today' | 'yesterday' | 'this_week' | 'this_month' | 'custom';

export interface DateRange {
    from: string; // ISO with TZ offset
    to: string;
    preset: DatePreset;
}

export interface FiltersState {
    selectedBranchId: string | null; // null = "Tüm Şubeler"
    dateRange: DateRange;
    searchQuery: string;
    setSelectedBranchId: (id: string | null) => void;
    setDatePreset: (preset: DatePreset) => void;
    setCustomRange: (from: string, to: string) => void;
    setSearchQuery: (q: string) => void;
}

function computeDateRange(preset: DatePreset): DateRange {
    const now = istanbulNow();
    switch (preset) {
        case 'today':
            return { from: startOfDay(now), to: endOfDay(now), preset };
        case 'yesterday': {
            const y = new Date(now);
            y.setDate(y.getDate() - 1);
            return { from: startOfDay(y), to: endOfDay(y), preset };
        }
        case 'this_week': {
            const monday = new Date(now);
            const day = monday.getDay();
            const diff = day === 0 ? 6 : day - 1;
            monday.setDate(monday.getDate() - diff);
            return { from: startOfDay(monday), to: endOfDay(now), preset };
        }
        case 'this_month': {
            const first = new Date(now.getFullYear(), now.getMonth(), 1);
            return { from: startOfDay(first), to: endOfDay(now), preset };
        }
        default:
            return { from: startOfDay(now), to: endOfDay(now), preset: 'today' };
    }
}

const FiltersContext = createContext<FiltersState | null>(null);

export function useFilters() {
    const ctx = useContext(FiltersContext);
    if (!ctx) throw new Error('useFilters must be used within FiltersProvider');
    return ctx;
}

export function FiltersProvider({ children }: { children: ReactNode }) {
    const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
    const [dateRange, setDateRange] = useState<DateRange>(() => computeDateRange('today'));
    const [searchQuery, setSearchQuery] = useState('');

    const setDatePreset = useCallback((preset: DatePreset) => {
        setDateRange(computeDateRange(preset));
    }, []);

    const setCustomRange = useCallback((from: string, to: string) => {
        setDateRange({ from, to, preset: 'custom' });
    }, []);

    return (
        <FiltersContext.Provider
            value={{
                selectedBranchId,
                dateRange,
                searchQuery,
                setSelectedBranchId,
                setDatePreset,
                setCustomRange,
                setSearchQuery,
            }}
        >
            {children}
        </FiltersContext.Provider>
    );
}
