import type { AdminOrder, AdminStatus, Payment, PaymentRequest, Tier, Variant } from '@rf/mocks';

const BASE = import.meta.env.VITE_API_BASE_URL ?? '';
// Mocks skip login, so never in a production build.
const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true' && import.meta.env.DEV;

const csrf = () => /(?:^|; )rf_csrf=([^;]*)/.exec(document.cookie)?.[1] ?? '';

const send = (url: string, init?: RequestInit) =>
  fetch(`${BASE}${url}`, {
    headers: {
      'content-type': 'application/json',
      // double-submit CSRF: backend checks cookie == header on mutations
      'x-csrf-token': csrf(),
    },
    credentials: 'include',
    ...init,
  });

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  let res = await send(`/v1/admin${path}`, init);
  if (res.status === 401 && !USE_MOCKS) {
    // Access token (15 min) expired → rotate once and retry, else back to login.
    const refreshed = await send('/v1/admin/auth/refresh', { method: 'POST' });
    if (refreshed.ok) res = await send(`/v1/admin${path}`, init);
    if (res.status === 401) {
      if (location.pathname !== '/login') location.assign('/login');
      throw new Error('unauthenticated');
    }
  }
  if (!res.ok) {
    // backend error envelope: { error: { code, message } } — surface it so the UI can say why
    const msg = ((await res.json().catch(() => null)) as { error?: { message?: string } } | null)
      ?.error?.message;
    throw new Error(
      msg ? `${msg} (${res.status})` : `${init?.method ?? 'GET'} ${path} → ${res.status}`,
    );
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export type Role = 'OWNER' | 'MANAGER' | 'FLORIST' | 'RIDER';
export const ROLES: Role[] = ['OWNER', 'MANAGER', 'FLORIST', 'RIDER'];
export interface StaffMe {
  id: number;
  email: string;
  name: string;
  role: Role;
}
export interface StaffMember extends StaffMe {
  is_active: boolean;
}

/** Who is signed in. Throws (→ login) when there is no valid session. */
export async function me(): Promise<StaffMe> {
  if (USE_MOCKS) return { id: 0, email: 'dev@romafiorita.com', name: 'Dev (mocks)', role: 'OWNER' };
  let res = await send('/v1/admin/auth/me');
  if (res.status === 401) {
    const refreshed = await send('/v1/admin/auth/refresh', { method: 'POST' });
    if (refreshed.ok) res = await send('/v1/admin/auth/me');
  }
  if (!res.ok) throw new Error('unauthenticated');
  return (await res.json()) as StaffMe;
}

export async function logout(): Promise<void> {
  if (USE_MOCKS) return;
  await send('/v1/admin/auth/logout', { method: 'POST' });
}

/** Real staff login (cookie auth). Mocks skip it. */
export async function login(email: string, password: string): Promise<void> {
  if (USE_MOCKS) return;
  const res = await send('/v1/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(res.status === 429 ? 'locked' : 'invalid');
}

/** `date` = delivery day (YYYY-MM-DD, Europe/Rome); orders can be for any future day. */
/** One ordered line: what the client bought. `image` is the product photo, when it has one. */
export interface OrderLine {
  name: string;
  tier: string | null;
  quantity: number;
  unit_price_cents: number;
  image: string | null;
  /** Chosen add-ons (price per unit). */
  addons: { code: string; name: string; price_cents: number }[];
}

export type DecoratedOrder = AdminOrder & {
  thumb: string;
  image: string;
  number?: string;
  date?: string;
  items?: OrderLine[];
  /** Recipient phone + rider notes (buzzer name, floor, apartment). */
  phone?: string;
  notes?: string;
};

/** Italian address line for the rider: "Via Appia 1, 00144 Roma". */
export function fullAddress(o: {
  recipient_address: string | null;
  recipient_cap: string | null;
  recipient_city?: string | null;
}): string {
  const place = [o.recipient_cap, o.recipient_city].filter(Boolean).join(' ');
  return [o.recipient_address, place].filter(Boolean).join(', ');
}

export type Shift = 'MORNING' | 'EVENING' | 'MIDNIGHT';
/** Schedule order within a day (as the client asked: Morning / Evening / Midnight). */
export const SHIFTS: Shift[] = ['MORNING', 'EVENING', 'MIDNIGHT'];
export const SHIFT_LABEL: Record<Shift, string> = {
  MORNING: 'Morning',
  EVENING: 'Evening',
  MIDNIGHT: 'Midnight',
};

const romeHHMM = (iso: string) =>
  new Date(iso).toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Rome',
  });

