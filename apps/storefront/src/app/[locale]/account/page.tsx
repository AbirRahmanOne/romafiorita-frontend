'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { EmptyState, formatMoney } from '@rf/ui';
import { Link, useRouter } from '@/i18n/routing';
import { api, ApiError, type Account, type AccountOrder } from '@/lib/api';

export default function AccountPage() {
  const t = useTranslations('account');
  const tt = useTranslations('track');
  const locale = useLocale();
  const router = useRouter();
  const [me, setMe] = useState<Account | null>(null);
  const [orders, setOrders] = useState<AccountOrder[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([api.accountMe(), api.accountOrders()])
      .then(([m, o]) => {
        setMe(m);
        setOrders(o.items);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.replace('/account/login');
        else setFailed(true);
      });
  }, [router]);
  useEffect(load, [load]);

  async function signOut() {
    await api.accountLogout();
    router.replace('/account/login');
  }

  const label = (status: string) => {
    const key = `status.${status.toLowerCase().replace(/_/g, '-')}`;
    return tt.has(key) ? tt(key) : status;
  };

  if (failed) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <EmptyState title={t('error')} />
        <button type="button" className="btn btn-secondary mt-4" onClick={load}>
          {t('retry')}
        </button>
      </div>
    );
  }
  if (!me || !orders) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6" aria-busy="true">
        <div className="h-40 animate-pulse rounded-md bg-divider/40 motion-reduce:animate-none" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-4xl">{t('welcome', { name: me.name ?? '' })}</h1>
          <p className="text-sm text-muted">{me.email}</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={signOut}>
          {t('signOut')}
        </button>
      </div>

      <h2 className="mt-10 font-heading text-2xl">{t('orders')}</h2>
      {orders.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{t('noOrders')}</p>
      ) : (
        <ul className="mt-3 flex flex-col">
          {orders.map((o) => (
            <li
              key={o.number}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-divider py-4"
            >
              <div>
                <strong>{o.number}</strong>
                <p className="text-sm text-muted">{o.items.map((i) => i.name).join(', ')}</p>
                <p className="text-sm">
                  {label(o.status)} · {formatMoney(o.total_cents, locale)}
                </p>
              </div>
              <Link
                href={{ pathname: '/account/orders/[number]', params: { number: o.number } }}
                className="btn btn-secondary"
              >
                {t('track')}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
