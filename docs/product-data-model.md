# Product data model — admin-managed sizes, colours, designs and prices

Decision from the owner: **the catalogue is not hard-coded.** You do not know the
final size/colour list yet, and you should not need a developer (or a deploy) to
add one. So the product form in the admin drives everything, with suggestions
to make data entry fast and consistent.

## 1. What the admin controls

| Field | Where it lives | Entered by |
| --- | --- | --- |
| Product name, description, images | Medusa product + `media_asset` | Admin |
| Size list (e.g. `3 x 6 ft`, `90 x 180 cm`, `Custom size`) | `option_suggestion` (`kind='size'`) **as suggestions** → real option values on the product | Admin |
| Colours / designs (e.g. `Natural`, `Maroon border`) | `option_suggestion` (`kind='colour'`) → product options | Admin |
| Price per variant | Medusa `price_set` (INR, stored as paise) | Admin |
| Stock per variant | Medusa inventory | Admin |
| Physical size (cm), weight, thickness, custom-size flag | `variant_spec` | Admin |
| Shipping zones, fees, free-shipping threshold, ETA, COD switch (off at launch) | `shipping_zone` | Admin |
| UPI ID / payee name, COD ceiling (unused while COD is off), return window | `store_setting` | Admin |
| Coupons, categories, reviews moderation | Medusa promotions / our tables | Admin |

## 2. Variant model

A **variant = one size × one colour**. Medusa already models this with product
options, so we do not invent a parallel system:

```
Product: "Korai Mat — Diamond Weave"
  options:  Size = [2x6 ft, 3x6 ft, 4x6 ft, 6x6 ft, Custom]
            Colour = [Natural, Maroon border, Coffee]
  variants: 2x6/Natural, 2x6/Maroon, … (15 rows)
             each with its own price, stock and variant_spec
```

Why this matters for security: the cart sends a **variant id + quantity**. The
server reads price and stock for that id. There is no code path where a
customer-supplied size, colour or price string can influence what is charged.

### Custom sizes

`Custom size` is a normal variant flagged `variant_spec.is_custom_size = true`,
priced per square foot, with the actual dimensions captured on the order as
line-item metadata after a short "tell us your size" step. The price is computed
**server-side** from the per-sq-ft rate and the validated dimensions; the client
only sends integers in cm. Minimum/maximum dimensions are enforced (20–400 ×
20–600 cm) with the same bounds as the `variant_spec` CHECK constraints.

## 3. Suggestions, not restrictions

The admin form shows a datalist/combobox of existing values, ordered by use:

- typing `3` suggests `2 x 6 ft`, `3 x 6 ft`, `36 x 72 in`;
- typing `mar` suggests `Maroon border`;
- a "Save as suggestion" checkbox is implicit: any new value typed in is stored
  in `option_suggestion` so the next product offers it too.

Consistency rules enforced **softly** (warn, do not block): the same size should
be written the same way. The form normalises `3x6`, `3 x 6`, `3*6` to one label
and shows the centimetre equivalent. Hard blocks only where correctness demands
it: a variant must have a dimension, a price > 0, and a unique size+colour pair.

## 4. What this means for the storefront

Every size-dependent feature reads data, not code:

| Feature | Source |
| --- | --- |
| Size filter on catalogue | distinct option values + `variant_spec.width_cm/length_cm` |
| "Find your mat" quiz | `option_suggestion` sizes with dimensions |
| Room-area calculator | `variant_spec` dimensions → mats needed = ceil(area / mat area) |
| "Mat to scale" visual | `variant_spec.width_cm/length_cm` drawn against bed/sofa/door presets |
| Shipping fee | `shipping_zone` for the pincode's zone |
| Low-stock alert | Medusa inventory vs `store_setting.low_stock_threshold` |

If the catalogue is empty, every one of these renders a designed empty state —
not a crash and not a fake placeholder price.

## 5. Seed data (Phase 2, clearly marked demo)

Because you have not fixed sizes/colours/prices, Phase 2 seeds **6 demo products**
with realistic-but-example values, all editable from the dashboard:

| Demo product | Example sizes | Example colours | Example price |
| --- | --- | --- | --- |
| Korai Mat — Plain Weave | 2x6, 3x6, 4x6 | Natural | ₹899 – ₹1,699 |
| Korai Mat — Diamond Weave | 3x6, 4x6, 6x6 | Natural, Maroon border | ₹1,199 – ₹2,499 |
| Korai Mat — Check Weave | 2x6, 3x6 | Coffee, Olive | ₹999 – ₹1,499 |
| Korai Mat — Border Stripe | 3x6, 4x6 | Indigo, Multi-stripe | ₹1,199 – ₹1,899 |
| Korai Mat — Prayer / Yoga | 2x6, 2.5x6 | Natural | ₹799 – ₹1,099 |
| Korai Mat — Custom Size | Custom | Natural | per sq ft |

These prices are **placeholders for development**. Every one is replaced by you
in the dashboard before launch; the Phase 8 launch checklist includes "no demo
prices or demo stock in production".

## 6. Why not just hard-code the sizes?

Because a hard-coded list becomes a bug the first time you stock a new size: the
storefront rejects the variant, or worse, the checkout falls back to a default
price. Admin-entered data with server-side validation keeps the catalogue yours.
