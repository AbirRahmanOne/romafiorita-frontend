import type { Metadata } from 'next';
import type { Locale } from '@/i18n/routing';
import {
  OccasionPage,
  occasionMetadata,
  type RawSearchParams,
} from '@/components/listing/occasion-page';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<RawSearchParams> };

// Reads searchParams (canonical/noindex rules) → rendered per request; the catalog fetch is ISR-cached.
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  return occasionMetadata(locale as Locale, undefined, await searchParams);
}

export default async function AllOccasionsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  return <OccasionPage locale={locale as Locale} sp={await searchParams} />;
}
