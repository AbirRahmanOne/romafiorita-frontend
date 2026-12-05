'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { formatMoney } from '@rf/ui';
import { useCart } from '@/lib/cart';
import { Link, useRouter } from '@/i18n/routing';
import { api, ApiError, type Account, type CheckoutResult } from '@/lib/api';
import type { Quote } from '@rf/mocks';
import { DeliveryChecker, type DeliverySelection } from '@/components/delivery-checker';
import { StripePayment } from '@/components/stripe-payment';
import { convertFromRome, visitorZone } from '@/lib/time';

const STEPS = ['recipient', 'delivery', 'sender', 'payment'] as const;
/** Backend codes that mean "pick the delivery again" (shown, then back to step 2). */
const DELIVERY_ERRORS = new Set([
  'area_unavailable',
  'postcode_not_in_area',
  'shift_full',
  'shift_required',
  'date_unavailable',
  'cutoff_passed',
]);
const ADDRESS_TYPES = ['home', 'office', 'hospital', 'funeralHome', 'hotel'] as const;

export default function CheckoutPage() {
  const t = useTranslations('checkout');
  const ta = useTranslations('account');
  const tp = useTranslations('product');
  const locale = useLocale();
  const cart = useCart();
  const router = useRouter();

  const [step, setStep] = useState(0);
  const [recipient, setRecipient] = useState({
    name: '',
    street: '',
    postcode: '',
    city: '',
    phone: '',
    notes: '',
    addressType: 'home',
  });
  const [delivery, setDelivery] = useState<DeliverySelection | null>(null);
  const [sender, setSender] = useState({ name: '', email: '' });
  const [account, setAccount] = useState<Account | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [checkout, setCheckout] = useState<CheckoutResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);

  const body = useMemo(
    () => ({
      items: cart.items.map((i) => ({
        variant_id: i.variantId,
        quantity: i.quantity,
        addons: i.addons,
      })),
      delivery_type: delivery?.type ?? cart.delivery?.type ?? 'standard',
      delivery_shift: delivery ? delivery.shift : cart.delivery?.shift,
    }),
    [cart.items, cart.delivery, delivery],
  );

  useEffect(() => {
    if (cart.items.length === 0) return;
    let active = true;
    api.quote(body).then((q) => active && setQuote(q));
    return () => {
      active = false;
    };
  }, [body, cart.items.length]);

  // Signed-in customers get their details prefilled and the order attached to them.
  useEffect(() => {
    api
      .accountMe()
      .then((a) => {
        setAccount(a);
        setSender((cur) => ({ name: cur.name || a.name || '', email: a.email ?? cur.email }));
      })
      .catch(() => undefined); // guest
  }, []);

  async function placeOrder() {
    if (!delivery) return;
    setError(null);
    setPlacing(true);
    try {
      const res = await api.checkout({
        ...body,
        area: delivery.area,
        delivery_date: delivery.date, // Rome date; midnight = 00:00 at its start
        sender: { name: sender.name, email: sender.email, locale: locale === 'it' ? 'it' : 'en' },
        recipient: {
          name: recipient.name,
          address_line: recipient.street,
          cap: recipient.postcode,
          city: recipient.city,
          phone: recipient.phone,
          notes: recipient.notes.trim() || undefined,
          address_type: recipient.addressType.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase(),
        },
        card_message: cart.items.find((i) => i.cardMessage)?.cardMessage || undefined,
      });
      setCheckout(res);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined;
      if (code && DELIVERY_ERRORS.has(code)) {
        setError(t(`errors.${code}`));
        setStep(1); // back to delivery to pick again
      } else {
        setError(t('errors.generic'));
      }
    } finally {
      setPlacing(false);
    }
  }

  function onPaid() {
    const token = checkout?.token ?? '';
    const number = checkout?.order_number ?? '';
    // Carry the tracking token so the confirmation page can link to /track.
    if (typeof window !== 'undefined' && number)
      sessionStorage.setItem(`rf-token-${number}`, token);
    cart.clear();
    router.push({ pathname: '/order/confirmation/[number]', params: { number } });
  }

  const empty = cart.items.length === 0 && !checkout;
  useEffect(() => {
    if (empty) router.replace('/cart');
  }, [empty, router]);

  const canNext =
    step === 0
      ? recipient.name &&
        recipient.street &&
        recipient.city &&
        /^\d{5}$/.test(recipient.postcode) &&
        recipient.phone.replace(/\D/g, '').length >= 6
      : step === 1
        ? !!delivery // the checker only reports complete, bookable choices
        : step === 2
          ? sender.name && /.+@.+/.test(sender.email)
          : true;

  if (empty) return null;

  return (
    <div className="mx-auto grid max-w-shell gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_360px] lg:px-12">
      <div>
        <h1 className="mb-6 font-heading text-5xl">{t('title')}</h1>

        <ol className="mb-8 flex flex-wrap gap-2 text-sm">
          {STEPS.map((s, i) => (
            <li
              key={s}
              className={`rounded-full px-3 py-1 ${
                i === step
                  ? 'bg-accent text-white'
                  : i < step
                    ? 'bg-accent-soft text-accent-700'
                    : 'bg-surface text-muted'
              }`}
            >
              {i + 1}. {t(`steps.${s}`)}
            </li>
          ))}
        </ol>

        {error ? (
          <p
            role="alert"
            className="mb-6 rounded-md border border-accent bg-accent-soft px-4 py-3 text-sm text-accent-700"
          >
            {error}
          </p>
        ) : null}

        {step === 0 ? (
          <div className="flex flex-col gap-4">
            <Field
              label={t('recipientName')}
              value={recipient.name}
              onChange={(v) => setRecipient((r) => ({ ...r, name: v }))}
            />
            <Field
              label={t('street')}
              value={recipient.street}
              onChange={(v) => setRecipient((r) => ({ ...r, street: v }))}
            />
            <Field
              label={t('city')}
              value={recipient.city}
              onChange={(v) => setRecipient((r) => ({ ...r, city: v }))}
            />
            <Field
              label={t('postcode')}
              value={recipient.postcode}
              onChange={(v) =>
                setRecipient((r) => ({ ...r, postcode: v.replace(/\D/g, '').slice(0, 5) }))
              }
            />
            <Field
              label={t('recipientPhone')}
              hint={t('recipientPhoneHint')}
              type="tel"
              value={recipient.phone}
              onChange={(v) => setRecipient((r) => ({ ...r, phone: v.slice(0, 32) }))}
            />
            <Field
              label={t('deliveryNotes')}
              hint={t('deliveryNotesHint')}
              value={recipient.notes}
              onChange={(v) => setRecipient((r) => ({ ...r, notes: v.slice(0, 500) }))}
            />
            <label className="flex flex-col gap-1 text-sm font-medium">
              {t('addressType')}
              <select
                value={recipient.addressType}
                onChange={(e) => setRecipient((r) => ({ ...r, addressType: e.target.value }))}
                className="min-h-11 rounded-md border border-divider bg-surface px-3 text-base"
              >
                {ADDRESS_TYPES.map((a) => (
                  <option key={a} value={a}>
                    {t(`addressTypes.${a}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="flex flex-col gap-3">
            <DeliveryChecker initial={delivery ?? cart.delivery} onChange={setDelivery} />
            {delivery?.romeTime ? (
              <p className="text-sm text-muted">
                {t('senderLocalTime', {
                  localTime: convertFromRome(delivery.romeTime, visitorZone().zone),
                  localCity: visitorZone().label,
                })}
              </p>
            ) : null}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="flex flex-col gap-4">
            {account ? (
              <p className="text-sm text-muted">
                {ta('checkoutSignedIn', { email: account.email ?? '' })}
              </p>
            ) : (
              <p className="text-sm text-muted">
                <Link
                  href={{ pathname: '/account/login', query: { next: 'checkout' } }}
                  className="text-accent-700 underline"
                >
                  {ta('checkoutBanner')}
                </Link>
              </p>
            )}
            <Field
              label={t('senderName')}
              value={sender.name}
              onChange={(v) => setSender((s) => ({ ...s, name: v }))}
            />
            <Field
              label={t('senderEmail')}
              type="email"
              readOnly={!!account}
              value={sender.email}
              onChange={(v) => setSender((s) => ({ ...s, email: v }))}
            />
          </div>
        ) : null}

        {step === 3 ? (
          <div className="flex flex-col gap-4">
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-1"
              />
              {t('terms')}
            </label>
            {checkout ? (
              <StripePayment clientSecret={checkout.client_secret} onPaid={onPaid} />
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!accepted || placing}
                onClick={placeOrder}
              >
                {t('placeOrder')}
              </button>
            )}
          </div>
        ) : null}

        <div className="mt-8 flex justify-between">
          {step > 0 ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setStep((s) => s - 1)}
            >
              {t('back')}
            </button>
          ) : (
            <span />
          )}
          {step < 3 ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canNext}
              onClick={() => setStep((s) => s + 1)}
            >
              {t('next')}
            </button>
          ) : null}
        </div>
      </div>

      <aside className="h-fit rounded-md border border-divider bg-surface p-5 lg:sticky lg:top-24">
        <h2 className="mb-4 font-heading text-2xl">{t('summary')}</h2>
        <ul className="flex flex-col gap-2 border-b border-divider pb-3 text-sm">
          {cart.items.map((i) => (
            <li key={i.key} className="flex justify-between gap-2">
              <span>
                {i.name} · {tp(`tiers.${i.tier}`)} × {i.quantity}
              </span>
              <span className="tabular-nums">
                {formatMoney(i.unitPriceCents * i.quantity, locale)}
              </span>
            </li>
          ))}
        </ul>
        {quote ? (
          <dl className="mt-3 flex flex-col gap-2 text-sm">
            {quote.delivery_cents > 0 ? (
              <div className="flex justify-between">
                <dt>{t('slot')}</dt>
                <dd className="tabular-nums">{formatMoney(quote.delivery_cents, locale)}</dd>
              </div>
            ) : null}
            {quote.time_fee_cents > 0 ? (
              <div className="flex justify-between">
                <dt>{t('timeType')}</dt>
                <dd className="tabular-nums">{formatMoney(quote.time_fee_cents, locale)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-divider pt-3 text-base font-semibold">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatMoney(quote.total_cents, locale)}</dd>
            </div>
          </dl>
        ) : null}
      </aside>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  readOnly = false,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  readOnly?: boolean;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      <input
        type={type}
        readOnly={readOnly}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 rounded-md border border-divider bg-surface px-3 text-base"
      />
      {hint ? <span className="text-xs font-normal text-muted">{hint}</span> : null}
    </label>
  );
}
