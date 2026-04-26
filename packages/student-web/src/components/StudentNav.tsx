import { useAuthStore } from '../stores/auth.store';
import { PrefetchLink } from './PrefetchLink';
import { BarChart3, Settings, LogOut } from 'lucide-react';

export function StudentNav() {
  const { logout } = useAuthStore();

  return (
    <nav className="sticky top-0 z-nav backdrop-blur-md border-b border-gray-200" style={{ background: 'rgba(250,248,245,0.9)' }}>
      <div className="max-w-3xl mx-auto px-4 py-3 flex justify-between items-center">
        <PrefetchLink to="/" className="text-xl font-black text-gray-900">
          Learn<span className="text-emerald-500">Bridge</span>
        </PrefetchLink>
        <div className="flex items-center gap-2">
          <PrefetchLink to="/progress" className="clay-btn p-2 bg-white text-gray-500 hover:text-emerald-600" aria-label="Progress">
            <BarChart3 size={20} />
          </PrefetchLink>
          <PrefetchLink to="/settings" className="clay-btn p-2 bg-white text-gray-500 hover:text-emerald-600" aria-label="Settings">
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
