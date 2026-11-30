import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { EditorialPlot, useChartTokens } from '../components/charts/EditorialPlot';
import { PageSkeleton } from '../components/common/Skeleton';

export function DriversPage() {
  const tokens = useChartTokens();
  const [selectedGroup, setSelectedGroup] = useState('Contract Type');
  const { data, isLoading } = useQuery({
    queryKey: ['churn-drivers'],
    queryFn: () => api.drivers(),
  });

  const groups = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.segment_comparison.map((s) => s.segment_group)));
  }, [data]);

  const segmentRows = useMemo(() => {
    if (!data) return [];
    return data.segment_comparison.filter((s) => s.segment_group === selectedGroup);
  }, [data, selectedGroup]);

  if (isLoading || !data) return <PageSkeleton />;

  const sortedFeatures = [...data.feature_importance].sort(
    (a, b) => a.importance - b.importance,
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
            Attribution & Cohort Analysis · {data.model_version}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium">Churn Drivers</h1>
        </div>
        <p className="text-xs text-ink-muted max-w-md">
          Global feature importance extracted from Spark MLlib decision trees alongside empirical
          segment churn rates.
        </p>
      </header>

      {/* Feature Importance Horizontal Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-md border border-border bg-surface p-5">
          <h2 className="font-serif text-lg font-medium">Global Feature Importance</h2>
          <p className="text-xs text-ink-muted mb-2">
            Normalized split contribution across trained ensemble trees
          </p>
          <EditorialPlot
            height={320}
            data={[
              {
                y: sortedFeatures.map((f) => f.label),
                x: sortedFeatures.map((f) => +(f.importance * 100).toFixed(1)),
                type: 'bar',
                orientation: 'h',
                text: sortedFeatures.map((f) => `${(f.importance * 100).toFixed(1)}%`),
                textposition: 'outside',
                textfont: { family: '"IBM Plex Mono", monospace', size: 10, color: tokens.ink },
                marker: {
                  color: sortedFeatures.map((f) =>
                    f.direction_hint === 'risk'
                      ? tokens.riskHigh
                      : f.direction_hint === 'retention'
                        ? tokens.accent
                        : tokens.chart2,
                  ),
                },
                hovertemplate: '%{y}: %{x:.1f}%<extra></extra>',
              },
            ]}
            layout={{
              margin: { t: 16, r: 44, b: 36, l: 175 },
              xaxis: { ticksuffix: '%', range: [0, 32] },
            }}
          />
        </div>

        <aside className="lg:col-span-4 rounded-md border border-border bg-surface p-5 space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-widest text-accent">
            Factor Interpretation
          </div>
          <h2 className="font-serif text-lg font-medium">Key structural drivers</h2>
          <p className="text-xs text-ink-muted leading-relaxed">
            Contract structure, early-life tenure, and support friction account for over 60% of
            discriminative power in the active model.
          </p>
          <div className="space-y-2 border-t border-border pt-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: tokens.riskHigh }} />
              <span>Primarily elevates churn risk</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: tokens.accent }} />
              <span>Primarily strengthens retention</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: tokens.chart2 }} />
              <span>Segment-dependent effect</span>
            </div>
          </div>
        </aside>
      </section>

      {/* Segment Comparison */}
      <section className="rounded-md border border-border bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 className="font-serif text-lg font-medium">Segment Risk Comparison</h2>
            <p className="text-xs text-ink-muted">
              Compare average predicted churn probability and high-risk share across cohorts
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {groups.map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setSelectedGroup(grp)}
                className={`px-3 py-1 text-xs rounded-sm border transition-colors ${
                  selectedGroup === grp
                    ? 'bg-accent text-white border-accent'
                    : 'bg-canvas border-border text-ink-muted hover:text-ink'
                }`}
              >
                {grp}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6">
            <EditorialPlot
              height={250}
              data={[
                {
                  x: segmentRows.map((s) => s.segment_value),
                  y: segmentRows.map((s) => +(s.avg_churn_probability * 100).toFixed(1)),
                  name: 'Avg Churn Prob (%)',
                  type: 'bar',
                  marker: { color: tokens.accent },
                  text: segmentRows.map((s) => `${(s.avg_churn_probability * 100).toFixed(1)}%`),
                  textposition: 'outside',
                  textfont: { family: '"IBM Plex Mono", monospace', size: 10 },
                },
                {
                  x: segmentRows.map((s) => s.segment_value),
                  y: segmentRows.map((s) => s.high_risk_share),
                  name: 'High-Risk Share (%)',
                  type: 'bar',
                  marker: { color: tokens.riskHigh },
                  text: segmentRows.map((s) => `${s.high_risk_share.toFixed(1)}%`),
                  textposition: 'outside',
                  textfont: { family: '"IBM Plex Mono", monospace', size: 10 },
                },
              ]}
              layout={{
                barmode: 'group',
                margin: { t: 24, r: 16, b: 40, l: 42 },
                yaxis: { ticksuffix: '%', range: [0, 75] },
                legend: { orientation: 'h', y: 1.15, x: 0 },
              }}
            />
          </div>

          <div className="lg:col-span-6 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                  <th className="py-2 px-3 font-medium">Segment</th>
                  <th className="py-2 px-3 font-medium text-right">Accounts</th>
                  <th className="py-2 px-3 font-medium text-right">Avg Prob</th>
                  <th className="py-2 px-3 font-medium text-right">High-Risk %</th>
                  <th className="py-2 px-3 font-medium text-right">Avg MRR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {segmentRows.map((s) => (
                  <tr key={s.segment_value}>
                    <td className="py-2.5 px-3 font-medium capitalize">{s.segment_value.replace('_', ' ')}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {s.customer_count.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {(s.avg_churn_probability * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {s.high_risk_share.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      ${s.avg_monthly_charges.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
