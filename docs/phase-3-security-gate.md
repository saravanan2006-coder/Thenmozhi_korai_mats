# Phase 3 — Security gate

**Scope delivered:** design system, catalogue and product pages, custom-size
pricing page, size guide, a nonce-based Content-Security-Policy, and the browser
test suite that proves them.

**Status:** awaiting your approval. Nothing is deployed; no secret is committed;
no order can be placed yet (cart and checkout are Phase 4).

## 1. What is now runnable

| Command | Verified here | What it proves |
| --- | --- | --- |
| `pnpm verify` | yes | lint, types, 111 unit tests, copy guard, secret scan |
| `pnpm db:verify` | yes | schema, seeds and invariants still pass after Medusa migration |
| `pnpm build` | yes | backend, admin UI and storefront compile |
| `pnpm --filter @tkm/storefront build` | yes | production storefront with every route below |
| `pnpm --filter @tkm/backend build` | yes | Medusa server + admin, including the new public routes |
| `pnpm test:e2e` | yes | 15 Playwright tests against a production build |

Every number in §6 was produced on this machine against a real PostgreSQL 16
container and the real Medusa Store API — not mocks.

## 2. Pages and components delivered

| Route | Rendering | Notes |
| --- | --- | --- |
| `/` | server, per request | hero, three featured mats, ordering steps, custom-size band |
| `/shop` | server, per request | GET-form search + size/colour filters, 12 per page, 100-product cap |
| `/shop/[handle]` | server, per request | price table per size/colour, delivery/returns copy, JSON-LD |
| `/custom-size` | server, per request | GET-form calculator; price from the admin's per-sq-ft rate |
| `/size-guide` | server, per request | sizes read from `option_suggestion`, cm + area, no prices |
| `/sitemap.xml`, `/robots.txt` | server | sitemap from live catalogue; dev build disallows all crawling |

Components: `Button`/`ButtonLink`, `Card`, `Badge`, `Price`/`PriceRange`,
`ProductImage` (labelled placeholder until a real photo exists),
`ProductCard`, `Breadcrumbs`, `JsonLd`, `SiteHeader`, `SiteFooter`, plus
`Button` variants that cannot express white-on-orange.

Public backend routes, both allowlisted and validated:

- `GET /store/tkm/settings` → custom-size rate, max area, COD ceiling (dormant while COD is off), return
  window. A new key is not exposed until it is added to the allowlist.
- `GET /store/tkm/sizes` → active size suggestions with centimetre dimensions.

Both still require the publishable API key that Medusa applies to `/store/*`.

## 3. Security work added in this phase

- **CSP with a per-request nonce.** `script-src 'self' 'nonce-…'
  'strict-dynamic'`; there is no `'unsafe-inline'` in `script-src` and no
  `'unsafe-eval'` in production. All 39 script tags on the home page carry the
  nonce, including our JSON-LD. The only deliberate exception is
  `style-src-attr 'unsafe-inline'`, needed by `next/image`'s inline style
  attribute; stylesheets remain `'self'`.
