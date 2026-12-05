import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { settings } from '@rf/mocks';
import { altMeta } from '@/lib/seo';
import { areaName, getAreas } from '@/lib/areas';
import { Link } from '@/i18n/routing';
import { ProsePage, ProseSection } from '@/components/prose-page';
import type { Locale } from '@/i18n/routing';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pages.delivery' });
  return { title: t('title'), description: t('lead'), alternates: altMeta(locale, '/delivery') };
}

export default async function DeliveryPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pages.delivery');
  const city = settings.city;
  const areas = await getAreas();

  return (
    <ProsePage title={t('title')} lead={t('lead')}>
      <ProseSection title={t('romeTitle', { city })}>{t('romeBody', { city })}</ProseSection>
      <ProseSection title={t('areasTitle', { city })}>
        <ul className="my-3 flex flex-wrap gap-2">
          {areas.map((a) => (
            <li key={a.slug} className="rounded-full border border-divider px-3 py-1">
              {areaName(a, locale)}
            </li>
          ))}
        </ul>
        {t('areasBody')}{' '}
        <Link href="/contact" className="text-accent-700 underline">
          {t('areasContact')}
        </Link>
      </ProseSection>
      <ProseSection title={t('cutoffTitle')}>{t('cutoffBody', { city })}</ProseSection>
      <ProseSection title={t('photoTitle')}>{t('photoBody')}</ProseSection>
    </ProsePage>
  );
}
