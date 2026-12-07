-- photo-ok-n16-2026-12-06.sql: Photo wave N16: 6 priced items (two hookahs, Vulcan Sable, Oud Al Saqr, Yujing cups, Blinkmax mugs) on the Gemini edit method
-- shop and catalogue photos; both blind reviewers passed each, planted fakes caught every round
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 6 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n16-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n16-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n16-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n16-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140148','hookah/hookah-iridescent-orange-base-red-carbon-stem-orange-purple-and-red'),
('OSS-140127','hookah/contraband-hookah-red-resin-stem-red'),
('OSS-160115','cologne/french-avenue-vulcan-sable-0115'),
('OSS-160130','cologne/my-perfumes-oud-al-saqr-eau-de-parfum-100-ml-0130'),
('OSS-170014','home5/yujing-glass-cups-yjzb-2407-6-pieces-0014'),
('OSS-170032','home5/blinkmax-glass-mugs-6-pieces-0032')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n16-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140148','hookah/hookah-iridescent-orange-base-red-carbon-stem-orange-purple-and-red'),
('OSS-140127','hookah/contraband-hookah-red-resin-stem-red'),
('OSS-160115','cologne/french-avenue-vulcan-sable-0115'),
('OSS-160130','cologne/my-perfumes-oud-al-saqr-eau-de-parfum-100-ml-0130'),
('OSS-170014','home5/yujing-glass-cups-yjzb-2407-6-pieces-0014'),
('OSS-170032','home5/blinkmax-glass-mugs-6-pieces-0032'));
