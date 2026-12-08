-- photo-ok-n28-2026-12-06.sql: Photo wave N28: 14 priced items (14 priced hookahs, site photos reviewed as-is): the photos already on the site, reviewed as they are
-- Each listing photo checked 1:1 against the shop photo and passed by the design reviewer and the breaker with canaries (h55 rev1-4)
-- Files: none added; each item keeps the photo it already serves (store/public/img/pc/<img>{,-m,-s,-l}.webp)
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 14 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n28-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n28-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n28-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n28-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140153','hookah/hookah-amber-lion-head-base-black-stem-amber-and-gold'),
('OSS-140130','hookah/hookah-cobalt-base-silver-filigree-cobalt-and-silver'),
('OSS-140178','hookah/hookah-skull-base-black-stem-pink'),
('OSS-140115','hookah/hookah-skull-base-black-stem-clear'),
('OSS-140158','hookah/cup-hookah-base-orange'),
('OSS-140188','hookah/hookah-blue-striped-base-etched-brass-stem-blue-and-brass'),
('OSS-140179','hookah/mazaya-travel-hookah-cup-pink'),
('OSS-140168','hookah/al-fakher-glass-hookah-hourglass-clear-and-gold'),
('OSS-140175','hookah/hookah-hand-painted-cone-base-traditional-stem-green-and-copper'),
('OSS-140186','hookah/hookah-orange-base-enamel-brass-stem-orange-and-brass'),
('OSS-140183','hookah/hookah-gold-rifle-stem-gold-base-gold'),
('OSS-140185','hookah/hookah-square-red-base-enamel-brass-stem-red-and-brass'),
('OSS-140189','hookah/hookah-crest-base-mixed-metal-stem-brass-copper-and-chrome'),
('OSS-140174','hookah/hookah-hand-painted-cone-base-traditional-stem-navy-and-gunmetal')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n28-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140153','hookah/hookah-amber-lion-head-base-black-stem-amber-and-gold'),
('OSS-140130','hookah/hookah-cobalt-base-silver-filigree-cobalt-and-silver'),
('OSS-140178','hookah/hookah-skull-base-black-stem-pink'),
('OSS-140115','hookah/hookah-skull-base-black-stem-clear'),
('OSS-140158','hookah/cup-hookah-base-orange'),
('OSS-140188','hookah/hookah-blue-striped-base-etched-brass-stem-blue-and-brass'),
('OSS-140179','hookah/mazaya-travel-hookah-cup-pink'),
('OSS-140168','hookah/al-fakher-glass-hookah-hourglass-clear-and-gold'),
('OSS-140175','hookah/hookah-hand-painted-cone-base-traditional-stem-green-and-copper'),
('OSS-140186','hookah/hookah-orange-base-enamel-brass-stem-orange-and-brass'),
('OSS-140183','hookah/hookah-gold-rifle-stem-gold-base-gold'),
('OSS-140185','hookah/hookah-square-red-base-enamel-brass-stem-red-and-brass'),
('OSS-140189','hookah/hookah-crest-base-mixed-metal-stem-brass-copper-and-chrome'),
('OSS-140174','hookah/hookah-hand-painted-cone-base-traditional-stem-navy-and-gunmetal'));
