import { redirect } from 'next/navigation';
import { getPathname, type Locale } from '@/i18n/routing';

/** Old route → the occasions listing (query string preserved). */
export default async function BouquetsRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { locale } = await params;
  const qs = new URLSearchParams(
    Object.entries(await searchParams).filter((e): e is [string, string] => e[1] != null),
  ).toString();
  redirect(getPathname({ locale: locale as Locale, href: '/occasions' }) + (qs ? `?${qs}` : ''));
}
