import { useState, useEffect } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';

export function SetupPage() {
  const [form, setForm] = useState({ email: '', password: '', name: '', schoolName: '', schoolCode: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { needsSetup, checkSetupStatus, register } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => { checkSetupStatus(); }, []);

  if (needsSetup === false) return <Navigate to="/app/login" replace />;

  const update = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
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
    <div className="min-h-dvh bg-lumi-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-lg">
        <div className="text-center mb-8">
          <img src="/logo.png" alt="Lumi" className="h-12 w-12 rounded-xl mx-auto mb-3" />
          <h1 className="text-3xl font-bold text-lumi-700">Lumi</h1>
          <p className="text-gray-500 mt-2">Initial Setup</p>
          <p className="text-sm text-gray-400 mt-1">Create your administrator account and school</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="border-b pb-4 mb-4">
            <p className="text-sm font-medium text-gray-700 mb-3">Administrator Account</p>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input type="text" value={form.name} onChange={update('name')} autoComplete="name" className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-lumi-500 focus:border-lumi-500 outline-none" required minLength={2} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input type="email" value={form.email} onChange={update('email')} autoComplete="email" className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-lumi-500 focus:border-lumi-500 outline-none" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <input type="password" value={form.password} onChange={update('password')} autoComplete="new-password" className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-lumi-500 focus:border-lumi-500 outline-none" required minLength={8} />
              </div>
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-gray-700 mb-3">School Information</p>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">School Name</label>
                <input type="text" value={form.schoolName} onChange={update('schoolName')} className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-lumi-500 focus:border-lumi-500 outline-none" placeholder="e.g. Al Noor International Academy" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">School Code</label>
                <input type="text" value={form.schoolCode} onChange={update('schoolCode')} className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-lumi-500 focus:border-lumi-500 outline-none" placeholder="e.g. ALNOOR-2026" required />
                <p className="text-xs text-gray-400 mt-1">A unique identifier for your school</p>
              </div>
            </div>
          </div>

          {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl">{error}</div>}

          <button type="submit" disabled={loading} className="w-full bg-lumi-500 text-white py-2.5 rounded-xl font-medium hover:bg-lumi-600 disabled:opacity-50 transition">
            {loading ? 'Setting up...' : 'Complete Setup'}
          </button>
        </form>
      </div>
    </div>
  );
}
