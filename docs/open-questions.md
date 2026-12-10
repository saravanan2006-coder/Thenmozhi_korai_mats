# Decisions recorded, remaining questions

## 1. Recorded from your answers

| Ref | Question | Your answer | Effect on the build |
| --- | --- | --- | --- |
| A2 | Sizes | You don't know yet — let the admin choose, plus a custom option | Sizes are **data**, not code: `option_suggestion` (suggestions) + `variant_spec` (cm, weight, custom flag). Admin form has autocomplete. |
| A3 | Colours/designs | Same — admin-defined, with suggestions | Same mechanism (`kind='colour'`); no hard-coded swatch list. |
| A4 | Photography | Placeholder slots are fine | Phase 3 ships labelled, correctly-sized image slots; no stock photos of other products. |
| B1 | Prices | Admin sets them in the dashboard | No price in code. Phase 2 seeds demo prices, all marked and replaceable; launch checklist forbids demo prices in production. |
| B2 | Shipping | All India, with shipping costs | `shipping_zone` (fee, free threshold, ETA, COD) per zone, mapped by pincode; fee computed server-side only. |
| B5 | GST | Not registered — don't include it at all | **No tax fields, no GSTIN, no tax line, no "tax invoice" wording.** Invoice PDF = "Invoice" / "Bill of Supply". See `docs/claims-policy.md` §3. |
| C1 | UPI | `8526171877@okbizaxis`, payee "Thenmohi korai mats" | Stored in `store_setting` (not in code, not a secret). Screenshot + 12-digit UTR + admin verification. |
| — | Manufacturing claims | Don't mention factory-made or anything about production | Full copy ban on handmade / machine-made / factory-made / artisan. `docs/claims-policy.md`. |

### One thing to confirm when convenient

**UPI payee name.** You wrote "Thenmohi korai mats" but the brand is
"THENMOZHI KORAI MATS". The name in the customer's UPI app comes from your
bank/UPI registration; a mismatch is a real abandonment cause. Send the exact
string your UPI app shows and I will store that. It does not block Phase 2.

## 2. Still needed before launch (not before Phase 2)

| Ref | Question | Default if you say nothing |
| --- | --- | --- |
| D1 | Domain — own one? `thenmozhikoraimats.com` or `.in`? | `.com` if available; I will not buy it, you will |
| D2 | Support phone, WhatsApp number, email, city/state, opening hours | Placeholders in the footer, clearly marked TODO |
| D3 | Return window and conditions | 7 days, unused/unwashed, original packing; damage replaced with photo proof within 48 h |
| D4 | Bulk minimum + discount slabs | 10+ mats; 5% at 10, 10% at 50, 15% at 100; quote in 1 business day |
| B4 | COD ceiling | ₹5,000, per zone override possible |
| B6 | Custom-size rate and maximum area | ₹450 per sq ft, 80 sq ft cap — these are demo values seeded in `store_setting`; confirm the real rate before launch. The custom-size page recalculates from whatever the admin saves. |
| — | Zone fees + free-shipping threshold | TN ₹0 over ₹1,499; South ₹99; rest ₹149; free over ₹1,999 (all editable in the dashboard) |
| E1 | Analytics | Self-hosted Umami; GA4 + Meta Pixel wired but off until you enable them |
| E2 | Tamil | `/ta` route and DB locale ready; no machine translation shipped |
| E3 | Staff accounts / roles | owner, manager, packer, support (see Phase 6 RBAC) |
| F1 | Legal entity name + registered address + grievance officer | Drafted content with TODO markers, never published until you confirm |
| A5 | Any real customer reviews/photos to import? | Empty state until real ones arrive; nothing seeded |
| C2 | Who verifies UPI payments, and how often? | Daily, by the owner role; 24-business-hour SLA shown to customers |

## 3. How to answer

Reply with just the reference numbers, e.g.

```
D1: .com, I'll buy it
D2: +91 98xxx xxxxx, same on WhatsApp, hello@thenmozhikoraimats.com, Chennai, 9am-7pm
B4: 3000
```

Anything already answered does not need repeating. Everything above can wait
until the phase that uses it; only the UPI payee spelling is worth fixing before
Phase 4 goes live.
