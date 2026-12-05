import { http, HttpResponse } from 'msw';
import {
  addons,
  adminCatalogue,
  arrangements,
  flowerTypes,
  adminOrders,
  business,
  deliverySettings,
  img,
  occasions,
  products,
  reviews,
  settings,
  stats,
  type AdminOrder,
  type AdminStatus,
} from './seed';
import {
  adminAreas,
  adminSettings,
  balance,
  disputes,
  insights,
  payments,
  paymentRequests,
  payouts,
  type AdminArea,
  type PaymentRequest,
} from './seed-admin';
import { cities, journal } from './content';
import { computeQuote, type QuoteInput } from './quote';
import { isSeasonalActive, orderOccasions, queryProducts, type SortKey } from './catalog-query';

const API = '*/v1';

/** Rome wall-clock now as {date: YYYY-MM-DD, minutes since 00:00}. */
function romeNow(): { date: string; minutes: number } {
  const now = new Date();
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(now);
  const [h, m] = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(now)
    .split(':')
    .map(Number);
  return { date, minutes: (h ?? 0) * 60 + (m ?? 0) };
}
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const dayBefore = (d: string) =>
  new Date(Date.parse(`${d}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);

/** Same rules as the backend: standard closes at min(cut-off, shift start) that day;
 *  midnight (00:00 at the start of `date`) closes at the cut-off the day before. */
function availability(date: string) {
  const { cutoffs, blocked_dates } = adminSettings as {
    cutoffs: { rome_hour: number };
    blocked_dates: string[];
  };
  const now = romeNow();
  const blocked = blocked_dates.includes(date);
  const open = (day: string, minute: number) =>
    now.date < day || (now.date === day && now.minutes < minute);
  const cut = cutoffs.rome_hour * 60;
  const shifts = (['MORNING', 'EVENING'] as const).map((code) => {
    const s = deliverySettings.shifts[code];
    return {
      code,
      start: s.start,
      end: s.end,
      fee_cents: s.fee_cents,
      available: !blocked && open(date, Math.min(cut, toMin(s.start))),
      full: false,
      order_by: `${date}T${String(Math.min(cutoffs.rome_hour, Number(s.start.slice(0, 2)))).padStart(2, '0')}:00:00+01:00`,
    };
  });
  const nightOf = dayBefore(date);
  return {
    date,
    blocked,
    shifts,
    midnight: {
      fee_cents: deliverySettings.midnight.fee_cents,
      at: `${date}T00:00:00+01:00`,
      night_of: nightOf,
      available: !blocked && open(nightOf, cut),
      full: false,
      order_by: `${nightOf}T${String(cutoffs.rome_hour).padStart(2, '0')}:00:00+01:00`,
    },
  };
}

/** In-memory orders created at checkout, so /orders/track works on mocks. */
interface TrackedOrder {
  order_number: string;
  token: string;
  status: string;
  total_cents: number;
  delivery_slot: string;
  items: { name: string; tier: string }[];
}

/** Resolve ordered variant_ids back to product name + tier for display (cart sends ids only). */
function orderItems(ids: { variant_id: string }[]): { name: string; tier: string }[] {
  return ids.flatMap(({ variant_id }) => {
    const product = products.find((p) => p.variants.some((v) => v.id === variant_id));
    const variant = product?.variants.find((v) => v.id === variant_id);
    return product && variant ? [{ name: product.name, tier: variant.tier }] : [];
  });
}
const tracked = new Map<string, TrackedOrder>();

/** Mutable copy of admin orders so lifecycle changes persist within a session. */
const liveOrders: AdminOrder[] = adminOrders.map((o) => ({ ...o }));
const catalogue = adminCatalogue.map((c) => ({
  ...c,
  variants: c.variants.map((v) => ({ ...v })),
}));

function decorate(o: AdminOrder) {
  return {
    ...o,
    thumb: img(o.imageKey, 120, 120),
    image: img(o.imageKey, 600, 600),
  };
}

// In-memory storefront account (mock mode only; resets on reload).
let mockAccount: {
  id: number;
  name: string;
  email: string;
  phone: null;
  country: null;
  locale: string;
} | null = null;

export const handlers = [
  http.post(`${API}/account/register`, async ({ request }) => {
    const b = (await request.json()) as { name: string; email: string; locale: string };
    mockAccount = {
      id: 1,
      name: b.name,
      email: b.email.toLowerCase(),
      phone: null,
      country: null,
      locale: b.locale,
    };
    return HttpResponse.json(mockAccount, { status: 201 });
  }),
  http.post(`${API}/account/forgot`, () => HttpResponse.json({ ok: true }, { status: 202 })),
  http.post(`${API}/account/reset`, async ({ request }) => {
    const b = (await request.json()) as { token: string };
    return b.token === 'expired'
      ? new HttpResponse(null, { status: 400 })
      : new HttpResponse(null, { status: 204 });
  }),
  http.post(`${API}/account/login`, async ({ request }) => {
    const b = (await request.json()) as { email: string };
    mockAccount ??= {
      id: 1,
      name: b.email.split('@')[0] ?? '',
      email: b.email.toLowerCase(),
      phone: null,
      country: null,
      locale: 'en',
    };
    return HttpResponse.json(mockAccount);
  }),
  http.post(`${API}/account/logout`, () => {
    mockAccount = null;
    return new HttpResponse(null, { status: 204 });
  }),
  http.get(`${API}/account/me`, () =>
    mockAccount ? HttpResponse.json(mockAccount) : new HttpResponse(null, { status: 401 }),
  ),
  http.get(`${API}/account/orders`, () =>
    mockAccount ? HttpResponse.json({ items: [] }) : new HttpResponse(null, { status: 401 }),
  ),
  http.get(`${API}/admin/customers`, () =>
    HttpResponse.json({
      items: [
        {
          name: 'Sample Customer',
          email: 'sample@example.com',
          phone: null,
          country: 'GB',
          locale: 'en',
          has_account: true,
          orders: 2,
          spent_cents: 9800,
          last_order_at: '2026-11-20T10:00:00Z',
          joined_at: '2026-11-01T10:00:00Z',
        },
      ],
      total: 1,
      accounts: 1,
    }),
  ),
  // ---- Public (storefront) ----
  http.get(`${API}/catalog/products`, ({ request }) => {
    const sp = new URL(request.url).searchParams;
    const list = (k: string) => (sp.get(k) ?? '').split(',').filter(Boolean);
    const num = (k: string) => (sp.get(k) ? Number(sp.get(k)) : undefined);
    return HttpResponse.json(
      queryProducts(products, {
        occasion: sp.get('occasion') ?? undefined,
        flower: list('flower'),
        arrangement: list('arrangement'),
        min: num('min'),
        max: num('max'),
        same_day: sp.get('same_day') === 'true',
        exact_time: sp.get('exact_time') === 'true',
        sort: (sp.get('sort') as SortKey | null) ?? undefined,
        page: num('page'),
        page_size: num('page_size'),
      }),
    );
  }),
  http.get(`${API}/catalog/products/:slug`, ({ params }) => {
    const product = products.find((p) => p.slug === params.slug);
    return product ? HttpResponse.json(product) : new HttpResponse(null, { status: 404 });
  }),
  http.get(`${API}/catalog/occasions`, ({ request }) => {
    const it = new URL(request.url).searchParams.get('locale') === 'it';
    const counts = new Map(
      queryProducts(products, {}).facets.occasions.map((f) => [f.slug, f.count]),
    );
    return HttpResponse.json({
      items: orderOccasions(occasions).map((o) => ({
        id: o.slug,
        slug: it ? o.slug_it : o.slug,
        name: it ? o.name_it : o.name_en,
        image: o.image,
        intro: it ? o.intro_it : o.intro_en,
        seo: {
          title: it ? o.seo_title_it : o.seo_title_en,
          description: it ? o.seo_description_it : o.seo_description_en,
        },
        sort: o.sort,
        is_seasonal_active: isSeasonalActive(o),
        product_count: counts.get(o.slug) ?? 0,
      })),
    });
  }),
  http.get(`${API}/catalog/filters`, () =>
    HttpResponse.json({ flower_types: flowerTypes, arrangements }),
  ),
  http.get(`${API}/catalog/addons`, () => HttpResponse.json({ items: addons })),

  http.get(`${API}/delivery/areas`, () =>
    HttpResponse.json({
      items: adminAreas.filter((a) => a.active).sort((a, b) => a.sort_order - b.sort_order),
    }),
  ),
  http.get(`${API}/delivery/availability`, ({ request }) =>
    HttpResponse.json(
      availability(new URL(request.url).searchParams.get('date') ?? romeNow().date),
    ),
  ),
  http.post(`${API}/cart/quote`, async ({ request }) => {
    const body = (await request.json()) as QuoteInput;
    try {
      return HttpResponse.json(computeQuote(body));
    } catch {
      return new HttpResponse(null, { status: 422 });
    }
  }),
  http.post(`${API}/checkout`, async ({ request }) => {
    const body = (await request.json()) as QuoteInput & { delivery_date?: string };
    const quote = computeQuote(body);
    const seq = String(24850 + tracked.size + 1).padStart(5, '0');
    const order_number = `RF-2026-${seq}`;
    const token = `trk_${Math.random().toString(36).slice(2, 12)}`;
    tracked.set(token, {
      order_number,
      token,
      status: 'awaiting',
      total_cents: quote.total_cents,
      delivery_slot:
        body.delivery_type === 'midnight'
          ? `${body.delivery_date}T00:00:00+01:00`
          : `${body.delivery_date}T${deliverySettings.shifts[body.delivery_shift ?? 'MORNING'].start}:00+01:00`,
      items: orderItems(body.items ?? []),
    });
    return HttpResponse.json({
      order_number,
      token,
      client_secret: `pi_mock_${token}_secret`,
      ...quote,
    });
  }),
  http.get(`${API}/orders/track/:token`, ({ params }) => {
    const order = tracked.get(String(params.token));
    if (!order) return new HttpResponse(null, { status: 404 });
    const FLOW = ['awaiting', 'photo-sent', 'approved', 'out-for-delivery', 'delivered'];
    const idx = FLOW.indexOf(order.status);
    return HttpResponse.json({
      order_number: order.order_number,
      status: order.status,
      timeline: FLOW.map((s, i) => ({ status: s, done: i <= idx })),
      bouquet_photo: null,
      delivery_slot: order.delivery_slot,
      total_cents: order.total_cents,
      items: order.items,
    });
  }),

  http.get(`${API}/content/reviews`, () => HttpResponse.json({ items: reviews })),
  http.get(`${API}/content/stats`, () => HttpResponse.json(stats)),
  http.get(`${API}/content/cities`, () => HttpResponse.json({ items: cities })),
  http.get(`${API}/content/journal`, () => HttpResponse.json({ items: journal })),
  http.get(`${API}/config/business`, () => HttpResponse.json(business)),
  http.get(`${API}/config/settings`, () => HttpResponse.json(settings)),

  // ---- Admin ----
  http.get(`${API}/admin/dashboard`, () => {
    const revenue_series = [
      1420, 1610, 1380, 1890, 2240, 2980, 2110, 1540, 1720, 1650, 1980, 2310, 3140, 2486,
    ].map((cents, i) => ({ day: 11 + i, revenue_cents: cents * 100 }));
    return HttpResponse.json({
      kpis: {
        revenue_today_cents: liveOrders.reduce((s, o) => s + o.total_cents, 0) + 185700,
        orders_today: liveOrders.length + 28,
        on_time_pct: 97.4,
        photos_to_send: liveOrders.filter((o) => o.status === 'awaiting').length,
      },
      google: { clicks: 1240, delta_pct: 8, orders_from_search: 31 },
      revenue_series,
      schedule: liveOrders.map(decorate),
      pending_photos: liveOrders.filter((o) => o.status === 'awaiting').map(decorate),
    });
  }),

  http.get(`${API}/admin/orders`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    let items = liveOrders;
    if (status && status !== 'all') items = items.filter((o) => o.status === status);
    if (q)
      items = items.filter((o) =>
        [o.id, o.sender, o.recipient, o.product, o.area].join(' ').toLowerCase().includes(q),
      );
    const counts: Record<string, number> = { all: liveOrders.length };
    for (const o of liveOrders) counts[o.status] = (counts[o.status] ?? 0) + 1;
    return HttpResponse.json({ items: items.map(decorate), counts });
  }),

  http.get(`${API}/admin/orders/:id`, ({ params }) => {
    const o = liveOrders.find((x) => x.id === params.id);
    return o ? HttpResponse.json(decorate(o)) : new HttpResponse(null, { status: 404 });
  }),

  // Lifecycle transitions.
  ...(
    [
      ['accept', 'awaiting'],
      ['send-photo', 'photo-sent'],
      ['approve', 'approved'],
      ['dispatch', 'out-for-delivery'],
      ['deliver', 'delivered'],
      ['decline', 'declined'],
      ['refund', 'refunded'],
    ] as [string, AdminStatus][]
  ).map(([action, next]) =>
    http.post(`${API}/admin/orders/:id/${action}`, ({ params }) => {
      const o = liveOrders.find((x) => x.id === params.id);
      if (!o) return new HttpResponse(null, { status: 404 });
      o.status = next;
      return HttpResponse.json(decorate(o));
    }),
  ),

  http.post(`${API}/admin/orders/:id/photo`, async ({ params, request }) => {
    const o = liveOrders.find((x) => x.id === params.id);
    if (!o) return new HttpResponse(null, { status: 404 });
    const body = (await request.json().catch(() => ({}))) as { url?: string };
    o.bouquet_photo = body.url || img(o.imageKey, 800, 800);
    return HttpResponse.json(decorate(o));
  }),

  http.get(`${API}/admin/products`, () =>
    HttpResponse.json({
      items: catalogue.map((c) => {
        const prices = c.variants.filter((v) => v.active).map((v) => v.price_cents);
        return {
          ...c,
          image: img(c.imageKey, 500, 375),
          price_range_cents: prices.length ? [Math.min(...prices), Math.max(...prices)] : [0, 0],
        };
      }),
    }),
  ),

  http.patch(`${API}/admin/products/:slug`, async ({ params, request }) => {
    const c = catalogue.find((x) => x.slug === params.slug);
    if (!c) return new HttpResponse(null, { status: 404 });
    Object.assign(c, (await request.json()) as Record<string, unknown>);
    return HttpResponse.json(c);
  }),

  http.post(`${API}/admin/products`, async ({ request }) => {
    const body = (await request.json()) as Partial<(typeof catalogue)[number]> & { name: string };
    const slug =
      body.slug ||
      body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') ||
      `product-${catalogue.length + 1}`;
    const row = {
      slug,
      name: body.name,
      imageKey: body.imageKey ?? 'bouquet',
      variants: body.variants ?? [],
      occasion: body.occasion ?? '',
      flower_type: body.flower_type ?? '',
      sold_this_week: 0,
      stock: 0,
      active: body.active ?? true,
      same_day: body.same_day ?? true,
      exact_time: body.exact_time ?? true,
      seo_title: body.seo_title ?? '',
      seo_description: body.seo_description ?? '',
    } as (typeof catalogue)[number];
    catalogue.unshift(row);
    return HttpResponse.json(row, { status: 201 });
  }),

  http.post(`${API}/admin/products/bulk-price`, async ({ request }) => {
    const { tier, pct, apply } = (await request.json()) as {
      tier: string;
      pct: number;
      apply?: boolean;
    };
    const preview = catalogue.map((c) => {
      const v = c.variants.find((x) => x.tier === tier);
      const old_cents = v?.price_cents ?? 0;
      const new_cents = Math.round(old_cents * (1 + pct / 100));
      if (apply && v) v.price_cents = new_cents;
      return { slug: c.slug, name: c.name, old_cents, new_cents };
    });
    return HttpResponse.json({ preview, applied: !!apply });
  }),

  http.post(`${API}/admin/uploads/sign`, () =>
    HttpResponse.json({
      upload_url: 'https://mock-r2.romafiorita.com/upload',
      public_url: img('bouquet', 800, 800),
    }),
  ),
  // The browser PUTs the file bytes straight to the signed (mock) storage URL.
  http.put('https://mock-r2.romafiorita.com/*', () => new HttpResponse(null, { status: 200 })),

  // ---- Payments (OWNER/MANAGER only; the UI enforces the role) ----
  http.get(`${API}/admin/payments`, ({ request }) => {
    const url = new URL(request.url);
    const source = url.searchParams.get('source');
    const status = url.searchParams.get('status');
    const items = payments.filter(
      (p) =>
        (!source || source === 'all' || p.source === source) &&
        (!status || status === 'all' || p.status === status),
    );
    const sum = (f: (p: (typeof payments)[number]) => number) =>
      payments.reduce((a, p) => a + f(p), 0);
    return HttpResponse.json({
      kpis: {
        gross_cents: sum((p) => p.amount_cents),
        fees_cents: sum((p) => p.fee_cents),
        refunds_cents: payments
          .filter((p) => p.status === 'refunded')
          .reduce((a, p) => a + p.amount_cents, 0),
        net_cents: sum((p) => p.net_cents),
      },
      items,
    });
  }),
  http.get(`${API}/admin/payments/held`, () =>
    HttpResponse.json({ items: payments.filter((p) => p.status === 'held') }),
  ),
  http.post(`${API}/admin/payments/:id/capture`, ({ params }) => {
    const p = payments.find((x) => x.id === params.id);
    if (p) p.status = 'captured';
    return p ? HttpResponse.json(p) : new HttpResponse(null, { status: 404 });
  }),
  http.post(`${API}/admin/payments/:id/cancel-hold`, ({ params }) => {
    const p = payments.find((x) => x.id === params.id);
    if (p) p.status = 'failed';
    return p ? HttpResponse.json(p) : new HttpResponse(null, { status: 404 });
  }),
  http.post(`${API}/admin/payments/:id/refund`, async ({ params, request }) => {
    const p = payments.find((x) => x.id === params.id);
    if (!p) return new HttpResponse(null, { status: 404 });
    const body = (await request.json()) as { amount_cents?: number; reason?: string };
    p.status = 'refunded';
    p.refunded_cents = Math.min(body.amount_cents ?? p.amount_cents, p.amount_cents);
    p.refund_reason = body.reason ?? '';
    return HttpResponse.json(p);
  }),
  http.get(`${API}/admin/payments/refunds`, () =>
    HttpResponse.json({ items: payments.filter((p) => p.status === 'refunded') }),
  ),
  // Accountant's monthly report → prebuilt CSV the client downloads (title configurable later).
  http.get(`${API}/admin/payments/reports/monthly`, ({ request }) => {
    const month =
      new URL(request.url).searchParams.get('month') ?? new Date().toISOString().slice(0, 7);
    const rows = payments.filter((p) => p.date.startsWith(month));
    const header = 'date,order,source,customer,country,method,amount,fee,net,status';
    const csv = [
      header,
      ...rows.map((p) =>
        [
          p.date,
          p.order_number,
          p.source,
          p.customer,
          p.country,
          p.method,
          p.amount_cents / 100,
          p.fee_cents / 100,
          p.net_cents / 100,
          p.status,
        ].join(','),
      ),
    ].join('\n');
    return HttpResponse.json({ month, filename: `roma-fiorita-${month}.csv`, csv });
  }),
  http.get(`${API}/admin/payouts`, () => HttpResponse.json({ items: payouts, balance })),
  http.get(`${API}/admin/disputes`, () => HttpResponse.json({ items: disputes })),

  http.get(`${API}/admin/insights/seo`, () => HttpResponse.json(insights)),

  http.get(`${API}/admin/settings`, () => HttpResponse.json(adminSettings)),
  http.get(`${API}/admin/delivery-areas`, () => HttpResponse.json({ items: adminAreas })),
  http.post(`${API}/admin/delivery-areas`, async ({ request }) => {
    const body = (await request.json()) as Partial<AdminArea>;
    if (adminAreas.some((a) => a.slug === body.slug))
      return new HttpResponse(null, { status: 409 });
    const area: AdminArea = {
      id: Math.max(0, ...adminAreas.map((a) => a.id)) + 1,
      slug: body.slug ?? '',
      name_it: body.name_it ?? '',
      name_en: body.name_en ?? '',
      active: body.active ?? true,
      sort_order: body.sort_order ?? 0,
      postcodes: body.postcodes ?? [],
    };
    adminAreas.push(area);
    return HttpResponse.json(area, { status: 201 });
  }),
  http.patch(`${API}/admin/delivery-areas/:id`, async ({ params, request }) => {
    const area = adminAreas.find((a) => a.id === Number(params.id));
    if (!area) return new HttpResponse(null, { status: 404 });
    Object.assign(area, (await request.json()) as Partial<AdminArea>);
    return HttpResponse.json(area);
  }),
  http.delete(`${API}/admin/delivery-areas/:id`, ({ params }) => {
    const i = adminAreas.findIndex((a) => a.id === Number(params.id));
    if (i === -1) return new HttpResponse(null, { status: 404 });
    adminAreas.splice(i, 1);
    return new HttpResponse(null, { status: 204 });
  }),
  http.patch(`${API}/admin/settings`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    // keep the shared object so quotes/availability see the new prices
    if (body.delivery) Object.assign(deliverySettings, body.delivery);
    Object.assign(adminSettings, { ...body, delivery: deliverySettings });
    return HttpResponse.json(adminSettings);
  }),

  // ---- Payment requests (custom orders) ----
  http.get(`${API}/admin/payment-requests`, ({ request }) => {
    const status = new URL(request.url).searchParams.get('status');
    const items =
      status && status !== 'all'
        ? paymentRequests.filter((p) => p.status === status)
        : paymentRequests;
    return HttpResponse.json({ items });
  }),
  http.post(`${API}/admin/payment-requests`, async ({ request }) => {
    const body = (await request.json()) as Partial<PaymentRequest> & {
      items: { title: string; price_cents: number }[];
      expiry_hours?: number;
      discount_cents?: number;
    };
    const total = Math.max(
      0,
      body.items.reduce((a, it) => a + it.price_cents, 0) - (body.discount_cents ?? 0),
    );
    const seq = String(24790 + paymentRequests.length + 1).padStart(5, '0');
    const token = `pay_${Math.random().toString(36).slice(2, 14)}`;
    const pr: PaymentRequest = {
      id: `pr_${paymentRequests.length + 1}`,
      order_number: `RF-2026-${seq}`,
      customer: body.customer ?? '',
      email: body.email ?? '',
      whatsapp: body.whatsapp ?? '',
      amount_cents: total,
      currency: 'EUR',
      status: 'sent',
      token,
      expires_at: new Date(Date.now() + (body.expiry_hours ?? 48) * 3600e3).toISOString(),
      last_viewed_at: null,
      items: body.items,
      recipient: body.recipient ?? '',
      delivery_slot: body.delivery_slot ?? '',
      card_message: body.card_message ?? '',
      discount_cents: body.discount_cents ?? 0,
      hide_sender: body.hide_sender ?? false,
    };
    paymentRequests.unshift(pr);
    return HttpResponse.json(pr, { status: 201 });
  }),
  http.post(`${API}/admin/payment-requests/:id/cancel`, ({ params }) => {
    const pr = paymentRequests.find((p) => p.id === params.id);
    if (pr) pr.status = 'cancelled';
    return pr ? HttpResponse.json(pr) : new HttpResponse(null, { status: 404 });
  }),
  http.post(`${API}/admin/payment-requests/:id/resend`, ({ params }) => {
    const pr = paymentRequests.find((p) => p.id === params.id);
    if (pr) pr.status = 'sent';
    return pr ? HttpResponse.json(pr) : new HttpResponse(null, { status: 404 });
  }),
  // Edit is only allowed before payment and regenerates the token (old link dies).
  http.patch(`${API}/admin/payment-requests/:id`, async ({ params, request }) => {
    const pr = paymentRequests.find((p) => p.id === params.id);
    if (!pr) return new HttpResponse(null, { status: 404 });
    if (pr.status === 'paid') return new HttpResponse(null, { status: 409 });
    const body = (await request.json()) as Partial<PaymentRequest> & {
      items?: { title: string; price_cents: number }[];
    };
    Object.assign(pr, body);
    if (body.items) pr.amount_cents = body.items.reduce((a, it) => a + it.price_cents, 0);
    pr.token = `pay_${Math.random().toString(36).slice(2, 14)}`;
    pr.status = 'sent';
    return HttpResponse.json(pr);
  }),
  http.post(`${API}/admin/payment-requests/:id/duplicate`, ({ params }) => {
    const src = paymentRequests.find((p) => p.id === params.id);
    if (!src) return new HttpResponse(null, { status: 404 });
    const seq = String(24790 + paymentRequests.length + 1).padStart(5, '0');
    const copy: PaymentRequest = {
      ...src,
      id: `pr_${paymentRequests.length + 1}`,
      order_number: `RF-2026-${seq}`,
      token: `pay_${Math.random().toString(36).slice(2, 14)}`,
      status: 'sent',
      last_viewed_at: null,
      expires_at: new Date(Date.now() + 48 * 3600e3).toISOString(),
    };
    paymentRequests.unshift(copy);
    return HttpResponse.json(copy, { status: 201 });
  }),
  // Branded "Order summary / Payment request" PDF (not "Invoice" — no VAT number yet).
  http.get(`${API}/admin/payment-requests/:id/pdf`, ({ params }) => {
    const pr = paymentRequests.find((p) => p.id === params.id);
    if (!pr) return new HttpResponse(null, { status: 404 });
    const text = `%PDF-1.4\nRoma Fiorita — Order summary / Payment request\n${pr.order_number} · ${(pr.amount_cents / 100).toFixed(2)} EUR\n`;
    return new HttpResponse(text, {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `attachment; filename="${pr.order_number}.pdf"`,
      },
    });
  }),

  // ---- Public pay / verify ----
  http.get(`${API}/pay/:token`, ({ params }) => {
    const pr = paymentRequests.find((p) => p.token === params.token);
    if (!pr) return new HttpResponse(null, { status: 404 });
    if (pr.status === 'sent') pr.status = 'viewed';
    pr.last_viewed_at = new Date().toISOString();
    const expired = new Date(pr.expires_at).getTime() < Date.now();
    return HttpResponse.json({
      order_number: pr.order_number,
      items: pr.items,
      recipient: pr.recipient,
      delivery_slot: pr.delivery_slot,
      card_message: pr.card_message,
      amount_cents: pr.amount_cents,
      currency: pr.currency,
      // The backend owns FX (frontend never computes amounts). Demo estimate only.
      local_estimate: { currency: 'USD', amount_cents: Math.round(pr.amount_cents * 1.08) },
      status: expired && pr.status !== 'paid' ? 'expired' : pr.status,
      expires_at: pr.expires_at,
    });
  }),
  http.post(`${API}/pay/:token/intent`, ({ params }) => {
    const pr = paymentRequests.find((p) => p.token === params.token);
    if (!pr) return new HttpResponse(null, { status: 404 });
    pr.status = 'paid';
    return HttpResponse.json({
      client_secret: `pi_mock_${pr.token}_secret`,
      order_number: pr.order_number,
    });
  }),
  http.post(`${API}/verify`, async ({ request }) => {
    const { order_number, email } = (await request.json()) as {
      order_number: string;
      email: string;
    };
    const pr = paymentRequests.find(
      (p) => p.order_number === order_number && p.email.toLowerCase() === email.toLowerCase(),
    );
    return HttpResponse.json(
      pr
        ? {
            genuine: true,
            order_number: pr.order_number,
            amount_cents: pr.amount_cents,
            status: pr.status,
          }
        : { genuine: false },
    );
  }),
];
