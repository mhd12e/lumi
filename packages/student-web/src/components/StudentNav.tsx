import { useAuthStore } from '../stores/auth.store';
import { PrefetchLink } from './PrefetchLink';
import { BarChart3, Settings, LogOut, Github, Star } from 'lucide-react';

const DEMO_MODE = (import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false';
const REPO_URL = 'https://github.com/mhd12e/lumi';

export function StudentNav() {
  const { logout } = useAuthStore();

  return (
    <>
      {DEMO_MODE && (
        <div className="border-b border-amber-200" style={{ background: '#FEF3C7' }}>
          <div className="max-w-3xl mx-auto px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <p className="text-amber-900 font-medium">
              <span className="font-bold uppercase tracking-wide">Demo</span>
              <span className="opacity-60 mx-1.5">·</span>
              read-only · login: ALNOOR-001 / 1234
            </p>
            <div className="flex items-center gap-1.5">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 bg-gray-900 text-white px-2 py-0.5 rounded-md font-semibold hover:bg-gray-700 transition"
                aria-label="View source on GitHub"
              >
                <Github className="h-3 w-3" aria-hidden="true" />
                Source
              </a>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 bg-amber-400 text-amber-950 px-2 py-0.5 rounded-md font-semibold hover:bg-amber-300 transition"
                aria-label="Star Lumi on GitHub"
              >
                <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                Star us
              </a>
            </div>
          </div>
        </div>
      )}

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
    </>
  );
}
