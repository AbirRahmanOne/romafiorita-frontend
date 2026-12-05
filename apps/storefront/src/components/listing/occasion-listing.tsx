'use client';

import { useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { arrangements, flowerTypes, queryProducts, type Product } from '@rf/mocks';
import type { Locale } from '@/i18n/routing';
import { listingHref, type ListingOccasion } from '@/lib/listing-href';
import {
  EMPTY_STATE,
  SORTS,
  activeFilterCount,
  parseListing,
  toQuery,
  withFilters,
  type ListingState,
} from '@/lib/listing-url';
import { OccasionChips } from './occasion-chips';
import { FilterSidebar } from './filter-sidebar';
import { FilterDrawer } from './filter-drawer';
import { ListingGrid } from './listing-grid';
import { Link } from '@/i18n/routing';

/**
 * The URL is the single source of truth: occasion in the path, everything else in the
 * query. Every change pushes a history entry, so back/forward and shared links restore
 * the exact state. Results/facets are computed locally from the same query contract
 * the API exposes (see docs/api-gaps.md) — instant, no apply button on desktop.
 */
export function OccasionListing({
  all,
  occasions,
  occasionId,
}: {
  all: Product[];
  occasions: ListingOccasion[];
  occasionId?: string;
}) {
  const t = useTranslations('listing');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const state = useMemo(() => parseListing(sp), [sp]);
  const [drawer, setDrawer] = useState(false);

  const occasion = occasions.find((o) => o.id === occasionId);
  const result = useMemo(
    () => queryProducts(all, toQuery(occasionId, state)),
    [all, occasionId, state],
  );
  const occCounts = useMemo(
    () => new Map(result.facets.occasions.map((f) => [f.slug, f.count])),
    [result],
  );
  const allCount = useMemo(() => queryProducts(all, toQuery(undefined, state)).total, [all, state]);

  const go = (occ: ListingOccasion | undefined, next: ListingState) =>
    router.push(listingHref(locale, occ, next), { scroll: false });
  const change = (patch: Partial<ListingState>) => go(occasion, withFilters(state, patch));
  const switchOccasion = (id: string | undefined) =>
    go(
      occasions.find((o) => o.id === id),
      { ...state, page: 1 },
    );
  const clearAll = () => go(occasion, { ...EMPTY_STATE });
  // Empty state: if the occasion itself has no products, clearing filters alone changes nothing — leave it too.
  const occasionHasItems = useMemo(
    () => queryProducts(all, toQuery(occasionId, EMPTY_STATE)).total > 0,
    [all, occasionId],
  );
  const clearEmpty = () => go(occasionHasItems ? occasion : undefined, { ...EMPTY_STATE });

  const filterCount = activeFilterCount(state);
  const from = pathname + (sp.toString() ? `?${sp.toString()}` : '');
  const shown = result.items;
  const pages = Math.max(1, Math.ceil(result.total / result.page_size));

  const label = (list: { slug: string; name_en: string; name_it: string }[], slug: string) => {
    const o = list.find((x) => x.slug === slug);
    return o ? (locale === 'it' ? o.name_it : o.name_en) : slug;
  };
  const money = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });
  const pills: { key: string; text: string; remove: () => void }[] = [
    ...state.flower.map((f) => ({
      key: `f-${f}`,
      text: label(flowerTypes, f),
      remove: () => change({ flower: state.flower.filter((x) => x !== f) }),
    })),
    ...state.arrangement.map((a) => ({
      key: `a-${a}`,
      text: label(arrangements, a),
      remove: () => change({ arrangement: state.arrangement.filter((x) => x !== a) }),
    })),
    ...(state.min != null || state.max != null
      ? [
          {
            key: 'price',
            text:
              state.min != null && state.max != null
                ? t('rangeBetween', { min: money.format(state.min), max: money.format(state.max) })
                : state.max != null
                  ? t('rangeUnder', { price: money.format(state.max) })
                  : t('rangeOver', { price: money.format(state.min!) }),
            remove: () => change({ min: undefined, max: undefined }),
          },
        ]
      : []),
    ...(state.same_day
      ? [{ key: 'sd', text: t('sameDay'), remove: () => change({ same_day: false }) }]
      : []),
    ...(state.exact_time
      ? [{ key: 'et', text: t('exactTime'), remove: () => change({ exact_time: false }) }]
      : []),
  ];

  return (
    <>
      <div className="mt-6">
        <OccasionChips
          occasions={occasions}
          activeId={occasionId}
          counts={occCounts}
          allCount={allCount}
          state={state}
        />
      </div>

      <div className="mt-6 flex items-center justify-between gap-4">
        <p aria-live="polite" className="text-sm text-muted">
          {t('results', { count: result.total })}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="btn btn-secondary lg:hidden"
            onClick={() => setDrawer(true)}
          >
            {t('filterSort')}
            {filterCount ? ` (${filterCount})` : ''}
          </button>
          <label className="hidden items-center gap-2 text-sm lg:flex">
            {t('sort')}
            <select
              value={state.sort}
              onChange={(e) => change({ sort: e.target.value as ListingState['sort'] })}
              className="h-11 rounded-md border border-divider bg-surface px-3"
            >
              {SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(`sorts.${s}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {pills.length ? (
        <ul aria-label={t('activeFilters')} className="mt-4 flex flex-wrap items-center gap-2">
          {pills.map((p) => (
            <li key={p.key}>
              <button
                type="button"
                onClick={p.remove}
                aria-label={t('remove', { label: p.text })}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent-soft px-3.5 text-sm text-accent-700"
              >
                {p.text} <span aria-hidden>×</span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={clearAll}
              className="min-h-11 px-2 text-sm text-accent-700 underline"
            >
              {t('clearAll')}
            </button>
          </li>
        </ul>
      ) : null}

      <div className="mt-6 flex gap-10">
        <FilterSidebar
          occasions={occasions}
          occasionId={occasionId}
          onOccasion={switchOccasion}
          occasionCounts={occCounts}
          allCount={allCount}
          state={state}
          onChange={change}
          facets={result.facets}
        />

        <div className="min-w-0 flex-1">
          {shown.length ? (
            <>
              <ListingGrid products={shown} from={from} />
              {result.page < pages ? (
                <div className="mt-12 flex justify-center">
                  <button
                    type="button"
                    className="btn btn-secondary px-8"
                    onClick={() => go(occasion, { ...state, page: result.page + 1 })}
                  >
                    {t('loadMore')}
                  </button>
                </div>
              ) : null}
              {pages > 1 ? (
                <nav
                  aria-label={t('pagination')}
                  className="mt-6 flex flex-wrap justify-center gap-2 text-sm"
                >
                  {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                    <a
                      key={n}
                      href={listingHref(locale, occasion, { ...state, page: n })}
                      aria-current={n === result.page ? 'page' : undefined}
                      className={`inline-flex h-11 min-w-11 items-center justify-center rounded-full px-3 ${
                        n === result.page ? 'bg-accent text-white' : 'border border-divider'
                      }`}
                    >
                      <span className="sr-only">{t('pageN', { n })}</span>
                      <span aria-hidden>{n}</span>
                    </a>
                  ))}
                </nav>
              ) : null}
            </>
          ) : (
            <div className="flex flex-col items-start gap-4 py-12">
              <h2 className="font-heading text-3xl">{t('emptyTitle')}</h2>
              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn btn-primary" onClick={clearEmpty}>
                  {t('clearFilters')}
                </button>
                <Link href="/occasions" className="btn btn-secondary">
                  {t('seeAll')}
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      <FilterDrawer
        open={drawer}
        onClose={() => setDrawer(false)}
        onApply={(occId, next) =>
          go(
            occasions.find((o) => o.id === occId),
            { ...next, page: 1 },
          )
        }
        all={all}
        occasions={occasions}
        occasionId={occasionId}
        state={state}
      />
    </>
  );
}
