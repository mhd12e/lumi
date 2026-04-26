import { create } from 'zustand';
import { api } from '../lib/api';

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
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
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
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      api.setToken(null);
      set({ isLoading: false });
    }
  },
}));
