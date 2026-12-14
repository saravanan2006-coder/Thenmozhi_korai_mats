-- =============================================================================
-- Launch policy: cash on delivery is OFF.
--
-- The mats are delivered by courier, so the shop collects payment by UPI only.
-- The COD columns and checkout code stay in place: if a courier contract later
-- supports cash collection, an admin can turn a zone back on and the UI will
-- offer COD again for that zone.
--
-- This file is deliberately NOT an "ON CONFLICT DO NOTHING" default. It is a
-- one-way cleanup for databases seeded before the policy changed. Re-running it
-- is safe, but it will switch COD off again; if COD is approved later, change
-- this file (and 002_shipping.sql) in the same commit.
--
-- Pincode rows that explicitly said "COD available" are turned off too. Rows
-- that said "no COD" stay off, and rows with NULL inherit the zone.
-- =============================================================================
update shipping_zone
   set cod_available = false
 where cod_available is distinct from false;

update pincode_serviceability
   set cod_available = false
 where cod_available is true;

-- Correct the seeded FAQ for databases created before the policy changed.
update faq_item
   set answer_md = 'No. Mats are delivered by courier, so we do not collect cash on delivery. Pay by UPI from any UPI app; the 12-digit reference is checked against our bank statement.'
 where question = 'Is cash on delivery available?';
