import type {
  CustomerDetail,
  CustomerListResponse,
  DriversResponse,
  ModelMetricsResponse,
  OverviewMetrics,
  PredictResponse,
  RiskLevel,
  User,
} from './schemas';

export const MOCK_USERS: Record<string, User> = {
  'admin@churnscope.io': {
    id: 'mock-admin-1',
    email: 'admin@churnscope.io',
    full_name: 'Elena Rostova',
    role: 'admin',
  },
  'analyst@churnscope.io': {
    id: 'mock-analyst-1',
    email: 'analyst@churnscope.io',
    full_name: 'Marcus Vance',
    role: 'analyst',
  },
  'viewer@churnscope.io': {
    id: 'mock-viewer-1',
    email: 'viewer@churnscope.io',
    full_name: 'Priya Nair',
    role: 'viewer',
  },
};

const BASE_CUSTOMERS: CustomerDetail[] = [
  {
    customer_id: 'CUST-000104',
    full_name: 'Jordan Mercer',
    email: 'jordan.mercer@example.com',
    phone: '+1-415-555-0191',
    region: 'North America',
    plan_tier: 'pro',
    contract_type: 'month-to-month',
    payment_method: 'electronic_check',
    auto_pay: false,
    tenure_months: 3,
    monthly_charges: 112.4,
    total_charges: 337.2,
    support_tickets_90d: 5,
    avg_weekly_usage_hours: 2.3,
    usage_trend_pct: -34,
    days_since_last_login: 15,
    churn_probability: 0.892,
    risk_level: 'critical',
    pii_masked: false,
    last_scored_at: '2026-11-25T14:20:00Z',
    model_version: 'v2.4.0-gbt',
    top_factors: [
      { factor: 'support_tickets_90d', label: 'Support tickets (90d)', impact: 1.68, direction: 'increases_risk', value: '5 tickets' },
      { factor: 'contract_type', label: 'Month-to-month contract', impact: 1.18, direction: 'increases_risk', value: 'month-to-month' },
      { factor: 'avg_weekly_usage_hours', label: 'Weekly product usage', impact: 0.92, direction: 'increases_risk', value: '2.3 hrs/wk' },
      { factor: 'tenure_months', label: 'Account tenure', impact: 0.54, direction: 'increases_risk', value: '3 mo' },
    ],
    recent_events: [
      { timestamp: '2026-11-25T12:15:00Z', event_type: 'risk_scored', summary: 'Batch score updated to 89% (critical)', severity: 'alert' },
      { timestamp: '2026-11-23T09:10:00Z', event_type: 'support_activity', summary: 'Opened priority billing escalation ticket', severity: 'warning' },
    ],
  },
  {
    customer_id: 'CUST-000219',
    full_name: 'Claire Moreau',
    email: 'claire.moreau@example.com',
    phone: '+1-212-555-0144',
    region: 'Europe',
    plan_tier: 'enterprise',
    contract_type: 'two-year',
    payment_method: 'bank_transfer',
    auto_pay: true,
    tenure_months: 46,
    monthly_charges: 224.0,
    total_charges: 10304.0,
    support_tickets_90d: 0,
    avg_weekly_usage_hours: 26.8,
    usage_trend_pct: 14,
    days_since_last_login: 1,
    churn_probability: 0.081,
    risk_level: 'low',
    pii_masked: false,
    last_scored_at: '2026-11-25T14:20:00Z',
    model_version: 'v2.4.0-gbt',
    top_factors: [
      { factor: 'avg_weekly_usage_hours', label: 'Weekly product usage', impact: 1.41, direction: 'reduces_risk', value: '26.8 hrs/wk' },
      { factor: 'contract_type', label: 'Two-year contract', impact: 1.15, direction: 'reduces_risk', value: 'two-year' },
      { factor: 'tenure_months', label: 'Account tenure', impact: 1.01, direction: 'reduces_risk', value: '46 mo' },
    ],
    recent_events: [
      { timestamp: '2026-11-25T11:40:00Z', event_type: 'session_active', summary: 'Recorded 26.8 weekly active hours (+14%)', severity: 'info' },
    ],
  },
  {
    customer_id: 'CUST-000387',
    full_name: 'Rohan Sinha',
    email: 'rohan.sinha@example.com',
    phone: '+1-650-555-0178',
    region: 'APAC',
    plan_tier: 'standard',
    contract_type: 'one-year',
    payment_method: 'credit_card',
    auto_pay: true,
    tenure_months: 15,
    monthly_charges: 64.5,
    total_charges: 967.5,
    support_tickets_90d: 2,
    avg_weekly_usage_hours: 9.8,
    usage_trend_pct: -8,
    days_since_last_login: 4,
    churn_probability: 0.425,
    risk_level: 'medium',
    pii_masked: false,
    last_scored_at: '2026-11-25T14:20:00Z',
    model_version: 'v2.4.0-gbt',
    top_factors: [
      { factor: 'support_tickets_90d', label: 'Support tickets (90d)', impact: 0.42, direction: 'increases_risk', value: '2 tickets' },
      { factor: 'contract_type', label: 'One-year contract', impact: 0.32, direction: 'reduces_risk', value: 'one-year' },
    ],
    recent_events: [],
  },
  {
    customer_id: 'CUST-000492',
    full_name: 'Camille Brooks',
    email: 'camille.brooks@example.com',
    phone: '+1-312-555-0112',
    region: 'LATAM',
    plan_tier: 'basic',
    contract_type: 'month-to-month',
    payment_method: 'electronic_check',
    auto_pay: false,
    tenure_months: 6,
    monthly_charges: 34.9,
    total_charges: 209.4,
    support_tickets_90d: 3,
    avg_weekly_usage_hours: 4.1,
    usage_trend_pct: -21,
    days_since_last_login: 10,
    churn_probability: 0.715,
    risk_level: 'high',
    pii_masked: false,
    last_scored_at: '2026-11-25T14:20:00Z',
    model_version: 'v2.4.0-gbt',
    top_factors: [
      { factor: 'contract_type', label: 'Month-to-month contract', impact: 1.18, direction: 'increases_risk', value: 'month-to-month' },
      { factor: 'support_tickets_90d', label: 'Support tickets (90d)', impact: 0.84, direction: 'increases_risk', value: '3 tickets' },
    ],
    recent_events: [],
  },
];

