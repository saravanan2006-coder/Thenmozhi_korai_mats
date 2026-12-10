-- =============================================================================
-- Seed: store settings (admin-editable operational values)
-- Idempotent: DO NOTHING so an admin edit is never overwritten by a re-run.
-- =============================================================================
insert into store_setting (key, value) values
  ('upi_vpa',                 '"8526171877@okbizaxis"'),
  ('upi_payee_name',          '"Thenmohi korai mats"'),
  ('cod_max_paise',           '500000'),
  ('return_window_days',      '7'),
  ('low_stock_threshold',     '5'),
  ('legal_name',              '"THENMOZHI KORAI MATS"'),
  ('business_address',        '"TODO: registered address"'),
  ('support_phone',           '"TODO"'),
  ('whatsapp_number',         '"TODO"'),
  ('support_email',           '"TODO"'),
  ('upi_verification_sla_hours', '24'),
  ('custom_size_rate_paise_per_sqft', '45000'),
  ('custom_size_max_area_sqft', '80')
on conflict (key) do nothing;
