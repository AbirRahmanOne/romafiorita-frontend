import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { LocaleSwitcher } from './locale-switcher';
import { CartButton } from './cart-button';

const iconProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

const SearchIcon = () => (
  <svg {...iconProps}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-4-4" />
  </svg>
);
const AccountIcon = () => (
  <svg {...iconProps}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" />
  </svg>
);

/** Sticky header. No "Admin" link on the public site (content/prompt rule). */
export async function SiteHeader() {
  const t = await getTranslations('nav');
  const h = await getTranslations('header');

  return (
    <header className="sticky top-0 z-20 border-b border-divider bg-bg">
      <div className="mx-auto flex max-w-shell flex-wrap items-center gap-7 px-4 py-3.5 sm:px-6 lg:px-12">
        <Link href="/" className="font-heading text-3xl leading-none text-text">
          Roma <em className="not-italic text-accent">Fiorita</em>
        </Link>
        <nav className="mr-auto flex flex-wrap gap-5 text-sm">
          <Link href="/occasions" className="whitespace-nowrap hover:text-accent-700">
            {t('occasions')}
          </Link>
          <Link
            href={{ pathname: '/occasions', query: { arrangement: 'bouquet' } }}
            className="whitespace-nowrap hover:text-accent-700"
          >
            {t('bouquets')}
          </Link>
          <Link href="/flower-delivery-rome" className="whitespace-nowrap text-accent-700">
            {t('sameDay')}
          </Link>
          <Link href="/delivery" className="whitespace-nowrap hover:text-accent-700">
            {t('delivery')}
          </Link>
        </nav>
        <div className="flex items-center gap-1.5">
          {/* reads search params → must not block static prerendering */}
          <Suspense fallback={null}>
            <LocaleSwitcher />
          </Suspense>
          <button type="button" className="btn btn-icon" aria-label={h('search')}>
            <SearchIcon />
          </button>
          <Link href="/account" className="btn btn-icon" aria-label={h('account')}>
            <AccountIcon />
          </Link>
          <CartButton />
        </div>
      </div>
    </header>
  );
}
