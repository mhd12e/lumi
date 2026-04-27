import { useAuthStore } from '../stores/auth.store';
import { PrefetchLink } from './PrefetchLink';
import { BarChart3, Settings, LogOut } from 'lucide-react';

export function StudentNav() {
  const { logout } = useAuthStore();

  return (
    <nav className="sticky top-0 z-nav backdrop-blur-md border-b border-gray-200" style={{ background: 'rgba(255,251,245,0.9)' }}>
      <div className="max-w-3xl mx-auto px-4 py-3 flex justify-between items-center">
        <PrefetchLink to="/" className="flex items-center gap-2">
          <img src="/logo.png" alt="Lumi" className="h-8 w-8 rounded-xl" />
          <span className="text-xl font-bold text-lumi-700">Lumi</span>
        </PrefetchLink>
        <div className="flex items-center gap-2">
          <PrefetchLink to="/progress" className="clay-btn p-2 bg-white text-gray-500 hover:text-lumi-600" aria-label="Progress">
            <BarChart3 size={20} />
          </PrefetchLink>
          <PrefetchLink to="/settings" className="clay-btn p-2 bg-white text-gray-500 hover:text-lumi-600" aria-label="Settings">
            <Settings size={20} />
          </PrefetchLink>
          <button onClick={logout} className="clay-btn p-2 bg-white text-gray-500 hover:text-red-500" aria-label="Log out">
            <LogOut size={20} />
          </button>
        </div>
      </div>
    </nav>
  );
}
