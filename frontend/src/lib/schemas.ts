import { z } from 'zod';

export const RoleSchema = z.enum(['admin', 'analyst', 'viewer']);
export type Role = z.infer<typeof RoleSchema>;

export const RiskLevelSchema = z.enum(['low', 'medium', 'high', 'critical']);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const UserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  full_name: z.string(),
  role: RoleSchema,
});
export type User = z.infer<typeof UserSchema>;

export const AuthResponseSchema = z.object({
  user: UserSchema,
  message: z.string(),
});

export const ContributingFactorSchema = z.object({
  factor: z.string(),
  label: z.string(),
  impact: z.number(),
  direction: z.enum(['increases_risk', 'reduces_risk']),
  value: z.string(),
});
export type ContributingFactor = z.infer<typeof ContributingFactorSchema>;

export const CustomerSummarySchema = z.object({
  customer_id: z.string(),
  full_name: z.string(),
  email: z.string(),
  phone: z.string(),
  region: z.enum(['North America', 'Europe', 'APAC', 'LATAM']),
  plan_tier: z.enum(['basic', 'standard', 'pro', 'enterprise']),
  contract_type: z.enum(['month-to-month', 'one-year', 'two-year']),
  tenure_months: z.number(),
  monthly_charges: z.number(),
  support_tickets_90d: z.number(),
  avg_weekly_usage_hours: z.number(),
  churn_probability: z.number(),
  risk_level: RiskLevelSchema,
  pii_masked: z.boolean(),
});
export type CustomerSummary = z.infer<typeof CustomerSummarySchema>;

export const CustomerEventSchema = z.object({
  timestamp: z.string(),
  event_type: z.string(),
  summary: z.string(),
  severity: z.enum(['info', 'warning', 'alert']),
});

export const CustomerDetailSchema = CustomerSummarySchema.extend({
  total_charges: z.number(),
  payment_method: z.enum(['credit_card', 'bank_transfer', 'electronic_check', 'mailed_check']),
  auto_pay: z.boolean(),
  usage_trend_pct: z.number(),
  days_since_last_login: z.number(),
  last_scored_at: z.string(),
  model_version: z.string(),
  top_factors: z.array(ContributingFactorSchema),
  recent_events: z.array(CustomerEventSchema),
});
export type CustomerDetail = z.infer<typeof CustomerDetailSchema>;

export const CustomerListResponseSchema = z.object({
  items: z.array(CustomerSummarySchema),
  pagination: z.object({
    page: z.number(),
    page_size: z.number(),
    total: z.number(),
    total_pages: z.number(),
  }),
});
export type CustomerListResponse = z.infer<typeof CustomerListResponseSchema>;

export const PredictResponseSchema = z.object({
  customer_id: z.string().nullable().optional(),
  churn_probability: z.number(),
  risk_level: RiskLevelSchema,
  model_version: z.string(),
  top_factors: z.array(ContributingFactorSchema),
  predicted_at: z.string(),
});
export type PredictResponse = z.infer<typeof PredictResponseSchema>;

export const OverviewMetricsSchema = z.object({
  total_customers: z.number(),
  churn_rate: z.number(),
  at_risk_customers: z.number(),
  revenue_at_risk: z.number(),
  model_auc: z.number(),
  model_version: z.string(),
  newly_flagged_7d: z.number(),
  trend_12m: z.array(
    z.object({
      month: z.string(),
      churn_rate: z.number(),
      at_risk_count: z.number(),
      revenue_at_risk: z.number(),
    }),
  ),
  risk_distribution: z.array(
    z.object({
      risk_level: RiskLevelSchema,
      count: z.number(),
      percentage: z.number(),
      monthly_revenue: z.number(),
    }),
  ),
  newly_flagged_ticker: z.array(
    z.object({
      customer_id: z.string(),
      full_name: z.string(),
      plan_tier: z.enum(['basic', 'standard', 'pro', 'enterprise']),
      region: z.enum(['North America', 'Europe', 'APAC', 'LATAM']),
      churn_probability: z.number(),
      risk_level: RiskLevelSchema,
      primary_driver: z.string(),
      flagged_at: z.string(),
    }),
  ),
});
export type OverviewMetrics = z.infer<typeof OverviewMetricsSchema>;

export const DriversResponseSchema = z.object({
  model_version: z.string(),
  feature_importance: z.array(
    z.object({
      feature: z.string(),
      label: z.string(),
      importance: z.number(),
      direction_hint: z.enum(['risk', 'retention', 'mixed']),
    }),
  ),
  segment_comparison: z.array(
    z.object({
      segment_group: z.string(),
      segment_value: z.string(),
      customer_count: z.number(),
      avg_churn_probability: z.number(),
      high_risk_share: z.number(),
      avg_monthly_charges: z.number(),
    }),
  ),
});
export type DriversResponse = z.infer<typeof DriversResponseSchema>;

export const ModelVersionSchema = z.object({
  version: z.string(),
  algorithm: z.string(),
  trained_at: z.string(),
  training_rows: z.number(),
  auc_roc: z.number(),
  precision: z.number(),
  recall: z.number(),
  f1_score: z.number(),
  confusion_matrix: z.object({
    tp: z.number(),
    fp: z.number(),
    tn: z.number(),
    fn: z.number(),
  }),
  is_active: z.boolean(),
});

export const ModelMetricsResponseSchema = z.object({
  current: ModelVersionSchema,
  history: z.array(ModelVersionSchema),
});
export type ModelMetricsResponse = z.infer<typeof ModelMetricsResponseSchema>;

export const StreamEventSchema = z.object({
  event_id: z.string(),
  customer_id: z.string(),
  customer_name: z.string(),
  region: z.string(),
  plan_tier: z.string(),
  event_type: z.string(),
  severity: z.enum(['info', 'warning', 'alert']),
  risk_level: RiskLevelSchema,
  churn_probability: z.number(),
  delta: z.number(),
  monthly_charges: z.number(),
  message: z.string(),
  timestamp: z.string(),
});
export type StreamEvent = z.infer<typeof StreamEventSchema>;
