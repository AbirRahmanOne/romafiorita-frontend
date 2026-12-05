import type { CatalogQuery, SortKey } from '@rf/mocks';

/** Secondary filter state. The occasion lives in the PATH, everything else here. */
export interface ListingState {
  flower: string[];
  arrangement: string[];
  min?: number;
  max?: number;
  same_day: boolean;
  exact_time: boolean;
  sort: SortKey;
  page: number;
}

export const SORTS: SortKey[] = ['featured', 'best_sellers', 'price_asc', 'price_desc', 'newest'];

export const QUICK_RANGES: { id: string; min?: number; max?: number }[] = [
  { id: 'under40', max: 40 },
  { id: '40-60', min: 40, max: 60 },
  { id: '60-80', min: 60, max: 80 },
  { id: '80plus', min: 80 },
];

export const EMPTY_STATE: ListingState = {
  flower: [],
  arrangement: [],
  same_day: false,
  exact_time: false,
  sort: 'featured',
  page: 1,
};

type Raw = URLSearchParams | Record<string, string | string[] | undefined>;

function get(sp: Raw, key: string): string | undefined {
  if (sp instanceof URLSearchParams) return sp.get(key) ?? undefined;
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

const list = (v?: string) => [
  ...new Set(
    (v ?? '')
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean),
  ),
];

function num(v?: string): number | undefined {
  if (v == null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** URL → state. Unknown or malformed values are dropped, never thrown. */
export function parseListing(sp: Raw): ListingState {
  const sort = get(sp, 'sort') as SortKey | undefined;
  const page = Math.floor(Number(get(sp, 'page')));
  return {
    flower: list(get(sp, 'flower')),
    arrangement: list(get(sp, 'arrangement')),
    min: num(get(sp, 'min')),
    max: num(get(sp, 'max')),
    same_day: get(sp, 'same_day') === '1',
    exact_time: get(sp, 'exact_time') === '1',
    sort: sort && SORTS.includes(sort) ? sort : 'featured',
    page: Number.isFinite(page) && page > 1 ? page : 1,
  };
}

/** State → "?a=b" (empty string when nothing is set). Stable key order, defaults omitted. */
export function serializeListing(state: ListingState): string {
  const q = new URLSearchParams();
  if (state.flower.length) q.set('flower', state.flower.join(','));
  if (state.arrangement.length) q.set('arrangement', state.arrangement.join(','));
  if (state.min != null) q.set('min', String(state.min));
  if (state.max != null) q.set('max', String(state.max));
  if (state.same_day) q.set('same_day', '1');
  if (state.exact_time) q.set('exact_time', '1');
  if (state.sort !== 'featured') q.set('sort', state.sort);
  if (state.page > 1) q.set('page', String(state.page));
  const s = q.toString().replace(/%2C/gi, ','); // commas are legal in queries; keep URLs readable
  return s ? `?${s}` : '';
}

/** Any filter or sort at all (page excluded) → page is noindex, canonical = clean URL. */
export function hasSecondaryFilters(state: ListingState): boolean {
  return serializeListing({ ...state, page: 1 }) !== '';
}

export function activeFilterCount(state: ListingState): number {
  return (
    state.flower.length +
    state.arrangement.length +
    (state.min != null || state.max != null ? 1 : 0) +
    Number(state.same_day) +
    Number(state.exact_time)
  );
}

/** Changing a filter always returns to page 1. */
export function withFilters(state: ListingState, patch: Partial<ListingState>): ListingState {
  return { ...state, ...patch, page: patch.page ?? 1 };
}

/** The shared catalog query for this occasion + state. */
export function toQuery(occasion: string | undefined, state: ListingState): CatalogQuery {
  return {
    occasion,
    flower: state.flower,
    arrangement: state.arrangement,
    min: state.min,
    max: state.max,
    same_day: state.same_day,
    exact_time: state.exact_time,
    sort: state.sort,
    page: state.page,
  };
}

/** Toggle a value in a multi-select list. */
export const toggle = (values: string[], v: string): string[] =>
  values.includes(v) ? values.filter((x) => x !== v) : [...values, v];
