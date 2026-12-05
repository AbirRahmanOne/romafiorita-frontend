import type { ReactNode } from 'react';
import { notFound, redirect } from 'next/navigation';
import { findOccasion } from '@/lib/catalog';
import { getPathname, type Locale } from '@/i18n/routing';

/**
 * Validate the slug BEFORE loading.tsx starts streaming, so unknown slugs return a real
 * 404 and old/other-language slugs a real redirect (a page can't, once streaming began).
 */
export default async function OccasionSlugLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const found = await findOccasion(slug, locale);
  if (!found) notFound();
  if (found.canonicalSlug !== slug) {
    redirect(
      getPathname({
        locale: locale as Locale,
        href: { pathname: '/occasions/[slug]', params: { slug: found.canonicalSlug } },
      }),
    );
  }
  return children;
}
