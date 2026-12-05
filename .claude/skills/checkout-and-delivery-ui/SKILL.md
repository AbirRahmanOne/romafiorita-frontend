---
name: checkout-and-delivery-ui
description: >-
  Use for the delivery picker, cart, and the 4-step checkout on the storefront.
  Covers Rome delivery areas, standard (date + Morning/Evening) vs midnight (00:00)
  delivery, fees from the API, variant_id, server-calculated totals, and the sticky
  order summary. Read before touching delivery/cart/checkout UI.
---

# Checkout & delivery UI

## Delivery model (Rome only — backend skill `checkout-and-delivery-rules`)

- **Area** (required) from `GET /v1/delivery/areas` (admin-managed, IT/EN names) + a
  "Area not listed? Contact us" link to `/contact`.
- **Standard delivery**: a date + **Morning** or **Evening** shift.
- **Midnight surprise**: exactly **00:00 at the start of the chosen date** — always label
  it as the night before: "Night between Fri 13 and Sat 14 Feb, 00:00" (`nightParts()` in
  `lib/time.ts`). Under it: the "Need a different exact time? Please contact us before
  booking." note with WhatsApp/email (from `/v1/config/business`).
- Shift times, prices, availability (`available` / `full` / `order_by`) and the midnight fee
  come from `GET /v1/delivery/availability?date=` — **never hard-code times or fees**.
  Unavailable shifts: disabled radio, dashed border and a text reason ("Fully booked" /
  "No longer bookable") — never colour-only.

## Delivery picker (`components/delivery-checker.tsx`: product page + checkout step 2)

area → date → type card (Standard / Midnight) → shift (standard). It reports a selection
upward **only when it is complete and bookable**; checkout's Continue relies on that.
Show the sender's local time next to Rome time. The homepage "Midnight surprise" section
and product page pass a `DeliveryHint` ({area, date, type, shift}) via the cart; it is
re-validated in the picker.

## Checkout (4 steps, order summary always visible)

1. Recipient in Rome: name, street, city, 5-digit CAP (checked against the area server-side); address type
   home / office / hospital / funeral home / hotel.
2. Delivery area + date + type + shift; show the sender's local time too.
3. Sender details.
4. Stripe Payment Element (see `stripe-frontend`); terms checkbox **including the
   perishable-goods right-of-withdrawal exclusion**.

Order summary: sticky on desktop, collapsible on mobile. Shows product **+ tier**
(e.g. "Rosa Classica · Luxury"), add-ons, card message, delivery (shift price) and
time fee (midnight surcharge) when > 0, total.

## Money & variants — hard rules

- The frontend **never computes the charged total.** Send the cart (+ `delivery_type`,
  `delivery_shift`) to `POST /v1/cart/quote`; display exactly what it returns. Re-quote on
  any change. Checkout errors (`shift_full`, `cutoff_passed`, `date_unavailable`, …) show a
  localised message and return to the delivery step.
- Send **`variant_id` only** (the chosen tier). Never send a price. `/cart/quote`
  and `/checkout` recalculate everything server-side.
- Amounts are integer cents; format with `Intl.NumberFormat`.
- Card message: live preview; store IT/EN as entered. Add-ons by id.

Carry product + tier through cart → checkout → confirmation → tracking so every
surface shows the same thing.
