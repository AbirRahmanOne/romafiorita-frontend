'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { EmptyState } from '@rf/ui';
import { Link, useRouter } from '@/i18n/routing';
import { api, ApiError, type TrackResult } from '@/lib/api';
import { TrackView } from '@/components/track-view';

export default function AccountOrderPage() {
  const t = useTranslations('account');
  const router = useRouter();
  const { number } = useParams<{ number: string }>();
  const [data, setData] = useState<TrackResult | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    api
      .accountOrder(number)
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.replace('/account/login');
        else setMissing(true);
      });
  }, [number, router]);

  if (missing) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <EmptyState title={t('orderNotFound')} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6" aria-busy="true">
        <div className="h-40 animate-pulse rounded-md bg-divider/40 motion-reduce:animate-none" />
      </div>
    );
  }
  return (
    <>
      <TrackView data={data} />
      <p className="mx-auto max-w-2xl px-4 pb-16 sm:px-6">
        <Link href="/account" className="text-sm text-accent-700 underline">
          {t('backToOrders')}
        </Link>
      </p>
    </>
  );
}
