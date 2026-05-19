import { create } from 'zustand';
import { api } from '../lib/api';

/**
 * Wipe every browser-side trace of the current session on logout: cookies,
 * sessionStorage, and auth tokens. HttpOnly cookies can't be cleared from JS;
 * the backend currently doesn't set any, so this covers our surface.
 */
function clearClientSession(): void {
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
        if (!host.startsWith('.')) {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=${path}; domain=.${host}`;
        }
      }
    }
  }

  try {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
  } catch {}

  try { sessionStorage.clear(); } catch {}
}

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  schoolId: string;
  school?: { id: string; name: string };
}

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  needsSetup: boolean | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, schoolName: string, schoolCode: string) => Promise<void>;
  logout: () => void;
  loadUser: () => Promise<void>;
  checkSetupStatus: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  needsSetup: null,

  login: async (email, password) => {
    const { accessToken, refreshToken } = await api.post('/auth/login', { email, password });
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    api.setToken(accessToken);
    const user = await api.get('/auth/me');
    set({ user, isAuthenticated: true, isLoading: false });
  },

  register: async (email, password, name, schoolName, schoolCode) => {
    const { accessToken, refreshToken } = await api.post('/auth/register', {
      email,
      password,
      name,
      schoolName,
      schoolCode,
    });
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    api.setToken(accessToken);
    const user = await api.get('/auth/me');
    set({ user, isAuthenticated: true, isLoading: false });
  },

  logout: () => {
    clearClientSession();
    api.setToken(null);
    set({ user: null, isAuthenticated: false, isLoading: false });
  },

  checkSetupStatus: async () => {
    try {
      const res = await fetch('/api/auth/setup-status');
      const data = await res.json();
      set({ needsSetup: data.needsSetup });
    } catch {
      set({ needsSetup: false });
    }
  },

  loadUser: async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      set({ isLoading: false });
      return;
    }
    api.setToken(token);
    try {
      const user = await api.get('/auth/me');
      set({ user, isAuthenticated: true, isLoading: false });
    } catch {
      clearClientSession();
      api.setToken(null);
      set({ isLoading: false });
    }
  },
}));
