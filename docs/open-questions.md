# Open questions — needed before Phase 2 seed data

Phase 1 is finished without these. Phase 2 needs answers to group **A** and **B**;
everything else can arrive later. Each question has a **default** — reply
"defaults are fine" and I will use them, marked as assumptions in the code.

## A. Catalogue — blocks Phase 2 (6 seed products)

**A1. Selling points.** Confirm the four claims you want in the hero and PDP.
*Default:* natural korai (sedge) fibre · machine-woven for a uniform weave ·
durable and reversible · easy to wipe clean · breathable in summer · direct
factory price.

**A2. Sizes.** Exact list, and centimetres.
*Default:* 2×6 ft (61×183 cm), 3×6 ft (91×183 cm), 4×6 ft (122×183 cm),
6×6 ft (183×183 cm), plus "custom size — enquire". Are they sold as rolls,
folded, or both?

**A3. Colours / designs.** Names as customers would search them.
*Default:* Natural, Natural + Maroon border, Coffee, Olive, Indigo, Multi-stripe.
Which sizes each colour is available in (all, or a subset)? Any pattern names
(plain weave, diamond, check)?

**A4. Product photography.** Do you have real photos?
*Default if not:* Phase 3 ships with clearly-labelled placeholder slots using your
brand colours and correct aspect ratios (4:5, 1:1, 16:9). I will **not** use stock
photos of other people's mats — that misrepresents the product and creates
consumer-protection risk.

**A5. Reviews.** Do you have real customer reviews/photos to import, and who
moderates new ones?
*Default:* empty state until real reviews arrive; the owner moderates daily.

## B. Pricing, shipping, tax — blocks Phase 2/4

**B1. Prices.** Selling price per size/colour. What is the honest price range?
(No fake MRP or "50% off" — discounts must reflect real data.)

**B2. Shipping.** All India or Tamil Nadu only?
*Default:* all India, fee by zone (TN ₹0 above ₹1,499, South ₹99, rest ₹149),
free above ₹1,999, COD available up to ₹5,000.

**B3. Delivery estimate.** Days per zone, and which courier(s)?
*Default:* TN 2–4 days, South 3–6, rest 5–8.

**B4. COD.** Available? Maximum order value? Any pincodes excluded?
*Default:* yes, up to ₹5,000, no exclusions.

**B5. GST.** GSTIN, legal entity name, registered address, **HSN code**, **GST
rate** (12% or 18% — this is genuinely ambiguous for 4601 vs 4602 and your CA must
decide), and whether displayed prices are GST-inclusive.
*Default for code:* inclusive pricing, 18%, HSN 4602 — **flagged for CA review
before the first real invoice**.

**B6. Pincode list.** Do you have your courier's serviceable-pincode CSV?
*Default:* I seed ~40 real pincodes (Chennai, Coimbatore, Madurai, Bengaluru,
Hyderabad, Mumbai, Delhi) and everything else returns "not serviceable — contact
us", which is the safe direction.

## C. Payments — blocks Phase 4

**C1. UPI ID and payee name**, and whether a screenshot is mandatory.
*Default:* manual verification, screenshot required, 24-business-hour SLA.

**C2. Verification owner.** Who logs into admin to confirm UPI payments, and how
often? Any refund policy for a payment that cannot be matched?

## D. Operations

**D1. Domain.** Do you own one? Preference for `thenmozhikoraimats.com` vs `.in`?
**D2. Contact details.** Support phone, WhatsApp number, email, city/state for the
footer and invoices, working hours.
**D3. Returns.** Window and conditions.
*Default:* 7 days for unused/unwashed items in original packing; damaged-on-arrival
replaced free with photo proof within 48 h; refund to source in 5–7 working days.
**D4. Bulk orders.** Minimum quantity, discount slabs, lead time, whether you want
a file attachment (PO/logo) on the quote form.
*Default:* 10+ mats, 5% at 10, 10% at 50, 15% at 100, quote within 1 business day.

## E. Technical preferences

**E1. Analytics.** Self-hosted Umami only (no cookie banner needed for analytics),
GA4 only, or both?
*Default:* Umami; GA4 and Meta Pixel wired but **off** until you enable them behind
consent.
**E2. Tamil.** Confirm English-only at launch with the structure ready.
*Default:* yes — `/ta` route exists from day one with English fallback; no machine
translation shipped.
**E3. Admin users.** How many staff, and what should each be allowed to do?
*Default roles:* owner (everything), manager (orders, products, coupons,
verification), packer (view orders, print slips, mark packed/shipped), support
(view orders, reply to quotes, no money actions).

## F. Legal

**F1. Legal pages** — I will draft Privacy, Terms, Shipping, Returns; you confirm
the entity name, address and grievance-officer contact before publishing.
**F2. Consent wording** for DPDP — confirm you want defaults (essential only until
the visitor opts into analytics/marketing).

---

**Fastest path:** answer A2, A3, B1, B2, B5 (and C1 if you want Phase 4 unblocked).
Everything else can run on defaults.