/** "Morning 09:00–13:00" / "Evening 16:00–20:00" / "Midnight 00:00" (legacy orders: their time). */
export function deliveryLabel(
  shift: string | null | undefined,
  start: string | null,
  end?: string | null,
): string {
  if (shift === 'MIDNIGHT') return 'Midnight 00:00';
  if ((shift === 'MORNING' || shift === 'EVENING') && start) {
    return `${SHIFT_LABEL[shift]} ${romeHHMM(start)}${end ? `–${romeHHMM(end)}` : ''}`;
  }
  return start ? romeHHMM(start) : '—';
}

export interface Dashboard {
  kpis: {
    revenue_today_cents: number;
    orders_today: number;
    on_time_pct: number;
    photos_to_send: number;
  };
  google: { clicks: number; delta_pct: number; orders_from_search: number };
  revenue_series: { day: number; revenue_cents: number }[];
  schedule: DecoratedOrder[];
  pending_photos: DecoratedOrder[];
}

export interface ProductRow {
  slug: string;
  name: string;
  image: string;
  variants: Variant[];
  occasion: string;
  flower_type: string;
  sold_this_week: number;
  stock: number;
  active: boolean;
  same_day: boolean;
  exact_time: boolean;
  seo_title: string;
  seo_description: string;
  price_range_cents: [number, number];
}

export interface BulkPricePreview {
  preview: { slug: string; name: string; old_cents: number; new_cents: number }[];
  applied: boolean;
}

/** Real backend product (AdminProductRead). The mock server already speaks ProductRow. */
interface ApiVariant {
  id: string;
  tier: Tier;
  price_cents: number;
  description_it: string | null;
  description_en: string | null;
  images: string[];
  is_active: boolean;
  is_default: boolean;
  same_day: boolean;
  exact_time: boolean;
  stock: number | null;
}
interface ApiProduct {
  slug: string;
  name_it: string;
  name_en: string;
  occasion: string | null;
  flower_type: string | null;
  images: string[];
  is_active: boolean;
  variants: ApiVariant[];
}

function toRow(p: ApiProduct): ProductRow {
  const variants: Variant[] = p.variants.map((v) => ({
    id: v.id,
    tier: v.tier,
    price_cents: v.price_cents,
    description_it: v.description_it ?? '',
    description_en: v.description_en ?? '',
    images: v.images,
    active: v.is_active,
    is_default: v.is_default,
    same_day: v.same_day,
    exact_time: v.exact_time,
  }));
  const prices = variants.filter((v) => v.active).map((v) => v.price_cents);
  return {
    slug: p.slug,
    name: p.name_en || p.name_it,
    image: p.images[0] ?? variants.find((v) => v.images[0])?.images[0] ?? '',
    variants,
    occasion: p.occasion ?? '',
    flower_type: p.flower_type ?? '',
    sold_this_week: 0, // ponytail: no sales stats endpoint yet
    stock: p.variants.reduce((n, v) => n + (v.stock ?? 0), 0),
    active: p.is_active,
    same_day: p.variants.some((v) => v.same_day),
    exact_time: p.variants.some((v) => v.exact_time),
    seo_title: '', // ponytail: backend has no SEO fields yet
    seo_description: '',
    price_range_cents: prices.length ? [Math.min(...prices), Math.max(...prices)] : [0, 0],
  };
}

