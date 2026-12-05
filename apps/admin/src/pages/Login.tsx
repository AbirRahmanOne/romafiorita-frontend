import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Input } from '@rf/ui';
import { login } from '@/lib/api';

export function Login() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const raw = useSearchParams()[0].get('next') ?? '/';
  // Only same-app paths: "//evil.com" or "https://…" would be an open redirect.
  const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';

  const [error, setError] = useState('');

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await login(String(f.get('email')), String(f.get('password')));
      await qc.resetQueries({ queryKey: ['me'] });
      navigate(next, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error && err.message === 'locked'
          ? 'Too many attempts. Try later.'
          : 'Wrong email or password.',
      );
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-bg px-4">
      <form onSubmit={onSubmit} className="card flex w-full max-w-sm flex-col gap-4 p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary font-bold text-white">
            RF
          </span>
          <span className="text-lg font-bold">Roma Fiorita admin</span>
        </div>
        <label className="text-sm font-medium">
          Email
          <Input type="email" name="email" required autoComplete="username" className="mt-1" />
        </label>
        <label className="text-sm font-medium">
          Password
          <Input
            type="password"
            name="password"
            required
            autoComplete="current-password"
            className="mt-1"
          />
        </label>
        {error ? (
          <p role="alert" className="text-sm text-[#b91c1c]">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="primary" className="w-full">
          Sign in
        </Button>
      </form>
    </div>
  );
}
