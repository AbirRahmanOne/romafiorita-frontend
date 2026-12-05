import {
  addons,
  canonicalOccasion,
  isSeasonalActive,
  occasions as seedOccasions,
  orderOccasions,
  products,
  queryProducts,
  reviews,
  type Addon,
  type Occasion,
  type Product,
} from '@rf/mocks';

/**
 * Catalog data. In mock mode this reads the seed directly; live mode calls
 * GET /v1/catalog/*. Facets/pagination are computed with the shared `queryProducts`
 * until the backend ships them (see docs/api-gaps.md). Reviews come back empty by
 * design so the block hides (content-rules).
 */

const unsplash = (id: string, w = 600, h = 750) =>
  `https://images.unsplash.com/${id}?w=${w}&h=${h}&fit=crop&q=75&auto=format`;

const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === 'true';
const API = process.env.NEXT_PUBLIC_API_BASE_URL ?? '';
const REVALIDATE_SECONDS = 60; // new/edited products show up within a minute
const PLACEHOLDER_IMG = unsplash('photo-1572454591674-2739f30d8c40', 400, 500);

/** Server-side fetch of the public catalog, ISR-cached. Never throws (build-safe). */
async function api<T>(path: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(`${API}/v1/catalog${path}`, {
      next: { revalidate: REVALIDATE_SECONDS },
      // Unreachable API must not hang the build (Collecting page data) — fall back instead.
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? ((await res.json()) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface ApiProduct extends Omit<
  Product,
  | 'subtitle'
  | 'category'
  | 'occasion'
  | 'occasions'
  | 'flower_type'
  | 'arrangement'
  | 'popularity'
  | 'created_at'
  | 'variants'
> {
  flower_type: string | null;
  subtitle: string | null;
  category: string | null;
  occasion: string | null;
  occasions?: string[];
  arrangement?: string | null;
  popularity?: number;
  created_at?: string;
  variants: (Omit<Product['variants'][number], 'description_it' | 'description_en'> & {
    description_it: string | null;
    description_en: string | null;
  })[];
}

function toProduct(p: ApiProduct): Product {
  const occs = (p.occasions?.length ? p.occasions : p.occasion ? [p.occasion] : []).map(
    canonicalOccasion,
  );
  return {
    ...p,
    subtitle: p.subtitle ?? '',
    occasion: occs[0] ?? '',
    occasions: occs,
    arrangement: p.arrangement ?? '',
    popularity: p.popularity ?? 0,
    created_at: p.created_at ?? '',
    flower_type: (p.flower_type ?? '').toLowerCase(),
    category: (p.category ?? 'Seasonal') as Product['category'],
    // The product grid renders images[0]; fall back so a photo-less product doesn't crash it.
    images: p.images.length ? p.images : [PLACEHOLDER_IMG],
    variants: p.variants.map((v) => ({
      ...v,
      description_it: v.description_it ?? '',
      description_en: v.description_en ?? '',
    })),
  };
}

export async function getProducts(locale = 'en'): Promise<Product[]> {
  if (USE_MOCKS) return products;
  const r = await api<{ items: ApiProduct[] }>(`/products?locale=${locale}`, { items: [] });
  return r.items.map(toProduct);
}

export async function getProduct(slug: string, locale = 'en'): Promise<Product | undefined> {
  if (USE_MOCKS) return products.find((p) => p.slug === slug);
  const p = await api<ApiProduct | null>(
    `/products/${encodeURIComponent(slug)}?locale=${locale}`,
    null,
  );
  return p ? toProduct(p) : undefined;
}

export async function getAddons(): Promise<Addon[]> {
  if (USE_MOCKS) return addons;
  return (await api<{ items: Addon[] }>('/addons', { items: [] })).items;
}

/** Locale-resolved occasion for display, links and SEO. */
export interface OccasionView {
  /** canonical EN slug (matches product.occasions) */
  id: string;
  /** slug for the requested locale (used in URLs) */
  slug: string;
  name: string;
  image: string;
  intro: string;
  seoTitle: string;
  seoDescription: string;
  seasonal: boolean;
  sort: number;
}

function toView(o: Occasion, locale: string): OccasionView {
  const it = locale === 'it';
  return {
    id: o.slug,
    slug: it ? o.slug_it : o.slug,
    name: it ? o.name_it : o.name_en,
    image: o.image,
    intro: it ? o.intro_it : o.intro_en,
    seoTitle: it ? o.seo_title_it : o.seo_title_en,
    seoDescription: it ? o.seo_description_it : o.seo_description_en,
    seasonal: isSeasonalActive(o),
    sort: o.sort,
  };
}

/**
 * Occasions (seasonal-active first). Live mode merges the backend list with seed
 * metadata (images, intro, SEO, IT slugs) until the admin-managed fields ship.
 */
export async function getOccasions(locale = 'en'): Promise<OccasionView[]> {
  if (USE_MOCKS) return orderOccasions(seedOccasions).map((o) => toView(o, locale));
  const r = await api<{ items: { slug: string; name_en?: string; name_it?: string }[] }>(
    `/occasions?locale=${locale}`,
    { items: [] },
  );
  const merged = r.items.length
    ? r.items.map((item, i) => {
        const id = canonicalOccasion(item.slug);
        const seed = seedOccasions.find((o) => o.slug === id);
        return seed
          ? {
              ...seed,
              name_en: item.name_en ?? seed.name_en,
              name_it: item.name_it ?? seed.name_it,
            }
          : ({
              ...seedOccasions[0]!,
              slug: id,
              slug_it: id,
              name_en: item.name_en ?? id,
              name_it: item.name_it ?? item.name_en ?? id,
              image: unsplash('photo-1522673607200-164d1b6ce486'),
              sort: 100 + i,
              season: undefined,
            } as Occasion);
      })
    : seedOccasions;
  return orderOccasions(merged).map((o) => toView(o, locale));
}

/** Find an occasion from a URL slug in either language (old links keep working). */
export async function findOccasion(
  slug: string,
  locale: string,
): Promise<{ occasion: OccasionView; canonicalSlug: string } | undefined> {
  const list = await getOccasions(locale);
  const id = canonicalOccasion(slug);
  const bySlug = list.find((o) => o.slug === slug) ?? list.find((o) => o.id === id);
  if (bySlug) return { occasion: bySlug, canonicalSlug: bySlug.slug };
  // IT slug given on an EN URL (or vice versa)
  const seed = seedOccasions.find((o) => o.slug_it === slug);
  const other = seed && list.find((o) => o.id === seed.slug);
  return other ? { occasion: other, canonicalSlug: other.slug } : undefined;
}

/** "More for {occasion}": same occasion, excluding the current product. */
export async function getMoreForOccasion(
  occasionId: string,
  excludeSlug: string,
  limit = 4,
  locale = 'en',
): Promise<Product[]> {
  const all = await getProducts(locale);
  return queryProducts(all, { occasion: occasionId, page_size: limit + 1 })
    .items.filter((p) => p.slug !== excludeSlug)
    .slice(0, limit);
}

export function getReviews(): unknown[] {
  return reviews;
}

/** Lowest active-tier price in cents (for "from €X" cards). */
export function fromPriceCents(product: Product): number {
  const active = product.variants.filter((v) => v.active);
  return Math.min(...active.map((v) => v.price_cents));
}

export function activeTierCount(product: Product): number {
  return product.variants.filter((v) => v.active).length;
}

/** Home "most sent this week": top sellers; if there are no sales yet, a random pick. */
export function pickMostSent(products: Product[], n = 4): Product[] {
  const sold = products.filter((p) => p.popularity > 0).sort((a, b) => b.popularity - a.popularity);
  const rest = products.filter((p) => p.popularity <= 0).sort(() => Math.random() - 0.5);
  return [...sold, ...rest].slice(0, n);
}
