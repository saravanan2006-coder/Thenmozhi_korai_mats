-- =============================================================================
-- Seed: all-India shipping zones + a starter pincode map.
-- Fees are paise. The admin edits these in the dashboard; this file only gives
-- a sane starting point. Everything is ON CONFLICT DO NOTHING so re-running is safe.
-- =============================================================================
-- Cash on delivery is OFF: mats travel by courier, so the shop does not offer it.
-- The column stays because a future courier contract may support COD; if that
-- happens, seed 005_disable_cod.sql and this file must change together.
insert into shipping_zone
  (code, name, fee_paise, free_shipping_threshold_paise, eta_min_days, eta_max_days, cod_available, sort_order)
values
  ('tn',    'Tamil Nadu',        0,    149900, 2, 4, false, 1),
  ('south', 'South India',       9900, 199900, 3, 6, false, 2),
  ('metro', 'Metro cities',      9900, 199900, 3, 5, false, 3),
  ('rest',  'Rest of India',     14900, 199900, 5, 8, false, 4)
on conflict (code) do nothing;

-- Starter map. A pincode with no row is NOT serviceable (deny by default).
insert into pincode_serviceability (pincode, zone_code) values
  ('600001','tn'),('600020','tn'),('600042','tn'),('600096','tn'),('600100','tn'),
  ('641001','tn'),('641012','tn'),('625001','tn'),('620001','tn'),('636001','tn'),
  ('627001','tn'),('628001','tn'),('632001','tn'),('605001','tn'),('613001','tn'),
  ('560001','south'),('560034','south'),('500001','south'),('500081','south'),
  ('682001','south'),('695001','south'),('520010','south'),('515001','south'),
  ('400001','metro'),('400050','metro'),('110001','metro'),('110016','metro'),
  ('122001','metro'),('411001','metro'),('411038','metro'),('700001','metro'),
  ('302001','rest'),('380001','rest'),('440001','rest'),('226001','rest'),
  ('751001','rest'),('781001','rest'),('160017','rest'),('248001','rest')
on conflict (pincode) do nothing;
