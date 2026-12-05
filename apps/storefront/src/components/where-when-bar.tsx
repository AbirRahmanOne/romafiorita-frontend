'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { DeliveryArea } from '@rf/mocks';
import { areaName } from '@/lib/areas';

/** Postcode / date bar + the chips of Rome areas we deliver to. */
export function WhereWhenBar({ areas }: { areas: DeliveryArea[] }) {
  const t = useTranslations('whereWhen');
  const locale = useLocale();

  return (
    <section className="mx-auto max-w-shell px-4 sm:px-6 lg:px-12">
      <form className="mt-10 flex flex-wrap rounded-md border border-divider bg-surface shadow-md">
        <label className="flex-[2_1_260px] border-r border-divider px-5 py-3.5">
          <span className="block text-xs uppercase tracking-wider text-muted">
            {t('deliverTo')}
          </span>
          <input
            className="mt-1 w-full border-0 bg-transparent p-0 text-lg outline-none"
            placeholder={t('deliverPlaceholder')}
            aria-label={t('deliverTo')}
          />
        </label>
        <label className="flex-1 basis-44 border-r border-divider px-5 py-3.5">
          <span className="block text-xs uppercase tracking-wider text-muted">{t('date')}</span>
          <input
            type="date"
            className="mt-1 w-full border-0 bg-transparent p-0 text-lg outline-none"
            aria-label={t('date')}
          />
        </label>
        <div className="flex items-stretch p-3">
          <button type="submit" className="btn btn-primary w-full px-8 text-base">
            {t('showBouquets')}
          </button>
        </div>
      </form>
      {areas.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">{t('areasLabel')}</span>
          <ul className="flex flex-wrap gap-2">
            {areas.map((a) => (
              <li key={a.slug} className="rounded-full border border-divider bg-surface px-3 py-1">
                {areaName(a, locale)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
