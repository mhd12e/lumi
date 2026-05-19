import { create } from 'zustand';
import { api } from '../lib/api';

/**
 * Wipe every browser-side trace of the current session: cookies (across the
 * paths and domains we can reach from JS), sessionStorage, auth tokens, and
 * any student-tied progress we cached locally (Quick Check attempts). Settings
 * the student configured (font size, line spacing, etc.) are intentionally
 * NOT cleared — those are personal preferences, not session data.
 */
function clearClientSession(): void {
  // Cookies — best-effort. HttpOnly cookies can't be cleared from JS by
  // design; the backend currently doesn't set any, so this covers our surface.
  if (typeof document !== 'undefined') {
    const host = window.location.hostname;
    const paths = ['/', window.location.pathname];
    for (const raw of document.cookie.split(';')) {
      const eq = raw.indexOf('=');
      const name = (eq > -1 ? raw.substring(0, eq) : raw).trim();
      if (!name) continue;
      for (const path of paths) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=${path}`;
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=${path}; domain=${host}`;
        // Also try a leading-dot domain — some clients set them that way.
        if (!host.startsWith('.')) {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=${path}; domain=.${host}`;
        }
      }
    }
  }

  try {
    // Auth tokens
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    // Quick Check progress is namespaced per lesson — drop everything.
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('lumi.qc.')) localStorage.removeItem(key);
    }
  } catch {}

  try { sessionStorage.clear(); } catch {}
}

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  studentCode: string;
  classes?: Array<{ classId: string; class: { id: string; name: string; grade: string; subject: string } }>;
  profiles?: Array<{ profile: { type: string } }>;
}

interface AuthState {
  student: Student | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (studentCode: string, pin: string) => Promise<void>;
  logout: () => void;
  loadUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  student: null,
  isLoading: true,
  isAuthenticated: false,

  login: async (studentCode, pin) => {
    const { accessToken, refreshToken } = await api.post('/auth/student-login', {
      studentCode,
      pin,
    });
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    api.setToken(accessToken);
    const student = await api.get('/auth/me');
    set({ student, isAuthenticated: true, isLoading: false });
  },

  logout: () => {
    // Best-effort: drop any active Pomodoro session server-side. Fire-and-
    // forget because we're about to nuke the token; a 401 here is fine.
    api.delete('/me/pomodoro').catch(() => {});
    clearClientSession();
    api.setToken(null);
    set({ student: null, isAuthenticated: false, isLoading: false });
  },

  loadUser: async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      set({ isLoading: false });
      return;
    }
    api.setToken(token);
    try {
      const student = await api.get('/auth/me');
      set({ student, isAuthenticated: true, isLoading: false });
    } catch {
      clearClientSession();
      api.setToken(null);
      set({ isLoading: false });
    }
  },
}));
