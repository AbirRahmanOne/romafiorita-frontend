'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { queryProducts, type Product } from '@rf/mocks';
import { toQuery, type ListingState } from '@/lib/listing-url';
import type { ListingOccasion } from '@/lib/listing-href';
import { FilterGroups } from './filter-groups';

/**
 * Mobile (<1024px) full-height bottom sheet. Edits a DRAFT; nothing is applied until
 * "Show N results" (live count from the same query the page uses). Native <dialog>
 * gives the focus trap and Escape handling.
 */
export function FilterDrawer({
  open,
  onClose,
  onApply,
  all,
  occasions,
  occasionId,
  state,
}: {
  open: boolean;
  onClose: () => void;
  onApply: (occasionId: string | undefined, state: ListingState) => void;
  all: Product[];
  occasions: ListingOccasion[];
  occasionId?: string;
  state: ListingState;
}) {
  const t = useTranslations('listing');
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(state);
  const [draftOcc, setDraftOcc] = useState(occasionId);

  // each time it opens, start from what the URL currently says
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setDraft(state);
      setDraftOcc(occasionId);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open, state, occasionId]);

  const result = queryProducts(all, toQuery(draftOcc, draft));
  const occCounts = new Map(result.facets.occasions.map((f) => [f.slug, f.count]));
  const allCount = queryProducts(all, toQuery(undefined, draft)).total;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="filter-drawer-title"
      className="m-0 mt-auto h-[100dvh] max-h-none w-full max-w-none bg-bg p-0 backdrop:bg-[rgba(58,31,43,0.5)] lg:hidden"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-divider px-4 py-3">
          <h2 id="filter-drawer-title" className="font-heading text-2xl">
            {t('filters')}
          </h2>
          <button type="button" onClick={onClose} aria-label={t('close')} className="btn btn-icon">
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4">
          <FilterGroups
            occasions={occasions}
            occasionId={draftOcc}
            onOccasion={setDraftOcc}
            occasionCounts={occCounts}
            allCount={allCount}
            state={draft}
            onChange={(patch) => setDraft((d) => ({ ...d, ...patch, page: 1 }))}
            facets={result.facets}
            priceDebounceMs={0}
            withSort
            idPrefix="dr"
          />
        </div>
        <div className="flex items-center gap-3 border-t border-divider bg-surface px-4 py-3">
          <button
            type="button"
            className="min-h-11 text-sm text-accent-700 underline"
            onClick={() => {
              setDraft({
                ...draft,
                flower: [],
                arrangement: [],
                min: undefined,
                max: undefined,
                same_day: false,
                exact_time: false,
              });
            }}
          >
            {t('clearAll')}
          </button>
          <button
            type="button"
            className="btn btn-primary flex-1"
            onClick={() => {
              onApply(draftOcc, draft);
              onClose();
            }}
          >
            <span aria-live="polite">{t('showResults', { count: result.total })}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
