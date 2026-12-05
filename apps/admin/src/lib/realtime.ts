import { deliveryLabel, fullAddress, type DecoratedOrder } from './api';

const BASE = import.meta.env.VITE_API_BASE_URL ?? '';
// Mocks skip login, so never in a production build.
const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true' && import.meta.env.DEV;

const IMG =
  'https://images.unsplash.com/photo-1589095181425-c038b3871b6a?w=120&h=120&fit=crop&q=75';
const POOL: Omit<DecoratedOrder, 'id' | 'placed'>[] = [
  {
    sender: 'Lucas Silva',
    country: 'Brazil',
    email: 'lucas@mail.com',
    recipient: 'Aurora Romano',
    area: 'Centro Storico',
    address: 'Via del Governo Vecchio 5, 00186',
    product: 'Rosa Classica',
    tier: 'PREMIUM',
    imageKey: 'redroses',
    slot: 'Evening 16:00–20:00',
    shift: 'EVENING',
    rider: 'Marco',
    total_cents: 6900,
    status: 'new',
    card_message: 'Pensando a te.',
    bouquet_photo: null,
    thumb: IMG,
    image: IMG,
  },
  {
    sender: 'Mei Chen',
    country: 'Singapore',
    email: 'mei@mail.com',
    recipient: 'Beatrice Lombardi',
    area: 'Parioli',
    address: 'Viale Parioli 30, 00197',
    product: 'Peonia Rosa',
    tier: 'LUXURY',
    imageKey: 'peony',
    slot: 'Midnight 00:00',
    shift: 'MIDNIGHT',
    rider: 'Sara',
    total_cents: 9100,
    status: 'new',
    card_message: 'Happy anniversary!',
    bouquet_photo: null,
    thumb: IMG,
    image: IMG,
  },
];

/** Backend order shape (AdminOrderRead) — the fields the inbox needs. */
interface ApiOrder {
  id: number;
  number: string;
  sender_name: string | null;
  sender_country: string | null;
  sender_email: string | null;
  recipient_name: string | null;
  recipient_address: string | null;
  recipient_cap: string | null;
  recipient_city?: string | null;
  recipient_phone?: string | null;
  recipient_notes?: string | null;
  delivery_shift?: string | null;
  delivery_area?: string | null;
  delivery_date?: string | null;
  slot_start: string | null;
  slot_end?: string | null;
  total_cents: number;
  card_message: string | null;
  bouquet_photo: string | null;
  items: { name: string; tier: string }[];
}

/** Inbox row; `apiId` is set for real backend orders (needed to accept/decline). */
export type InboxOrder = DecoratedOrder & { apiId?: number };

function toInbox(o: ApiOrder): InboxOrder {
  const slot = deliveryLabel(o.delivery_shift, o.slot_start, o.slot_end);
  return {
    apiId: o.id,
    id: o.number,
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
    tier: (o.items[0]?.tier ?? 'PREMIUM') as InboxOrder['tier'],
    imageKey: '',
    date: o.delivery_date ?? undefined,
    slot,
    rider: '',
    total_cents: o.total_cents,
    status: 'new',
    card_message: o.card_message ?? '',
    bouquet_photo: o.bouquet_photo,
    thumb: '',
    image: '',
  };
}

/**
 * Subscribe to new orders. On mocks, synthesize a single demo order (MSW can't mock
 * EventSource). In production, this opens the real SSE stream.
 */
export function subscribeNewOrders(onOrder: (order: InboxOrder) => void): () => void {
  if (USE_MOCKS) {
    let n = 0;
    const id = setTimeout(() => {
      const base = POOL[n % POOL.length]!;
      n += 1;
      const now = new Date();
      // demo orders are for future days (mix of tomorrow and next week)
      const date = new Date(now.getTime() + (n % 2 ? 6 : 1) * 864e5).toISOString().slice(0, 10);
      onOrder({
        ...base,
        date,
        id: `RF-2026-${String(24900 + n).padStart(5, '0')}`,
        placed: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      });
    }, 3000);
    return () => clearTimeout(id);
  }

  // Real backend: SSE is only a wake-up signal; fetch the order(s) over REST.
  // The backend streams every status change, so only NEW orders reach the inbox.
  const get = async <T>(path: string) => {
    const r = await fetch(`${BASE}/v1/admin/orders${path}`, { credentials: 'include' });
    if (!r.ok) throw new Error(`GET ${path} → ${r.status}`);
    return (await r.json()) as T;
  };
  const seen = new Set<number>();
  const push = (o: ApiOrder) => {
    if (!seen.has(o.id)) {
      seen.add(o.id);
      onOrder(toInbox(o));
    }
  };
  // Orders already waiting when the page loads (silent: sound is for live ones).
  void get<{ items: ApiOrder[] }>('?status=NEW')
    .then((r) => r.items.forEach(push))
    .catch(() => undefined);
  const es = new EventSource(`${BASE}/v1/admin/orders/stream`, { withCredentials: true });
  es.onmessage = (e) => {
    const ev = JSON.parse(e.data) as { order_id: number; status: string };
    if (ev.status === 'NEW')
      void get<ApiOrder>(`/${ev.order_id}`)
        .then(push)
        .catch(() => undefined);
  };
  return () => es.close();
}

/** Short notification beep via WebAudio (no audio asset to ship). */
export function playChime() {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    /* audio not available */
  }
}
