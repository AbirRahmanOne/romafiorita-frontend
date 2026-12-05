import type { AdminStatus } from '@rf/mocks';

export const STATUS_LABEL: Record<AdminStatus, string> = {
  new: 'New order',
  // Legacy photo states: only reached by old orders; the UI treats them as Approved.
  awaiting: 'Approved',
  'photo-sent': 'Approved',
  approved: 'Approved',
  'out-for-delivery': 'Out for delivery',
  delivered: 'Delivered',
  declined: 'Declined',
  refunded: 'Refunded',
};

/** The single "next action" offered for each status (order detail + inbox). */
export const NEXT_ACTION: Partial<Record<AdminStatus, { action: string; label: string }>> = {
  new: { action: 'accept', label: 'Approve order' },
  approved: { action: 'dispatch', label: 'Out for delivery' },
  'out-for-delivery': { action: 'deliver', label: 'Mark delivered' },
};

/** The whole lifecycle: New order → Approved → Out for delivery → Delivered. */
export const LIFECYCLE: AdminStatus[] = ['new', 'approved', 'out-for-delivery', 'delivered'];

export const STATUS_TABS: AdminStatus[] = LIFECYCLE;

export const formatMoney = (cents: number) =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' }).format(cents / 100);

const romeDay = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(d);

/** "Mon 14 Dec 2026 · Tomorrow" for a YYYY-MM-DD delivery date (Europe/Rome). */
export function formatDeliveryDate(date?: string): string {
  if (!date) return '';
  const label = new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
  const days = Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${romeDay(new Date())}T00:00:00Z`)) / 864e5,
  );
  const when = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days > 1 ? `In ${days} days` : '';
  return when ? `${label} · ${when}` : label;
}
