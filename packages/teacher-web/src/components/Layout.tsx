import { Link, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { Github, LogOut, Menu, X } from 'lucide-react';
import { useAuthStore } from '../stores/auth.store';
import { Badge } from './ui/Badge';

const DEMO_MODE = (import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false';
const REPO_URL = 'https://github.com/mhd12e/lumi';

interface NavItem {
  path: string;
  label: string;
  match?: (path: string) => boolean;
}

function buildNavItems(isAdmin: boolean): NavItem[] {
  return [
    { path: '/app', label: 'Dashboard', match: (p) => p === '/app' },
    { path: '/app/classes', label: 'Classes', match: (p) => p.startsWith('/app/classes') || p.startsWith('/app/lessons') },
    { path: '/app/students', label: 'Students', match: (p) => p === '/app/students' || (p.startsWith('/app/students/') && !p.includes('admin')) },
    ...(isAdmin
      ? [
          { path: '/app/admin/teachers', label: 'Teachers', match: (p: string) => p.startsWith('/app/admin') },
          { path: '/app/audit', label: 'Activity', match: (p: string) => p.startsWith('/app/audit') },
        ]
      : []),
  ];
}

function DemoStrip() {
  return (
    <div className="border-b border-line-subtle bg-warning-50/60">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6 lg:px-8">
        <p className="text-warning-700">
          <span className="font-semibold uppercase tracking-wide">Demo</span>
          <span className="mx-2 opacity-50">·</span>
          Read-only — creating, editing, and deleting are disabled.
        </p>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md bg-ink-primary px-2.5 py-1 font-medium text-white hover:bg-ink-secondary transition-colors"
        >
          <Github className="h-3.5 w-3.5" aria-hidden="true" />
          View on GitHub
        </a>
      </div>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = user?.role === 'ADMIN';
  const navItems = buildNavItems(isAdmin);

  const isActive = (item: NavItem) =>
    item.match ? item.match(location.pathname) : location.pathname === item.path;

  return (
    <div className="min-h-dvh bg-surface-subtle">
      {DEMO_MODE && <DemoStrip />}

      <header className="sticky top-0 z-nav border-b border-line bg-surface/85 backdrop-blur supports-[backdrop-filter]:bg-surface/75">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: brand + desktop nav */}
          <div className="flex min-w-0 items-center gap-6">
            <Link to="/app" className="flex flex-none items-center gap-2 font-semibold text-ink-primary">
              <img src="/logo.png" alt="" className="h-7 w-7 rounded-md" />
              <span className="text-base tracking-tight">Lumi</span>
            </Link>
            <nav className="hidden md:flex md:items-center md:gap-0.5" aria-label="Primary">
              {navItems.map((item) => {
                const active = isActive(item);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? 'page' : undefined}
                    className={[
                      'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                      active ? 'text-ink-primary bg-surface-muted' : 'text-ink-muted hover:text-ink-primary hover:bg-surface-muted',
                    ].join(' ')}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: user + sign out */}
          <div className="flex flex-none items-center gap-3">
            <div className="hidden md:flex md:items-center md:gap-3">
              <span className="max-w-[160px] truncate text-sm text-ink-secondary">{user?.name}</span>
              {user?.role ? <Badge tone={isAdmin ? 'brand' : 'neutral'}>{user.role}</Badge> : null}
              <button
                onClick={logout}
                className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-ink-muted hover:bg-surface-muted hover:text-danger-600 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
            <button
              type="button"
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-secondary hover:bg-surface-muted"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label="Toggle menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="md:hidden border-t border-line bg-surface">
            <nav className="mx-auto max-w-7xl px-4 py-3 space-y-1 sm:px-6 lg:px-8" aria-label="Mobile primary">
              {navItems.map((item) => {
                const active = isActive(item);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={[
                      'block rounded-md px-3 py-2 text-sm font-medium',
                      active ? 'bg-surface-muted text-ink-primary' : 'text-ink-secondary hover:bg-surface-muted',
                    ].join(' ')}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                <div className="flex items-center gap-2 text-sm text-ink-secondary">
                  <span className="truncate">{user?.name}</span>
                  {user?.role ? <Badge tone={isAdmin ? 'brand' : 'neutral'}>{user.role}</Badge> : null}
                </div>
                <button
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-danger-600 hover:bg-danger-50"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" id="main">
        {children}
      </main>
    </div>
  );
}
