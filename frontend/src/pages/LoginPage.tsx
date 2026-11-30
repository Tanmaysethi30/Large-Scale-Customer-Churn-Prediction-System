import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowRight } from 'lucide-react';
import { api, ApiClientError, USE_MOCK } from '../lib/api';
import { useAuthStore } from '../store/authStore';

const ROLE_PRESETS = [
  {
    role: 'Admin',
    email: 'admin@churnscope.io',
    pass: 'AdminPass123!',
    note: 'Full access, unmasked PII, live scoring',
    landing: '/',
  },
  {
    role: 'Analyst',
    email: 'analyst@churnscope.io',
    pass: 'AnalystPass123!',
    note: 'Masked PII, analytics, What-If predictions',
    landing: '/customers',
  },
  {
    role: 'Viewer',
    email: 'viewer@churnscope.io',
    pass: 'ViewerPass123!',
    note: 'Read-only metrics & masked directory',
    landing: '/',
  },
];

export function LoginPage() {
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);
  const [email, setEmail] = useState('admin@churnscope.io');
  const [password, setPassword] = useState('AdminPass123!');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await api.login(email, password);
      setUser(user);
      if (user.role === 'analyst') {
        navigate('/customers');
      } else {
        navigate('/');
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Unable to reach authentication service.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-between px-6 py-10 md:px-14">
      <div className="mx-auto w-full max-w-4xl">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <span className="font-serif text-xl font-medium">ChurnScope</span>
            <span className="ml-3 font-mono text-[11px] uppercase tracking-widest text-ink-muted">
              Customer Retention & Risk Telemetry
            </span>
          </div>
          <span className="font-mono text-[11px] text-ink-muted">
            {USE_MOCK ? 'MODE: MOCK DATA' : 'MODE: LIVE API'}
          </span>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
          {/* Left editorial summary */}
          <div className="md:col-span-6 space-y-5">
            <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
              Batch + Real-Time Scoring Workspace
            </p>
            <h1 className="font-serif text-3xl md:text-4xl font-medium leading-tight">
              Monitor churn exposure across 50,000+ subscriber accounts.
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Scores are computed from HDFS Parquet behavioral snapshots via Spark MLlib and served
              through FastAPI and MongoDB with role-enforced PII masking.
            </p>

            <div className="pt-4 border-t border-border space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Quick-Fill Demo Accounts
              </div>
              {ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.role}
                  type="button"
                  onClick={() => {
                    setEmail(preset.email);
                    setPassword(preset.pass);
                    setError(null);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-sm border border-border bg-surface hover:border-accent transition-colors"
                >
                  <div>
                    <div className="text-xs font-medium text-ink">
                      {preset.role} <span className="font-mono text-ink-muted">({preset.email})</span>
                    </div>
                    <div className="text-[11px] text-ink-muted">{preset.note}</div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-ink-muted" />
                </button>
              ))}
            </div>
          </div>

          {/* Right sign-in panel */}
          <div className="md:col-span-6 rounded-md border border-border bg-surface p-7">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-ink-muted">
              <Lock className="w-3.5 h-3.5 text-accent" />
              <span>Workspace Sign In</span>
            </div>
            <h2 className="mt-2 font-serif text-2xl font-medium">Authenticate session</h2>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-ink mb-1.5">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-sm border border-border bg-canvas text-ink focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-ink mb-1.5">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-sm border border-border bg-canvas text-ink focus:outline-none focus:border-accent"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="px-3 py-2 text-xs rounded-sm border"
                  style={{
                    backgroundColor: 'var(--risk-high-bg)',
                    color: 'var(--risk-high)',
                    borderColor: 'var(--risk-high)',
                  }}
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-medium rounded-sm transition-opacity disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-ink)',
                }}
              >
                {loading ? 'Verifying credentials...' : 'Sign in to workspace'}
              </button>
            </form>

            <p className="mt-5 text-[11px] text-ink-muted leading-relaxed">
              Sessions use httpOnly, SameSite=Lax JWT cookies with automatic refresh token rotation.
            </p>
          </div>
        </div>
      </div>

      <footer className="mx-auto w-full max-w-4xl pt-8 border-t border-border text-[11px] font-mono text-ink-muted flex flex-wrap justify-between gap-2">
        <span>HDFS Parquet → Spark MLlib → MongoDB → FastAPI</span>
        <span>Role-based access enforced server-side</span>
      </footer>
    </div>
  );
}
