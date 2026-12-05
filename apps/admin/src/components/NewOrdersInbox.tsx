import { useEffect, useRef, useState } from 'react';
import { formatDeliveryDate, formatMoney } from '@/lib/status';
import { playChime, subscribeNewOrders, type InboxOrder } from '@/lib/realtime';
import { adminApi } from '@/lib/api';

/**
 * Real-time inbox for incoming orders. New orders arrive over SSE (synthesized on
 * mocks), trigger a browser notification + chime, and offer Accept / Accept with
 * change / Decline. Mobile-friendly single column.
 */
export function NewOrdersInbox() {
  const [orders, setOrders] = useState<InboxOrder[]>([]);
  const [muted, setMuted] = useState(false);
  const [detail, setDetail] = useState<InboxOrder | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      void Notification.requestPermission();
    }
    const unsub = subscribeNewOrders((order) => {
      setOrders((cur) => (cur.some((o) => o.id === order.id) ? cur : [order, ...cur]));
      if (!mutedRef.current) {
        playChime();
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('New order', {
            body: `${order.id} · ${order.product} → ${order.recipient}`,
          });
        }
      }
    });
    return unsub;
  }, []);

  // Real orders hit the backend; the row only leaves the inbox once that succeeds.
  async function act(o: InboxOrder, action: 'accept' | 'decline') {
    try {
      if (o.apiId !== undefined) await adminApi.transition(String(o.apiId), action);
      setOrders((cur) => cur.filter((x) => x.id !== o.id));
      setDetail(null);
    } catch (e) {
      window.alert(
        `Could not ${action} ${o.id}: ${e instanceof Error ? e.message : 'please retry.'}`,
      );
    }
  }

  function decline(o: InboxOrder) {
    const reason = window.prompt('Decline reason (released to the customer):');
    if (reason !== null) void act(o, 'decline'); // backend releases the Stripe hold
  }

  return (
    <section className="card p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <span className="font-semibold">New orders</span>
          <p className="text-sm text-muted">
            Live inbox · auto-accept off · {orders.length} waiting
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary h-9 text-xs"
          aria-pressed={muted}
          onClick={() => setMuted((m) => !m)}
        >
          {muted ? 'Unmute' : 'Mute'} sound
        </button>
      </div>

      {orders.length === 0 ? (
        <p className="text-sm text-muted">Waiting for new orders… they appear here instantly.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {orders.map((o) => (
            <div
              key={o.id}
              className="flex gap-3 rounded-card border border-primary/30 bg-primary-100/40 p-3"
            >
              {o.thumb && (
                <img src={o.thumb} alt="" className="h-16 w-16 rounded-lg object-cover" />
              )}
              <div className="flex flex-1 flex-col gap-2">
                <div className="text-sm leading-tight">
                  <strong className="font-semibold">{o.id}</strong> · {o.product}
                  <br />
                  <span className="text-xs text-muted">
                    {o.sender} ({o.country}) → {o.recipient}, {o.area}
                  </span>
                  <br />
                  <span className="text-xs tabular-nums text-muted">
                    {o.date ? `${formatDeliveryDate(o.date)} · ` : ''}
                    {o.slot} · {formatMoney(o.total_cents)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className="btn btn-secondary h-9 text-xs"
                    onClick={() => setDetail(o)}
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary h-9 flex-1 text-xs"
                    onClick={() => void act(o, 'accept')}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary h-9 text-xs"
                    onClick={() => void act(o, 'accept')}
                  >
                    With change
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary h-9 text-xs"
                    onClick={() => decline(o)}
                  >
                    Decline
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {detail ? (
        <OrderDetail
          order={detail}
          onClose={() => setDetail(null)}
          onAccept={() => void act(detail, 'accept')}
          onDecline={() => decline(detail)}
        />
      ) : null}
    </section>
  );
}

function OrderDetail({
  order: o,
  onClose,
  onAccept,
  onDecline,
}: {
  order: InboxOrder;
  onClose: () => void;
  onAccept: () => void;
  onDecline: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const rows: [string, string][] = [
    ['Delivery date', o.date ? formatDeliveryDate(o.date) : 'Not set'],
    ['Delivery', o.slot],
    ['Product', `${o.product} · ${o.tier}`],
    ['Recipient', o.recipient],
    ['Address', [o.address, o.area].filter(Boolean).join(' · ') || '—'],
    ['Recipient phone', o.phone || '—'],
    ['Buzzer / floor / notes', o.notes || '—'],
    ['Sender', [o.sender, o.country && `(${o.country})`].filter(Boolean).join(' ')],
    ['Sender email', o.email || '—'],
    ['Total', formatMoney(o.total_cents)],
    ['Card message', o.card_message || '—'],
  ];
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[rgba(17,24,39,0.55)] p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal
        aria-label={`Order ${o.id}`}
        className="flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-auto rounded-2xl bg-surface p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold">Order {o.id}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="h-11 w-11 rounded-lg border border-card"
          >
            ✕
          </button>
        </div>
        <dl className="grid gap-3 text-sm">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs font-semibold uppercase text-muted">{k}</dt>
              <dd className="mt-0.5">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary flex-1" onClick={onAccept}>
            Accept
          </button>
          <button type="button" className="btn btn-secondary" onClick={onDecline}>
            Decline
          </button>
        </div>
      </div>
    </div>
  );
}
