-- photo-ok-n7-2026-12-06.sql: Photo wave N7: 7 priced items (clear-glass hookahs) on the Gemini edit method
-- own pass + atelier:design-reviewer + breaker on light and dark tiles, both caught canaries (058 spikes, 066 mat leak)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 7 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n7-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n7-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n7-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n7-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140076','hookah/amy-deluxe-hookah-gold-rocket-stem-gold'),
('OSS-140062','hookah/hookah-clear-base-black-textured-stem-black'),
('OSS-140059','hookah/hookah-fluted-teardrop-stem-steel-blue'),
('OSS-140070','hookah/hookah-clear-base-slim-bronze-stem-bronze'),
('OSS-140074','hookah/hookah-cut-glass-base-gold-and-silver-stem-gold-and-silver'),
('OSS-140077','hookah/hookah-cut-glass-base-black-and-gold-stem-black-and-gold'),
('OSS-140099','hookah/starbuzz-hookah-blue')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n7-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140076','hookah/amy-deluxe-hookah-gold-rocket-stem-gold'),
('OSS-140062','hookah/hookah-clear-base-black-textured-stem-black'),
('OSS-140059','hookah/hookah-fluted-teardrop-stem-steel-blue'),
('OSS-140070','hookah/hookah-clear-base-slim-bronze-stem-bronze'),
('OSS-140074','hookah/hookah-cut-glass-base-gold-and-silver-stem-gold-and-silver'),
('OSS-140077','hookah/hookah-cut-glass-base-black-and-gold-stem-black-and-gold'),
('OSS-140099','hookah/starbuzz-hookah-blue'));
