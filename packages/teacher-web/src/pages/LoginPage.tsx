import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';

const DEMO_MODE = (import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false';
const DEMO_EMAIL = 'l.bukai@alnooris.com';
const DEMO_PASSWORD = 'demo1234';

export function LoginPage() {
  const [email, setEmail] = useState(DEMO_MODE ? DEMO_EMAIL : '');
  const [password, setPassword] = useState(DEMO_MODE ? DEMO_PASSWORD : '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((s) => s.login);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const navigate = useNavigate();

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/app" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/app');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-lumi-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <img src="/logo.png" alt="Lumi" className="h-12 w-12 rounded-xl mx-auto mb-3" />
          <h1 className="text-3xl font-bold text-lumi-700">Lumi</h1>
          <p className="text-gray-500 mt-1">Teacher Portal</p>
        </div>

        {DEMO_MODE && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-5 text-sm">
            <p className="font-semibold text-amber-900 mb-0.5">Demo account is pre-filled</p>
            <p className="text-amber-800/90 font-mono text-xs">
              {DEMO_EMAIL} / {DEMO_PASSWORD}
            </p>
            <p className="text-amber-800/80 text-xs mt-1">Read-only - no new lessons or accounts can be created.</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-lumi-500 focus:border-lumi-500 outline-none"
              placeholder="teacher@school.edu"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-lumi-500 focus:border-lumi-500 outline-none"
              placeholder="Enter your password"
              required
            />
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-lumi-500 text-white py-2.5 rounded-xl font-medium hover:bg-lumi-600 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-400 mt-6">Contact your administrator for access</p>
      </div>
    </div>
  );
}