/** ProductRow (form) → backend body. Works for create (full) and patch (partial). */
function toBody(b: Partial<ProductRow>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (b.name !== undefined) {
    out.name_it = b.name;
    out.name_en = b.name;
  }
  if (b.occasion !== undefined) out.occasion = b.occasion;
  if (b.flower_type !== undefined) out.flower_type = b.flower_type;
  if (b.active !== undefined) out.is_active = b.active;
  if (b.variants) {
    out.variants = b.variants.map((v) => ({
      tier: v.tier,
      price_cents: v.price_cents,
      description_it: v.description_it,
      description_en: v.description_en,
      images: v.images,
      is_default: v.is_default,
      is_active: v.active,
      same_day: b.same_day ?? v.same_day,
      exact_time: b.exact_time ?? v.exact_time,
    }));
    // Storefront cards use product-level images: take the first uploaded tier image.
    const first = b.variants.find((v) => v.images[0])?.images[0];
    if (first) out.images = [first];
  }
  return out;
}

const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || `product-${Date.now()}`;

/** Phone/camera photos are several MB; cap at 1600px WebP (~100-200 KB) before upload. */
async function shrinkImage(file: File, maxSide = 1600): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.82));
    return blob && blob.size < file.size
      ? new File([blob], file.name.replace(/\.\w+$/, '.webp'), { type: 'image/webp' })
      : file;
  } catch {
    return file; // can't decode in this browser → upload the original
  }
}

// --- Backend (live) order/payment shapes → the UI's mock-era shapes ----------------
const ORDER_STATUS: Record<string, AdminStatus> = {
  NEW: 'new',
  PENDING_PAYMENT: 'new',
  PAYMENT_REQUESTED: 'new',
  // Flow is New → Approved → Out for delivery → Delivered. The old photo states
  // (only present on older orders) read as Approved.
  ACCEPTED: 'approved',
  AWAITING_PHOTO: 'approved',
  PHOTO_SENT: 'approved',
  APPROVED: 'approved',
  OUT_FOR_DELIVERY: 'out-for-delivery',
  DELIVERED: 'delivered',
  DECLINED: 'declined',
  CANCELLED: 'declined',
  REFUNDED: 'refunded',
  PARTIALLY_REFUNDED: 'refunded',
};

interface ApiOrder {
  id: number;
  number: string;
  status: string;
  sender_name: string | null;
  sender_email: string | null;
  sender_country: string | null;
  recipient_name: string | null;
  recipient_address: string | null;
  recipient_cap: string | null;
  recipient_city?: string | null;
  recipient_phone?: string | null;
  recipient_notes?: string | null;
  delivery_type?: string;
  delivery_shift?: string | null;
  delivery_area?: string | null;
  delivery_date?: string | null;
  slot_start: string | null;
  slot_end?: string | null;
  total_cents: number;
  card_message: string | null;
  bouquet_photo: string | null;
  items: {
    name: string;
    tier: string | null;
    quantity?: number;
    unit_price_cents?: number;
    image?: string | null;
    addons?: { code: string; name: string; price_cents: number }[];
  }[];
}

/** `id` stays the numeric backend id (routes + transitions); `number` is the RF-… label. */
function toOrder(o: ApiOrder): DecoratedOrder {
  return {
    id: String(o.id),
    number: o.number,
    placed: '',
    sender: o.sender_name ?? '—',
    country: o.sender_country ?? '',
    email: o.sender_email ?? '',
    recipient: o.recipient_name ?? '—',
    area: o.delivery_area ?? o.recipient_cap ?? '',
    address: fullAddress(o),
    phone: o.recipient_phone ?? '',
    notes: o.recipient_notes ?? '',
    product: o.items[0]?.name ?? '—',
    tier: (o.items[0]?.tier ?? 'PREMIUM') as DecoratedOrder['tier'],
    imageKey: '',
    items: o.items.map((i) => ({
      name: i.name,
      tier: i.tier,
      quantity: i.quantity ?? 1,
      unit_price_cents: i.unit_price_cents ?? 0,
      image: i.image ?? null,
      addons: i.addons ?? [],
    })),
    date: o.delivery_date ?? undefined,
    slot: deliveryLabel(o.delivery_shift, o.slot_start, o.slot_end),
    shift: (o.delivery_shift ?? undefined) as Shift | undefined,
    rider: '',
    total_cents: o.total_cents,
    status: ORDER_STATUS[o.status] ?? 'new',
    card_message: o.card_message ?? '',
    bouquet_photo: o.bouquet_photo,
    thumb: o.items[0]?.image ?? '',
    image: o.items[0]?.image ?? '',
  };
}

