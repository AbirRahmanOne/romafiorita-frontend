import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { queryProducts } from '@rf/mocks';
import { findOccasion, getOccasions, getProducts } from '@/lib/catalog';
import { breadcrumbLd, JsonLd, SITE } from '@/lib/seo';
import { getPathname, Link, routing, type Locale } from '@/i18n/routing';
import { hasSecondaryFilters, parseListing, serializeListing, toQuery } from '@/lib/listing-url';
import { OccasionListing } from './occasion-listing';

export type RawSearchParams = Record<string, string | string[] | undefined>;

const hrefFor = (slug?: string) =>
  slug ? ({ pathname: '/occasions/[slug]', params: { slug } } as const) : ('/occasions' as const);

/** Title/description from the occasion (API-managed); canonical + robots per the filter rules. */
export async function occasionMetadata(
  locale: Locale,
  slug: string | undefined,
  sp: RawSearchParams,
): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'listing' });
  const found = slug ? await findOccasion(slug, locale) : undefined;
  if (slug && !found) return {};
  const state = parseListing(sp);
  const filtered = hasSecondaryFilters(state);

  const clean = getPathname({ locale, href: hrefFor(found?.occasion.slug) });
  const languages: Record<string, string> = {};
  for (const l of routing.locales) {
    const other = found
      ? (await getOccasions(l)).find((o) => o.id === found.occasion.id)
      : undefined;
    languages[l] = getPathname({ locale: l, href: hrefFor(other?.slug) });
  }
  languages['x-default'] = languages.en!;

  return {
    title: { absolute: found?.occasion.seoTitle ?? t('seoAllTitle') },
    description: found?.occasion.seoDescription ?? t('seoAllDescription'),
    // filtered/sorted → clean canonical + noindex,follow; ?page=N (no filters) → self-canonical, indexable
    alternates: {
      canonical:
        !filtered && state.page > 1
          ? `${clean}${serializeListing({ ...state, page: state.page })}`
          : clean,
      languages,
    },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export async function OccasionPage({
  locale,
  slug,
  sp,
}: {
  locale: Locale;
  slug?: string;
  sp: RawSearchParams;
}) {
  setRequestLocale(locale);
  const t = await getTranslations('listing');
  const found = slug ? await findOccasion(slug, locale) : undefined;
  if (slug && !found) notFound();
  const state = parseListing(sp);

  // old links (legacy or other-language slugs) → the canonical localised URL
  if (found && found.canonicalSlug !== slug) {
    redirect(getPathname({ locale, href: hrefFor(found.canonicalSlug) }) + serializeListing(state));
  }

  const [all, occasions] = await Promise.all([getProducts(locale), getOccasions(locale)]);
  const result = queryProducts(all, toQuery(found?.occasion.id, state));
  const title = found?.occasion.name ?? t('allTitle');
  const intro = found?.occasion.intro ?? t('allIntro');

  const crumbs = [
    { name: t('home'), path: getPathname({ locale, href: '/' }) },
    { name: t('occasions'), path: getPathname({ locale, href: '/occasions' }) },
    ...(found
      ? [
          {
            name: found.occasion.name,
            path: getPathname({ locale, href: hrefFor(found.occasion.slug) }),
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-shell px-4 py-10 sm:px-6 lg:px-12">
      <JsonLd data={breadcrumbLd(crumbs)} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          itemListElement: result.items.map((p, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: p.name,
            url: `${SITE}${getPathname({ locale, href: { pathname: '/product/[slug]', params: { slug: p.slug } } })}`,
          })),
        }}
      />

      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-accent-700">
              {t('home')}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            {found ? (
              <Link href="/occasions" className="hover:text-accent-700">
                {t('occasions')}
              </Link>
            ) : (
              <span aria-current="page" className="text-text">
                {t('occasions')}
              </span>
            )}
          </li>
          {found ? (
            <>
              <li aria-hidden>/</li>
              <li aria-current="page" className="text-text">
                {found.occasion.name}
              </li>
            </>
          ) : null}
        </ol>
      </nav>

      <h1 className="font-heading text-5xl leading-none lg:text-6xl">{title}</h1>
      <p className="mt-3 max-w-2xl text-muted">{intro}</p>

      <OccasionListing
        all={all}
        occasions={occasions.map((o) => ({ id: o.id, slug: o.slug, name: o.name }))}
        occasionId={found?.occasion.id}
      />
    </div>
  );
}
