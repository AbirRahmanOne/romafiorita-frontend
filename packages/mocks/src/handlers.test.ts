import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { server } from './server';

const BASE = 'http://localhost/v1';
const json = async (p: string, init?: RequestInit) => (await fetch(`${BASE}${p}`, init)).json();
const post = (p: string, body?: unknown) =>
  json(p, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('mock api', () => {
  it('lists the Rome delivery areas in order', async () => {
    const { items } = await json('/delivery/areas');
    expect(items).toHaveLength(14);
    expect(items[0]).toMatchObject({ slug: 'eur', name_it: 'EUR', postcodes: [] });
  });

  it('availability: midnight is 00:00 at the start of the date, ordered the day before', async () => {
    const a = await json('/delivery/availability?date=2030-02-14');
    expect(a.shifts.map((s: { code: string }) => s.code)).toEqual(['MORNING', 'EVENING']);
    expect(a.midnight.night_of).toBe('2030-02-13');
    expect(a.midnight.at.startsWith('2030-02-14T00:00')).toBe(true);
    expect(a.midnight.available).toBe(true);
    const past = await json('/delivery/availability?date=2020-01-01');
    expect(past.shifts.some((s: { available: boolean }) => s.available)).toBe(false);
  });

  it('admin can add and remove an area', async () => {
    const area = await post('/admin/delivery-areas', {
      slug: 'monti',
      name_it: 'Monti',
      name_en: 'Monti',
    });
    expect(area.id).toBeGreaterThan(14);
    const { items } = await json('/delivery/areas');
    expect(items.some((a: { slug: string }) => a.slug === 'monti')).toBe(true);
    await fetch(`${BASE}/admin/delivery-areas/${area.id}`, { method: 'DELETE' });
  });

  it('checkout creates an order that track can find', async () => {
    const co = await json('/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        items: [{ variant_id: 'rosa-classica-premium', quantity: 1 }],
        delivery_type: 'midnight',
        delivery_date: '2030-02-14',
      }),
    });
    expect(co.order_number).toMatch(/^RF-2026-\d{5}$/);
    const tr = await json(`/orders/track/${co.token}`);
    expect(tr.order_number).toBe(co.order_number);
    expect(tr.timeline).toHaveLength(5);
    expect(tr.total_cents).toBe(co.total_cents);
    // track resolves variant_id → product name + tier (shown on confirmation/tracking)
    expect(tr.items).toEqual([{ name: 'Rosa Classica', tier: 'PREMIUM' }]);
  });

  it('admin dashboard returns KPIs and a 14-day revenue series', async () => {
    const d = await json('/admin/dashboard');
    expect(d.revenue_series).toHaveLength(14);
    expect(d.kpis.orders_today).toBeGreaterThan(0);
    expect(Array.isArray(d.pending_photos)).toBe(true);
  });

  it('admin order lifecycle advances status', async () => {
    const list = await json('/admin/orders?status=new&q=');
    const id = list.items[0].id;
    const accepted = await post(`/admin/orders/${id}/accept`);
    expect(accepted.status).toBe('awaiting');
    const detail = await json(`/admin/orders/${id}`);
    expect(detail.status).toBe('awaiting');
  });

  it('bulk price preview computes the new price without applying', async () => {
    const before = await json('/admin/products');
    const lux = before.items[0].variants.find((v: { tier: string }) => v.tier === 'LUXURY');
    const res = await post('/admin/products/bulk-price', { tier: 'LUXURY', pct: 10, apply: false });
    const row = res.preview.find((r: { slug: string }) => r.slug === before.items[0].slug);
    expect(row.new_cents).toBe(Math.round(lux.price_cents * 1.1));
    expect(res.applied).toBe(false);
  });

  it('signs an upload and accepts a direct PUT of the file bytes', async () => {
    const signed = await post('/admin/uploads/sign', { content_type: 'image/png' });
    expect(signed.upload_url).toMatch(/^https?:\/\//);
    expect(signed.public_url).toMatch(/^https?:\/\//);
    const put = await fetch(signed.upload_url, {
      method: 'PUT',
      headers: { 'content-type': 'image/png' },
      body: 'fake-bytes',
    });
    expect(put.status).toBe(200);
  });

  it('creates a product under a category and it appears in the catalogue', async () => {
    const created = await post('/admin/products', {
      name: 'Tulipani di Primavera',
      occasion: 'birthday',
      flower_type: 'Tulips',
      variants: [{ tier: 'PREMIUM', price_cents: 5500, active: true, is_default: true }],
    });
    expect(created.slug).toBe('tulipani-di-primavera'); // slugified from name
    const list = await json('/admin/products');
    const row = list.items.find((p: { slug: string }) => p.slug === 'tulipani-di-primavera');
    expect(row.occasion).toBe('birthday');
    expect(row.flower_type).toBe('Tulips');
    expect(row.price_range_cents).toEqual([5500, 5500]);
  });

  it('payments returns KPIs and captures a held payment', async () => {
    const list = await json('/admin/payments?source=all&status=all');
    expect(list.kpis.gross_cents).toBeGreaterThan(0);
    const held = list.items.find((p: { status: string }) => p.status === 'held');
    const captured = await post(`/admin/payments/${held.id}/capture`);
    expect(captured.status).toBe('captured');
  });

  it('refunds a payment (partial) and builds a monthly report', async () => {
    const list = await json('/admin/payments?source=all&status=all');
    const cap = list.items.find((p: { status: string }) => p.status === 'captured');
    const refunded = await post(`/admin/payments/${cap.id}/refund`, {
      amount_cents: 500,
      reason: 'partial',
    });
    expect(refunded.status).toBe('refunded');
    expect(refunded.refunded_cents).toBe(500);

    const report = await json('/admin/payments/reports/monthly?month=2026-10');
    expect(report.filename).toContain('2026-10');
    expect(report.csv.split('\n')[0]).toContain('order');
  });

  it('edits a payment request before payment and regenerates the token', async () => {
    const created = await post('/admin/payment-requests', {
      customer: 'Edit Me',
      email: 'edit@mail.com',
      items: [{ title: 'Bouquet', price_cents: 5000 }],
    });
    const edited = await json(`/admin/payment-requests/${created.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items: [{ title: 'Bouquet', price_cents: 6000 }] }),
    });
    expect(edited.amount_cents).toBe(6000);
    expect(edited.token).not.toBe(created.token); // old link dies
  });

  it('custom order → pay → verify roundtrip', async () => {
    const created = await post('/admin/payment-requests', {
      customer: 'Giulia Verdi',
      email: 'giulia@mail.com',
      whatsapp: '+391112223334',
      recipient: 'Marco · Prati',
      delivery_slot: 'Sat · 11:00',
      card_message: 'Auguri!',
      items: [{ title: 'Custom bouquet', price_cents: 8400 }],
      expiry_hours: 48,
    });
    expect(created.amount_cents).toBe(8400);

    const summary = await json(`/pay/${created.token}`);
    expect(summary.status).toBe('viewed'); // viewing the link marks it viewed

    const intent = await post(`/pay/${created.token}/intent`);
    expect(intent.client_secret).toContain('pi_mock');

    const verify = await post('/verify', {
      order_number: created.order_number,
      email: 'giulia@mail.com',
    });
    expect(verify.genuine).toBe(true);
    expect(verify.status).toBe('paid');
  });
});
