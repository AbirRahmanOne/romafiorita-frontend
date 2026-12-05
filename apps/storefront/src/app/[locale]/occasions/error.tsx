'use client';

import { useTranslations } from 'next-intl';

export default function OccasionsError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('listing');
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-shell flex-col items-start gap-4 px-4 py-20 sm:px-6 lg:px-12"
    >
      <h1 className="font-heading text-4xl">{t('errorTitle')}</h1>
      <button type="button" className="btn btn-primary" onClick={reset}>
        {t('retry')}
      </button>
    </div>
  );
}