- **Headers stay strict.** `default-src 'self'`, `object-src 'none'`,
  `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, plus
  HSTS, `nosniff`, `DENY`, strict referrer policy and a per-request request id.
- **Price authority.** Every price is read server-side from Medusa and converted
  once from major units to integer paise. The browser never supplies a price.
  The custom-size quote is recomputed from the database rate; the form only
  sends width and length.
- **Untrusted input.** Search/filter values are trimmed and length-capped,
  page numbers fall back to 1, handles are regex-checked before use, the size
  form accepts whole centimetres only, and results are capped at 100 with a
  visible notice when the cap is reached.
- **Output encoding.** JSON-LD is the only `dangerouslySetInnerHTML` in the
  storefront, it is allowlisted by a unit test, and `<` is escaped. React
  escapes all other product/admin text.
- **Copy rules.** No manufacturing description, no tax wording, no reviews, no
  countdowns and no invented discounts. Placeholder images are labelled
  "Photo coming soon" rather than using a different product's photograph.
- **No hard-coded prices.** A unit test fails if a rupee amount appears in the
  storefront source; all amounts come from the API.
- **Robots.** A non-production build serves `Disallow: /`; a production build
  also blocks `/api/`, `/admin`, `/cart`, `/checkout` and `/account`.

## 4. Accessibility and design system

Measured WCAG 2.x contrast ratios, asserted in
`packages/shared/test/color.test.ts`:

| Pair | Ratio | Result |
| --- | --- | --- |
| Navy on cream (body) | **14.23:1** | AA/AAA |
| Muted text on cream | **6.58:1** | AA/AAA |
| Navy on orange CTA | **5.87:1** | AA |
| Navy on deep-orange hover | **4.59:1** | AA |
| Dark orange small text on cream | **6.33:1** | AA |
| White on navy | **15.32:1** | AA/AAA |
| White on orange (forbidden) | **2.61:1** | must never ship |

Also delivered: a visible skip link, a two-line focus indicator (navy line plus
orange halo) that stays visible on light and navy surfaces, 44 px minimum touch
targets, semantic headings, labelled form controls, table captions, visible
"Photo coming soon" labels inside image slots, and a global
`prefers-reduced-motion` override. Tamil-ready structure: chrome copy is
centralised and `<html lang="en-IN">`; a `[locale]` segment and Tamil
translations are a later translation pass, not a rewrite.

## 5. Deliberate limitations (not security holes)

| Limitation | Why it is safe for now | Fixed in |
| --- | --- | --- |
| No cart, checkout or add-to-cart button | no order or payment path exists yet; product pages are read-only | Phase 4 |
| No rate limit on `/shop` or searches | results are capped at 100; no write endpoint; Cloudflare rate rules and Redis limits are planned | Phase 4/8 |
| No stock quantity shown | avoids false scarcity; stock is enforced server-side at checkout | Phase 4 |
| Placeholder photos | every slot says "Photo coming soon"; no misleading stock imagery | Phase 7 (R2 uploads) |
| `style-src-attr 'unsafe-inline'` | next/image sets one inline style attribute; scripts and stylesheets stay strict | revisit if next/image changes |
| Google Fonts fetched at build time | `next/font` self-hosts the files; visitors make no request to Google | permanent |
| CI browser job not yet run on GitHub | workflows are committed; there is still no remote | before Phase 4 sign-off |
| Admin UI still on the public backend origin | unchanged from Phase 2; host restriction + MFA are planned | Phase 6 |
| No Tamil translation yet | structure is ready (`lang`, centralised chrome copy); English first is the agreed order | Phase 6 |
| Sitemap is dynamic | a build machine without the backend cannot publish an empty catalogue | permanent (cheap route) |
| `next start` warns because `output: 'standalone'` is enabled | it still serves correctly here; the production image will run `node .next/standalone/server.js` | Phase 8 (container image) |

## 6. Verification evidence

Recorded from this delivery:

- `pnpm verify` → **clean**:
  - ESLint: **0 problems**
  - `tsc --noEmit`: **clean** (shared, backend, storefront)
  - unit tests: **111 passed** (76 shared + 35 storefront)
  - copy guard: **"no manufacturing or tax claims found"**
  - secret scan: **"no leaks found"**
- `pnpm db:verify` → **PASS: 11 passed, 0 failed** (schema, seeds, shipping
  deny-by-default, invoice CHECK, duplicate UTR `23505`, verified-UPI CHECK,
  app role read / no audit update / no DDL)
- `pnpm --filter @tkm/storefront build` → **succeeded**; `/`, `/shop`,
  `/shop/[handle]`, `/custom-size`, `/size-guide`, `/sitemap.xml` all `200` on
  `next start`
- `pnpm --filter @tkm/backend build` → **backend 19.5 s, admin 24.5 s,
  both successful**
- `GET /store/tkm/settings` with the publishable key →
  `{"custom_size_rate_paise_per_sqft":45000,"custom_size_max_area_sqft":80,"cod_max_paise":500000,"return_window_days":7}`
- `GET /store/tkm/sizes` with the publishable key → **5 active sizes**
  (`2 x 6 ft` 61×183 cm … `6 x 6 ft` 183×183 cm)
- custom-size `120 × 180 cm` → **23.25 sq ft**, **₹10,463** at ₹450/sq ft,
  rendered by the server; `20 × 180 cm` rejected with
  "Width must be at least 40 cm."; `300 × 600 cm` rejected as **193.8 sq ft**,
  over the 80 sq ft cap
- production response headers → `script-src 'self' 'nonce-…'
  'strict-dynamic'`, no `'unsafe-inline'` in `script-src`, no
  `'unsafe-eval'`; `x-powered-by` absent; `x-request-id` present
- browser check → **39/39 script tags carry the nonce**
- `pnpm test:e2e` → **15 passed** in 21.7 s:
  - axe on `/`, `/shop`, `/custom-size`, `/size-guide` and a product page:
    **zero serious or critical violations**
  - computed style on the hero CTA: background `rgb(255, 122, 26)`, text
    `rgb(16, 38, 63)` — navy on orange, never white
  - keyboard Tab reaches the skip link; no console errors or page errors
  - catalogue: 6 seeded mats, size filter narrows results, empty search shows
    a clear-filters path, product page shows the size/colour/price table
  - JSON-LD parses as a `Product` with an INR offer and a two-decimal price
  - custom-size quote and both validation failures match the server response
  - `/robots.txt` disallows `/api/`, `/cart`, `/checkout`, `/account`
- no test or page contains a hard-coded rupee amount; no source outside the
  JSON-LD component injects raw HTML

## 7. Risks carried into Phase 4

| Severity | Risk | Mitigation |
| --- | --- | --- |
| Medium | Shopping filters can be hit repeatedly without a rate limit | Cloudflare rate rule at the edge in Phase 8; Redis-backed limits when checkout traffic exists |
| Medium | CI workflows (including the new Playwright/axe job) have not run on GitHub | push to the public repo, confirm all jobs, then enable branch protection |
| Medium | Any future third-party script must be nonce-aware | add hosts/nonces explicitly and keep the `script-src` test |
| Low | Catalogue beyond 100 products is filtered within the first 100 | visible cap notice; move filtering into a dedicated backend query in Phase 5 |
| Low | `next/image` inline style attribute needs the documented CSP exception | keep the exception narrow; remove when next/image no longer needs it |
| Low | Placeholder imagery is not suitable for launch | replace through R2 uploads in Phase 7; labels make the state obvious now |

## 8. Sign-off

| Item | Owner | Date |
| --- | --- | --- |
| Phase 3 accepted, proceed to Phase 4 (cart, checkout, UPI; COD off) | | |
| Navy-on-orange CTA and measured contrast accepted | | |
| Placeholder photos accepted until real uploads | | |
| `style-src-attr 'unsafe-inline'` exception accepted (no script exception) | | |

**Do not start Phase 4 until this table is signed.** Phase 4 attaches money and
inventory to these pages; the catalogue, price authority and CSP must be settled
first.

## 9. Addendum — approved answers (13 Dec 2026)

Phase 3 was approved with two answers that change data, not the security
properties proven above:

- **UPI payee:** the exact name is **"Thenmozhi Korai Mats"**. The seed and the
  local `store_setting` row now hold that string; the earlier "Thenmohi" note is
  closed.
- **Custom sizes:** the maximum is **6 x 4 ft** (shorter side 122 cm, longer side
  183 cm), checked in either orientation. The maximum-area setting is now 25 sq
  ft as a typo guard, with the dimension caps authoritative.
- **Custom-size rate:** the amount **varies per mat**, so it is now read from
  each product's admin metadata (`custom_size_rate_paise_per_sqft`) and the
  calculator asks the customer to choose a mat. A mat without a rate returns
  "ask for a quote"; no price is invented. The seeded rates are demo values and
  are listed in `docs/open-questions.md` (B6).
