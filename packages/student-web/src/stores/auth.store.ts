import { create } from 'zustand';
import { api } from '../lib/api';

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
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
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
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      api.setToken(null);
      set({ isLoading: false });
    }
  },
}));
