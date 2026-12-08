-- photo-ok-n27-2026-12-06.sql: Photo wave N27: 7 priced items (7 hookahs: brushed-steel, Smokah crackle glass, ACE green, blue, yellow, purple and pink, copper) on the Gemini edit method
-- Gemini edit, clear-glass house cut, cardboard tint neutralised; each passed design-reviewer and breaker with canaries
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 7 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n27-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n27-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n27-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n27-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140098','hookah/hookah-clear-base-brushed-steel-stem-silver'),
('OSS-140080','hookah/smokah-hookah-bubble-glass-base'),
('OSS-140139','hookah/hookah-cut-crystal-base-carbon-and-spring-stem-lime'),
('OSS-140141','hookah/hookah-iridescent-base-carbon-wrap-stem-blue'),
('OSS-140142','hookah/hookah-cut-crystal-base-carbon-and-spring-stem-yellow'),
('OSS-140133','hookah/hookah-iridescent-base-carbon-wrap-stem-purple-and-pink'),
('OSS-140144','hookah/hookah-clear-base-copper-resin-stem-copper')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n27-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140098','hookah/hookah-clear-base-brushed-steel-stem-silver'),
('OSS-140080','hookah/smokah-hookah-bubble-glass-base'),
('OSS-140139','hookah/hookah-cut-crystal-base-carbon-and-spring-stem-lime'),
('OSS-140141','hookah/hookah-iridescent-base-carbon-wrap-stem-blue'),
('OSS-140142','hookah/hookah-cut-crystal-base-carbon-and-spring-stem-yellow'),
('OSS-140133','hookah/hookah-iridescent-base-carbon-wrap-stem-purple-and-pink'),
('OSS-140144','hookah/hookah-clear-base-copper-resin-stem-copper'));
