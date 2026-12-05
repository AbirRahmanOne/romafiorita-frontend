import type { MetadataRoute } from 'next';
import { cities, journal, romeAreas } from '@rf/mocks';
import { getOccasions, getProducts } from '@/lib/catalog';
import { pathFor, SITE } from '@/lib/seo';
import { routing } from '@/i18n/routing';

type Href = Parameters<typeof pathFor>[1];

/** Indexable routes only. pay/verify/cart/checkout/track/confirmation are excluded. */
function routes(products: { slug: string }[]): Href[] {
  return [
    '/',
    '/occasions',
    '/flower-delivery-rome',
    '/send-flowers-to-italy',
    '/journal',
    '/delivery',
    '/faq',
    '/about',
    '/contact',
    ...products.map((p) => ({ pathname: '/product/[slug]', params: { slug: p.slug } }) as Href),
    ...romeAreas.map(
      (a) => ({ pathname: '/flower-delivery-rome/[area]', params: { area: a.slug } }) as Href,
    ),
    ...cities
      .filter((c) => c.zone !== 'ROME')
      .map((c) => ({ pathname: '/city/[slug]', params: { slug: c.slug } }) as Href),
    ...journal.map((p) => ({ pathname: '/journal/[slug]', params: { slug: p.slug } }) as Href),
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, occ] = await Promise.all([
    getProducts(),
    Promise.all(routing.locales.map(async (l) => [l, await getOccasions(l)] as const)),
  ]);
  const plain = routes(products).flatMap((href) => {
    const languages = Object.fromEntries(
      routing.locales.map((l) => [l, `${SITE}${pathFor(l, href)}`]),
    );
    return routing.locales.map((locale) => ({
      url: `${SITE}${pathFor(locale, href)}`,
      lastModified: new Date(),
      alternates: { languages },
    }));
  });

  // occasion landing pages: the slug differs per locale, so build each locale's own URL
  const byLocale = Object.fromEntries(occ);
  const occasionEntries = (byLocale.en ?? []).flatMap((o) => {
    const slugOf = (l: (typeof routing.locales)[number]) =>
      byLocale[l]?.find((x) => x.id === o.id)?.slug ?? o.slug;
    const url = (l: (typeof routing.locales)[number]) =>
      `${SITE}${pathFor(l, { pathname: '/occasions/[slug]', params: { slug: slugOf(l) } })}`;
    const languages = Object.fromEntries(routing.locales.map((l) => [l, url(l)]));
    return routing.locales.map((l) => ({
      url: url(l),
      lastModified: new Date(),
      alternates: { languages },
    }));
  });

  return [...plain, ...occasionEntries];
}
