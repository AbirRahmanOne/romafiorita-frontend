import { getLocale, getTranslations } from 'next-intl/server';
import type { DeliveryArea } from '@rf/mocks';
import { Link } from '@/i18n/routing';
import { areaName } from '@/lib/areas';

/** "We deliver to" — the Rome areas our own riders cover (admin-managed list). */
export async function CitiesList({ city, areas }: { city: string; areas: DeliveryArea[] }) {
  const t = await getTranslations('cities');
  const locale = await getLocale();

  return (
    <section className="mt-20 border-y border-divider lg:mt-28">
      <div className="mx-auto max-w-shell px-4 py-14 sm:px-6 lg:px-12">
        <span className="text-xs uppercase tracking-[0.14em] text-muted">
          {t('eyebrow', { city })}
        </span>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 font-heading text-4xl leading-tight lg:text-5xl">
          <li>
            <Link href="/flower-delivery-rome" className="italic text-accent-700">
              {city} /
            </Link>
          </li>
          {areas.map((a, i) => (
            <li key={a.slug} className="text-text">
              {areaName(a, locale)}
              {i < areas.length - 1 ? ' /' : ''}
            </li>
          ))}
        </ul>
        <Link
          href="/contact"
          className="mt-6 inline-flex min-h-11 items-center text-sm text-accent-700 underline"
        >
          {t('contact')}
        </Link>
      </div>
    </section>
  );
}
