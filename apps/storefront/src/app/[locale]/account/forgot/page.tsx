'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { api } from '@/lib/api';

const INPUT = 'min-h-11 rounded-md border border-divider bg-surface px-3 text-base';

export default function ForgotPasswordPage() {
  const t = useTranslations('account');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(false);
    try {
      await api.accountForgot(email);
      setSent(true); // same message whether or not the email has an account
    } catch {
      setError(true);
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <h1 className="font-heading text-4xl">{t('forgotTitle')}</h1>
      {sent ? (
        <p role="status" className="mt-6">
          {t('forgotSent')}
        </p>
      ) : (
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          <p className="text-sm text-muted">{t('forgotIntro')}</p>
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t('email')}
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT}
            />
          </label>
          {error ? (
            <p role="alert" className="text-sm text-red-700">
              {t('error')}
            </p>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {t('forgotSubmit')}
          </button>
        </form>
      )}
      <Link href="/account/login" className="mt-5 inline-block text-sm text-accent-700 underline">
        {t('backToSignIn')}
      </Link>
    </div>
  );
}
