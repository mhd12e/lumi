import { Link, Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { useEffect } from 'react';
import { Mail, ArrowLeft } from 'lucide-react';

export function RegisterPage() {
  const { needsSetup, checkSetupStatus } = useAuthStore();

  useEffect(() => { checkSetupStatus(); }, []);

  if (needsSetup) return <Navigate to="/app/setup" replace />;

  return (
    <div className="min-h-dvh bg-surface-subtle flex items-center justify-center p-4">
      <div className="card-padded w-full max-w-md text-center">
        <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-lumi-50 text-lumi-700">
          <Mail className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-semibold text-ink-primary">Account access</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Registration is managed by your administrator. Please reach out to your
          school administrator to be added.
        </p>
        <Link to="/app/login" className="btn btn-md btn-secondary mt-6">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to login
        </Link>
      </div>
    </div>
  );
}
