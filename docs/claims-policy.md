# Claims policy — what the copy may and may not say

This is a **hard rule**, enforced in review and by a copy-lint test in Phase 3.

## 1. Manufacturing method: say nothing

The owner does not want any statement about how the mats are made. That means
**neither** direction:

| ❌ Never write | ❌ Also never write |
| --- | --- |
| "handmade" | "machine-made" |
| "hand-woven" | "factory-made" |
| "handcrafted by artisans" | "machine-woven" |
| "artisan-made" | "factory direct" |
| "traditionally handwoven" | "manufactured in our factory" |

Why: two opposite claims cannot both be safe. A manufacturing claim creates a
consumer-protection trap — if the wording is inaccurate, it is a misleading
advertisement under the Consumer Protection Act 2019. The safest accurate
position is to describe the **product and its use**, not its production.

**Allowed instead:** "korai (sedge) grass", "natural fibre", "tight uniform
weave" (a visible property, not a process), "durable", "reversible", "easy to
wipe clean", "breathable", "lightweight", "rolls up for storage", "available in
sizes for bedrooms, living rooms, yoga and prayer".

Wording that describes a **visible quality** is fine. Wording that describes
**who or what produced it** is not.

## 2. Words banned from the codebase

A test (Phase 3) greps the content, messages and seed data for:

`handmade`, `hand-made`, `handwoven`, `hand-woven`, `handcrafted`,
`machine-made`, `machine made`, `machine-woven`, `machine woven`,
`factory-made`, `factory direct`, `factory-direct`, `artisan`

The test fails the build. This file itself is the only exception (it must name
the words to ban them).

## 3. Tax wording: no GST claims

The business is **not GST-registered**, so nothing may imply otherwise:

- no "GST invoice", "GSTIN", "tax invoice", "GST included", "input tax credit";
- no tax line on the cart, checkout, order email or PDF;
- the PDF is titled **"Invoice"** / **"Bill of Supply"** with a plain total;
- no GSTIN field anywhere in the admin product/order screens.

If the business registers later, that is a deliberate migration: new GSTIN
setting, tax lines, sequential tax invoices, and an update to this policy. Do not
"add GST" to a single page in isolation — a half-applied tax line is worse than
none.

## 4. Price honesty

- The "was" price must be a price the product actually sold at, or no "was" price
  is shown. No invented MRP, no permanent "70% off".
- Countdowns and stock counters only render from real data (a real coupon expiry,
  real inventory). If the data is absent, the element is absent.
- Reviews are only published after human moderation; no seeded reviews, no
  "as seen on" logos we cannot prove.

## 5. Inclusivity and clarity

- Sizes in **both** ft/in and cm, because customers mix them.
- Do not imply medical or religious guarantees ("cures", "blessed") — describe
  the mat, not outcomes.
- "Natural fibre" is fine; "antibacterial" is not, unless we hold a test report.

## 6. Where this is enforced

| Layer | Mechanism |
| --- | --- |
| Seed data + messages | copy-lint test in CI (Phase 3) |
| Product descriptions | admin editor shows a warning list; server rejects banned terms in the product title |
| CSV import | rejected row + reason, never silently cleaned |
| Generated metadata / alt text | same lint runs on rendered HTML in E2E |
| Reviews | moderated; a review claiming "handmade" is not a product claim and is published as the customer's opinion |
