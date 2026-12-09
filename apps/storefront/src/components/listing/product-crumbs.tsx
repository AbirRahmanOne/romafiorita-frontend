'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link, type Locale } from '@/i18n/routing';
import { listingHref, type ListingOccasion } from '@/lib/listing-href';
import { EMPTY_STATE } from '@/lib/listing-url';

/**
 * Breadcrumb + "Back to {occasion}". When the customer came from a listing the `from`
 * param carries that exact URL (filters included); otherwise fall back to the primary
 * occasion. `from` is only honoured if it is one of our own listing paths.
 */
interface Props {
  productName: string;
  occasions: ListingOccasion[];
  primaryId?: string;
}

/**
 * useSearchParams() needs a Suspense boundary or the product page can't prerender.
 * The fallback is the same crumbs without `from`, so static HTML keeps the full breadcrumb.
 */
export function ProductCrumbs(props: Props) {
  return (
    <Suspense fallback={<Crumbs {...props} from="" />}>
      <CrumbsWithFrom {...props} />
    </Suspense>
  );
}

function CrumbsWithFrom(props: Props) {
  return <Crumbs {...props} from={useSearchParams().get('from') ?? ''} />;
}

function Crumbs({ productName, occasions, primaryId, from }: Props & { from: string }) {
  const t = useTranslations('listing');
  const p = useTranslations('product');
  const locale = useLocale() as Locale;

  const fromPath = from.split('?')[0];
  const isOwn = from.startsWith('/') && !from.startsWith('//');
  const fromAll = isOwn && fromPath === listingHref(locale, undefined, EMPTY_STATE);
  const fromOcc = isOwn
    ? occasions.find((o) => listingHref(locale, o, EMPTY_STATE) === fromPath)
    : undefined;

  const occ = fromOcc ?? (fromAll ? undefined : occasions.find((o) => o.id === primaryId));
  const backHref =
    fromOcc || fromAll ? from : occ ? listingHref(locale, occ, EMPTY_STATE) : undefined;

  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-accent-700">
              {t('home')}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href="/occasions" className="hover:text-accent-700">
              {t('occasions')}
            </Link>
          </li>
          {occ ? (
            <>
              <li aria-hidden>/</li>
              <li>
                <a href={backHref} className="hover:text-accent-700">
                  {occ.name}
                </a>
              </li>
            </>
          ) : null}
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-text">
            {productName}
          </li>
        </ol>
      </nav>
      {backHref ? (
        <a href={backHref} className="inline-flex min-h-11 items-center text-accent-700 underline">
          ← {occ ? p('backTo', { occasion: occ.name }) : p('backToAll')}
        </a>
      ) : null}
    </div>
  );
}
