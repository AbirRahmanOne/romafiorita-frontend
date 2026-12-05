import {
  arrangements,
  flowerTypes,
  LEGACY_OCCASION_SLUGS,
  occasions,
  type Occasion,
  type Product,
} from './seed';

export type SortKey = 'featured' | 'best_sellers' | 'price_asc' | 'price_desc' | 'newest';

export interface CatalogQuery {
  occasion?: string;
  flower?: string[];
  arrangement?: string[];
  min?: number; // whole euros
  max?: number;
  same_day?: boolean;
  exact_time?: boolean;
  sort?: SortKey;
  page?: number;
  page_size?: number;
}

export interface Facet {
  slug: string;
  count: number;
}

export interface CatalogResult {
  items: Product[];
  total: number;
  page: number;
  page_size: number;
  facets: {
    occasions: Facet[];
    flower_types: Facet[];
    arrangements: Facet[];
    price: { min: number; max: number }; // cents
  };
}

export const PAGE_SIZE = 12;

const norm = (s: string) => s.trim().toLowerCase();

/** Canonical EN slug for an occasion slug (handles legacy backend slugs). */
export function canonicalOccasion(slug: string): string {
  const k = norm(slug);
  return LEGACY_OCCASION_SLUGS[k] ?? k;
}

export function productOccasions(p: Product): string[] {
  const all = p.occasions?.length ? p.occasions : p.occasion ? [p.occasion] : [];
  return [...new Set(all.map(canonicalOccasion))];
}

/** Lowest active-tier price in cents (the "From" price). */
export function fromCents(p: Product): number {
  const prices = p.variants.filter((v) => v.active).map((v) => v.price_cents);
  return prices.length ? Math.min(...prices) : 0;
}

type Pred = (p: Product) => boolean;

function predicates(
  q: CatalogQuery,
): Record<'occasion' | 'flower' | 'arrangement' | 'price' | 'delivery', Pred> {
  const flowers = (q.flower ?? []).map(norm);
  const arrs = (q.arrangement ?? []).map(norm);
  const min = q.min != null ? q.min * 100 : 0;
  const max = q.max != null ? q.max * 100 : Infinity;
  return {
    occasion: (p) => !q.occasion || productOccasions(p).includes(canonicalOccasion(q.occasion)),
    flower: (p) => !flowers.length || flowers.includes(norm(p.flower_type ?? '')),
    arrangement: (p) => !arrs.length || arrs.includes(norm(p.arrangement ?? '')),
    price: (p) => {
      const c = fromCents(p);
      return c >= min && c <= max;
    },
    delivery: (p) =>
      (!q.same_day || p.variants.some((v) => v.active && v.same_day)) &&
      (!q.exact_time || p.variants.some((v) => v.active && v.exact_time)),
  };
}

const tally = (values: string[]): Map<string, number> => {
  const m = new Map<string, number>();
  for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
};

const sorters: Record<SortKey, (a: Product, b: Product) => number> = {
  featured: () => 0,
  best_sellers: (a, b) => (b.popularity ?? 0) - (a.popularity ?? 0),
  price_asc: (a, b) => fromCents(a) - fromCents(b),
  price_desc: (a, b) => fromCents(b) - fromCents(a),
  newest: (a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''),
};

/**
 * The catalog contract (GET /v1/catalog/products) as a pure function. Facet counts
 * apply every filter EXCEPT their own dimension, so options can be switched without
 * dead ends and 0-result options can be disabled.
 */
export function queryProducts(
  all: Product[],
  q: CatalogQuery,
  occasionList: Pick<Occasion, 'slug'>[] = occasions,
): CatalogResult {
  const pr = predicates(q);
  const without = (skip: keyof typeof pr) =>
    all.filter((p) =>
      (Object.keys(pr) as (keyof typeof pr)[]).every((k) => k === skip || pr[k](p)),
    );

  const matched = without('' as never);
  const sorted = q.sort && q.sort !== 'featured' ? [...matched].sort(sorters[q.sort]) : matched;
  const page = Math.max(1, q.page ?? 1);
  const page_size = q.page_size ?? PAGE_SIZE;

  const occCounts = tally(without('occasion').flatMap(productOccasions));
  const flowerCounts = tally(without('flower').map((p) => norm(p.flower_type ?? '')));
  const arrCounts = tally(without('arrangement').map((p) => norm(p.arrangement ?? '')));
  const prices = all.map(fromCents).filter((c) => c > 0);

  return {
    // pages accumulate ("Load more"): items = first page * page_size
    items: sorted.slice(0, page * page_size),
    total: sorted.length,
    page,
    page_size,
    facets: {
      occasions: occasionList.map((o) => ({ slug: o.slug, count: occCounts.get(o.slug) ?? 0 })),
      flower_types: flowerTypes.map((f) => ({
        slug: f.slug,
        count: flowerCounts.get(f.slug) ?? 0,
      })),
      arrangements: arrangements.map((a) => ({ slug: a.slug, count: arrCounts.get(a.slug) ?? 0 })),
      price: {
        min: prices.length ? Math.min(...prices) : 0,
        max: prices.length ? Math.max(...prices) : 0,
      },
    },
  };
}

/** An occasion is "seasonal active" when today (Europe/Rome) is inside its yearly window. */
export function isSeasonalActive(o: Pick<Occasion, 'season'>, now = new Date()): boolean {
  if (!o.season) return false;
  const md = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    month: '2-digit',
    day: '2-digit',
  })
    .format(now)
    .replace('/', '-');
  const { start, end } = o.season;
  return start <= end ? md >= start && md <= end : md >= start || md <= end;
}

/** Occasions for display: seasonal-active first, then by `sort`. */
export function orderOccasions<T extends Pick<Occasion, 'season' | 'sort'>>(
  list: T[],
  now = new Date(),
): T[] {
  return [...list].sort(
    (a, b) =>
      Number(isSeasonalActive(b, now)) - Number(isSeasonalActive(a, now)) || a.sort - b.sort,
  );
}
