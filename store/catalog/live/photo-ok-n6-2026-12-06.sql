-- photo-ok-n6-2026-12-06.sql: Photo wave N6: 11 priced items (standing hookahs, solid cut) on the Gemini edit method
-- own pass + atelier:design-reviewer + breaker on light and dark tiles, both caught canaries 140058 and 140141
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 11 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n6-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n6-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n6-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n6-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140108','hookah/alpha-hookah-red-striped-stem-red-and-black'),
('OSS-140111','hookah/hookah-orange-glass-base-swirled-resin-stem-orange-and-red'),
('OSS-140105','hookah/hookah-all-steel-tube-body-brushed-steel'),
('OSS-140132','hookah/hookah-iridescent-teardrop-base-ribbed-steel-stem-iridescent-blue'),
('OSS-140121','hookah/hookah-faceted-champagne-base-champagne-steel-stem-champagne'),
('OSS-140151','hookah/hookah-black-star-cut-base-lime-heat-shield-stem-black-and-lime'),
('OSS-140135','hookah/hookah-champagne-lustre-base-ribbed-steel-stem-champagne'),
('OSS-140125','hookah/hookah-black-textured-base-steel-stem-black'),
('OSS-140065','hookah/hookah-teardrop-base-steel-stem-champagne'),
('OSS-140123','hookah/hookah-stepped-swirl-base-ribbed-steel-stem-black-and-white'),
('OSS-140122','hookah/hookah-stepped-swirl-base-ribbed-steel-stem-blue-and-white')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n6-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140108','hookah/alpha-hookah-red-striped-stem-red-and-black'),
('OSS-140111','hookah/hookah-orange-glass-base-swirled-resin-stem-orange-and-red'),
('OSS-140105','hookah/hookah-all-steel-tube-body-brushed-steel'),
('OSS-140132','hookah/hookah-iridescent-teardrop-base-ribbed-steel-stem-iridescent-blue'),
('OSS-140121','hookah/hookah-faceted-champagne-base-champagne-steel-stem-champagne'),
('OSS-140151','hookah/hookah-black-star-cut-base-lime-heat-shield-stem-black-and-lime'),
('OSS-140135','hookah/hookah-champagne-lustre-base-ribbed-steel-stem-champagne'),
('OSS-140125','hookah/hookah-black-textured-base-steel-stem-black'),
('OSS-140065','hookah/hookah-teardrop-base-steel-stem-champagne'),
('OSS-140123','hookah/hookah-stepped-swirl-base-ribbed-steel-stem-black-and-white'),
('OSS-140122','hookah/hookah-stepped-swirl-base-ribbed-steel-stem-blue-and-white'));
