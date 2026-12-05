'use client';

import { useEffect, useRef } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import { listingHref, type ListingOccasion } from '@/lib/listing-href';
import type { ListingState } from '@/lib/listing-url';

/**
 * Horizontal, scrollable occasion pills. Real <a> links (crawlable); the active one is
 * filled pink and scrolled into view. Switching keeps the other filters.
 */
export function OccasionChips({
  occasions,
  activeId,
  counts,
  allCount,
  state,
}: {
  occasions: ListingOccasion[];
  activeId?: string;
  counts: Map<string, number>;
  allCount: number;
  state: ListingState;
}) {
  const t = useTranslations('listing');
  const locale = useLocale() as Locale;
  const active = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    active.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [activeId]);

  const chip = (isActive: boolean) =>
    `inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm transition-colors motion-reduce:transition-none ${
      isActive
        ? 'border-accent bg-accent text-white'
        : 'border-divider bg-surface text-text hover:border-accent'
    }`;
  const count = (n: number, isActive: boolean) => (
    <span className={`text-xs tabular-nums ${isActive ? 'text-white/90' : 'text-muted'}`}>{n}</span>
  );

  return (
    <nav aria-label={t('chipsLabel')} className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      <ul className="flex gap-2.5">
        <li>
          <a
            href={listingHref(locale, undefined, { ...state, page: 1 })}
            aria-current={!activeId ? 'page' : undefined}
            ref={!activeId ? active : undefined}
            className={chip(!activeId)}
          >
            {t('all')} {count(allCount, !activeId)}
          </a>
        </li>
        {occasions.map((o) => {
          const isActive = o.id === activeId;
          return (
            <li key={o.id}>
              <a
                href={listingHref(locale, o, { ...state, page: 1 })}
                aria-current={isActive ? 'page' : undefined}
                ref={isActive ? active : undefined}
                className={chip(isActive)}
              >
                {o.name} {count(counts.get(o.id) ?? 0, isActive)}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
