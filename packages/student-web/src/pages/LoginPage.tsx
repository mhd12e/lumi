import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { ArrowRight, Delete } from 'lucide-react';
import { useAuthStore } from '../stores/auth.store';
import { Button } from '../components/ui/Button';

const DEMO_MODE = (import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false';

type ProfileTag = 'DYSLEXIA' | 'ADHD';

interface DemoStudent {
  code: string;
  pin: string;
  firstName: string;
  lastName: string;
  grade: string;
  profiles: ProfileTag[];
}

// Yousef is featured first across every UI — he carries both tags, so a
// judge logging in as him gets the full feature surface (OpenDyslexic font
// + click-to-define, chunked sections + Pomodoro, voice-narrated Quick
// Checks, the lot). Mohamad/Fatima follow as single-profile fallbacks.
const DEMO_STUDENTS: DemoStudent[] = [
  { code: 'ALNOOR-003', pin: '1234', firstName: 'Yousef',  lastName: 'Al Nuaimi',   grade: 'Grade 5A', profiles: ['DYSLEXIA', 'ADHD']   },
  { code: 'ALNOOR-001', pin: '1234', firstName: 'Mohamad', lastName: 'Al Hammadi', grade: 'Grade 5A', profiles: ['DYSLEXIA']           },
  { code: 'ALNOOR-002', pin: '1234', firstName: 'Fatima',  lastName: 'Al Marzooqi', grade: 'Grade 5A', profiles: ['ADHD']               },
];

const PROFILE_BADGE: Record<ProfileTag, string> = {
  DYSLEXIA: 'bg-warning-50 text-warning-700 border-warning-500/30',
  ADHD:     'bg-info-50    text-info-700    border-info-500/30',
};

function initials(s: DemoStudent) {
  return `${s.firstName[0] ?? ''}${s.lastName[0] ?? ''}`.toUpperCase();
}

export function LoginPage() {
  const [studentCode, setStudentCode] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((s) => s.login);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const navigate = useNavigate();

  if (!isLoading && isAuthenticated) return <Navigate to="/" replace />;

  const doLogin = async (code: string, p: string) => {
    setError('');
    setLoading(true);
    try {
      await login(code, p);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Could not log in. Check your code and PIN.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doLogin(studentCode, pin);
  };

  const addToPin = (digit: string) => {
    if (pin.length < 4) setPin((prev) => prev + digit);
  };
  const backspace = () => setPin((prev) => prev.slice(0, -1));

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-surface-subtle">
      <div className="w-full max-w-sm space-y-5">
        {/* Brand */}
        <div className="text-center">
          <img src="/logo.png" alt="" className="h-12 w-12 rounded-lg mx-auto" />
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink-primary">Welcome to Lumi</h1>
          <p className="mt-1 text-sm text-ink-muted">Student portal</p>
        </div>

        {/* Pick-a-student picker (demo only) */}
        {DEMO_MODE && (
          <div className="card-padded space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Demo · pick a student</p>
              <span className="text-xs font-mono text-ink-subtle">PIN 1234</span>
            </div>
            <ul className="space-y-2">
              {DEMO_STUDENTS.map((s) => (
                <li key={s.code}>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => { setStudentCode(s.code); setPin(s.pin); doLogin(s.code, s.pin); }}
                    className="group flex w-full items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5 text-left transition-colors hover:border-lumi-300 hover:bg-lumi-50/40 disabled:opacity-50 disabled:pointer-events-none"
                    aria-label={`Log in as ${s.firstName} ${s.lastName}`}
                  >
                    <span
                      className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-full bg-lumi-100 text-sm font-bold text-lumi-700"
                      aria-hidden="true"
                    >
                      {initials(s)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline gap-2">
                        <p className="truncate text-sm font-bold text-ink-primary">{s.firstName} {s.lastName}</p>
                        <span className="font-mono text-[11px] text-ink-subtle">{s.code}</span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1">
                        <span className="text-xs text-ink-muted">{s.grade}</span>
                        {s.profiles.map((p) => (
                          <span key={p} className={['badge', PROFILE_BADGE[p]].join(' ')}>
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 flex-none text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-lumi-600"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-center text-xs text-ink-muted">Or type your code below</p>
          </div>
        )}

        {/* Manual login */}
        <form onSubmit={handleSubmit} className="card-padded space-y-5">
          <div>
            <label htmlFor="student-code" className="field-label">Your student code</label>
            <input
              id="student-code"
              type="text"
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
              autoComplete="username"
              required
              placeholder="STU-001"
              className="input text-center font-mono text-lg"
              aria-describedby={error ? 'login-error' : undefined}
            />
          </div>

          <div>
            <span className="field-label">Your PIN</span>
            <div className="mb-4 flex justify-center gap-2" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => {
                const filled = !!pin[i];
                return (
                  <div
                    key={i}
                    className={[
                      'flex h-12 w-12 items-center justify-center rounded-md border text-xl font-bold transition-colors',
                      filled ? 'border-lumi-400 bg-lumi-50 text-lumi-700' : 'border-line bg-surface-subtle text-ink-subtle',
                    ].join(' ')}
                  >
                    {filled ? '•' : ''}
                  </div>
                );
              })}
            </div>
            <span className="sr-only" aria-live="polite">{pin.length} of 4 digits entered</span>

            <div className="grid grid-cols-3 gap-2">
              {['1','2','3','4','5','6','7','8','9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => addToPin(d)}
                  className="h-12 rounded-md border border-line bg-surface text-lg font-semibold text-ink-primary hover:bg-surface-muted active:bg-surface-muted transition-colors"
                >
                  {d}
                </button>
              ))}
              <div aria-hidden="true" />
              <button
                type="button"
                onClick={() => addToPin('0')}
                className="h-12 rounded-md border border-line bg-surface text-lg font-semibold text-ink-primary hover:bg-surface-muted transition-colors"
              >
                0
              </button>
              <button
                type="button"
                onClick={backspace}
                aria-label="Delete last digit"
                className="inline-flex h-12 items-center justify-center rounded-md border border-line bg-surface text-ink-secondary hover:bg-danger-50 hover:text-danger-600 transition-colors"
              >
                <Delete className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {error && (
            <p id="login-error" role="alert" className="text-center text-sm text-danger-600">{error}</p>
          )}

          <Button
            type="submit"
            size="lg"
            fullWidth
            loading={loading}
            disabled={pin.length < 4 || !studentCode}
          >
            Continue
          </Button>
        </form>
      </div>
    </div>
  );
}
