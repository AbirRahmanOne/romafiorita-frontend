import type { Metadata } from 'next';
import type { Locale } from '@/i18n/routing';
import {
  OccasionPage,
  occasionMetadata,
  type RawSearchParams,
} from '@/components/listing/occasion-page';

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<RawSearchParams>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  return occasionMetadata(locale as Locale, slug, await searchParams);
}

export default async function OccasionSlugPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  return <OccasionPage locale={locale as Locale} slug={slug} sp={await searchParams} />;
}
