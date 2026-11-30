import { useEffect, useState } from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';
import { api, ApiClientError, type PredictInput } from '../lib/api';
import type { PredictResponse } from '../lib/schemas';
import { useAuthStore } from '../store/authStore';
import { RiskGauge } from '../components/charts/RiskGauge';

const INITIAL_INPUT: PredictInput = {
  tenure_months: 6,
  monthly_charges: 94.0,
  contract_type: 'month-to-month',
  payment_method: 'electronic_check',
  plan_tier: 'pro',
  region: 'North America',
  support_tickets_90d: 3,
  avg_weekly_usage_hours: 4.5,
  usage_trend_pct: -20,
  days_since_last_login: 8,
  auto_pay: false,
};

export function SimulatorPage() {
  const user = useAuthStore((s) => s.user);
  const isViewer = user?.role === 'viewer';
  const [form, setForm] = useState<PredictInput>(INITIAL_INPUT);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isViewer) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.predict(form);
        setResult(res);
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : 'Prediction failed');
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [form, isViewer]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
            Scenario Scoring · POST /api/v1/predict
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium">What-If Simulator</h1>
        </div>
        <button
          type="button"
          onClick={() => setForm(INITIAL_INPUT)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-sm border border-border bg-surface hover:border-accent"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset baseline
        </button>
      </header>

      {isViewer && (
        <div
          role="alert"
          className="flex items-center gap-2.5 px-4 py-3 rounded-sm border text-xs"
          style={{
            backgroundColor: 'var(--risk-high-bg)',
            color: 'var(--risk-high)',
            borderColor: 'var(--risk-high)',
          }}
        >
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            Your account has the <strong>viewer</strong> role. Running live scoring simulations via{' '}
            <code>/api/v1/predict</code> requires <strong>analyst</strong> or <strong>admin</strong> privileges.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <section className="lg:col-span-7 rounded-md border border-border bg-surface p-5 space-y-5">
          <h2 className="font-serif text-lg font-medium border-b border-border pb-2.5">
            Subscriber Parameters
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
            <div>
              <div className="flex justify-between mb-1.5">
                <label htmlFor="sim-tenure" className="font-medium">Tenure (months)</label>
                <span className="font-mono tabular-nums">{form.tenure_months} mo</span>
              </div>
              <input
                id="sim-tenure"
                type="range"
                min={0}
                max={72}
                value={form.tenure_months}
                disabled={isViewer}
                onChange={(e) => setForm({ ...form, tenure_months: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <label htmlFor="sim-charges" className="font-medium">Monthly Charges</label>
                <span className="font-mono tabular-nums">${form.monthly_charges.toFixed(0)}</span>
              </div>
              <input
                id="sim-charges"
                type="range"
                min={15}
                max={300}
                step={5}
                value={form.monthly_charges}
                disabled={isViewer}
                onChange={(e) => setForm({ ...form, monthly_charges: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <label htmlFor="sim-tickets" className="font-medium">Support Tickets (90d)</label>
                <span className="font-mono tabular-nums">{form.support_tickets_90d}</span>
              </div>
              <input
                id="sim-tickets"
                type="range"
                min={0}
                max={14}
                value={form.support_tickets_90d}
                disabled={isViewer}
                onChange={(e) => setForm({ ...form, support_tickets_90d: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <label htmlFor="sim-usage" className="font-medium">Weekly Usage (hrs)</label>
                <span className="font-mono tabular-nums">{form.avg_weekly_usage_hours.toFixed(1)} hrs</span>
              </div>
              <input
                id="sim-usage"
                type="range"
                min={0}
                max={45}
                step={0.5}
                value={form.avg_weekly_usage_hours}
                disabled={isViewer}
                onChange={(e) =>
                  setForm({ ...form, avg_weekly_usage_hours: Number(e.target.value) })
                }
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <label htmlFor="sim-trend" className="font-medium">30-Day Usage Trend</label>
                <span className="font-mono tabular-nums">{form.usage_trend_pct > 0 ? `+${form.usage_trend_pct}` : form.usage_trend_pct}%</span>
              </div>
              <input
                id="sim-trend"
                type="range"
                min={-80}
                max={80}
                step={5}
                value={form.usage_trend_pct}
                disabled={isViewer}
                onChange={(e) => setForm({ ...form, usage_trend_pct: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <label htmlFor="sim-login" className="font-medium">Days Since Last Login</label>
                <span className="font-mono tabular-nums">{form.days_since_last_login} d</span>
              </div>
              <input
                id="sim-login"
                type="range"
                min={0}
                max={60}
                value={form.days_since_last_login}
                disabled={isViewer}
                onChange={(e) =>
                  setForm({ ...form, days_since_last_login: Number(e.target.value) })
                }
                className="w-full accent-[var(--accent)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border text-xs">
            <div>
              <label htmlFor="sim-contract" className="block font-medium mb-1">Contract Type</label>
              <select
                id="sim-contract"
                value={form.contract_type}
                disabled={isViewer}
                onChange={(e) =>
                  setForm({
                    ...form,
                    contract_type: e.target.value as PredictInput['contract_type'],
                  })
                }
                className="w-full px-2.5 py-2 rounded-sm border border-border bg-canvas"
              >
                <option value="month-to-month">Month-to-month</option>
                <option value="one-year">One-year</option>
                <option value="two-year">Two-year</option>
              </select>
            </div>

            <div>
              <label htmlFor="sim-plan" className="block font-medium mb-1">Plan Tier</label>
              <select
                id="sim-plan"
                value={form.plan_tier}
                disabled={isViewer}
                onChange={(e) =>
                  setForm({ ...form, plan_tier: e.target.value as PredictInput['plan_tier'] })
                }
                className="w-full px-2.5 py-2 rounded-sm border border-border bg-canvas"
              >
                <option value="basic">Basic</option>
                <option value="standard">Standard</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>

            <div>
              <label htmlFor="sim-payment" className="block font-medium mb-1">Payment Method</label>
              <select
                id="sim-payment"
                value={form.payment_method}
                disabled={isViewer}
                onChange={(e) =>
                  setForm({
                    ...form,
                    payment_method: e.target.value as PredictInput['payment_method'],
                  })
                }
                className="w-full px-2.5 py-2 rounded-sm border border-border bg-canvas"
              >
                <option value="credit_card">Credit Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="electronic_check">Electronic Check</option>
                <option value="mailed_check">Mailed Check</option>
              </select>
            </div>

            <div className="flex items-end pb-1.5">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.auto_pay}
                  disabled={isViewer}
                  onChange={(e) => setForm({ ...form, auto_pay: e.target.checked })}
                  className="accent-[var(--accent)]"
                />
                <span className="font-medium">Auto-pay billing enabled</span>
              </label>
            </div>
          </div>
        </section>

        {/* Live Output Column */}
        <section className="lg:col-span-5 space-y-5">
          {error && (
            <div className="p-3 rounded-sm border border-risk-high bg-risk-high-bg text-xs text-risk-high">
              {error}
            </div>
          )}

          {result ? (
            <>
              <RiskGauge
                probability={result.churn_probability}
                riskLevel={result.risk_level}
                title={loading ? 'Scoring scenario...' : 'Simulated Churn Risk'}
                subtitle={`Model ${result.model_version}`}
              />

              <div className="rounded-md border border-border bg-surface p-5 space-y-3">
                <h3 className="font-serif text-base font-medium">Factor Contribution Breakdown</h3>
                <div className="space-y-2.5 text-xs">
                  {result.top_factors.map((f) => {
                    const widthPct = Math.min(100, Math.round((f.impact / 2.0) * 100));
                    const isRisk = f.direction === 'increases_risk';
                    return (
                      <div key={f.factor} className="space-y-1">
                        <div className="flex justify-between">
                          <span className="font-medium">{f.label}</span>
                          <span className="font-mono text-[11px] text-ink-muted">
                            {f.value} · {isRisk ? '+risk' : '-risk'}
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-surface-alt rounded-sm overflow-hidden">
                          <div
                            className="h-full transition-all duration-150"
                            style={{
                              width: `${widthPct}%`,
                              backgroundColor: isRisk ? 'var(--risk-high)' : 'var(--risk-low)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-md border border-border bg-surface p-6 text-xs text-ink-muted">
              {isViewer
                ? 'Simulation output unavailable for viewer accounts.'
                : 'Adjust parameters to run live churn scoring.'}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
