import type { ReactNode } from 'react';
import { Skeleton } from '@rf/ui';
import { useOrder, useTransition } from '@/lib/hooks';
import { adminApi } from '@/lib/api';
import {
  formatDeliveryDate,
  formatMoney,
  LIFECYCLE,
  NEXT_ACTION,
  STATUS_LABEL,
} from '@/lib/status';

export function OrderDrawer({ orderId, onClose }: { orderId: string | null; onClose: () => void }) {
  const { data: order, isLoading } = useOrder(orderId);
  const transition = useTransition();

  if (!orderId) return null;

  const next = order ? NEXT_ACTION[order.status] : undefined;
  const idx = order ? LIFECYCLE.indexOf(order.status) : -1;
  const lines = order?.items?.length
    ? order.items
    : order
      ? [
          {
            name: order.product,
            tier: order.tier,
            quantity: 1,
            unit_price_cents: 0,
            image: null,
            addons: [],
          },
        ]
      : [];
  // Workshop photo wins; otherwise the first product photo. Photo upload is optional.
  const photo = order
    ? (order.bouquet_photo ?? order.image ?? lines.find((l) => l.image)?.image ?? '')
    : '';
  const canUpload = order ? ['new', 'approved', 'out-for-delivery'].includes(order.status) : false;

  function act(action: string, body?: unknown) {
    if (order) transition.mutate({ id: order.id, action, body });
  }

  // Upload the chosen bouquet photo to S3/R2, then attach its URL to the order.
  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await adminApi.uploadImage(file);
    act('photo', { url });
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[rgba(17,24,39,0.55)] p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col gap-5 overflow-auto rounded-2xl bg-surface p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal
      >
        {isLoading || !order ? (
          <Skeleton className="h-96" />
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-sm font-medium text-muted">
                  Order {order.number ?? order.id} · placed {order.placed}
                </span>
                <h2 className="mt-1 text-xl font-bold">
                  {order.product} for {order.recipient}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="h-9 w-9 rounded-lg border border-card"
              >
                ✕
              </button>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <figure className="m-0 flex flex-col gap-2">
                {photo ? (
                  <img
                    src={photo}
                    alt={order.product}
                    className="aspect-square w-full rounded-xl object-cover"
                  />
                ) : (
                  <div className="grid aspect-square w-full place-items-center rounded-xl bg-[#eef0f4] text-sm text-muted">
                    No product photo
                  </div>
                )}
                <figcaption className="text-xs text-muted">
                  {order.bouquet_photo
                    ? 'Workshop photo'
                    : photo
                      ? 'Product photo'
                      : 'No photo yet'}
                </figcaption>
                {canUpload ? (
                  <label className="btn btn-secondary h-9 cursor-pointer text-xs">
                    {order.bouquet_photo
                      ? 'Replace workshop photo'
                      : 'Upload workshop photo (optional)'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={onPhoto}
                    />
                  </label>
                ) : null}
              </figure>

              <div className="flex flex-col gap-3 text-sm">
                <Detail label="Items ordered">
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {lines.map((l, i) => (
                      <li key={i} className="flex items-center gap-3">
                        {l.image ? (
                          <img src={l.image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                        ) : (
                          <span className="h-12 w-12 rounded-lg bg-[#eef0f4]" aria-hidden />
                        )}
                        <span className="flex-1">
                          {l.name}
                          <span className="block text-xs font-normal text-muted">
                            {l.tier ? `${l.tier} · ` : ''}Qty {l.quantity}
                            {l.unit_price_cents ? ` · ${formatMoney(l.unit_price_cents)} each` : ''}
                          </span>
                          {l.addons.length ? (
                            <span className="mt-0.5 block text-xs font-medium text-primary">
                              + {l.addons.map((a) => a.name).join(', ')}
                            </span>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Detail>
                <Detail label="Sender">
                  {order.sender} · {order.country}
                  <div className="text-xs text-muted">{order.email}</div>
                </Detail>
                <Detail label="Deliver to">
                  {order.recipient}
                  <div className="text-xs text-muted">
                    {[order.address, order.area].filter(Boolean).join(' · ')}
                  </div>
                  {order.phone ? (
                    <a href={`tel:${order.phone}`} className="text-xs text-primary underline">
                      {order.phone}
                    </a>
                  ) : null}
                  {order.notes ? <div className="text-xs">{order.notes}</div> : null}
                </Detail>
                <Detail label="Delivery">
                  <span className="tabular-nums">
                    {order.date ? `${formatDeliveryDate(order.date)} · ` : ''}
                    {order.slot}
                    {order.rider ? ` · ${order.rider}` : ''}
                  </span>
                </Detail>
                <Detail label="Card message">
                  <span className="italic">“{order.card_message}”</span>
                </Detail>
                <div className="flex items-center justify-between border-t border-[#eef0f4] pt-3">
                  <span>Total paid</span>
                  <span className="font-bold tabular-nums">{formatMoney(order.total_cents)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Payment</span>
                  <span className="text-xs text-muted">
                    {order.status === 'new' ? 'Authorised (held)' : 'Captured'}
                  </span>
                </div>
              </div>
            </div>

            {/* Status timeline */}
            <div className="flex flex-wrap gap-1.5 text-xs">
              {LIFECYCLE.map((s, i) => (
                <span
                  key={s}
                  className={`flex-1 border-t-[3px] pt-2 font-medium ${
                    i <= idx ? 'border-primary text-primary' : 'border-card text-muted'
                  }`}
                >
                  {STATUS_LABEL[s]}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap justify-end gap-2.5">
              <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
                Print card / note
              </button>
              {order.status !== 'refunded' && order.status !== 'new' ? (
                <button type="button" className="btn btn-secondary" onClick={() => act('refund')}>
                  Refund
                </button>
              ) : null}
              {order.status === 'new' ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => act('decline')}
                  disabled={transition.isPending}
                >
                  Decline
                </button>
              ) : null}
              {next ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={transition.isPending}
                  onClick={() =>
                    act(
                      next.action,
                      next.action === 'dispatch' ? { rider: order.rider } : undefined,
                    )
                  }
                >
                  {next.label}
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="text-xs font-medium text-muted">{label}</span>
      <div className="font-medium">{children}</div>
    </div>
  );
}
