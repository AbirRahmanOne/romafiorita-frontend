'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { useCart } from '@/lib/cart';

/** Header basket link with the live item count (the header itself is a server component). */
export function CartButton() {
  const h = useTranslations('header');
  const { count } = useCart();

  return (
    <Link href="/cart" className="btn btn-secondary relative ml-2 gap-2" aria-label={h('cart')}>
      <svg
        width={18}
        height={18}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
      <span className="tabular-nums">{h('cartCount', { count })}</span>
    </Link>
  );
}