interface ApiDashOrder {
  id: number;
  number: string;
  status: string;
  recipient_name: string | null;
  product: string | null;
  delivery_date: string | null;
  delivery_shift: string | null;
  delivery_area: string | null;
  slot_start: string | null;
  total_cents: number;
  bouquet_photo: string | null;
}

function toScheduleOrder(o: ApiDashOrder): DecoratedOrder {
  return {
    ...toOrder({
      id: o.id,
      number: o.number,
      status: o.status,
      sender_name: null,
      sender_email: null,
      sender_country: null,
      recipient_name: o.recipient_name,
      recipient_address: null,
      recipient_cap: null,
      delivery_shift: o.delivery_shift,
      delivery_area: o.delivery_area,
      delivery_date: o.delivery_date,
      slot_start: o.slot_start,
      total_cents: o.total_cents,
      card_message: null,
      bouquet_photo: o.bouquet_photo,
      items: o.product ? [{ name: o.product, tier: null }] : [],
    }),
  };
}

interface ApiPayment {
  id: number;
  order_number: string;
  source: string;
  status: string;
  amount_cents: number;
  fee_cents: number | null;
  net_cents: number | null;
  created_at: string;
}

const HOLD_MS = 7 * 864e5; // backend _HOLD

function toPayment(p: ApiPayment): Payment {
  return {
    id: String(p.id),
    date: p.created_at.slice(0, 10),
    order_number: p.order_number,
    source: p.source === 'PAYMENT_REQUEST' ? 'custom' : 'website',
    customer: '—', // ponytail: not in /v1/admin/payments yet (docs/api-gaps.md)
    country: '',
    method: 'card',
    amount_cents: p.amount_cents,
    fee_cents: p.fee_cents ?? 0,
    net_cents: p.net_cents ?? p.amount_cents,
    status: p.status as Payment['status'],
    hold_expires_at:
      p.status === 'held'
        ? new Date(new Date(p.created_at).getTime() + HOLD_MS).toISOString()
        : undefined,
  };
}

export interface Customer {
  name: string | null;
  email: string | null;
  phone: string | null;
  country: string | null;
  locale: string;
  has_account: boolean;
  orders: number;
  spent_cents: number;
  last_order_at: string | null;
  joined_at: string;
}

