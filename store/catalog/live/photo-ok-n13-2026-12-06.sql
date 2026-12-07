-- photo-ok-n13-2026-12-06.sql: Photo wave N13: 19 priced items (older catalogue photos redone in Gemini, glass hookahs, colognes, pressure cooker) on the Gemini edit method
-- own 1:1 check, then design-reviewer and breaker blind on light and dark tiles with planted canaries (revRD, revRE: 4 of 4 caught)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 19 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n13-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n13-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n13-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n13-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160256','cologne/le-falcon-bonita-pour-femme-100-ml-0256'),
('OSS-4008','hmd12'),
('OSS-1008','hookah14'),
('OSS-1025','hookah57'),
('OSS-1007','hookah12'),
('OSS-3010','bowl20'),
('OSS-6003','acc03'),
('OSS-4001','bowl26'),
('OSS-1014','hookah34'),
('OSS-170036','home5/deli-glass-yin-yuan-cup-and-saucer-set-110-ml-12-pieces-0036'),
('OSS-4002','bowl30'),
('OSS-3004','bowl06'),
('OSS-4003','hmd05'),
('OSS-1037','hookah91'),
('OSS-7002','cologne01'),
('OSS-5011','hose21'),
('OSS-1013','hookah28'),
('OSS-160079','home/parini-glass-casserole-dish-with-lid-insulated-carrier-0079'),
('OSS-160007','home/fatafeat-aluminum-pressure-cooker-28-cm-11-l-0007')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n13-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160256','cologne/le-falcon-bonita-pour-femme-100-ml-0256'),
('OSS-4008','hmd12'),
('OSS-1008','hookah14'),
('OSS-1025','hookah57'),
('OSS-1007','hookah12'),
('OSS-3010','bowl20'),
('OSS-6003','acc03'),
('OSS-4001','bowl26'),
('OSS-1014','hookah34'),
('OSS-170036','home5/deli-glass-yin-yuan-cup-and-saucer-set-110-ml-12-pieces-0036'),
('OSS-4002','bowl30'),
('OSS-3004','bowl06'),
('OSS-4003','hmd05'),
('OSS-1037','hookah91'),
('OSS-7002','cologne01'),
('OSS-5011','hose21'),
('OSS-1013','hookah28'),
('OSS-160079','home/parini-glass-casserole-dish-with-lid-insulated-carrier-0079'),
('OSS-160007','home/fatafeat-aluminum-pressure-cooker-28-cm-11-l-0007'));
