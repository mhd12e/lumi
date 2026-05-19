import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { Button } from '../components/ui/Button';
import { Input, Field } from '../components/ui/Input';
import { Banner } from '../components/ui/Banner';

const DEMO_MODE = (import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false';
const DEMO_EMAIL = 'm.abdelrahim@alnooris.com';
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
    <div className="min-h-dvh flex items-center justify-center p-4 bg-surface-subtle">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <img src="/logo.png" alt="" className="h-10 w-10 rounded-md mx-auto" />
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink-primary">Sign in to Lumi</h1>
          <p className="mt-1 text-sm text-ink-muted">Teacher portal</p>
        </div>

        {DEMO_MODE && (
          <Banner tone="warning" title="Demo account pre-filled">
            <p className="font-mono text-xs">{DEMO_EMAIL} · {DEMO_PASSWORD}</p>
            <p className="mt-1">Read-only — creating, editing, and deleting are disabled.</p>
          </Banner>
        )}

        <form onSubmit={handleSubmit} className="card-padded space-y-4">
          <Field label="Email" htmlFor="email">
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="teacher@school.edu"
              required
            />
          </Field>

          <Field label="Password" htmlFor="password">
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
              required
            />
          </Field>

          {error ? <p role="alert" className="text-sm text-danger-600">{error}</p> : null}

          <Button type="submit" loading={loading} fullWidth size="lg">
            Sign in
          </Button>
        </form>

        <p className="text-center text-xs text-ink-muted">Contact your administrator for access.</p>
      </div>
    </div>
  );
}
