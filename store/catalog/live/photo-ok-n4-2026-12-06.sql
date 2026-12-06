-- photo-ok-n4-2026-12-06.sql: Photo wave N4: 13 priced items (12 hookah bowls incl. 7 VON, 1 boxed tea set) on the Gemini edit method
-- Reviewed: own 1:1 pass, then atelier design-reviewer and breaker on blind sheets (20 codes, canaries 160054 and 180038 failed by both); only rows passed by both
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 13 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n4-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n4-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n4-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n4-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-130006','bowl/von-funnel-bowl-red-and-white'),
('OSS-130007','bowl/von-funnel-bowl-orange'),
('OSS-130008','bowl/von-funnel-bowl-brown'),
('OSS-130010','bowl/von-funnel-bowl-green'),
('OSS-130011','bowl/von-short-bowl-orange'),
('OSS-130013','bowl/von-ribbed-bowl-green'),
('OSS-130014','bowl/von-speckled-bowl-yellow'),
('OSS-130060','bowl/metallic-rim-bowl-light-blue'),
('OSS-160084','home/fluted-tea-set-with-teapot-and-six-cups-0084'),
('OSS-180008','bowl6/zanobia-star-bowl-0008'),
('OSS-180012','bowl6/zanobia-bowl-straight-stem-0012'),
('OSS-180013','bowl6/shark-frosted-glass-bowl-0013'),
('OSS-180014','bowl6/glass-bowl-on-silicone-base-with-heat-management-device-0014')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n4-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-130006','bowl/von-funnel-bowl-red-and-white'),
('OSS-130007','bowl/von-funnel-bowl-orange'),
('OSS-130008','bowl/von-funnel-bowl-brown'),
('OSS-130010','bowl/von-funnel-bowl-green'),
('OSS-130011','bowl/von-short-bowl-orange'),
('OSS-130013','bowl/von-ribbed-bowl-green'),
('OSS-130014','bowl/von-speckled-bowl-yellow'),
('OSS-130060','bowl/metallic-rim-bowl-light-blue'),
('OSS-160084','home/fluted-tea-set-with-teapot-and-six-cups-0084'),
('OSS-180008','bowl6/zanobia-star-bowl-0008'),
('OSS-180012','bowl6/zanobia-bowl-straight-stem-0012'),
('OSS-180013','bowl6/shark-frosted-glass-bowl-0013'),
('OSS-180014','bowl6/glass-bowl-on-silicone-base-with-heat-management-device-0014'));