export const MOCK_OVERVIEW: OverviewMetrics = {
  total_customers: 50000,
  churn_rate: 24.8,
  at_risk_customers: 11420,
  revenue_at_risk: 842610.5,
  model_auc: 0.8845,
  model_version: 'v2.4.0-gbt',
  newly_flagged_7d: 412,
  trend_12m: [
    { month: '2025-12', churn_rate: 26.2, at_risk_count: 12060, revenue_at_risk: 890100 },
    { month: '2026-01', churn_rate: 25.9, at_risk_count: 11920, revenue_at_risk: 879400 },
    { month: '2026-02', churn_rate: 25.4, at_risk_count: 11690, revenue_at_risk: 862200 },
    { month: '2026-03', churn_rate: 26.0, at_risk_count: 11970, revenue_at_risk: 882800 },
    { month: '2026-04', churn_rate: 25.5, at_risk_count: 11740, revenue_at_risk: 866000 },
    { month: '2026-05', churn_rate: 25.1, at_risk_count: 11550, revenue_at_risk: 852100 },
    { month: '2026-06', churn_rate: 25.3, at_risk_count: 11650, revenue_at_risk: 859200 },
    { month: '2026-07', churn_rate: 24.9, at_risk_count: 11460, revenue_at_risk: 845900 },
    { month: '2026-08', churn_rate: 24.5, at_risk_count: 11280, revenue_at_risk: 832400 },
    { month: '2026-09', churn_rate: 24.9, at_risk_count: 11460, revenue_at_risk: 845900 },
    { month: '2026-10', churn_rate: 24.6, at_risk_count: 11320, revenue_at_risk: 835800 },
    { month: '2026-11', churn_rate: 24.8, at_risk_count: 11420, revenue_at_risk: 842610.5 },
  ],
  risk_distribution: [
    { risk_level: 'low', count: 24800, percentage: 49.6, monthly_revenue: 1842000 },
    { risk_level: 'medium', count: 13780, percentage: 27.56, monthly_revenue: 984200 },
    { risk_level: 'high', count: 7210, percentage: 14.42, monthly_revenue: 521400 },
    { risk_level: 'critical', count: 4210, percentage: 8.42, monthly_revenue: 321210.5 },
  ],
  newly_flagged_ticker: BASE_CUSTOMERS.filter((c) => c.risk_level === 'high' || c.risk_level === 'critical').map((c) => ({
    customer_id: c.customer_id,
    full_name: c.full_name,
    plan_tier: c.plan_tier,
    region: c.region,
    churn_probability: c.churn_probability,
    risk_level: c.risk_level,
    primary_driver: c.top_factors[0]?.label ?? 'Elevated churn risk',
    flagged_at: c.last_scored_at,
  })),
};

