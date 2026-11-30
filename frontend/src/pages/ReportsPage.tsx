import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { api } from '../lib/api';
import { RiskBadge } from '../components/common/RiskBadge';
import { Skeleton } from '../components/common/Skeleton';

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function ReportsPage() {
  const [riskLevel, setRiskLevel] = useState('high');
  const [region, setRegion] = useState('');
  const [plan, setPlan] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['report-cohort', riskLevel, region, plan],
    queryFn: () =>
      api.customers({
        page: 1,
        page_size: 50,
        risk_level: riskLevel || undefined,
        region: region || undefined,
        plan: plan || undefined,
        sort_by: 'churn_probability',
        sort_order: 'desc',
      }),
  });

  const handleExportCsv = () => {
    if (!data) return;
    const headers = [
      'customer_id',
      'full_name',
      'email',
      'region',
      'plan_tier',
      'contract_type',
      'tenure_months',
      'monthly_charges',
      'support_tickets_90d',
      'avg_weekly_usage_hours',
      'churn_probability',
      'risk_level',
    ];
    const lines = [
      headers.join(','),
      ...data.items.map((item) =>
        headers.map((h) => escapeCsvCell((item as Record<string, unknown>)[h])).join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `churnscope-cohort-${riskLevel || 'all'}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
            Cohort Export & Briefings
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium">Retention Reports</h1>
        </div>
        <div className="no-print flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data || data.items.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm font-medium disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-border bg-surface hover:border-accent"
          >
            <Printer className="w-3.5 h-3.5" /> Print / Save PDF
          </button>
        </div>
      </header>

      <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-md border border-border bg-surface text-xs">
        <select
          value={riskLevel}
          onChange={(e) => setRiskLevel(e.target.value)}
          aria-label="Report risk filter"
          className="px-2.5 py-1.5 rounded-sm border border-border bg-canvas"
        >
          <option value="">All Risk Levels</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          value={plan}
          onChange={(e) => setPlan(e.target.value)}
          aria-label="Report plan filter"
          className="px-2.5 py-1.5 rounded-sm border border-border bg-canvas"
        >
          <option value="">All Plan Tiers</option>
          <option value="basic">Basic</option>
          <option value="standard">Standard</option>
          <option value="pro">Pro</option>
          <option value="enterprise">Enterprise</option>
        </select>

        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          aria-label="Report region filter"
          className="px-2.5 py-1.5 rounded-sm border border-border bg-canvas"
        >
          <option value="">All Regions</option>
          <option value="North America">North America</option>
          <option value="Europe">Europe</option>
          <option value="APAC">APAC</option>
          <option value="LATAM">LATAM</option>
        </select>
      </div>

      <section className="rounded-md border border-border bg-surface overflow-hidden">
        <div className="px-5 py-3 border-b border-border flex justify-between items-center text-xs">
          <span className="font-medium">Cohort Export Preview (Top 50 by risk)</span>
          {data && (
            <span className="font-mono text-ink-muted tabular-nums">
              {data.pagination.total.toLocaleString()} total matching records
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-alt/50 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                <th className="py-2.5 px-3 font-medium">Customer ID</th>
                <th className="py-2.5 px-3 font-medium">Name</th>
                <th className="py-2.5 px-3 font-medium">Plan · Contract</th>
                <th className="py-2.5 px-3 font-medium">Region</th>
                <th className="py-2.5 px-3 font-medium text-right">MRR</th>
                <th className="py-2.5 px-3 font-medium text-right">Prob</th>
                <th className="py-2.5 px-3 font-medium text-right">Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-4">
                    <Skeleton className="h-24 w-full" />
                  </td>
                </tr>
              ) : (
                data?.items.map((row) => (
                  <tr key={row.customer_id}>
                    <td className="py-2 px-3 font-mono">{row.customer_id}</td>
                    <td className="py-2 px-3">{row.full_name}</td>
                    <td className="py-2 px-3 capitalize text-ink-muted">
                      {row.plan_tier} · {row.contract_type}
                    </td>
                    <td className="py-2 px-3 text-ink-muted">{row.region}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      ${row.monthly_charges.toFixed(2)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      {(row.churn_probability * 100).toFixed(1)}%
                    </td>
                    <td className="py-2 px-3 text-right">
                      <RiskBadge level={row.risk_level} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
