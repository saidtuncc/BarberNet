'use client';

import { useAuth } from '@/lib/auth-context';
import { useFilters, type DatePreset } from '@/lib/filters-context';

const DATE_PRESETS: { label: string; value: DatePreset }[] = [
    { label: 'Bugün', value: 'today' },
    { label: 'Dün', value: 'yesterday' },
    { label: 'Bu Hafta', value: 'this_week' },
    { label: 'Bu Ay', value: 'this_month' },
];

export default function Topbar() {
    const { currentRole, allowedBranches } = useAuth();
    const {
        selectedBranchId,
        dateRange,
        searchQuery,
        setSelectedBranchId,
        setDatePreset,
        setCustomRange,
        setSearchQuery,
    } = useFilters();

    const isAdmin = currentRole === 'org_admin';

    return (
        <header className="topbar">
            {/* Branch selector */}
            <div className="topbar-group">
                <select
                    className="select"
                    value={selectedBranchId || ''}
                    onChange={(e) => setSelectedBranchId(e.target.value || null)}
                    style={{ minWidth: '160px' }}
                >
                    {isAdmin && <option value="">Tüm Şubeler</option>}
                    {allowedBranches.map((b) => (
                        <option key={b.id} value={b.id}>
                            {b.name}
                        </option>
                    ))}
                </select>
            </div>

            {/* Date presets */}
            <div className="topbar-group topbar-dates">
                {DATE_PRESETS.map((p) => (
                    <button
                        key={p.value}
                        className={`btn btn-sm ${dateRange.preset === p.value ? 'btn-primary' : 'btn-ghost'
                            }`}
                        onClick={() => setDatePreset(p.value)}
                    >
                        {p.label}
                    </button>
                ))}
                <div className="topbar-custom-date">
                    <input
                        type="date"
                        className="input"
                        value={dateRange.from.slice(0, 10)}
                        onChange={(e) => {
                            if (e.target.value) {
                                setCustomRange(
                                    `${e.target.value}T00:00:00+03:00`,
                                    dateRange.to
                                );
                            }
                        }}
                        style={{ width: '130px', fontSize: '0.8rem' }}
                    />
                    <span style={{ color: 'var(--text-muted)' }}>–</span>
                    <input
                        type="date"
                        className="input"
                        value={dateRange.to.slice(0, 10)}
                        onChange={(e) => {
                            if (e.target.value) {
                                setCustomRange(
                                    dateRange.from,
                                    `${e.target.value}T23:59:59+03:00`
                                );
                            }
                        }}
                        style={{ width: '130px', fontSize: '0.8rem' }}
                    />
                </div>
            </div>

            {/* Search */}
            <div className="topbar-group" style={{ marginLeft: 'auto' }}>
                <input
                    type="search"
                    className="input"
                    placeholder="Ara..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ width: '200px' }}
                />
            </div>

            <style jsx>{`
        .topbar {
          height: var(--topbar-height);
          background: var(--bg-secondary);
          border-bottom: 1px solid var(--border);
          display: flex;
          align-items: center;
          padding: 0 1.25rem;
          gap: 0.75rem;
          position: sticky;
          top: 0;
          z-index: 40;
        }

        .topbar-group {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .topbar-dates {
          display: flex;
          align-items: center;
          gap: 0.25rem;
        }

        .topbar-custom-date {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          margin-left: 0.5rem;
        }
      `}</style>
        </header>
    );
}