export const MOCK_DRIVERS: DriversResponse = {
  model_version: 'v2.4.0-gbt',
  feature_importance: [
    { feature: 'contract_type', label: 'Contract Type', importance: 0.248, direction_hint: 'risk' },
    { feature: 'tenure_months', label: 'Account Tenure (Months)', importance: 0.194, direction_hint: 'retention' },
    { feature: 'support_tickets_90d', label: 'Support Tickets (90d)', importance: 0.168, direction_hint: 'risk' },
    { feature: 'avg_weekly_usage_hours', label: 'Weekly Product Usage (hrs)', importance: 0.142, direction_hint: 'retention' },
    { feature: 'monthly_charges', label: 'Monthly Charges ($)', importance: 0.089, direction_hint: 'risk' },
    { feature: 'usage_trend_pct', label: '30-Day Usage Trend (%)', importance: 0.064, direction_hint: 'retention' },
    { feature: 'payment_method', label: 'Payment Method', importance: 0.043, direction_hint: 'mixed' },
    { feature: 'days_since_last_login', label: 'Days Since Last Login', importance: 0.031, direction_hint: 'risk' },
    { feature: 'plan_tier', label: 'Subscription Plan Tier', importance: 0.021, direction_hint: 'mixed' },
  ],
  segment_comparison: [
    { segment_group: 'Contract Type', segment_value: 'month-to-month', customer_count: 27000, avg_churn_probability: 0.49, high_risk_share: 41.2, avg_monthly_charges: 74.1 },
    { segment_group: 'Contract Type', segment_value: 'one-year', customer_count: 12000, avg_churn_probability: 0.21, high_risk_share: 11.4, avg_monthly_charges: 82.4 },
    { segment_group: 'Contract Type', segment_value: 'two-year', customer_count: 11000, avg_churn_probability: 0.09, high_risk_share: 3.1, avg_monthly_charges: 98.5 },
    { segment_group: 'Plan Tier', segment_value: 'basic', customer_count: 14000, avg_churn_probability: 0.43, high_risk_share: 32.8, avg_monthly_charges: 29.4 },
    { segment_group: 'Plan Tier', segment_value: 'standard', customer_count: 18000, avg_churn_probability: 0.34, high_risk_share: 22.1, avg_monthly_charges: 59.8 },
    { segment_group: 'Plan Tier', segment_value: 'pro', customer_count: 12500, avg_churn_probability: 0.29, high_risk_share: 17.5, avg_monthly_charges: 104.2 },
    { segment_group: 'Plan Tier', segment_value: 'enterprise', customer_count: 5500, avg_churn_probability: 0.16, high_risk_share: 7.4, avg_monthly_charges: 215.6 },
    { segment_group: 'Region', segment_value: 'North America', customer_count: 21000, avg_churn_probability: 0.33, high_risk_share: 22.0, avg_monthly_charges: 79.4 },
    { segment_group: 'Region', segment_value: 'Europe', customer_count: 13500, avg_churn_probability: 0.31, high_risk_share: 19.8, avg_monthly_charges: 77.2 },
    { segment_group: 'Region', segment_value: 'APAC', customer_count: 10000, avg_churn_probability: 0.35, high_risk_share: 24.1, avg_monthly_charges: 72.1 },
    { segment_group: 'Region', segment_value: 'LATAM', customer_count: 5500, avg_churn_probability: 0.38, high_risk_share: 27.3, avg_monthly_charges: 64.9 },
  ],
};

