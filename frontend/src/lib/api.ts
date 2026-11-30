import { z } from 'zod';
import {
  AuthResponseSchema,
  CustomerDetailSchema,
  CustomerListResponseSchema,
  DriversResponseSchema,
  ModelMetricsResponseSchema,
  OverviewMetricsSchema,
  PredictResponseSchema,
  UserSchema,
  type CustomerDetail,
  type CustomerListResponse,
  type DriversResponse,
  type ModelMetricsResponse,
  type OverviewMetrics,
  type PredictResponse,
  type User,
} from './schemas';
import {
  MOCK_DRIVERS,
  MOCK_MODEL_METRICS,
  MOCK_OVERVIEW,
  MOCK_USERS,
  getMockCustomerDetail,
  getMockCustomers,
  mockPredict,
} from './mockData';
import { useAuthStore } from '../store/authStore';
import { useWorkspaceStore } from '../store/workspaceStore';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function attemptRefresh(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) return false;
      const raw = await res.json();
      const parsed = AuthResponseSchema.safeParse(raw);
      if (parsed.success) {
        useAuthStore.getState().setUser(parsed.data.user);
      }
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function requestWithValidation<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
  attempt = 0,
  didRefresh = false,
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  // 401: try one silent refresh rotation (except on auth/login or auth/refresh)
  if (
    res.status === 401 &&
    !didRefresh &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/refresh')
  ) {
    const ok = await attemptRefresh();
    if (ok) {
      return requestWithValidation(path, schema, init, attempt, true);
    }
    useAuthStore.getState().setUser(null);
    throw new ApiClientError(401, 'UNAUTHORIZED', 'Session expired. Please sign in again.');
  }

  // 429: exponential backoff retry up to 2 attempts
  if (res.status === 429) {
    const retryAfterSec = Number(res.headers.get('Retry-After') || '2');
    useWorkspaceStore
      .getState()
      .setNotice('rate-limit', `Request throttled (429). Retrying with backoff...`);
    if (attempt < 2 && !path.startsWith('/auth/login')) {
      const delayMs = Math.min(4000, Math.max(400, retryAfterSec * 250 * Math.pow(2, attempt)));
      await sleep(delayMs);
      return requestWithValidation(path, schema, init, attempt + 1, didRefresh);
    }
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    const errObj =
      body && typeof body === 'object' && 'error' in body
        ? (body as { error: { code?: string; message?: string } }).error
        : null;
    const code = errObj?.code ?? `HTTP_${res.status}`;
    const message = errObj?.message ?? `Request failed (${res.status})`;

    if (res.status === 403) {
      useWorkspaceStore.getState().setNotice('forbidden', message);
    }
    throw new ApiClientError(res.status, code, message);
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiClientError(500, 'SCHEMA_MISMATCH', 'Unexpected API response shape.');
  }
  return parsed.data;
}

export interface CustomerQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  risk_level?: string;
  plan?: string;
  region?: string;
  contract_type?: string;
  tenure_min?: number;
  tenure_max?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface PredictInput {
  customer_id?: string | null;
  tenure_months: number;
  monthly_charges: number;
  total_charges?: number;
  contract_type: 'month-to-month' | 'one-year' | 'two-year';
  payment_method: 'credit_card' | 'bank_transfer' | 'electronic_check' | 'mailed_check';
  plan_tier: 'basic' | 'standard' | 'pro' | 'enterprise';
  region: 'North America' | 'Europe' | 'APAC' | 'LATAM';
  support_tickets_90d: number;
  avg_weekly_usage_hours: number;
  usage_trend_pct: number;
  days_since_last_login: number;
  auto_pay: boolean;
}

export const api = {
  async login(email: string, password: string): Promise<User> {
    if (USE_MOCK) {
      const mockUser = MOCK_USERS[email.toLowerCase()];
      if (!mockUser) throw new ApiClientError(401, 'UNAUTHORIZED', 'Invalid credentials');
      return mockUser;
    }
    const resp = await requestWithValidation('/auth/login', AuthResponseSchema, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    return resp.user;
  },

  async logout(): Promise<void> {
    if (USE_MOCK) return;
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  },

  async me(): Promise<User> {
    if (USE_MOCK) {
      const u = useAuthStore.getState().user;
      if (!u) throw new ApiClientError(401, 'UNAUTHORIZED', 'Not authenticated');
      return u;
    }
    return requestWithValidation('/auth/me', UserSchema);
  },

  async overview(): Promise<OverviewMetrics> {
    if (USE_MOCK) return MOCK_OVERVIEW;
    return requestWithValidation('/metrics/overview', OverviewMetricsSchema);
  },

  async customers(params: CustomerQueryParams): Promise<CustomerListResponse> {
    if (USE_MOCK) {
      const role = useAuthStore.getState().user?.role ?? 'viewer';
      return getMockCustomers(params, role);
    }
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== '' && val !== null) {
        qs.set(key, String(val));
      }
    });
    return requestWithValidation(`/customers?${qs.toString()}`, CustomerListResponseSchema);
  },

  async customerDetail(id: string): Promise<CustomerDetail> {
    if (USE_MOCK) {
      const role = useAuthStore.getState().user?.role ?? 'viewer';
      return getMockCustomerDetail(id, role);
    }
    return requestWithValidation(`/customers/${encodeURIComponent(id)}`, CustomerDetailSchema);
  },

  async predict(payload: PredictInput): Promise<PredictResponse> {
    if (USE_MOCK) {
      const role = useAuthStore.getState().user?.role;
      if (role === 'viewer') {
        useWorkspaceStore.getState().setNotice('forbidden', 'Viewers cannot run predictions');
        throw new ApiClientError(403, 'FORBIDDEN', 'Viewers cannot run predictions');
      }
      return mockPredict(payload as unknown as Record<string, unknown>);
    }
    return requestWithValidation('/predict', PredictResponseSchema, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async drivers(): Promise<DriversResponse> {
    if (USE_MOCK) return MOCK_DRIVERS;
    return requestWithValidation('/drivers', DriversResponseSchema);
  },

  async modelMetrics(): Promise<ModelMetricsResponse> {
    if (USE_MOCK) return MOCK_MODEL_METRICS;
    return requestWithValidation('/model/metrics', ModelMetricsResponseSchema);
  },

  streamUrl(speed: number, riskLevel?: string): string {
    const qs = new URLSearchParams({ speed: String(speed) });
    if (riskLevel && riskLevel !== 'all') qs.set('risk_level', riskLevel);
    return `${API_BASE_URL}/stream?${qs.toString()}`;
  },
};
