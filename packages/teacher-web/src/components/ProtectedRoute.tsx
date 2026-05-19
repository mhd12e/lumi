import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { useEffect } from 'react';
import { Spinner } from './ui/Spinner';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, needsSetup, checkSetupStatus } = useAuthStore();

  useEffect(() => {
    if (needsSetup === null) checkSetupStatus();
  }, [needsSetup, checkSetupStatus]);

  if (isLoading || needsSetup === null) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (needsSetup) return <Navigate to="/app/setup" replace />;
  if (!isAuthenticated) return <Navigate to="/app/login" replace />;

  return <>{children}</>;
}
