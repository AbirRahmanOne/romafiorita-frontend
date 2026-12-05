'use client';

import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { fromCents, type Product } from '@rf/mocks';
import { Link } from '@/i18n/routing';

/** Product cards as on the home page: 4:5 image, tags, "FROM €X"; hover shows the 2nd photo. */
export function ListingGrid({ products, from }: { products: Product[]; from: string }) {
  const t = useTranslations('listing');
  const locale = useLocale();
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });

  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 xl:grid-cols-4">
      {products.map((p) => (
        <li key={p.slug}>
          <Link
            href={{
              pathname: '/product/[slug]',
              params: { slug: p.slug },
              query: from ? { from } : undefined,
            }}
            className="group flex flex-col gap-3 text-text"
          >
            <div className="relative overflow-hidden rounded-md">
              <Image
                src={p.images[0]!}
                alt={p.name}
                width={600}
                height={750}
                sizes="(min-width:1280px) 25vw, (min-width:640px) 33vw, 50vw"
                className="aspect-[4/5] w-full object-cover"
              />
              {p.images[1] ? (
                <Image
                  src={p.images[1]}
                  alt=""
                  aria-hidden
                  width={600}
                  height={750}
                  sizes="(min-width:1280px) 25vw, (min-width:640px) 33vw, 50vw"
                  className="absolute inset-0 aspect-[4/5] w-full object-cover opacity-0 transition-opacity group-hover:opacity-100 motion-reduce:transition-none"
                />
              ) : null}
              {p.tags.length ? (
                <span className="absolute left-3.5 top-3.5 flex flex-wrap gap-1.5">
                  {p.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent-700"
                    >
                      {tag}
                    </span>
                  ))}
                </span>
              ) : null}
            </div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col">
                <span className="font-heading text-2xl leading-tight">{p.name}</span>
                <span className="text-sm text-muted">{p.subtitle}</span>
              </div>
              <span className="whitespace-nowrap text-right font-heading text-lg tabular-nums">
                <span className="block font-body text-[11px] uppercase tracking-wider text-muted">
                  {t('from')}
                </span>
                {money.format(fromCents(p) / 100)}
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
