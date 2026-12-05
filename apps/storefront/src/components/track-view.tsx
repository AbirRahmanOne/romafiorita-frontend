'use client';

import { useLocale, useTranslations } from 'next-intl';
import { formatMoney } from '@rf/ui';
import type { TrackResult } from '@/lib/api';

/** Order timeline shared by the guest track link and the signed-in account page. */
export function TrackView({ data }: { data: TrackResult }) {
  const t = useTranslations('track');
  const tp = useTranslations('product');
  const locale = useLocale();

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <h1 className="font-heading text-4xl">{t('title', { number: data.order_number })}</h1>

      {data.items.length ? (
        <ul className="mt-4 flex flex-col gap-1 text-sm text-muted">
          {data.items.map((it, i) => (
            <li key={`${it.name}-${i}`}>
              {it.name} · {tp(`tiers.${it.tier}`)}
            </li>
          ))}
        </ul>
      ) : null}

      <ol className="mt-8 flex flex-col gap-0">
        {data.timeline.map((step) => (
          <li key={step.status} className="flex items-center gap-3 border-b border-divider py-3">
            <span
              className={`grid h-6 w-6 place-items-center rounded-full text-xs ${
                step.done ? 'bg-accent text-white' : 'bg-divider/50 text-muted'
              }`}
            >
              {step.done ? '✓' : ''}
            </span>
            <span className={step.done ? 'font-medium' : 'text-muted'}>
              {t(`status.${step.status.toLowerCase().replace(/_/g, '-')}`)}
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-6 flex justify-between text-sm">
        <span className="text-muted">{t('slot')}</span>
        <span className="tabular-nums">{data.delivery_slot}</span>
      </div>
      <div className="mt-2 flex justify-between text-sm">
        <span className="text-muted">Total</span>
        <span className="tabular-nums">{formatMoney(data.total_cents, locale)}</span>
      </div>
    </div>
  );
}
