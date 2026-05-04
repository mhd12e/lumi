import { Link, useLocation } from 'react-router-dom';
import { Github, Star } from 'lucide-react';
import { useAuthStore } from '../stores/auth.store';

const DEMO_MODE = (import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false';
const REPO_URL = 'https://github.com/mhd12e/lumi';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuthStore();
  const location = useLocation();

  const navItems = [
    { path: '/app', label: 'Dashboard' },
    { path: '/app/classes', label: 'Classes' },
    { path: '/app/students', label: 'Students' },
    ...(user?.role === 'ADMIN' ? [
      { path: '/app/admin/teachers', label: 'Teachers' },
      { path: '/app/audit', label: 'Audit' },
    ] : []),
  ];

  return (
    <div className="min-h-dvh bg-[#FFFBF5]">
      {DEMO_MODE && (
        <div className="bg-amber-50 border-b border-amber-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-amber-900">
              <span className="font-bold uppercase tracking-wide">Demo</span>
              <span className="opacity-60 mx-2">·</span>
              read-only · no new lessons / students / accounts can be created
            </p>
            <div className="flex items-center gap-1.5">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 bg-gray-900 text-white px-2.5 py-1 rounded-md font-semibold hover:bg-gray-700 transition"
              >
                <Github className="h-3.5 w-3.5" aria-hidden="true" />
                View source
              </a>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 bg-amber-400 text-amber-950 px-2.5 py-1 rounded-md font-semibold hover:bg-amber-300 transition"
              >
                <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                Star us
              </a>
            </div>
          </div>
        </div>
      )}

      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-8">
              <Link to="/app" className="flex items-center gap-2">
                <img src="/logo.png" alt="Lumi" className="h-8 w-8 rounded-xl" />
                <span className="text-xl font-bold text-lumi-700">Lumi</span>
              </Link>
              <div className="flex gap-1">
                {navItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`px-3 py-2 rounded-xl text-sm font-medium transition ${
                      location.pathname === item.path || (item.path !== '/app' && location.pathname.startsWith(item.path))
                        ? 'bg-lumi-50 text-lumi-700'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-600">{user?.name}</span>
              <span className="text-xs bg-lumi-100 text-lumi-700 px-2 py-1 rounded-full">
                {user?.role}
              </span>
              <button
                onClick={logout}
                className="text-sm text-gray-500 hover:text-red-600 transition"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
