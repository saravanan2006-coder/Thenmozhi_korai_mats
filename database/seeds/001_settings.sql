-- =============================================================================
-- Seed: store settings (admin-editable operational values)
-- Idempotent: DO NOTHING so an admin edit is never overwritten by a re-run.
-- =============================================================================
insert into store_setting (key, value) values
  ('upi_vpa',                 '"8526171877@okbizaxis"'),
  ('upi_payee_name',          '"Thenmozhi Korai Mats"'),
  ('cod_max_paise',           '500000'),
  ('return_window_days',      '7'),
  ('low_stock_threshold',     '5'),
  ('legal_name',              '"THENMOZHI KORAI MATS"'),
  ('business_address',        '"TODO: registered address"'),
  ('support_phone',           '"TODO"'),
  ('whatsapp_number',         '"TODO"'),
  ('support_email',           '"TODO"'),
  ('upi_verification_sla_hours', '24'),
  -- Fallback rate only. Each mat's real custom-size rate is in its Medusa
  -- product metadata (custom_size_rate_paise_per_sqft); the storefront uses
  -- that rate and never invents one when it is missing.
  ('custom_size_rate_paise_per_sqft', '45000'),
  -- Owner's B6 answer: custom sizes stop at 6 x 4 ft (183 x 122 cm).
  ('custom_size_max_short_side_cm', '122'),
  ('custom_size_max_long_side_cm', '183'),
  ('custom_size_max_area_sqft', '25')
on conflict (key) do nothing;
