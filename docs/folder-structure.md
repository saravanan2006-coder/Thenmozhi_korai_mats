# Folder structure — THENMOZHI KORAI MATS

pnpm workspace monorepo. One repo, one CI, one `pnpm install`.

```
thenmozhi-korai-mats/
├─ apps/
│  ├─ storefront/                 # Next.js App Router (customer-facing)
│  │  ├─ src/
│  │  │  ├─ app/
│  │  │  │  ├─ [locale]/         # en (default, no prefix) · ta (ready, empty catalogue copy)
│  │  │  │  │  ├─ (shop)/
│  │  │  │  │  │  ├─ page.tsx                 # home — Bold Value structure
│  │  │  │  │  │  ├─ category/[handle]/page.tsx
│  │  │  │  │  │  ├─ product/[handle]/page.tsx
│  │  │  │  │  │  ├─ search/page.tsx
│  │  │  │  │  │  ├─ cart/page.tsx
│  │  │  │  │  │  └─ checkout/{address,delivery,payment,review}/page.tsx
│  │  │  │  │  ├─ (account)/
│  │  │  │  │  │  ├─ login/  register/  forgot-password/
│  │  │  │  │  │  ├─ orders/  orders/[id]/page.tsx
│  │  │  │  │  │  ├─ addresses/  wishlist/
│  │  │  │  │  ├─ (content)/
│  │  │  │  │  │  ├─ about/  contact/  bulk-order/
│  │  │  │  │  │  ├─ shipping/  returns/  privacy/  terms/
│  │  │  │  │  │  └─ blog/[slug]/
│  │  │  │  │  ├─ track/[token]/page.tsx      # guest order tracking, signed token
│  │  │  │  │  ├─ layout.tsx                  # fonts, providers, header/footer
│  │  │  │  │  ├─ not-found.tsx               # custom 404
│  │  │  │  │  ├─ error.tsx  global-error.tsx
│  │  │  │  │  └─ opengraph-image.tsx  icon.tsx  apple-icon.tsx
│  │  │  │  ├─ api/
│  │  │  │  │  ├─ revalidate/route.ts         # signed on-demand ISR webhook
│  │  │  │  │  ├─ turnstile/route.ts          # server-side token verification
│  │  │  │  │  └─ health/route.ts
│  │  │  │  ├─ sitemap.ts  robots.ts  manifest.ts
│  │  │  ├─ components/
│  │  │  │  ├─ ui/                # shadcn/ui primitives (generated, unchanged)
│  │  │  │  ├─ bold-value/        # design-system components (Button, Price, Badge…)
│  │  │  │  ├─ product/           # gallery, variant selector, mat-to-scale, pincode
│  │  │  │  ├─ browse/            # search, filters, quick view, size helper
│  │  │  │  ├─ cart/              # mini cart, coupon, stepper
│  │  │  │  ├─ checkout/          # stepper, address form, UPI panel, COD
│  │  │  │  └─ layout/            # header, footer, nav, cookie banner, WhatsApp FAB
│  │  │  ├─ lib/
│  │  │  │  ├─ medusa/            # typed server client, never imported client-side
│  │  │  │  ├─ pricing.ts         # formatMoney(paise) — display only
│  │  │  │  ├─ shipping.ts        # zone → fee / free-threshold / ETA (server-side)
│  │  │  │  ├─ claims.ts          # banned manufacturing terms, shared with the CI lint
│  │  │  │  ├─ seo.ts             # metadata + JSON-LD builders
│  │  │  │  ├─ i18n/              # next-intl config, message loading
│  │  │  │  └─ security/          # csp nonce, csrf, turnstile, signed tokens
│  │  │  ├─ messages/{en,ta}.json
│  │  │  ├─ styles/globals.css    # Tailwind v4 @theme tokens
│  │  │  └─ middleware.ts         # locale, security headers, admin host guard
│  │  ├─ e2e/                     # Playwright specs (purchase journey)
│  │  ├─ next.config.ts           # images, headers, CSP, standalone output
│  │  ├─ lighthouse-budget.json
│  │  └─ package.json
│  └─ backend/                    # Medusa v2
│     ├─ src/
│     │  ├─ api/                  # custom routes: /store/upi-proof, /store/quotes,
│     │  │                        # /store/pincode, /admin/upi-verify, /admin/reviews
│     │  ├─ modules/              # custom Medusa modules (one per custom table group)
│     │  │  ├─ review/  wishlist/  quote/  pincode/  upi/  invoice/  audit/
│     │  ├─ subscribers/          # order.placed → email, invoice, stock alert
│     │  ├─ jobs/                 # expire-unverified-orders, reconcile-orphans
│     │  ├─ workflows/            # create-order-with-idempotency, verify-upi
│     │  ├─ links/                # module links (product ↔ review summary)
│     │  └─ utils/                # money, hmac, ip-hash, safe-log
│     ├─ medusa-config.ts
│     └─ package.json
├─ packages/
│  ├─ shared/                     # Zod schemas + types + constants shared by both apps
│  │  ├─ src/schemas/             # address, pincode, upi-proof, quote, review, cart
│  │  ├─ src/money.ts             # paise helpers (server-authoritative maths)
│  │  ├─ src/shipping.ts          # zone → fee / free threshold / ETA
│  │  ├─ src/constants.ts         # statuses, limits, validation bounds
│  │  └─ src/index.ts
│  ├─ ui/                         # design-system primitives used by storefront + admin
│  ├─ config/                     # eslint, tsconfig base, tailwind preset
│  └─ testing/                    # vitest setup, factories, msw handlers
├─ database/
│  ├─ schema.sql                  # custom tables (source of truth, Phase 1)
│  ├─ seeds/                      # 6 products with variants (Phase 2)
│  └─ scripts/                    # backup.sh, restore-test.sh, grants.sql
├─ infrastructure/
│  ├─ docker-compose.yml          # prod: caddy, storefront, medusa, worker, redis, umami
│  ├─ docker-compose.dev.yml      # local: postgres, redis
│  ├─ Caddyfile
│  ├─ cloudflared/                # optional tunnel for admin
│  └─ systemd/                    # tkm.service, timers for backup
├─ .github/
│  ├─ workflows/
│  │  ├─ ci.yml                   # lint, typecheck, unit, integration, build
│  │  ├─ security.yml             # npm audit/OSV, gitleaks, CodeQL, Trivy
│  │  ├─ e2e.yml                  # Playwright on PR to main
│  │  └─ lighthouse.yml           # budgets, blocks regressions
│  └─ dependabot.yml
├─ docs/                          # Phase 1 → 8 documents
├─ scripts/                       # bootstrap.sh, check-secrets.sh, load-test/
└─ pnpm-workspace.yaml
```

## Conventions (non-negotiable)

1. **Money never leaves the server as an input.** Components receive
   `formatMoney(paise)` strings for display; they never post an amount back.
2. **`packages/shared` is the only place a Zod schema is defined.** The storefront
   form, the Server Action and the Medusa route import the same schema.
3. **`lib/medusa` is server-only.** It starts with `import 'server-only'` so a
   stray client import fails the build instead of leaking a token.
4. **`components/ui` stays pristine.** Design choices live in `components/bold-value`;
   this keeps `shadcn add` upgrades painless.
5. **Every mutation has an idempotency key** issued by the storefront before the
   first attempt and reused on retry.
6. **No `any` in `apps/backend/src/workflows`**, no `@ts-ignore` without a linked
   comment explaining why and a tracked removal phase.
7. **File names:** `kebab-case.tsx`; components `PascalCase`; DB `snake_case`.
8. **Server Actions are `"use server"` modules under `app/**/actions.ts`**, never
   inlined in client components.
