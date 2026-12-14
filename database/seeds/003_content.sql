-- =============================================================================
-- Seed: draft policy pages + FAQs.
-- Status is 'draft' on purpose: nothing publishes until the owner fills the
-- TODOs and presses publish in the admin (Phase 6).
-- =============================================================================
insert into content_page (slug, locale, title, body_md, seo_title, status) values
  ('about','en','About THENMOZHI KORAI MATS',
   E'# About us\n\nWe sell korai (sedge-grass) mats to homes and businesses across India.\n\nTODO: your story, your city, how many years, what you care about.\n\nSee our full range in the shop.',
   'About THENMOZHI KORAI MATS','draft'),
  ('contact','en','Contact us',
   E'# Contact\n\nPhone: TODO\nWhatsApp: TODO\nEmail: TODO\nAddress: TODO\nHours: TODO\n\nWe reply within one working day.',
   'Contact THENMOZHI KORAI MATS','draft'),
  ('shipping','en','Shipping and delivery',
   E'# Shipping\n\nWe deliver across India. Shipping is calculated by zone at checkout and shown before you pay.\n\n- Tamil Nadu: 2-4 working days\n- South India: 3-6 working days\n- Metro cities: 3-5 working days\n- Rest of India: 5-8 working days\n\nYou will receive tracking details by email and SMS once your order is packed.\n\nTODO: courier partner, remote-pincode notes.',
   'Shipping and delivery','draft'),
  ('returns','en','Returns and refunds',
   E'# Returns and refunds\n\nIf a mat arrives damaged, send us a photo within 48 hours and we will replace it.\n\nUnused, unwashed mats in their original packing can be returned within 7 days.\n\nRefunds are made to the original payment method within 5-7 working days of the returned item reaching us.\n\nTODO: who pays return shipping, exceptions.',
   'Returns and refunds','draft'),
  ('privacy','en','Privacy policy',
   E'# Privacy\n\nWe collect only what we need to fulfil your order: your name, phone, delivery address and email.\n\nWe do not sell your data.\n\nTODO: grievance officer name and email, retention periods, consent details.',
   'Privacy policy','draft'),
  ('terms','en','Terms of use',
   E'# Terms\n\nBy ordering from this site you agree to these terms.\n\nTODO: legal entity name, jurisdiction, dispute resolution.',
   'Terms of use','draft')
on conflict (slug, locale) do nothing;

insert into faq_item (question, answer_md, category, sort_order) values
  ('How long does delivery take?',
   'Tamil Nadu 2-4 working days, South India 3-6, the rest of India 5-8. The exact date is shown at checkout once you enter your pincode.',
   'shipping', 1),
  ('Is cash on delivery available?',
   'No. Mats are delivered by courier, so we do not collect cash on delivery. Pay by UPI from any UPI app; the 12-digit reference is checked against our bank statement.',
   'payment', 2),
  ('How do I clean the mat?',
   'Wipe with a damp cloth and let it dry in the shade. Avoid soaking and avoid direct sun for long periods.',
   'care', 3),
  ('Which size should I choose?',
   'Use the size helper on the product page: tell us the room and use, and we suggest a size. Custom sizes are available.',
   'sizes', 4),
  ('Can I return a mat?',
   'Damaged on arrival: send a photo within 48 hours and we replace it. Otherwise unused mats in original packing can be returned within 7 days.',
   'returns', 5),
  ('Do you supply hotels, studios and shops?',
   'Yes. Use the bulk order form with your quantity and we will send a quote within one working day.',
   'bulk', 6)
on conflict do nothing;
