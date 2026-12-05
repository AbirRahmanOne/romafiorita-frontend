'use client';

import { useLocale } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import { occasions } from '@rf/mocks';
import { usePathname, useRouter } from '@/i18n/routing';

/** EN/IT switch that keeps the current path (incl. dynamic params) via the slug map. */
export function LocaleSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const params = useParams();
  const router = useRouter();
  const search = useSearchParams();
  const other = locale === 'en' ? 'it' : 'en';

  function switchTo() {
    // occasion slugs are localised (love-anniversary ↔ amore-anniversario)
    const next: Record<string, unknown> = { ...params };
    if (pathname === '/occasions/[slug]' && typeof params.slug === 'string') {
      const o = occasions.find((x) => x.slug === params.slug || x.slug_it === params.slug);
      if (o) next.slug = other === 'it' ? o.slug_it : o.slug;
    }
    router.replace(
      // params carries dynamic segments (e.g. slug); the query keeps the active filters
      { pathname, params: next, query: Object.fromEntries(search) } as Parameters<
        typeof router.replace
      >[0],
      { locale: other },
    );
  }

  return (
    <div className="text-sm tracking-wider">
      <span className="underline underline-offset-4">{locale.toUpperCase()}</span>
      <span className="text-muted"> / </span>
      <button type="button" className="text-muted hover:text-accent-700" onClick={switchTo}>
        {other.toUpperCase()}
      </button>
    </div>
  );
}
