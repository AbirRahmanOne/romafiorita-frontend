import { getPathname, type Locale } from '@/i18n/routing';
import { serializeListing, type ListingState } from './listing-url';

export interface ListingOccasion {
  /** canonical id (matches product.occasions) */
  id: string;
  /** slug for the current locale */
  slug: string;
  name: string;
}

/** Localised listing URL (occasion in the path, secondary filters in the query). */
export function listingHref(
  locale: Locale,
  occasion: ListingOccasion | undefined,
  state: ListingState,
): string {
  const base = occasion
    ? getPathname({
        locale,
        href: { pathname: '/occasions/[slug]', params: { slug: occasion.slug } },
      })
    : getPathname({ locale, href: '/occasions' });
  return base + serializeListing(state);
}
