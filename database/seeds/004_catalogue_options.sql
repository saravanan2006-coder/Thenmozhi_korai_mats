-- =============================================================================
-- Seed: catalogue SUGGESTIONS. The admin can add, rename or delete these.
-- Nothing in the app hard-codes these values; they only populate the picklists
-- in the admin product form. Sizes carry cm so the storefront can filter by
-- dimension and draw the scale visual without parsing the label.
-- =============================================================================
insert into option_suggestion (kind, label, width_cm, length_cm, sort_order) values
  ('size','2 x 6 ft',   61, 183, 10),
  ('size','2.5 x 6 ft', 76, 183, 20),
  ('size','3 x 6 ft',   91, 183, 30),
  ('size','4 x 6 ft',  122, 183, 40),
  ('size','6 x 6 ft',  183, 183, 50),
  ('size','Custom size', null, null, 60),

  ('colour','Natural',        null, null, 10),
  ('colour','Maroon border',  null, null, 20),
  ('colour','Coffee',         null, null, 30),
  ('colour','Olive',          null, null, 40),
  ('colour','Indigo',         null, null, 50),
  ('colour','Multi-stripe',   null, null, 60),

  ('design','Plain weave',    null, null, 10),
  ('design','Diamond',        null, null, 20),
  ('design','Check',          null, null, 30),
  ('design','Border stripe',  null, null, 40),

  ('material','Korai (sedge) grass', null, null, 10),

  ('care','Wipe clean',       null, null, 10),
  ('care','Dry in shade',     null, null, 20),
  ('care','Roll to store',    null, null, 30)
on conflict (kind, label) do nothing;
