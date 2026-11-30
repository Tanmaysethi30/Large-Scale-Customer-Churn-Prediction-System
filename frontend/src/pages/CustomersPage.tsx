import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { RiskBadge } from '../components/common/RiskBadge';
import { RiskGauge } from '../components/charts/RiskGauge';
import { Skeleton } from '../components/common/Skeleton';
import { useWorkspaceStore } from '../store/workspaceStore';

export function CustomersPage({ compact = false }: { compact?: boolean }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const inspectParam = searchParams.get('inspect');

  const [page, setPage] = useState(1);
  const [pageSize] = useState(15);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [riskLevel, setRiskLevel] = useState('');
  const [plan, setPlan] = useState('');
  const [region, setRegion] = useState('');
  const [tenureMin, setTenureMin] = useState<string>('');
  const [tenureMax, setTenureMax] = useState<string>('');
  const [sortBy, setSortBy] = useState('churn_probability');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedId, setSelectedId] = useState<string | null>(inspectParam);
  const [viewName, setViewName] = useState('');

  const {
    savedViews,
    addSavedView,
    removeSavedView,
    customerPanelWidth,
    setCustomerPanelWidth,
  } = useWorkspaceStore();

  useEffect(() => {
    if (inspectParam) setSelectedId(inspectParam);
  }, [inspectParam]);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const listQuery = useQuery({
    queryKey: [
      'customers',
      page,
      pageSize,
      search,
      riskLevel,
      plan,
      region,
      tenureMin,
      tenureMax,
      sortBy,
      sortOrder,
    ],
    queryFn: () =>
      api.customers({
        page,
        page_size: pageSize,
        search: search || undefined,
        risk_level: riskLevel || undefined,
        plan: plan || undefined,
        region: region || undefined,
        tenure_min: tenureMin !== '' ? Number(tenureMin) : undefined,
        tenure_max: tenureMax !== '' ? Number(tenureMax) : undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ['customer-detail', selectedId],
    queryFn: () => api.customerDetail(selectedId!),
    enabled: Boolean(selectedId),
  });

  const startPanelResize = () => {
    const onMove = (e: MouseEvent) => {
      const nextWidth = window.innerWidth - e.clientX;
      setCustomerPanelWidth(nextWidth);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleSaveView = () => {
    const name = viewName.trim();
    if (!name) return;
    addSavedView({
      id: `view-${Date.now()}`,
      name,
      risk_level: riskLevel,
      plan,
      region,
      sort_by: sortBy,
      sort_order: sortOrder,
    });
    setViewName('');
  };

  return (
    <div className="flex gap-0 relative">
      <div className="flex-1 min-w-0 space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
              Subscriber Directory
            </p>
            <h1 className="mt-1 font-serif text-3xl font-medium">Customer Accounts</h1>
          </div>
          {listQuery.data && (
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              {listQuery.data.pagination.total.toLocaleString()} matching accounts
            </span>
          )}
        </header>

        {/* Saved Views Strip */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-ink-muted mr-1">
            <Bookmark className="w-3 h-3" /> Saved Views:
          </span>
          {savedViews.map((v) => (
            <div
              key={v.id}
              className="inline-flex items-center rounded-sm border border-border bg-surface"
            >
              <button
                type="button"
                onClick={() => {
                  setRiskLevel(v.risk_level);
                  setPlan(v.plan);
                  setRegion(v.region);
                  setSortBy(v.sort_by);
                  setSortOrder(v.sort_order);
                  setPage(1);
                }}
                className="px-2.5 py-1 hover:bg-surface-alt/60 text-ink"
              >
                {v.name}
              </button>
              <button
                type="button"
                onClick={() => removeSavedView(v.id)}
                aria-label={`Remove saved view ${v.name}`}
                className="px-1.5 py-1 border-l border-border text-ink-muted hover:text-ink"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          {!compact && (
            <div className="flex items-center gap-1 ml-auto">
              <input
                type="text"
                value={viewName}
                onChange={(e) => setViewName(e.target.value)}
                placeholder="Save current filters..."
                className="px-2.5 py-1 text-xs rounded-sm border border-border bg-surface text-ink w-40 focus:outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={handleSaveView}
                className="px-2.5 py-1 text-xs rounded-sm border border-border bg-surface-alt hover:border-accent"
              >
                Save
              </button>
            </div>
          )}
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 p-3.5 rounded-md border border-border bg-surface">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search ID, region, plan..."
              aria-label="Search customers"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-sm border border-border bg-canvas text-ink focus:outline-none focus:border-accent"
            />
          </div>

          <select
            value={riskLevel}
            onChange={(e) => {
              setRiskLevel(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by risk level"
            className="px-2.5 py-1.5 text-xs rounded-sm border border-border bg-canvas text-ink"
          >
            <option value="">All Risk Levels</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={plan}
            onChange={(e) => {
              setPlan(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by plan tier"
            className="px-2.5 py-1.5 text-xs rounded-sm border border-border bg-canvas text-ink"
          >
            <option value="">All Plans</option>
            <option value="basic">Basic</option>
            <option value="standard">Standard</option>
            <option value="pro">Pro</option>
            <option value="enterprise">Enterprise</option>
          </select>

          <select
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by region"
            className="px-2.5 py-1.5 text-xs rounded-sm border border-border bg-canvas text-ink"
          >
            <option value="">All Regions</option>
            <option value="North America">North America</option>
            <option value="Europe">Europe</option>
            <option value="APAC">APAC</option>
            <option value="LATAM">LATAM</option>
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              max={120}
              value={tenureMin}
              onChange={(e) => {
                setTenureMin(e.target.value);
                setPage(1);
              }}
              placeholder="Min"
              aria-label="Minimum tenure months"
              className="w-1/2 px-1.5 py-1.5 text-xs rounded-sm border border-border bg-canvas text-ink tabular-nums"
            />
            <input
              type="number"
              min={0}
              max={120}
              value={tenureMax}
              onChange={(e) => {
                setTenureMax(e.target.value);
                setPage(1);
              }}
              placeholder="Max"
              aria-label="Maximum tenure months"
              className="w-1/2 px-1.5 py-1.5 text-xs rounded-sm border border-border bg-canvas text-ink tabular-nums"
            />
          </div>
        </div>

        {/* Table */}
        <div className="rounded-md border border-border bg-surface overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-surface-alt/40 text-xs">
            <span className="text-ink-muted">Click any row to open Customer 360</span>
            <div className="flex items-center gap-2">
              <label htmlFor="sort-by" className="text-ink-muted">
                Sort:
              </label>
              <select
                id="sort-by"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-2 py-1 text-xs rounded-sm border border-border bg-canvas text-ink"
              >
                <option value="churn_probability">Churn Probability</option>
                <option value="monthly_charges">Monthly Charges</option>
                <option value="tenure_months">Tenure (Months)</option>
                <option value="support_tickets_90d">Support Tickets</option>
                <option value="avg_weekly_usage_hours">Usage Hours</option>
              </select>
              <button
                type="button"
                onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
                className="px-2 py-1 font-mono text-[11px] rounded-sm border border-border bg-canvas uppercase"
              >
                {sortOrder}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 px-3 font-medium">ID</th>
                  <th className="py-2.5 px-3 font-medium">Subscriber</th>
                  <th className="py-2.5 px-3 font-medium">Plan · Contract</th>
                  <th className="py-2.5 px-3 font-medium">Region</th>
                  <th className="py-2.5 px-3 font-medium text-right">Tenure</th>
                  <th className="py-2.5 px-3 font-medium text-right">MRR</th>
                  <th className="py-2.5 px-3 font-medium text-right">Tickets</th>
                  <th className="py-2.5 px-3 font-medium text-right">Prob</th>
                  <th className="py-2.5 px-3 font-medium text-right">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {listQuery.isLoading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={9} className="p-3">
                        <Skeleton className="h-4 w-full" />
                      </td>
                    </tr>
                  ))
                ) : (
                  listQuery.data?.items.map((row) => {
                    const isSelected = selectedId === row.customer_id;
                    return (
                      <tr
                        key={row.customer_id}
                        onClick={() => {
                          setSelectedId(row.customer_id);
                          setSearchParams({ inspect: row.customer_id });
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-accent-soft' : 'hover:bg-surface-alt/50'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono tabular-nums font-medium">
                          {row.customer_id}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-ink">{row.full_name}</div>
                          <div className="text-[11px] font-mono text-ink-muted">{row.email}</div>
                        </td>
                        <td className="py-2.5 px-3 capitalize text-ink-muted">
                          {row.plan_tier} · {row.contract_type}
                        </td>
                        <td className="py-2.5 px-3 text-ink-muted">{row.region}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {row.tenure_months}m
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          ${row.monthly_charges.toFixed(0)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {row.support_tickets_90d}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                          {(row.churn_probability * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <RiskBadge level={row.risk_level} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {listQuery.data && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border text-xs">
              <span className="font-mono text-ink-muted tabular-nums">
                Page {listQuery.data.pagination.page} of{' '}
                {listQuery.data.pagination.total_pages.toLocaleString()}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm border border-border bg-canvas disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={page >= listQuery.data.pagination.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm border border-border bg-canvas disabled:opacity-40"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Customer 360 Resizable Side Panel */}
      {selectedId && (
        <aside
          aria-label="Customer 360 profile"
          style={{ width: customerPanelWidth }}
          className="fixed inset-y-0 right-0 z-30 lg:static lg:z-auto ml-0 lg:ml-5 shrink-0 border-l border-border bg-surface overflow-y-auto p-5 space-y-5"
        >
          {/* Resize handle on desktop */}
          <div
            onMouseDown={startPanelResize}
            className="hidden lg:block fixed top-11 bottom-0 w-1.5 cursor-col-resize hover:bg-accent/40"
            style={{ right: customerPanelWidth - 3 }}
            title="Drag to resize Customer 360 panel"
          />

          <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-accent">
                Customer 360
              </div>
              <h2 className="font-serif text-xl font-medium">{selectedId}</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setSearchParams({});
              }}
              aria-label="Close Customer 360 panel"
              className="p-1 rounded-sm border border-border text-ink-muted hover:text-ink"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {detailQuery.isLoading || !detailQuery.data ? (
            <div className="space-y-4">
              <Skeleton className="h-32" />
              <Skeleton className="h-24" />
              <Skeleton className="h-32" />
            </div>
          ) : (
            <div className="space-y-5">
              <RiskGauge
                probability={detailQuery.data.churn_probability}
                riskLevel={detailQuery.data.risk_level}
                title="Subscriber Risk Score"
                subtitle={`Model ${detailQuery.data.model_version}`}
              />

              {detailQuery.data.pii_masked && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-sm border border-border bg-surface-alt/60 text-[11px] text-ink-muted">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-accent" />
                  <span>PII masked for your role. Admin privileges required for unmasked contact fields.</span>
                </div>
              )}

              {/* Account Metadata */}
              <div className="grid grid-cols-2 gap-3 text-xs border-y border-border py-4">
                <div>
                  <div className="text-ink-muted">Name</div>
                  <div className="font-medium mt-0.5">{detailQuery.data.full_name}</div>
                </div>
                <div>
                  <div className="text-ink-muted">Email</div>
                  <div className="font-mono text-[11px] mt-0.5 truncate">{detailQuery.data.email}</div>
                </div>
                <div>
                  <div className="text-ink-muted">Contract</div>
                  <div className="capitalize mt-0.5">{detailQuery.data.contract_type}</div>
                </div>
                <div>
                  <div className="text-ink-muted">Payment</div>
                  <div className="capitalize mt-0.5">
                    {detailQuery.data.payment_method.replace('_', ' ')} ({detailQuery.data.auto_pay ? 'Auto' : 'Manual'})
                  </div>
                </div>
                <div>
                  <div className="text-ink-muted">Tenure / Total Spend</div>
                  <div className="font-mono tabular-nums mt-0.5">
                    {detailQuery.data.tenure_months}m · ${detailQuery.data.total_charges.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-ink-muted">Usage / Tickets (90d)</div>
                  <div className="font-mono tabular-nums mt-0.5">
                    {detailQuery.data.avg_weekly_usage_hours}h/wk · {detailQuery.data.support_tickets_90d} tix
                  </div>
                </div>
              </div>

              {/* Top Contributing Factors */}
              <div>
                <h3 className="font-serif text-base font-medium mb-2.5">Top Contributing Factors</h3>
                <div className="space-y-2.5">
                  {detailQuery.data.top_factors.map((f) => {
                    const widthPct = Math.min(100, Math.round((f.impact / 2.0) * 100));
                    const isRisk = f.direction === 'increases_risk';
                    return (
                      <div key={f.factor} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="font-medium text-ink">{f.label}</span>
                          <span className="font-mono text-[11px] text-ink-muted">{f.value}</span>
                        </div>
                        <div className="h-1.5 w-full bg-surface-alt rounded-sm overflow-hidden">
                          <div
                            className="h-full"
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

              {/* Recent Behavioral Events */}
              {detailQuery.data.recent_events.length > 0 && (
                <div>
                  <h3 className="font-serif text-base font-medium mb-2">Recent Activity</h3>
                  <ul className="space-y-2 text-xs">
                    {detailQuery.data.recent_events.map((ev, i) => (
                      <li key={i} className="border-l-2 border-border pl-3 py-0.5">
                        <div className="text-ink">{ev.summary}</div>
                        <div className="font-mono text-[10px] text-ink-muted">
                          {new Date(ev.timestamp).toLocaleString()}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