export const MOCK_MODEL_METRICS: ModelMetricsResponse = {
  current: {
    version: 'v2.4.0-gbt',
    algorithm: 'Spark MLlib GBTClassifier',
    trained_at: '2026-11-23T08:00:00Z',
    training_rows: 50000,
    auc_roc: 0.8845,
    precision: 0.8065,
    recall: 0.761,
    f1_score: 0.7831,
    confusion_matrix: { tp: 2322, fp: 557, tn: 6391, fn: 730 },
    is_active: true,
  },
  history: [
    {
      version: 'v2.4.0-gbt',
      algorithm: 'Spark MLlib GBTClassifier',
      trained_at: '2026-11-23T08:00:00Z',
      training_rows: 50000,
      auc_roc: 0.8845,
      precision: 0.8065,
      recall: 0.761,
      f1_score: 0.7831,
      confusion_matrix: { tp: 2322, fp: 557, tn: 6391, fn: 730 },
      is_active: true,
    },
    {
      version: 'v2.3.0-gbt',
      algorithm: 'Spark MLlib GBTClassifier',
      trained_at: '2026-11-07T08:00:00Z',
      training_rows: 45000,
      auc_roc: 0.8618,
      precision: 0.779,
      recall: 0.734,
      f1_score: 0.7558,
      confusion_matrix: { tp: 2240, fp: 635, tn: 6313, fn: 812 },
      is_active: false,
    },
    {
      version: 'v2.1.0-rf',
      algorithm: 'Spark MLlib RandomForestClassifier',
      trained_at: '2026-10-14T08:00:00Z',
      training_rows: 40000,
      auc_roc: 0.8312,
      precision: 0.742,
      recall: 0.6915,
      f1_score: 0.7159,
      confusion_matrix: { tp: 2110, fp: 734, tn: 6214, fn: 942 },
      is_active: false,
    },
  ],
};

export function getMockCustomers(params: {
  page?: number;
  page_size?: number;
  risk_level?: string;
  plan?: string;
  region?: string;
  search?: string;
}, role: string): CustomerListResponse {
  let rows = BASE_CUSTOMERS.map((c) => ({
    ...c,
    full_name: role === 'admin' ? c.full_name : `${c.full_name[0]}***`,
    email: role === 'admin' ? c.email : `${c.email[0]}***@example.com`,
    phone: role === 'admin' ? c.phone : '+1-***-***-0191',
    pii_masked: role !== 'admin',
  }));
  if (params.risk_level) rows = rows.filter((r) => r.risk_level === params.risk_level);
  if (params.plan) rows = rows.filter((r) => r.plan_tier === params.plan);
  if (params.region) rows = rows.filter((r) => r.region === params.region);
  if (params.search) {
    const q = params.search.toLowerCase();
    rows = rows.filter((r) => r.customer_id.toLowerCase().includes(q) || r.region.toLowerCase().includes(q));
  }
  return {
    items: rows,
    pagination: { page: 1, page_size: params.page_size ?? 25, total: rows.length, total_pages: 1 },
  };
}

export function getMockCustomerDetail(id: string, role: string): CustomerDetail {
  const found = BASE_CUSTOMERS.find((c) => c.customer_id === id) ?? BASE_CUSTOMERS[0];
  return {
    ...found,
    full_name: role === 'admin' ? found.full_name : `${found.full_name[0]}***`,
    email: role === 'admin' ? found.email : `${found.email[0]}***@example.com`,
    phone: role === 'admin' ? found.phone : '+1-***-***-0191',
    pii_masked: role !== 'admin',
  };
}

export function mockPredict(input: Record<string, unknown>): PredictResponse {
  let logit = -0.75;
  if (input.contract_type === 'month-to-month') logit += 1.18;
  if (input.contract_type === 'two-year') logit -= 1.15;
  logit += Number(input.tenure_months ?? 12) * -0.036;
  logit += Number(input.support_tickets_90d ?? 1) * 0.42;
  logit += Number(input.avg_weekly_usage_hours ?? 10) * -0.095;
  logit += Number(input.monthly_charges ?? 70) * 0.011;
  const prob = Math.min(0.99, Math.max(0.01, 1 / (1 + Math.exp(-logit))));
  const risk: RiskLevel = prob >= 0.78 ? 'critical' : prob >= 0.55 ? 'high' : prob >= 0.3 ? 'medium' : 'low';
  return {
    customer_id: (input.customer_id as string | undefined) ?? null,
    churn_probability: Number(prob.toFixed(4)),
    risk_level: risk,
    model_version: 'v2.4.0-gbt',
    top_factors: BASE_CUSTOMERS[0].top_factors,
    predicted_at: new Date().toISOString(),
  };
}
