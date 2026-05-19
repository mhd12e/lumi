import { useAuthStore } from '../stores/auth.store';
import { useLocation } from 'react-router-dom';
import { PrefetchLink } from './PrefetchLink';
import { BarChart3, Settings, LogOut, Github, Home } from 'lucide-react';

const DEMO_MODE = (import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false';
const REPO_URL = 'https://github.com/mhd12e/lumi';

function DemoStrip() {
  return (
    <div className="border-b border-line bg-warning-50/70">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
        <p className="text-warning-700">
          <span className="font-bold uppercase tracking-wide">Demo</span>
          <span className="mx-1.5 opacity-50">·</span>
          Read-only — pick any student on the login screen.
        </p>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md bg-ink-primary px-2.5 py-1 font-semibold text-white hover:bg-ink-secondary transition-colors"
        >
          <Github className="h-3.5 w-3.5" aria-hidden="true" />
          GitHub
        </a>
      </div>
    </div>
  );
}

interface NavIconProps {
  to?: string;
  onClick?: () => void;
  icon: typeof Home;
  label: string;
  active?: boolean;
  destructive?: boolean;
}

function NavIconLink({ to, onClick, icon: Icon, label, active, destructive }: NavIconProps) {
  const cls = [
    'inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors',
    active ? 'bg-lumi-50 text-lumi-700' : destructive ? 'text-ink-muted hover:bg-danger-50 hover:text-danger-600' : 'text-ink-muted hover:bg-surface-muted hover:text-ink-primary',
  ].join(' ');

  if (to) {
    return (
      <PrefetchLink to={to} className={cls} aria-label={label} aria-current={active ? 'page' : undefined}>
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      </PrefetchLink>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls} aria-label={label}>
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

export function StudentNav() {
  const { logout } = useAuthStore();
  const { pathname } = useLocation();

  return (
    <>
      {DEMO_MODE && <DemoStrip />}

      <nav
        className="sticky top-0 z-nav border-b border-line bg-surface-subtle/85 backdrop-blur supports-[backdrop-filter]:bg-surface-subtle/70"
        aria-label="Primary"
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <PrefetchLink to="/" className="flex items-center gap-2 font-bold text-ink-primary" aria-label="Home">
            <img src="/logo.png" alt="" className="h-8 w-8 rounded-md" />
            <span className="text-lg tracking-tight">Lumi</span>
          </PrefetchLink>
          <div className="flex items-center gap-1">
            <NavIconLink to="/" icon={Home} label="Home" active={pathname === '/'} />
            <NavIconLink to="/progress" icon={BarChart3} label="Progress" active={pathname === '/progress'} />
            <NavIconLink to="/settings" icon={Settings} label="Settings" active={pathname === '/settings'} />
            <NavIconLink onClick={logout} icon={LogOut} label="Log out" destructive />
          </div>
        </div>
      </nav>
    </>
  );
}
