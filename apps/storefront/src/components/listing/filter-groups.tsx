'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { arrangements, flowerTypes, type CatalogResult } from '@rf/mocks';
import type { ListingOccasion } from '@/lib/listing-href';
import { QUICK_RANGES, SORTS, toggle, type ListingState } from '@/lib/listing-url';

export interface FilterGroupsProps {
  occasions: ListingOccasion[];
  occasionId?: string;
  onOccasion: (id: string | undefined) => void;
  occasionCounts: Map<string, number>;
  allCount: number;
  state: ListingState;
  onChange: (patch: Partial<ListingState>) => void;
  facets: CatalogResult['facets'];
  /** debounce for price typing; 0 = immediate (drawer drafts) */
  priceDebounceMs: number;
  /** show a Sort section (mobile drawer only; desktop has the top-right select) */
  withSort?: boolean;
  idPrefix: string;
}

const box = 'h-11 w-full rounded-md border border-divider bg-surface px-3 text-sm';

function Section({
  title,
  children,
  open = true,
}: {
  title: string;
  children: React.ReactNode;
  open?: boolean;
}) {
  return (
    <details open={open} className="group border-b border-divider py-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <span
          aria-hidden
          className="text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
        >
          ⌄
        </span>
      </summary>
      <div className="flex flex-col gap-1 pt-2">{children}</div>
    </details>
  );
}

function Row({
  type,
  name,
  checked,
  disabled,
  onChange,
  label,
  count,
  id,
}: {
  type: 'radio' | 'checkbox';
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  label: string;
  count?: number;
  id: string;
}) {
  return (
    <label
      htmlFor={id}
      className={`flex min-h-11 items-center gap-3 text-sm ${disabled ? 'cursor-not-allowed text-muted/60' : 'cursor-pointer'}`}
    >
      <input
        id={id}
        type={type}
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="h-5 w-5 accent-accent"
      />
      <span className="flex-1">{label}</span>
      {count != null ? <span className="text-xs tabular-nums text-muted">{count}</span> : null}
    </label>
  );
}

