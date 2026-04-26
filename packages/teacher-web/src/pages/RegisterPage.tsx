import { Link, Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { useEffect } from 'react';

export function RegisterPage() {
  const { needsSetup, checkSetupStatus } = useAuthStore();

  useEffect(() => { checkSetupStatus(); }, []);

  if (needsSetup) return <Navigate to="/app/setup" replace />;

  return (
    <div className="min-h-dvh bg-blue-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-md text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Learn<span className="text-blue-600">Bridge</span></h1>
        <p className="text-gray-500 mb-6">Registration is managed by your administrator</p>
        <p className="text-sm text-gray-400 mb-6">Please contact your school administrator for an account.</p>
        <Link to="/app/login" className="text-blue-600 hover:underline font-medium">Back to Login</Link>
      </div>
    </div>
  );
}
