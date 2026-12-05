import { ensureMocks } from './mocks-client';
import type { Quote } from '@rf/mocks';

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? '';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Backend `error.code` (e.g. "slot_unavailable"), when the body carries one. */
    readonly code?: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  await ensureMocks();
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'content-type': 'application/json' },
    credentials: 'include', // account session cookie (API is cross-origin in dev)
    ...init,
  });
  if (!res.ok) {
    const code = await res
      .json()
      .then((b: { error?: { code?: string } }) => b.error?.code)
      .catch(() => undefined);
    throw new ApiError(`${init?.method ?? 'GET'} ${path} → ${res.status}`, res.status, code);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export type DeliveryType = 'standard' | 'midnight';
export type ShiftCode = 'MORNING' | 'EVENING';

export interface DeliveryArea {
  slug: string;
  name_it: string;
  name_en: string;
  /** Empty until the client supplies them; then the recipient CAP must be one of these. */
  postcodes: string[];
}
export interface ShiftAvailability {
  code: ShiftCode;
  start: string; // HH:MM Europe/Rome
  end: string;
  fee_cents: number;
  available: boolean;
  /** Capacity reached (vs. closed by cut-off / blocked date). */
  full: boolean;
  order_by: string;
}
/** What can be booked on a Rome date. Midnight = 00:00 at the START of `date`. */
export interface Availability {
  date: string;
  blocked: boolean;
  shifts: ShiftAvailability[];
  midnight: {
    fee_cents: number;
    at: string;
    /** The evening before: "night between night_of and date". */
    night_of: string;
    available: boolean;
    full: boolean;
    order_by: string;
  };
}
export interface CheckoutResult extends Quote {
  order_number: string;
  token: string;
  client_secret: string;
}
export interface Account {
  id: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  country: string | null;
  locale: string;
}
export interface AccountOrder {
  number: string;
  status: string;
  created_at: string;
  delivery_slot: string | null;
  total_cents: number;
  currency: string;
  items: { name: string; tier: string }[];
}
export interface TrackResult {
  order_number: string;
  status: string;
  timeline: { status: string; done: boolean }[];
  bouquet_photo: string | null;
  delivery_slot: string;
  total_cents: number;
  items: { name: string; tier: string }[];
}

export interface QuoteBody {
  items: { variant_id: string; quantity: number; addons?: string[] }[];
  delivery_type?: DeliveryType;
  delivery_shift?: ShiftCode;
}

export const api = {
  areas: () => request<{ items: DeliveryArea[] }>('/v1/delivery/areas').then((r) => r.items),
  availability: (date: string) => request<Availability>(`/v1/delivery/availability?date=${date}`),
  quote: (body: QuoteBody) =>
    request<Quote>('/v1/cart/quote', { method: 'POST', body: JSON.stringify(body) }),
  checkout: (
    body: QuoteBody & {
      area: string;
      delivery_date: string;
      sender: { name: string; email: string; locale: 'it' | 'en' };
      recipient: {
        name: string;
        address_line: string;
        cap: string;
        city: string;
        address_type: string;
        phone?: string;
        notes?: string;
      };
      card_message?: string;
    },
  ) => request<CheckoutResult>('/v1/checkout', { method: 'POST', body: JSON.stringify(body) }),
  accountMe: () => request<Account>('/v1/account/me'),
  accountLogin: (email: string, password: string) =>
    request<Account>('/v1/account/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  accountRegister: (body: { name: string; email: string; password: string; locale: 'it' | 'en' }) =>
    request<Account>('/v1/account/register', { method: 'POST', body: JSON.stringify(body) }),
  accountForgot: (email: string) =>
    request<{ ok: boolean }>('/v1/account/forgot', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  accountReset: (token: string, password: string) =>
    request<void>('/v1/account/reset', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    }),
  accountLogout: () => request<void>('/v1/account/logout', { method: 'POST' }),
  accountOrders: () => request<{ items: AccountOrder[] }>('/v1/account/orders'),
  accountOrder: (number: string) =>
    request<TrackResult>(`/v1/account/orders/${encodeURIComponent(number)}`),
  track: (token: string) => request<TrackResult>(`/v1/orders/track/${encodeURIComponent(token)}`),
  payGet: (token: string) => request<PaySummary>(`/v1/pay/${encodeURIComponent(token)}`),
  payIntent: (token: string) =>
    request<{ client_secret: string; order_number: string }>(
      `/v1/pay/${encodeURIComponent(token)}/intent`,
      { method: 'POST' },
    ),
  verify: (order_number: string, email: string) =>
    request<VerifyResult>('/v1/verify', {
      method: 'POST',
      body: JSON.stringify({ order_number, email }),
    }),
};

export interface PaySummary {
  order_number: string;
  items: { title: string; price_cents: number }[];
  recipient: string;
  delivery_slot: string;
  card_message: string;
  amount_cents: number;
  currency: string;
  /** Backend-computed FX estimate in the customer's currency (frontend never computes amounts). */
  local_estimate?: { currency: string; amount_cents: number };
  status: 'sent' | 'viewed' | 'paid' | 'expired' | 'cancelled';
  expires_at: string;
}
export interface VerifyResult {
  genuine: boolean;
  order_number?: string;
  amount_cents?: number;
  status?: string;
}
