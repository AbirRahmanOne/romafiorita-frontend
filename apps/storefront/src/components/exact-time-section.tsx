'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { formatMoney } from '@rf/ui';
import { api, type Availability } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { convertFromRome, nightParts, romeDate, romeHHMM, visitorZone } from '@/lib/time';

const LOOKAHEAD_DAYS = 7;
/** Always shown next to the visitor's own zone (city names, same in every locale). */
const FIXED_ZONES = [
  { zone: 'America/New_York', label: 'New York' },
  { zone: 'Asia/Dhaka', label: 'Dhaka' },
];

/** "Midnight surprise": the next night we can still book, from the API (never hard-coded). */
export function ExactTimeSection({ city }: { city: string }) {
  const t = useTranslations('exactTime');
  const locale = useLocale();
  const cart = useCart();
  const [next, setNext] = useState<Availability | null>(null);
  const [ready, setReady] = useState(false);
  const [zones, setZones] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        for (let offset = 0; offset < LOOKAHEAD_DAYS; offset++) {
          const a = await api.availability(romeDate(offset));
          if (!alive) return;
          if (a.midnight.available) {
            setNext(a);
            break;
          }
        }
      } catch {
        /* leave empty → "fully booked" message */
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const visitor = visitorZone();
    // Visitor's zone first, then the fixed ones it doesn't already cover (no "Dhaka · Dhaka").
    const others = [visitor, ...FIXED_ZONES]
      .filter((z, i, all) => all.findIndex((o) => o.zone === z.zone) === i)
      .map((z) => `${convertFromRome('00:00', z.zone)} ${z.label}`)
      .join(' · ');
    setZones(t('zones', { others }));
  }, [t]);

  return (
    <section id="exact" className="mt-20 bg-ink text-neutral-200 lg:mt-28">
      <div className="mx-auto grid max-w-shell items-center gap-14 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-12 lg:py-28">
        <div className="flex flex-col gap-5">
          <span className="text-xs uppercase tracking-[0.14em] text-accent-300">
            {t('eyebrow', { city })}
          </span>
          <h2 className="text-5xl font-normal leading-[0.98] text-neutral-100 lg:text-7xl">
            {t('titleLead')} <em className="text-accent-300">{t('titleAccent')}</em>
          </h2>
          <p className="max-w-md leading-relaxed">
            {t('body', { cutoff: next ? romeHHMM(next.midnight.order_by) : '—' })}
          </p>
          <a
            className="btn btn-primary self-start border-accent-300 px-6 text-base"
            href="#bouquets"
            onClick={() => {
              // Carry the night into the product page / checkout (re-validated there).
              if (next) cart.setDelivery({ ...cart.delivery, date: next.date, type: 'midnight' });
            }}
          >
            {t('bookTime')}
          </a>
        </div>
        <div className="flex flex-col gap-4">
          <span className="font-heading text-[clamp(110px,13vw,190px)] leading-[0.85] tabular-nums text-neutral-100">
            00:00
          </span>
          {next ? (
            <>
              <p className="text-lg text-neutral-100">
                {t('night', nightParts(next.date, locale))}
              </p>
              {next.midnight.fee_cents > 0 ? (
                <p className="text-sm text-neutral-400">
                  {t('fee', { price: formatMoney(next.midnight.fee_cents, locale) })}
                </p>
              ) : null}
            </>
          ) : ready ? (
            <p className="text-sm text-neutral-400">{t('full')}</p>
          ) : null}
          <span className="text-sm tabular-nums text-neutral-400">{zones ?? ' '}</span>
        </div>
      </div>
    </section>
  );
}