function PriceFields({
  state,
  onChange,
  debounceMs,
  idPrefix,
}: {
  state: ListingState;
  onChange: FilterGroupsProps['onChange'];
  debounceMs: number;
  idPrefix: string;
}) {
  const t = useTranslations('listing');
  const locale = useLocale();
  const money = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });
  const [min, setMin] = useState(state.min?.toString() ?? '');
  const [max, setMax] = useState(state.max?.toString() ?? '');
  const timer = useRef<ReturnType<typeof setTimeout>>();

  // keep inputs in sync when the URL/draft changes elsewhere (chips, pills, clear all)
  useEffect(() => {
    setMin(state.min?.toString() ?? '');
    setMax(state.max?.toString() ?? '');
  }, [state.min, state.max]);

  function commit(nextMin: string, nextMax: string) {
    clearTimeout(timer.current);
    const apply = () =>
      onChange({
        min: nextMin === '' ? undefined : Math.max(0, Number(nextMin)),
        max: nextMax === '' ? undefined : Math.max(0, Number(nextMax)),
      });
    if (debounceMs > 0) timer.current = setTimeout(apply, debounceMs);
    else apply();
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  const rangeLabel = (r: (typeof QUICK_RANGES)[number]) =>
    r.min == null
      ? t('rangeUnder', { price: money.format(r.max!) })
      : r.max == null
        ? t('rangeOver', { price: money.format(r.min) })
        : t('rangeBetween', { min: money.format(r.min), max: money.format(r.max) });

  return (
    <>
      <div className="flex gap-3">
        <label
          className="flex flex-1 flex-col gap-1 text-xs text-muted"
          htmlFor={`${idPrefix}-min`}
        >
          {t('minPrice')}
          <input
            id={`${idPrefix}-min`}
            type="number"
            min="0"
            inputMode="numeric"
            value={min}
            onChange={(e) => {
              setMin(e.target.value);
              commit(e.target.value, max);
            }}
            className={box}
          />
        </label>
        <label
          className="flex flex-1 flex-col gap-1 text-xs text-muted"
          htmlFor={`${idPrefix}-max`}
        >
          {t('maxPrice')}
          <input
            id={`${idPrefix}-max`}
            type="number"
            min="0"
            inputMode="numeric"
            value={max}
            onChange={(e) => {
              setMax(e.target.value);
              commit(min, e.target.value);
            }}
            className={box}
          />
        </label>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {QUICK_RANGES.map((r) => {
          const on = state.min === r.min && state.max === r.max;
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange({ min: r.min, max: r.max })}
              className={`min-h-11 rounded-full border px-3.5 text-sm ${
                on
                  ? 'border-accent bg-accent-soft text-accent-700'
                  : 'border-divider hover:border-accent'
              }`}
            >
              {rangeLabel(r)}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** The filter sections shared by the desktop sidebar and the mobile drawer. */
export function FilterGroups(p: FilterGroupsProps) {
  const t = useTranslations('listing');
  const locale = useLocale();
  const label = (o: { name_en: string; name_it: string }) =>
    locale === 'it' ? o.name_it : o.name_en;
  const countOf = (list: { slug: string; count: number }[], slug: string) =>
    list.find((f) => f.slug === slug)?.count ?? 0;

  return (
    <div>
      <Section title={t('occasion')}>
        <Row
          id={`${p.idPrefix}-occ-all`}
          type="radio"
          name={`${p.idPrefix}-occasion`}
          checked={!p.occasionId}
          onChange={() => p.onOccasion(undefined)}
          label={t('all')}
          count={p.allCount}
        />
        {p.occasions.map((o) => (
          <Row
            key={o.id}
            id={`${p.idPrefix}-occ-${o.id}`}
            type="radio"
            name={`${p.idPrefix}-occasion`}
            checked={p.occasionId === o.id}
            onChange={() => p.onOccasion(o.id)}
            label={o.name}
            count={p.occasionCounts.get(o.id) ?? 0}
          />
        ))}
      </Section>

      <Section title={t('price')}>
        <PriceFields
          state={p.state}
          onChange={p.onChange}
          debounceMs={p.priceDebounceMs}
          idPrefix={p.idPrefix}
        />
      </Section>

      <Section title={t('flowerType')}>
        {flowerTypes.map((f) => {
          const n = countOf(p.facets.flower_types, f.slug);
          const on = p.state.flower.includes(f.slug);
          return (
            <Row
              key={f.slug}
              id={`${p.idPrefix}-flower-${f.slug}`}
              type="checkbox"
              name={`${p.idPrefix}-flower`}
              checked={on}
              disabled={n === 0 && !on}
              onChange={() => p.onChange({ flower: toggle(p.state.flower, f.slug) })}
              label={label(f)}
              count={n}
            />
          );
        })}
      </Section>

      <Section title={t('arrangement')}>
        {arrangements.map((a) => {
          const n = countOf(p.facets.arrangements, a.slug);
          const on = p.state.arrangement.includes(a.slug);
          return (
            <Row
              key={a.slug}
              id={`${p.idPrefix}-arr-${a.slug}`}
              type="checkbox"
              name={`${p.idPrefix}-arrangement`}
              checked={on}
              disabled={n === 0 && !on}
              onChange={() => p.onChange({ arrangement: toggle(p.state.arrangement, a.slug) })}
              label={label(a)}
              count={n}
            />
          );
        })}
      </Section>

      <Section title={t('delivery')}>
        <Row
          id={`${p.idPrefix}-same-day`}
          type="checkbox"
          name={`${p.idPrefix}-same-day`}
          checked={p.state.same_day}
          onChange={() => p.onChange({ same_day: !p.state.same_day })}
          label={t('sameDay')}
        />
        <Row
          id={`${p.idPrefix}-exact-time`}
          type="checkbox"
          name={`${p.idPrefix}-exact-time`}
          checked={p.state.exact_time}
          onChange={() => p.onChange({ exact_time: !p.state.exact_time })}
          label={t('exactTime')}
        />
      </Section>

      {p.withSort ? (
        <Section title={t('sort')}>
          {SORTS.map((s) => (
            <Row
              key={s}
              id={`${p.idPrefix}-sort-${s}`}
              type="radio"
              name={`${p.idPrefix}-sort`}
              checked={p.state.sort === s}
              onChange={() => p.onChange({ sort: s })}
              label={t(`sorts.${s}`)}
            />
          ))}
        </Section>
      ) : null}
    </div>
  );
}
