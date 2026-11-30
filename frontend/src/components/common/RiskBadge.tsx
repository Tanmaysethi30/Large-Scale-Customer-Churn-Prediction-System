import type { RiskLevel } from '../../lib/schemas';

const RISK_STYLES: Record<RiskLevel, { label: string; color: string; bg: string }> = {
  low: { label: 'Low', color: 'var(--risk-low)', bg: 'var(--risk-low-bg)' },
  medium: { label: 'Medium', color: 'var(--risk-medium)', bg: 'var(--risk-medium-bg)' },
  high: { label: 'High', color: 'var(--risk-high)', bg: 'var(--risk-high-bg)' },
  critical: { label: 'Critical', color: 'var(--risk-critical)', bg: 'var(--risk-critical-bg)' },
};

export function RiskBadge({ level }: { level: RiskLevel }) {
  const cfg = RISK_STYLES[level];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider rounded-sm border"
      style={{
        color: cfg.color,
        backgroundColor: cfg.bg,
        borderColor: 'transparent',
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ backgroundColor: cfg.color }}
      />
      {cfg.label}
    </span>
  );
}
