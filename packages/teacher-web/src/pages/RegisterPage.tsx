import { Link, Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { useEffect } from 'react';

export function RegisterPage() {
  const { needsSetup, checkSetupStatus } = useAuthStore();

  useEffect(() => { checkSetupStatus(); }, []);

  if (needsSetup) return <Navigate to="/app/setup" replace />;

  return (
    <div className="min-h-dvh bg-lumi-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-md text-center">
        <img src="/logo.png" alt="Lumi" className="h-12 w-12 rounded-lg mx-auto mb-3" />
        <h1 className="text-3xl font-bold text-lumi-700 mb-2">Lumi</h1>
        <p className="text-gray-500 mb-6">Registration is managed by your administrator</p>
        <p className="text-sm text-gray-400 mb-6">Please contact your school administrator for an account.</p>
        <Link to="/app/login" className="text-lumi-600 hover:underline font-medium">Back to Login</Link>
      </div>
    </div>
  );
}
