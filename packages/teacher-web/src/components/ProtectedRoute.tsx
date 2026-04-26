import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { useEffect } from 'react';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, needsSetup, checkSetupStatus } = useAuthStore();

  useEffect(() => {
    if (needsSetup === null) checkSetupStatus();
  }, [needsSetup, checkSetupStatus]);

  if (isLoading || needsSetup === null) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" role="status" aria-label="Loading" />
      </div>
    );
  }

  if (needsSetup) return <Navigate to="/app/setup" replace />;
  if (!isAuthenticated) return <Navigate to="/app/login" replace />;

  return <>{children}</>;
}
