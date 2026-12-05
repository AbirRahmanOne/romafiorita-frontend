# API gaps — contract items not yet in the backend OpenAPI

When something the frontend needs is missing or ambiguous in the backend's
OpenAPI, log it here instead of inventing types. MSW mocks these so both apps run
today; replace with the generated client once the backend ships the endpoint.

Format: `endpoint/field — what we need — current mock assumption`.

## Open

- **Occasion browsing** (storefront uses mocks / local computation until these ship):
  - `GET /v1/catalog/occasions?locale=` → `[{id, slug, name, image, intro, seo{title,description}, sort,
    is_seasonal_active, product_count}]`. Today the backend returns only `{slug, name_it, name_en}` with the
    old slugs (`love`, `thanks`, `baby`, `getwell`); the frontend maps them to the new ones and fills
    image/intro/SEO/IT slug from seed. Needs: IT+EN slugs, image, intro, SEO fields, sort, seasonal window.
  - `GET /v1/catalog/products?occasion=&flower=&arrangement=&min=&max=&same_day=&exact_time=&sort=&page=&page_size=`
    → `{items,total,page,page_size,facets{occasions,flower_types,arrangements,price}}`. Today the storefront
    fetches all products and runs `queryProducts` (packages/mocks) locally; fine for tens of products only.
  - `GET /v1/catalog/filters?locale=` → flower types + arrangements with IT/EN labels (mock-only today).
  - Product fields: `occasions[]` (many-to-many) + `primary_occasion`, `arrangement`, `popularity`
    (best sellers), `created_at` (newest). Backend has a single `occasion` string and `flower_type` only.
  - Admin (phase 3): multi-select occasions, Occasions CRUD, editable flower-type/arrangement lists.
- `GET /v1/content/reviews` — real reviews/ratings for the storefront reviews
  block and product pages. Mock returns `[]` so the block hides by default
  (never fabricate ratings). Shape assumed:
  `{ source, rating, count, items: [{ text, author, route, date }] }`.
- `GET /v1/content/stats` — site-wide trust stats ("bouquets sent", "countries",
  founding year). Mock returns nulls → stats hidden.
- `GET /v1/config/business` — company name, address, P.IVA, PEC, phone, WhatsApp,
  enabled payment methods, document-title label. Mock returns empty strings →
  identity fields hidden.
- `GET /v1/delivery/check` — confirm exact response: `zone (ROME|NATIONAL)`,
  `types[]`, `fees{standard,window,exact}` (cents), `cutoff` (ISO, Europe/Rome).
- Product `variants[]` — tiers STANDARD/PREMIUM/LUXURY per Addendum A. Confirm
  field names: `{id, tier, price_cents, description_it, description_en, images[],
  active, is_default, same_day, exact_time}`.
- Payment requests (Addendum C/D): `POST /v1/admin/payment-requests`, list,
  `PATCH` (edit → regenerate token), `/cancel`, `/resend`, `/duplicate`, `/pdf`;
  public `GET /v1/pay/{token}`, `POST /v1/pay/{token}/intent`, `POST /v1/verify`.
  All mocked. Confirm: token format, expiry semantics, single-use, capture mode
  (auto for pay links), that PATCH invalidates the old token, and the `/pdf` byte
  format (mock returns a stub `application/pdf`). Create accepts `discount_cents`
  and `hide_sender`.
- Payments dashboard (Addendum B/D): `/v1/admin/payments`, `/held`,
  `/{id}/capture`, `/{id}/cancel-hold`, `/{id}/refund` (full/partial + reason),
  `/refunds`, `/payouts`, `/balance`, `/disputes`, `/reports/monthly` (returns
  `{month, filename, csv}`). All mocked. Confirm hold-expiry fields per method and
  the real refund request shape.
- `GET /v1/pay/{token}` → `local_estimate {currency, amount_cents}`: the backend
  must compute FX + the customer's currency (frontend never computes amounts). Mock
  returns a demo USD estimate at a fixed rate — replace with real FX; the UI labels
  it "estimate only".
- `GET /v1/admin/orders/stream` — SSE event shape for the realtime inbox and
  payment-request-paid notifications.
- `GET /v1/content/cities` — delivery cities for the SEO city landing pages.
  Mock returns Rome (zone ROME) + national cities. Shape assumed:
  `{ items: [{ slug, name, zone }] }`. Backend should own the canonical list and,
  ideally, per-city intro copy (we template it in i18n for now).
- `GET /v1/content/journal` — editorial articles for `/journal`. Mock returns `[]`
  so the index shows an empty state (never fabricate blog posts). Shape assumed:
  `{ items: [{ slug, title_it, title_en, date, excerpt_*, body_*, cover }] }`.
  Rome neighbourhood list (`romeAreas`) is currently a frontend constant — confirm
  whether the backend should own it too.

## GET /v1/admin/settings has no `staff`
`SettingsRead` omits `staff` (name/role list). Admin Settings hides the "Staff & roles" section when it is absent. Needed: staff list from backend, or drop the section.

## GET /v1/admin/insights/seo has no `health`
`SeoInsights` returns kpis/clicks/impressions/queries/landing/keywords/`connected` only. Admin hides "Site health" when absent and shows "not connected" when `connected` is false. Needed: health (indexed, crawl errors, vitals, sitemap) from backend, or drop the card.

## Hand-picked exact-time slots + "unavailable today" (shipped in backend)
Today `time_slots` is only a window (`open`/`close`/`step_minutes`/`capacity`). The dashboard needs:
- `time_slots.custom_times?: string[]` — `HH:MM` (Europe/Rome). When non-empty, `/v1/delivery/slots` offers exactly these and ignores open/close/step.
- `unavailable_slots?: { date: 'YYYY-MM-DD'; time: 'HH:MM' }[]` on `SettingsRead`/`SettingsUpdate` — `/v1/delivery/slots?date=` returns those slots with `available: false` for that date. Past dates may be pruned server-side.
Admin Settings ("Custom times", "Unavailable today") is built against this on the mocks; the real backend ignores or rejects the extra fields until it ships. The storefront needs no change — it renders `/v1/delivery/slots`.

## Accept returns 502 when the Stripe PaymentIntent is no longer capturable
`POST /v1/admin/orders/{id}/accept` captures the PaymentIntent. If Stripe says it can't (e.g. status `canceled`, or the authorisation hold expired), the backend returns a generic 502 `payment_provider_error` ("Payment provider unavailable. Please try again.") — retrying can never succeed and the order stays NEW. Needed: a distinct error code/message (e.g. `payment_not_capturable`) so the admin can tell staff to decline/refund instead of retry; consider auto-moving such orders out of NEW. Seen locally on order 6 (intent `canceled`).
