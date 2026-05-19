import { useState, useEffect } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { Button } from '../components/ui/Button';
import { Input, Field } from '../components/ui/Input';

export function SetupPage() {
  const [form, setForm] = useState({ email: '', password: '', name: '', schoolName: '', schoolCode: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { needsSetup, checkSetupStatus, register } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => { checkSetupStatus(); }, []);

  if (needsSetup === false) return <Navigate to="/app/login" replace />;

  const update = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(form.email, form.password, form.name, form.schoolName, form.schoolCode);
      navigate('/app');
    } catch (err: any) {
      setError(err.message || 'Setup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-surface-subtle flex items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center">
          <img src="/logo.png" alt="" className="h-10 w-10 rounded-md mx-auto" />
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink-primary">Set up Lumi</h1>
          <p className="mt-1 text-sm text-ink-muted">Create your administrator account and school.</p>
        </div>

        <form onSubmit={handleSubmit} className="card-padded space-y-6">
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-ink-secondary">Administrator account</legend>

            <Field label="Full name" htmlFor="name">
              <Input id="name" value={form.name} onChange={update('name')} autoComplete="name" required minLength={2} />
            </Field>
            <Field label="Email" htmlFor="email">
              <Input id="email" type="email" value={form.email} onChange={update('email')} autoComplete="email" required />
            </Field>
            <Field label="Password" htmlFor="password" help="At least 8 characters.">
              <Input id="password" type="password" value={form.password} onChange={update('password')} autoComplete="new-password" required minLength={8} />
            </Field>
          </fieldset>

          <div className="divider" />

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-ink-secondary">School information</legend>

            <Field label="School name" htmlFor="school-name">
              <Input id="school-name" value={form.schoolName} onChange={update('schoolName')} placeholder="e.g. Al Noor International Academy" required />
            </Field>
            <Field label="School code" htmlFor="school-code" help="A unique identifier for your school.">
              <Input id="school-code" value={form.schoolCode} onChange={update('schoolCode')} placeholder="e.g. ALNOOR-2026" required />
            </Field>
          </fieldset>

          {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}

          <Button type="submit" fullWidth size="lg" loading={loading}>
            Complete setup
          </Button>
        </form>
      </div>
    </div>
  );
}
