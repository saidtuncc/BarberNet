'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';

type NavItem = {
  href: string;
  label: string;
  icon: string;
  adminOnly?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Genel Bakış', icon: '📊' },
  { href: '/islem-loglari', label: 'İşlem Logları', icon: '📋' },
  { href: '/sube-performansi', label: 'Şube Performansı', icon: '🏪' },
  { href: '/berber-performansi', label: 'Berber Performansı', icon: '💈' },
  { href: '/giderler', label: 'Giderler', icon: '💸' },
  { href: '/menu', label: 'Menü / Paketler', icon: '📦' },
  { href: '/berberler', label: 'Berberler', icon: '✂️', adminOnly: true },
  { href: '/subeler', label: 'Şubeler', icon: '🏢', adminOnly: true },
  { href: '/ayarlar', label: 'Ayarlar', icon: '⚙️' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { currentOrg, currentRole, user, signOut } = useAuth();

  const isAdmin = currentRole === 'org_admin';

  // Filter nav items based on role
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  return (
    <aside className="sidebar">
      {/* Brand */}
      <div className="sidebar-brand">
        <div className="sidebar-logo">✂️</div>
        <div>
          <div className="sidebar-org-name">{currentOrg?.name || 'Yükleniyor...'}</div>
          <div className="sidebar-role">
            {isAdmin ? 'Yönetici' : 'Şube Müdürü'}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        {visibleItems.map((item) => {
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`sidebar-link ${isActive ? 'sidebar-link-active' : ''}`}
            >
              <span className="sidebar-icon">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* User */}
      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div className="sidebar-avatar">
            {user?.email?.charAt(0).toUpperCase() || '?'}
          </div>
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">
              {user?.email?.split('@')[0] || ''}
            </div>
            <div className="sidebar-user-email">{user?.email || ''}</div>
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={signOut} title="Çıkış">
          🚪
        </button>
      </div>

      <style jsx>{`
        .sidebar {
          width: var(--sidebar-width);
          height: 100vh;
          position: fixed;
          left: 0;
          top: 0;
          background: var(--bg-secondary);
          border-right: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          z-index: 50;
          overflow-y: auto;
        }

        .sidebar-brand {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 1.25rem 1rem;
          border-bottom: 1px solid var(--border);
        }

        .sidebar-logo {
          width: 36px;
          height: 36px;
          border-radius: var(--radius-md);
          background: linear-gradient(135deg, var(--accent), #a29bfe);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.1rem;
          flex-shrink: 0;
        }

        .sidebar-org-name {
          font-weight: 600;
          font-size: 0.875rem;
          line-height: 1.3;
        }

        .sidebar-role {
          font-size: 0.7rem;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .sidebar-nav {
          flex: 1;
          padding: 0.75rem 0.5rem;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .sidebar-link {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          padding: 0.55rem 0.75rem;
          border-radius: var(--radius-md);
          font-size: 0.85rem;
          color: var(--text-secondary);
          transition: all var(--transition-fast);
        }

        .sidebar-link:hover {
          background: var(--bg-surface);
          color: var(--text-primary);
        }

        .sidebar-link-active {
          background: var(--accent-soft);
          color: var(--accent);
          font-weight: 500;
        }

        .sidebar-icon {
          font-size: 1rem;
          width: 20px;
          text-align: center;
        }

        .sidebar-footer {
          padding: 0.75rem 1rem;
          border-top: 1px solid var(--border);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
        }

        .sidebar-user {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          min-width: 0;
        }

        .sidebar-avatar {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: var(--bg-elevated);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--text-secondary);
          flex-shrink: 0;
        }

        .sidebar-user-info {
          min-width: 0;
        }

        .sidebar-user-name {
          font-size: 0.8rem;
          font-weight: 500;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .sidebar-user-email {
          font-size: 0.65rem;
          color: var(--text-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      `}</style>
    </aside>
  );
}
