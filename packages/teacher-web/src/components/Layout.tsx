import { Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';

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
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-8">
              <Link to="/app" className="flex items-center gap-2">
                <img src="/logo.png" alt="Lumi" className="h-8 w-8 rounded-lg" />
                <span className="text-xl font-bold text-lumi-700">Lumi</span>
              </Link>
              <div className="flex gap-1">
                {navItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition ${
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
