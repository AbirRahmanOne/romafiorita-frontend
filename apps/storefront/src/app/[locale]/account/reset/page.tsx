'use client';

import { Suspense, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Link } from '@/i18n/routing';
import { api, ApiError } from '@/lib/api';

const INPUT = 'min-h-11 rounded-md border border-divider bg-surface px-3 text-base';

function ResetForm() {
  const t = useTranslations('account');
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError(t('mismatch'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.accountReset(token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? t('resetInvalid') : t('error'));
    }
    setBusy(false);
  }

  if (done) {
    return (
      <>
        <p role="status" className="mt-6">
          {t('resetDone')}
        </p>
        <Link href="/account/login" className="btn btn-primary mt-5 inline-flex">
          {t('backToSignIn')}
        </Link>
      </>
    );
  }
  if (!token) {
    return (
      <>
        <p role="alert" className="mt-6 text-sm text-red-700">
          {t('resetInvalid')}
        </p>
        <Link
          href="/account/forgot"
          className="mt-4 inline-block text-sm text-accent-700 underline"
        >
          {t('forgotSubmit')}
        </Link>
      </>
    );
  }
  return (
    <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t('newPassword')}
        <input
          required
          type="password"
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={INPUT}
        />
        <span className="text-xs font-normal text-muted">{t('passwordHint')}</span>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t('confirmPassword')}
        <input
          required
          type="password"
          minLength={8}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={INPUT}
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {t('resetSubmit')}
      </button>
      {error === t('resetInvalid') ? (
        <Link href="/account/forgot" className="text-sm text-accent-700 underline">
          {t('forgotSubmit')}
        </Link>
      ) : null}
    </form>
  );
}

export default function ResetPasswordPage() {
  const t = useTranslations('account');
  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <h1 className="font-heading text-4xl">{t('resetTitle')}</h1>
      <Suspense>
        <ResetForm />
      </Suspense>
    </div>
  );
}
