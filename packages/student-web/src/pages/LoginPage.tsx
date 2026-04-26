import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { Rocket } from 'lucide-react';

export function LoginPage() {
  const [studentCode, setStudentCode] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((s) => s.login);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const navigate = useNavigate();

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(studentCode, pin);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Could not log in. Check your code and PIN.');
    } finally {
      setLoading(false);
    }
  };

  const addToPin = (digit: string) => {
    if (pin.length < 4) setPin((prev) => prev + digit);
  };

  const clearPin = () => setPin('');

  return (
    <div className="min-h-dvh flex items-center justify-center p-4" style={{ background: '#faf8f5' }}>
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center size-16 rounded-2xl mb-4 bg-emerald-600 text-white text-2xl font-black" style={{ boxShadow: '4px 4px 0px #059669' }} aria-hidden="true">
            LB
          </div>
          <h1 className="text-3xl font-black text-gray-900">
            Learn<span className="text-emerald-500">Bridge</span>
          </h1>
          <p className="text-gray-500 mt-1">Student Portal</p>
        </div>

        {/* Login card — claymorphism */}
        <div className="rounded-2xl p-6" style={{ background: '#fff', boxShadow: '8px 8px 0px #d1d5db', border: '2px solid #d1d5db' }}>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Your Student Code</label>
              <input
                type="text"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
                autoComplete="username"
                className="w-full px-4 py-3 text-xl text-center rounded-xl font-mono focus:ring-2 focus:ring-emerald-400 outline-none"
                style={{ border: '2px solid #d1d5db', background: '#faf8f5' }}
                placeholder="STU-001"
                required
                {...(error ? { 'aria-describedby': 'login-error' } : {})}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Your PIN</label>
              {/* PIN dots */}
              <div className="flex justify-center gap-3 mb-4" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="w-12 h-14 rounded-xl flex items-center justify-center text-2xl font-bold transition-all"
                    style={{
                      border: `2px solid ${pin[i] ? '#10b981' : '#d1d5db'}`,
                      background: pin[i] ? '#ecfdf5' : '#faf8f5',
                      boxShadow: pin[i] ? '3px 3px 0px #6ee7b7' : '3px 3px 0px #e5e7eb',
                      color: '#059669',
                    }}
                  >
                    {pin[i] ? '\u2022' : ''}
                  </div>
                ))}
              </div>
              <span className="sr-only" aria-live="polite">{pin.length} of 4 digits entered</span>

              {/* Numpad — claymorphism buttons */}
              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'C'].map((digit) =>
                  digit === '' ? (
                    <div key="empty" />
                  ) : digit === 'C' ? (
                    <button key="clear" type="button" onClick={clearPin}
                      className="clay-press h-14 rounded-xl text-lg font-bold"
                      style={{ background: '#fee2e2', color: '#dc2626', border: '2px solid #fca5a5', ['--press-shadow-color' as any]: '#fca5a5', boxShadow: '3px 3px 0px #fca5a5' }}
                    >
                      Clear
                    </button>
                  ) : (
                    <button key={digit} type="button" onClick={() => addToPin(digit)}
                      className="clay-press h-14 rounded-xl text-xl font-bold"
                      style={{ background: '#fff', color: '#1f2937', border: '2px solid #d1d5db', ['--press-shadow-color' as any]: '#e5e7eb', boxShadow: '3px 3px 0px #e5e7eb' }}
                    >
                      {digit}
                    </button>
                  ),
                )}
              </div>
            </div>

            {error && (
              <div id="login-error" role="alert" className="rounded-xl p-3 text-center text-sm font-medium" style={{ background: '#fee2e2', color: '#dc2626', border: '2px solid #fca5a5' }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || pin.length < 4}
              aria-busy={loading}
              className="clay-press-green w-full py-4 rounded-xl text-xl font-black text-white disabled:opacity-50"
              style={{ background: '#059669', boxShadow: '4px 4px 0px #047857', border: '2px solid #047857' }}
            >
              {loading ? 'Logging in...' : <span className="inline-flex items-center gap-2">Go! <Rocket size={20} /></span>}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
