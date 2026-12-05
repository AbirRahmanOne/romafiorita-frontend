'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { formatMoney } from '@rf/ui';
import { Link } from '@/i18n/routing';
import { api, type Availability, type DeliveryArea, type ShiftCode } from '@/lib/api';
import type { DeliveryHint, DeliveryType } from '@/lib/cart';
import { nightParts, romeDate, romeHHMM } from '@/lib/time';

/** A complete, bookable choice (reported upward only when everything is valid). */
export interface DeliverySelection {
  area: string; // slug
  areaName: string;
  type: DeliveryType;
  date: string; // YYYY-MM-DD, Rome
  shift?: ShiftCode;
  /** HH:MM Rome when the rider arrives (shift start or 00:00) — for the sender's local time. */
  romeTime: string;
}

const isType = (t: unknown): t is DeliveryType => t === 'standard' || t === 'midnight';

export function DeliveryChecker({
  onChange,
  initial,
}: {
  onChange?: (sel: DeliverySelection | null) => void;
  /** A previous choice (homepage / product page) to start from, if still valid. */
  initial?: DeliveryHint | null;
}) {
  const t = useTranslations('delivery');
  const locale = useLocale();
  const [areas, setAreas] = useState<DeliveryArea[]>([]);
  const [area, setArea] = useState(initial?.area ?? '');
  const [date, setDate] = useState(initial?.date || romeDate(0));
  const [type, setType] = useState<DeliveryType>(isType(initial?.type) ? initial.type : 'standard');
  const [shift, setShift] = useState<ShiftCode | undefined>(initial?.shift);
  const [avail, setAvail] = useState<Availability | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  // Only an untouched default date may roll forward to tomorrow when today is sold out.
  const autoDate = useRef(!initial?.date);

  useEffect(() => {
    api
      .areas()
      .then((items) => {
        setAreas(items);
        setArea((cur) => (items.some((a) => a.slug === cur) ? cur : ''));
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .availability(date)
      .then((res) => {
        if (!active) return;
        const anything = res.shifts.some((s) => s.available) || res.midnight.available;
        if (!anything && autoDate.current && date === romeDate(0)) {
          autoDate.current = false;
          setDate(romeDate(1));
          return;
        }
        setAvail(res);
        setFailed(false);
        // Drop a shift that isn't bookable on this date.
        setShift((cur) =>
          res.shifts.some((s) => s.code === cur && s.available) ? cur : undefined,
        );
      })
      .catch(() => active && setFailed(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [date]);

  const areaRow = areas.find((a) => a.slug === area);
  const chosenShift = avail?.shifts.find((s) => s.code === shift);
  const bookable =
    !!areaRow &&
    !!avail &&
    avail.date === date &&
    (type === 'midnight' ? avail.midnight.available : !!chosenShift?.available);

  // Report a complete choice upward (null while anything is missing or unavailable).
  useEffect(() => {
    if (!bookable || !areaRow) {
      onChange?.(null);
      return;
    }
    onChange?.({
      area: areaRow.slug,
      areaName: locale === 'it' ? areaRow.name_it : areaRow.name_en,
      type,
      date,
      shift: type === 'standard' ? shift : undefined,
      romeTime: type === 'midnight' ? '00:00' : (chosenShift?.start ?? ''),
    });
  }, [bookable, areaRow, type, date, shift, chosenShift, locale, onChange]);

  const night = nightParts(date, locale);
  const price = (cents: number) => t('fee', { price: formatMoney(cents, locale) });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t('area')}
          <select
            required
            value={area}
            onChange={(e) => setArea(e.target.value)}
            className="min-h-11 rounded-md border border-divider bg-surface px-3 text-base"
          >
            <option value="" disabled>
              {t('areaPlaceholder')}
            </option>
            {areas.map((a) => (
              <option key={a.slug} value={a.slug}>
                {locale === 'it' ? a.name_it : a.name_en}
              </option>
            ))}
          </select>
        </label>
        <Link
          href="/contact"
          className="inline-flex min-h-11 items-center self-start text-sm text-accent-700 underline"
        >
          {t('areaMissing')}
        </Link>
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium">
        {t('date')}
        <input
          type="date"
          value={date}
          min={romeDate(0)}
          onChange={(e) => {
            autoDate.current = false;
            if (e.target.value) setDate(e.target.value);
          }}
          className="min-h-11 rounded-md border border-divider bg-surface px-3 text-base"
        />
      </label>

      {failed ? (
        <p role="alert" className="text-sm text-accent-700">
          {t('loadError')}
        </p>
      ) : null}
      {loading && !avail ? <p className="text-sm text-muted">{t('checking')}</p> : null}
      {avail?.blocked ? (
        <p role="alert" className="text-sm text-accent-700">
          {t('blocked')}
        </p>
      ) : null}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">{t('typeLegend')}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <TypeCard
            checked={type === 'standard'}
            onSelect={() => setType('standard')}
            title={t('standardTitle')}
            desc={t('standardDesc')}
          />
          <TypeCard
            checked={type === 'midnight'}
            onSelect={() => setType('midnight')}
            title={t('midnightTitle')}
            desc={t('midnightDesc')}
            extra={
              avail && avail.midnight.fee_cents > 0 ? price(avail.midnight.fee_cents) : undefined
            }
          />
        </div>
      </fieldset>

      {type === 'standard' && avail ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">{t('shiftLegend')}</legend>
          {avail.shifts.map((s) => (
            <label
              key={s.code}
              className={`flex min-h-11 items-center gap-3 rounded-md border px-3 text-sm ${
                s.available
                  ? 'border-divider'
                  : 'cursor-not-allowed border-dashed border-divider text-muted'
              } ${shift === s.code ? 'border-accent' : ''}`}
            >
              <input
                type="radio"
                name="delivery-shift"
                checked={shift === s.code}
                disabled={!s.available}
                onChange={() => setShift(s.code)}
              />
              <span className="flex-1 tabular-nums">
                {t('shiftLabel', { name: t(`shift${s.code}`), start: s.start, end: s.end })}
              </span>
              {s.fee_cents > 0 ? <span className="tabular-nums">{price(s.fee_cents)}</span> : null}
              {!s.available ? (
                <span className="text-xs">{s.full ? t('full') : t('closed')}</span>
              ) : null}
            </label>
          ))}
        </fieldset>
      ) : null}

      {type === 'midnight' ? (
        <div className="flex flex-col gap-2 rounded-md border border-divider p-4 text-sm">
          <p className="font-medium tabular-nums">{t('night', night)}</p>
          {avail && !avail.midnight.available && !avail.blocked ? (
            <p role="alert" className="text-accent-700">
              {avail.midnight.full
                ? t('midnightFull')
                : t('midnightClosed', { time: romeHHMM(avail.midnight.order_by) })}
            </p>
          ) : null}
          <p className="text-muted">{t('exactNote')}</p>
          <Link href="/contact" className="btn btn-secondary self-start">
            {t('contactUs')}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function TypeCard({
  checked,
  onSelect,
  title,
  desc,
  extra,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  desc: string;
  extra?: string;
}) {
  return (
    <label
      className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-md border p-4 focus-within:ring-2 focus-within:ring-accent ${
        checked ? 'border-accent bg-accent-soft' : 'border-divider'
      }`}
    >
      <input
        type="radio"
        name="delivery-type"
        checked={checked}
        onChange={onSelect}
        className="mt-1"
      />
      <span className="flex flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-muted">{desc}</span>
        {extra ? <span className="text-sm tabular-nums">{extra}</span> : null}
      </span>
    </label>
  );
}