export const adminApi = {
  customers: () => req<{ items: Customer[]; total: number; accounts: number }>('/customers'),
  dashboard: async () => {
    const d = await req<Dashboard>('/dashboard');
    if (USE_MOCKS) return d;
    // Backend rows are slim (DashboardOrder); give the UI the same shape as order rows.
    const slim = (o: unknown) => toScheduleOrder(o as ApiDashOrder);
    return { ...d, schedule: d.schedule.map(slim), pending_photos: d.pending_photos.map(slim) };
  },
  orders: async (status: string, q: string) => {
    if (USE_MOCKS) {
      return req<{ items: DecoratedOrder[]; counts: Record<string, number> }>(
        `/orders?status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`,
      );
    }
    // The backend filters by its own enum; fetch all and bucket by UI status here.
    const res = await req<{ items: ApiOrder[] }>(`/orders?q=${encodeURIComponent(q)}`);
    const all = res.items.map(toOrder);
    const counts: Record<string, number> = { all: all.length };
    for (const o of all) counts[o.status] = (counts[o.status] ?? 0) + 1;
    return { items: status === 'all' ? all : all.filter((o) => o.status === status), counts };
  },
  order: async (id: string) =>
    USE_MOCKS
      ? req<DecoratedOrder>(`/orders/${id}`)
      : toOrder(await req<ApiOrder>(`/orders/${id}`)),
  transition: async (id: string, action: string, body?: unknown) => {
    const init = { method: 'POST', body: body ? JSON.stringify(body) : undefined };
    return USE_MOCKS
      ? req<DecoratedOrder>(`/orders/${id}/${action}`, init)
      : toOrder(await req<ApiOrder>(`/orders/${id}/${action}`, init));
  },
  products: async () =>
    USE_MOCKS
      ? req<{ items: ProductRow[] }>('/products')
      : { items: (await req<{ items: ApiProduct[] }>('/products')).items.map(toRow) },
  createProduct: async (body: Partial<ProductRow>) =>
    USE_MOCKS
      ? req<ProductRow>('/products', { method: 'POST', body: JSON.stringify(body) })
      : toRow(
          await req<ApiProduct>('/products', {
            method: 'POST',
            body: JSON.stringify({ slug: slugify(body.name ?? ''), ...toBody(body) }),
          }),
        ),
  patchProduct: async (slug: string, patch: Partial<ProductRow>) =>
    USE_MOCKS
      ? req<ProductRow>(`/products/${slug}`, { method: 'PATCH', body: JSON.stringify(patch) })
      : toRow(
          await req<ApiProduct>(`/products/${slug}`, {
            method: 'PATCH',
            body: JSON.stringify(toBody(patch)),
          }),
        ),
  bulkPrice: (tier: Tier, pct: number, apply: boolean) =>
    req<BulkPricePreview>('/products/bulk-price', {
      method: 'POST',
      body: JSON.stringify({ tier, pct, apply }),
    }),
  signUpload: (content_type = 'image/jpeg') =>
    req<{ upload_url: string; public_url: string }>('/uploads/sign', {
      method: 'POST',
      body: JSON.stringify({ content_type }),
    }),
  /** Shrink → sign → PUT straight to S3/R2 → return the public URL to store. */
  uploadImage: async (original: File): Promise<string> => {
    const file = await shrinkImage(original);
    const { upload_url, public_url } = await adminApi.signUpload(file.type);
    const res = await fetch(upload_url, {
      method: 'PUT',
      headers: { 'content-type': file.type },
      body: file,
    });
    if (!res.ok) throw new Error(`upload failed: ${res.status}`);
    return public_url;
  },

  payments: async (source: string, status: string) => {
    if (USE_MOCKS) {
      return req<{ kpis: PaymentKpis; items: Payment[] }>(
        `/payments?source=${encodeURIComponent(source)}&status=${encodeURIComponent(status)}`,
      );
    }
    const res = await req<{ kpis: PaymentKpis; items: ApiPayment[] }>('/payments');
    const items = res.items
      .map(toPayment)
      .filter(
        (p) =>
          (source === 'all' || p.source === source) && (status === 'all' || p.status === status),
      );
    return { kpis: res.kpis, items };
  },
  capturePayment: (id: string) => req<Payment>(`/payments/${id}/capture`, { method: 'POST' }),
  cancelHold: (id: string) => req<Payment>(`/payments/${id}/cancel-hold`, { method: 'POST' }),
  refundPayment: (id: string, amount_cents: number, reason: string) =>
    req<Payment>(`/payments/${id}/refund`, {
      method: 'POST',
      body: JSON.stringify({ amount_cents, reason }),
    }),
  monthlyReport: (month?: string) =>
    req<{ month: string; filename: string; csv: string }>(
      `/payments/reports/monthly${month ? `?month=${month}` : ''}`,
    ),
  payouts: () => req<{ items: Payout[]; balance: Balance }>('/payouts'),
  disputes: () => req<{ items: Dispute[] }>('/disputes'),

  insights: () => req<Insights>('/insights/seo'),

  settings: () => req<Settings>('/settings'),
  staff: () => req<{ items: StaffMember[] }>('/staff').then((r) => r.items),
  createStaff: (body: { name: string; email: string; role: Role; password: string }) =>
    req<StaffMember>('/staff', { method: 'POST', body: JSON.stringify(body) }),
  updateStaff: (
    id: number,
    patch: Partial<{ name: string; role: Role; is_active: boolean; password: string }>,
  ) => req<StaffMember>(`/staff/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  areas: () => req<{ items: DeliveryArea[] }>('/delivery-areas').then((r) => r.items),
  createArea: (body: Omit<DeliveryArea, 'id'>) =>
    req<DeliveryArea>('/delivery-areas', { method: 'POST', body: JSON.stringify(body) }),
  updateArea: (id: number, patch: Partial<Omit<DeliveryArea, 'id'>>) =>
    req<DeliveryArea>(`/delivery-areas/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteArea: (id: number) => req<void>(`/delivery-areas/${id}`, { method: 'DELETE' }),
  patchSettings: (patch: Partial<Settings>) =>
    req<Settings>('/settings', { method: 'PATCH', body: JSON.stringify(patch) }),

  paymentRequests: (status: string) =>
    req<{ items: PaymentRequest[] }>(`/payment-requests?status=${encodeURIComponent(status)}`),
  createPaymentRequest: (body: CreatePaymentRequest) =>
    req<PaymentRequest>('/payment-requests', { method: 'POST', body: JSON.stringify(body) }),
  cancelPaymentRequest: (id: string) =>
    req<PaymentRequest>(`/payment-requests/${id}/cancel`, { method: 'POST' }),
  resendPaymentRequest: (id: string) =>
    req<PaymentRequest>(`/payment-requests/${id}/resend`, { method: 'POST' }),
  duplicatePaymentRequest: (id: string) =>
    req<PaymentRequest>(`/payment-requests/${id}/duplicate`, { method: 'POST' }),
  updatePaymentRequest: (id: string, body: Partial<CreatePaymentRequest>) =>
    req<PaymentRequest>(`/payment-requests/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  paymentRequestPdf: async (id: string) => {
    const res = await fetch(`${BASE}/v1/admin/payment-requests/${id}/pdf`, {
      credentials: 'include',
    });
    if (!res.ok) throw new Error(`pdf ${res.status}`);
    return res.blob();
  },
};

export interface PaymentKpis {
  gross_cents: number;
  fees_cents: number;
  refunds_cents: number;
  net_cents: number;
}
export interface Payout {
  id: string;
  date: string;
  amount_cents: number;
  status: string;
}
export interface Balance {
  available_cents: number;
  pending_cents: number;
}
export interface Dispute {
  id: string;
  order_number: string;
  amount_cents: number;
  reason: string;
  deadline: string;
  status: string;
}
export interface Insights {
  // ponytail: backend SeoInsights has `connected` and no `health` (docs/api-gaps.md); mocks send health
  connected?: boolean;
  kpis: { label: string; value: string; delta: string }[];
  clicks: number[];
  impressions: number[];
  health?: {
    indexed: number;
    total: number;
    crawl_errors: number;
    vitals: { k: string; v: string; ok: boolean }[];
    sitemap: string;
  };
  queries: { q: string; c: number; i: number; ctr: string; p: number }[];
  landing: { p: string; note: string; v: number; o: number; r: string }[];
  keywords: { kw: string; lang: string; pos: number; change: number; page: string }[];
}
export interface ShiftSetting {
  start: string; // HH:MM Europe/Rome
  end: string;
  fee_cents: number; // 0 allowed
  capacity: number; // deliveries per shift per day
}
export interface Settings {
  cutoffs: { rome_hour: number };
  blocked_dates: string[];
  delivery: {
    shifts: { MORNING: ShiftSetting; EVENING: ShiftSetting };
    midnight: { fee_cents: number; capacity: number }; // capacity = max deliveries per night
  };
  notification_recipients: string[];
  // ponytail: not in the backend SettingsRead yet (logged in docs/api-gaps.md); mocks still send it
  staff?: { name: string; role: string }[];
}
/** Settings → Delivery areas. `postcodes` stays empty until the client supplies them. */
export interface DeliveryArea {
  id: number;
  slug: string;
  name_it: string;
  name_en: string;
  active: boolean;
  sort_order: number;
  postcodes: string[];
}
export interface CreatePaymentRequest {
  customer: string;
  email: string;
  whatsapp: string;
  recipient: string;
  delivery_slot: string;
  card_message: string;
  items: { title: string; price_cents: number }[];
  expiry_hours: number;
  discount_cents?: number;
  hide_sender?: boolean;
}

export type { AdminStatus };
