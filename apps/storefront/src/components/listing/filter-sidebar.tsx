'use client';

import { useTranslations } from 'next-intl';
import { FilterGroups, type FilterGroupsProps } from './filter-groups';

/** Desktop (≥1024px) sticky sidebar. Filters apply instantly; price is debounced. */
export function FilterSidebar(
  props: Omit<FilterGroupsProps, 'priceDebounceMs' | 'withSort' | 'idPrefix'>,
) {
  const t = useTranslations('listing');
  return (
    <aside
      aria-label={t('filters')}
      className="sticky top-24 hidden max-h-[calc(100vh-7rem)] w-64 shrink-0 self-start overflow-y-auto pr-2 lg:block"
    >
      <FilterGroups {...props} priceDebounceMs={500} idPrefix="sb" />
    </aside>
  );
}
