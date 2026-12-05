import { useState } from 'react';
import { EmptyState, Input, Pill, Skeleton } from '@rf/ui';
import { useCustomers } from '@/lib/hooks';
import { formatMoney } from '@/lib/status';
import { KpiCard } from '@/components/KpiCard';

const day = (iso: string | null) => (iso ? iso.slice(0, 10) : '—');

export function Customers() {
  const [q, setQ] = useState('');
  const { data, isLoading, isError, refetch } = useCustomers();

  if (isError) {
    return (
      <EmptyState
        title="Couldn’t load customers."
        action={
          <button type="button" className="btn btn-secondary" onClick={() => void refetch()}>
            Retry
          </button>
        }
      />
    );
  }
  if (isLoading || !data) return <Skeleton className="h-96" />;

  const needle = q.trim().toLowerCase();
  const rows = needle
    ? data.items.filter(
        (c) =>
          (c.name ?? '').toLowerCase().includes(needle) ||
          (c.email ?? '').toLowerCase().includes(needle),
      )
    : data.items;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard label="Customers" value={String(data.total)} delta="Guests + accounts" />
        <KpiCard
          label="With an account"
          value={String(data.accounts)}
          delta="Signed up on the site"
          tone="good"
        />
        <KpiCard
          label="Repeat buyers"
          value={String(data.items.filter((c) => c.orders > 1).length)}
          delta="2+ orders"
        />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card p-4">
          <span className="font-semibold">{rows.length} customers</span>
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or email"
            className="h-10 w-64"
          />
        </div>
        {rows.length === 0 ? (
          <EmptyState title="No customers match." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-sm">
              <thead>
                <tr className="bg-[#f9fafb] text-left text-xs uppercase tracking-wider text-muted">
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-3 py-3 font-semibold">Contact</th>
                  <th className="px-3 py-3 font-semibold">Country</th>
                  <th className="px-3 py-3 font-semibold">Account</th>
                  <th className="px-3 py-3 text-right font-semibold">Orders</th>
                  <th className="px-3 py-3 text-right font-semibold">Spent</th>
                  <th className="px-3 py-3 font-semibold">Last order</th>
                  <th className="px-5 py-3 font-semibold">Joined</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.email ?? c.joined_at} className="border-t border-[#eef0f4]">
                    <td className="px-5 py-3 font-semibold">{c.name ?? '—'}</td>
                    <td className="px-3 py-3">
                      {c.email ?? '—'}
                      <div className="text-xs text-muted">{c.phone ?? ''}</div>
                    </td>
                    <td className="px-3 py-3">
                      {c.country ?? '—'}
                      <div className="text-xs uppercase text-muted">{c.locale}</div>
                    </td>
                    <td className="px-3 py-3">
                      <Pill status={c.has_account ? 'delivered' : 'awaiting'}>
                        {c.has_account ? 'Registered' : 'Guest'}
                      </Pill>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{c.orders}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums">
                      {formatMoney(c.spent_cents)}
                    </td>
                    <td className="px-3 py-3 tabular-nums">{day(c.last_order_at)}</td>
                    <td className="px-5 py-3 tabular-nums">{day(c.joined_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
