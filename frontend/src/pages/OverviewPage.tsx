import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { api } from '../lib/api';
import { EditorialPlot, useChartTokens } from '../components/charts/EditorialPlot';
import { Sparkline } from '../components/charts/Sparkline';
import { RiskBadge } from '../components/common/RiskBadge';
import { PageSkeleton } from '../components/common/Skeleton';

export function OverviewPage({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate();
  const tokens = useChartTokens();
  const { data, isLoading, error } = useQuery({
    queryKey: ['overview-metrics'],
    queryFn: () => api.overview(),
  });

  if (isLoading) return <PageSkeleton />;
  if (error || !data) {
    return (
      <div className="p-5 rounded-md border border-border bg-surface text-sm text-risk-high">
        Unable to load overview metrics. Verify API connectivity.
      </div>
    );
  }

  const rateSeries = data.trend_12m.map((p) => p.churn_rate);
  const riskCountSeries = data.trend_12m.map((p) => p.at_risk_count);
  const revSeries = data.trend_12m.map((p) => p.revenue_at_risk);

  const highestRiskBucket = [...data.risk_distribution].sort((a, b) =>
    a.risk_level === 'critical' ? -1 : b.risk_level === 'critical' ? 1 : 0,
  )[0];

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
            Portfolio Risk Briefing · {data.model_version}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-ink">
            Subscriber Churn Overview
          </h1>
        </div>
        <p className="text-xs text-ink-muted max-w-md">
          {data.newly_flagged_7d.toLocaleString()} accounts moved into high or critical risk this
          week across {data.total_customers.toLocaleString()} active subscribers.
        </p>
      </header>

      {/* Hairline KPI Strip — no boxed icon cards */}
      <section
        aria-label="Key churn metrics"
        className={`grid gap-6 border-b border-border pb-6 ${
          compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
        }`}
      >
        <div className="lg:border-r lg:border-border lg:pr-5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Expected Churn Rate
          </div>
          <div className="mt-2 flex items-end justify-between gap-3">
            <span className="font-serif text-3xl font-medium tabular-nums">
              {data.churn_rate.toFixed(1)}%
            </span>
            <Sparkline values={rateSeries} color={tokens.accent} />
          </div>
          <div className="mt-1.5 text-[11px] text-ink-muted tabular-nums">
            12-month trailing average across cohort
          </div>
        </div>

        <div className="lg:border-r lg:border-border lg:pr-5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            At-Risk Accounts
          </div>
          <div className="mt-2 flex items-end justify-between gap-3">
            <span className="font-serif text-3xl font-medium tabular-nums">
              {data.at_risk_customers.toLocaleString()}
            </span>
            <Sparkline values={riskCountSeries} color={tokens.riskHigh} />
          </div>
          <div className="mt-1.5 text-[11px] text-ink-muted tabular-nums">
            High & critical tiers ({((data.at_risk_customers / Math.max(1, data.total_customers)) * 100).toFixed(1)}% of base)
          </div>
        </div>

        <div className="lg:border-r lg:border-border lg:pr-5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Monthly Revenue at Risk
          </div>
          <div className="mt-2 flex items-end justify-between gap-3">
            <span className="font-serif text-3xl font-medium tabular-nums">
              ${Math.round(data.revenue_at_risk).toLocaleString()}
            </span>
            <Sparkline values={revSeries} color={tokens.riskMedium} />
          </div>
          <div className="mt-1.5 text-[11px] text-ink-muted tabular-nums">
            Recurring MRR exposed to churn
          </div>
        </div>

        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Active Model AUC-ROC
          </div>
          <div className="mt-2 flex items-end justify-between gap-3">
            <span className="font-serif text-3xl font-medium tabular-nums">
              {data.model_auc.toFixed(3)}
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-sm bg-accent-soft text-accent">
              {data.model_version}
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-ink-muted">
            Trained on Spark MLlib Parquet store
          </div>
        </div>
      </section>

      {/* Full-width 12-Month Trend Chart */}
      <section className="rounded-md border border-border bg-surface p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
          <div>
            <h2 className="font-serif text-lg font-medium">12-Month Churn Rate Trajectory</h2>
            <p className="text-xs text-ink-muted">
              Monthly cohort churn probability (%) with annotated latest observation
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            Latest: {data.trend_12m[data.trend_12m.length - 1]?.churn_rate.toFixed(2)}%
          </span>
        </div>

        <EditorialPlot
          height={250}
          data={[
            {
              x: data.trend_12m.map((p) => p.month),
              y: data.trend_12m.map((p) => p.churn_rate),
              type: 'scatter',
              mode: 'lines+markers+text',
              text: data.trend_12m.map((p, i) =>
                i === 0 || i === data.trend_12m.length - 1 ? `${p.churn_rate.toFixed(1)}%` : '',
              ),
              textposition: 'top center',
              textfont: { family: '"IBM Plex Mono", monospace', size: 10, color: tokens.ink },
              line: { color: tokens.accent, width: 2 },
              marker: { color: tokens.accent, size: 5 },
              hovertemplate: '%{x}: %{y:.2f}%<extra></extra>',
            },
          ]}
          layout={{
            margin: { t: 26, r: 20, b: 36, l: 42 },
            yaxis: {
              ticksuffix: '%',
              rangemode: 'tozero',
              gridcolor: tokens.hairline,
            },
            showlegend: false,
          }}
        />
      </section>

      {/* Asymmetric Split: Risk Distribution + Editorial Insight Column */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-md border border-border bg-surface p-5">
          <div className="mb-3">
            <h2 className="font-serif text-lg font-medium">Portfolio Risk Tier Breakdown</h2>
            <p className="text-xs text-ink-muted">
              Account volume and monthly recurring revenue segmented by predicted risk band
            </p>
          </div>
          <EditorialPlot
            height={230}
            data={[
              {
                x: data.risk_distribution.map((r) => r.risk_level.toUpperCase()),
                y: data.risk_distribution.map((r) => r.count),
                type: 'bar',
                text: data.risk_distribution.map(
                  (r) => `${r.count.toLocaleString()} (${r.percentage.toFixed(1)}%)`,
                ),
                textposition: 'outside',
                textfont: { family: '"IBM Plex Mono", monospace', size: 10, color: tokens.ink },
                marker: {
                  color: [
                    tokens.riskLow,
                    tokens.riskMedium,
                    tokens.riskHigh,
                    tokens.riskCritical,
                  ],
                },
                hovertemplate: '%{x}: %{y:,} accounts<extra></extra>',
              },
            ]}
            layout={{
              margin: { t: 28, r: 16, b: 34, l: 52 },
              yaxis: {
                range: [
                  0,
                  Math.max(...data.risk_distribution.map((r) => r.count), 10) * 1.18,
                ],
                gridcolor: tokens.hairline,
              },
              showlegend: false,
            }}
          />
        </div>

        {/* Narrow Editorial Insight Column */}
        <aside className="lg:col-span-4 rounded-md border border-border bg-surface p-5 flex flex-col justify-between space-y-5">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-widest text-accent">
              Analyst Brief
            </div>
            <h2 className="mt-1.5 font-serif text-lg font-medium">
              Where exposure concentrates
            </h2>
            <p className="mt-2 text-xs text-ink-muted leading-relaxed">
              Critical-tier subscribers ({highestRiskBucket?.count.toLocaleString() ?? '0'} accounts)
              represent ${Math.round(highestRiskBucket?.monthly_revenue ?? 0).toLocaleString()} in
              monthly billing. Month-to-month billing and elevated 90-day ticket volume remain the
              strongest joint predictors.
            </p>
          </div>

          <div className="border-t border-border pt-4 space-y-2.5 text-xs">
            {data.risk_distribution.map((item) => (
              <div key={item.risk_level} className="flex items-center justify-between">
                <RiskBadge level={item.risk_level} />
                <span className="font-mono tabular-nums text-ink-muted">
                  ${Math.round(item.monthly_revenue).toLocaleString()}/mo
                </span>
              </div>
            ))}
          </div>
        </aside>
      </section>

      {/* Newly Flagged Customers Ticker */}
      <section className="rounded-md border border-border bg-surface overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
          <div>
            <h2 className="font-serif text-lg font-medium">Recently Flagged High-Risk Accounts</h2>
            <p className="text-xs text-ink-muted">
              Highest-probability retention targets from the latest batch scoring run
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/customers')}
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
          >
            <span>View directory</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-alt/50 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                <th className="py-2.5 px-4 font-medium">Customer ID</th>
                <th className="py-2.5 px-4 font-medium">Subscriber</th>
                <th className="py-2.5 px-4 font-medium">Plan · Region</th>
                <th className="py-2.5 px-4 font-medium">Primary Driver</th>
                <th className="py-2.5 px-4 font-medium text-right">Risk Score</th>
                <th className="py-2.5 px-4 font-medium text-right">Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {data.newly_flagged_ticker.map((row) => (
                <tr
                  key={row.customer_id}
                  onClick={() => navigate(`/customers?inspect=${row.customer_id}`)}
                  className="hover:bg-surface-alt/50 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4 font-mono tabular-nums text-ink font-medium">
                    {row.customer_id}
                  </td>
                  <td className="py-2.5 px-4 text-ink">{row.full_name}</td>
                  <td className="py-2.5 px-4 text-ink-muted capitalize">
                    {row.plan_tier} · {row.region}
                  </td>
                  <td className="py-2.5 px-4 text-ink-muted">{row.primary_driver}</td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-right font-medium">
                    {(row.churn_probability * 100).toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <RiskBadge level={row.risk_level} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
