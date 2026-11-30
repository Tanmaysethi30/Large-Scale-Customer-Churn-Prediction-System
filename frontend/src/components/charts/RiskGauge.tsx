import type { RiskLevel } from '../../lib/schemas';
import { RiskBadge } from '../common/RiskBadge';

interface RiskGaugeProps {
  probability: number;
  riskLevel: RiskLevel;
  title?: string;
  subtitle?: string;
}

export function RiskGauge({
  probability,
  riskLevel,
  title = 'Predicted Churn Risk',
  subtitle,
}: RiskGaugeProps) {
  const pct = Math.round(probability * 1000) / 10;

  return (
    <div
      className="rounded-md border p-5 text-[var(--text-sidebar)]"
      style={{
        backgroundColor: 'var(--bg-dark-panel)',
        borderColor: 'var(--border-dark)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-widest opacity-70">{title}</p>
          {subtitle && (
            <p className="mt-0.5 text-xs font-mono opacity-80">{subtitle}</p>
          )}
        </div>
        <RiskBadge level={riskLevel} />
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-4">
        <div className="font-serif text-4xl font-medium tabular-nums tracking-tight">
          {pct.toFixed(1)}%
        </div>
        <span className="text-xs font-mono opacity-75">
          Threshold: 55.0% high · 78.0% critical
        </span>
      </div>

      {/* Hairline segmented gauge bar */}
      <div className="mt-4">
        <div className="relative h-2 w-full rounded-sm bg-white/10 overflow-hidden">
          <div
            className="h-full transition-all duration-200"
            style={{
              width: `${Math.min(100, Math.max(2, pct))}%`,
              backgroundColor:
                riskLevel === 'critical'
                  ? '#C94A4A'
                  : riskLevel === 'high'
                    ? '#D46B48'
                    : riskLevel === 'medium'
                      ? '#C9963B'
                      : '#4D9B7A',
            }}
          />
          <div
            className="absolute top-0 bottom-0 w-px bg-white/40"
            style={{ left: '55%' }}
            title="High risk threshold (55%)"
          />
          <div
            className="absolute top-0 bottom-0 w-px bg-white/60"
            style={{ left: '78%' }}
            title="Critical threshold (78%)"
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] font-mono opacity-60 tabular-nums">
          <span>0%</span>
          <span>30%</span>
          <span>55%</span>
          <span>78%</span>
          <span>100%</span>
        </div>
      </div>
    </div>
  );
}
