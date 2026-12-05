'use client';

import { Suspense, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Link, useRouter } from '@/i18n/routing';
import { api, ApiError } from '@/lib/api';

const INPUT = 'min-h-11 rounded-md border border-divider bg-surface px-3 text-base';

function LoginForm() {
  const t = useTranslations('account');
  const locale = useLocale();
  const router = useRouter();
  const next = useSearchParams().get('next');
  const [mode, setMode] = useState<'signIn' | 'register'>('signIn');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signIn') await api.accountLogin(form.email, form.password);
      else await api.accountRegister({ ...form, locale: locale === 'it' ? 'it' : 'en' });
      router.replace(next === 'checkout' ? '/checkout' : '/account');
    } catch (err) {
      const s = err instanceof ApiError ? err.status : 0;
      setError(s === 401 ? t('invalid') : s === 409 ? t('taken') : t('error'));
      setBusy(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <h1 className="font-heading text-4xl">{t(mode === 'signIn' ? 'signIn' : 'createAccount')}</h1>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        {mode === 'register' ? (
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t('name')}
            <input
              required
              autoComplete="name"
              value={form.name}
              onChange={set('name')}
              className={INPUT}
            />
          </label>
        ) : null}
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t('email')}
          <input
            required
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={set('email')}
            className={INPUT}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t('password')}
          <input
            required
            type="password"
            minLength={mode === 'register' ? 8 : 1}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            value={form.password}
            onChange={set('password')}
            className={INPUT}
          />
          {mode === 'register' ? (
            <span className="text-xs font-normal text-muted">{t('passwordHint')}</span>
          ) : null}
        </label>
        {mode === 'signIn' ? (
          <Link href="/account/forgot" className="self-start text-sm text-accent-700 underline">
            {t('forgotLink')}
          </Link>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {t(mode === 'signIn' ? 'submitSignIn' : 'submitRegister')}
        </button>
      </form>
      <button
        type="button"
        className="mt-5 text-sm text-accent-700 underline"
        onClick={() => {
          setMode(mode === 'signIn' ? 'register' : 'signIn');
          setError(null);
        }}
      >
        {t(mode === 'signIn' ? 'noAccount' : 'haveAccount')}
      </button>
    </div>
  );
}

// useSearchParams (?next=checkout) needs a Suspense boundary, or the static build fails.
export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
