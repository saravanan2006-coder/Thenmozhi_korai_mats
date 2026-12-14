# Decisions recorded, remaining questions

## 1. Recorded from your answers

| Ref | Question | Your answer | Effect on the build |
| --- | --- | --- | --- |
| A2 | Sizes | You don't know yet — let the admin choose, plus a custom option | Sizes are **data**, not code: `option_suggestion` (suggestions) + `variant_spec` (cm, weight, custom flag). Admin form has autocomplete. |
| A3 | Colours/designs | Same — admin-defined, with suggestions | Same mechanism (`kind='colour'`); no hard-coded swatch list. |
| A4 | Photography | Placeholder slots are fine | Phase 3 ships labelled, correctly-sized image slots; no stock photos of other products. |
| B1 | Prices | Admin sets them in the dashboard | No price in code. Phase 2 seeds demo prices, all marked and replaceable; launch checklist forbids demo prices in production. |
| B2 | Shipping | All India, with shipping costs | `shipping_zone` (fee, free threshold, ETA, COD switch) per zone, mapped by pincode; fee computed server-side only. **COD is off in every zone at launch**: mats travel by courier, so the shop is UPI-only. |
| B5 | GST | Not registered — don't include it at all | **No tax fields, no GSTIN, no tax line, no "tax invoice" wording.** Invoice PDF = "Invoice" / "Bill of Supply". See `docs/claims-policy.md` §3. |
| C1 | UPI | `8526171877@okbizaxis`, payee **"Thenmozhi Korai Mats"** (confirmed 13 Dec 2026) | Stored in `store_setting` (not in code, not a secret). **Launch: 12-digit UTR + admin verification against the bank statement.** Screenshot upload is deferred until private R2 storage exists; it was never a substitute for checking the bank statement. |
| — | Manufacturing claims | Don't mention factory-made or anything about production | Full copy ban on handmade / machine-made / factory-made / artisan. `docs/claims-policy.md`. |

## 2. Still needed before launch (not before Phase 2)

| Ref | Question | Default if you say nothing |
| --- | --- | --- |
| D1 | Domain — own one? `thenmozhikoraimats.com` or `.in`? | `.com` if available; I will not buy it, you will |
| D2 | Support phone, WhatsApp number, email, city/state, opening hours | Placeholders in the footer, clearly marked TODO. Updated 13 Dec 2026: phone +91 84895 78265, WhatsApp +91 84895 78265, email thenmozhikoraiwefts21@gmail.com, city villupuram, state Tamil Nadu, opening hours 9am–7pm |
| D3 | Return window and conditions | 7 days, unused/unwashed, original packing; damage replaced with photo proof within 48 h |
| D4 | Bulk minimum + discount slabs | 10+ mats; 5% at 10, 10% at 50, 15% at 100; quote in 1 business day |
| B4 | COD | **Not offered at launch** — mats are delivered by courier, so payment is UPI only for consumer orders. The ₹5,000 ceiling remains in `store_setting` for a future courier contract that supports cash collection. **Exception**: COD may be available for bulk orders above ₹10,000 (as declared by the owner 13 Dec 2026), subject to admin override of the zone's `cod_available` flag. |
| B6 | Custom-size maximum and rate | **Maximum 6 x 4 ft** (shorter side 122 cm, longer side 183 cm), confirmed 13 Dec 2026. The rate **varies per mat**, so it is stored in each product's admin metadata (`custom_size_rate_paise_per_sqft`); the demo rates are suggestions only and must be replaced before launch. If a mat has no rate, the page asks the customer to request a quote instead of inventing a price. |
| — | Zone fees + free-shipping threshold | TN ₹0 over ₹1,499; South ₹99; rest ₹149; free over ₹1,999 (all editable in the dashboard) |
| E1 | Analytics | Self-hosted Umami; GA4 + Meta Pixel wired but off until you enable them |
| E2 | Tamil | `/ta` route and DB locale ready; no machine translation shipped |
| E3 | Staff accounts / roles | owner, manager, packer, support (see Phase 6 RBAC) |
| F1 | Legal entity name + registered address + grievance officer | Business is a kudisaithozhil (no formal registration, no GST). Legal entity name can be **Thenmozhi Korai Mats**. Registered address: villupuram, Tamil Nadu. Grievance officer: **Sabarinathan**. No invoice includes GST number; render as "Bill of Supply" per claims-policy.md. |
| A5 | Any real customer reviews/photos to import? | Empty state until real ones arrive; nothing seeded |
| C2 | Who verifies UPI payments, and how often? | Daily, by Sabarinathan; 24-business-hour SLA shown to customers |

## 3. How to answer

Reply with just the reference numbers, e.g.

```
D1: .com, I'll buy it
D2: +91 98xxx xxxxx, same on WhatsApp, hello@thenmozhikoraimats.com, Chennai, 9am-7pm
B4: 3000
```

Anything already answered does not need repeating. Everything above can wait
until the phase that uses it. The UPI payee spelling and the custom-size maximum
are now confirmed; the per-mat custom rates are still demo values until you set
the real ones in the admin.
