import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import {
  getAddons,
  getMoreForOccasion,
  getOccasions,
  getProduct,
  getProducts,
} from '@/lib/catalog';
import { productOccasions } from '@rf/mocks';
import { breadcrumbLd } from '@/lib/seo';
import { getPathname, type Locale } from '@/i18n/routing';
import { ProductCrumbs } from '@/components/listing/product-crumbs';
import { Link } from '@/i18n/routing';
import { ProductDetail } from '@/components/product-detail';

// Unlisted/new slugs render on demand and are cached (dynamicParams default true).
export async function generateStaticParams() {
  return (await getProducts()).map((p) => ({ slug: p.slug }));
}

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await getProduct(slug, locale);
  if (!product) return {};
  return {
    title: product.name,
    description: product.subtitle,
    alternates: { canonical: `/product/${slug}` },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const product = await getProduct(slug, locale);
  if (!product) notFound();

  const t = await getTranslations('product');
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
  const occasions = await getOccasions(locale);
  const mine = productOccasions(product)
    .map((id) => occasions.find((o) => o.id === id))
    .filter((o): o is NonNullable<typeof o> => !!o);
  const primary = mine[0];
  const related = primary ? await getMoreForOccasion(primary.id, slug, 4, locale) : [];
  const loc = locale as Locale;
  const crumbLd = breadcrumbLd([
    { name: 'Home', path: getPathname({ locale: loc, href: '/' }) },
    { name: t('crumbOccasions'), path: getPathname({ locale: loc, href: '/occasions' }) },
    ...(primary
      ? [
          {
            name: primary.name,
            path: getPathname({
              locale: loc,
              href: { pathname: '/occasions/[slug]', params: { slug: primary.slug } },
            }),
          },
        ]
      : []),
    {
      name: product.name,
      path: getPathname({ locale: loc, href: { pathname: '/product/[slug]', params: { slug } } }),
    },
  ]);
  const active = product.variants.filter((v) => v.active);
  const low = Math.min(...active.map((v) => v.price_cents)) / 100;
  const high = Math.max(...active.map((v) => v.price_cents)) / 100;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.subtitle,
    image: product.images,
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'EUR',
      lowPrice: low,
      highPrice: high,
      offerCount: active.length,
    },
  };

  return (
    <div className="mx-auto max-w-shell px-4 py-12 sm:px-6 lg:px-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbLd) }}
      />
      <ProductCrumbs
        productName={product.name}
        occasions={occasions.map((o) => ({ id: o.id, slug: o.slug, name: o.name }))}
        primaryId={primary?.id}
      />
      <ProductDetail
        product={product}
        addons={await getAddons()}
        perfectFor={
          mine.length ? (
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium">{t('perfectFor')}</p>
              <ul className="flex flex-wrap gap-2">
                {mine.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={{ pathname: '/occasions/[slug]', params: { slug: o.slug } }}
                      className="inline-flex min-h-11 items-center rounded-full border border-divider px-4 text-sm hover:border-accent"
                    >
                      {o.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null
        }
      />

      {related.length ? (
        <section className="mt-20">
          <h2 className="mb-6 font-heading text-3xl">
            {t('moreFor', { occasion: primary!.name })}
          </h2>
          <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-4">
            {related.map((p) => {
              const activeR = p.variants.filter((v) => v.active);
              const fromCents = Math.min(...activeR.map((v) => v.price_cents));
              return (
                <Link
                  key={p.slug}
                  href={{ pathname: '/product/[slug]', params: { slug: p.slug } }}
                  className="flex flex-col gap-2 text-text"
                >
                  <Image
                    src={p.images[0]!}
                    alt={p.name}
                    width={400}
                    height={500}
                    className="aspect-[4/5] w-full rounded-md object-cover"
                  />
                  <span className="font-heading text-xl">{p.name}</span>
                  <span className="text-sm tabular-nums text-muted">
                    {t('from')} {money.format(fromCents / 100)}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
