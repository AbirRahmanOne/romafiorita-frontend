'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { EmptyState } from '@rf/ui';
import { TrackView } from '@/components/track-view';
import { api, type TrackResult } from '@/lib/api';

export default function TrackPage() {
  const t = useTranslations('track');
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [data, setData] = useState<TrackResult | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    api
      .track(token)
      .then(setData)
      .catch(() => setNotFound(true));
  }, [token]);

  if (notFound) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <EmptyState title={t('notFound')} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <div className="h-40 animate-pulse rounded-md bg-divider/40 motion-reduce:animate-none" />
      </div>
    );
  }

  return <TrackView data={data} />;
}
