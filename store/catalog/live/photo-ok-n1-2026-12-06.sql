-- photo-ok-n1-2026-12-06.sql: Photo wave N1: 8 priced items (5 colognes, 3 serving trays) on the Gemini edit method
-- Reviewed: own 1:1 pass, then atelier design-reviewer and breaker on blind sheets (34 codes, canaries 170049 and 160222 failed by both); only rows passed by both
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 8 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n1-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n1-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n1-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n1-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160260','cologne/ithra-dubai-pistachio-musk-eau-de-parfum-100-ml-0260'),
('OSS-160204','cologne/my-perfumes-oud-sharqia-concentrated-perfume-oil-12-ml-0204'),
('OSS-160213','cologne/rasasi-hawas-for-her-clat-eau-de-parfum-100-ml-0213'),
('OSS-160207','cologne/fariis-parfum-vibes-eau-de-parfum-100-ml-0207'),
('OSS-160044','home/hammered-rectangular-tray-lattice-print-wing-handles-0044'),
('OSS-160024','home/rectangular-serving-tray-rope-handles-floral-etching-0024'),
('OSS-160033','home/mirror-tray-lattice-frame-cut-out-handles-0033'),
('OSS-160032','home/glass-tray-key-pattern-crystal-handles-0032')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n1-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160260','cologne/ithra-dubai-pistachio-musk-eau-de-parfum-100-ml-0260'),
('OSS-160204','cologne/my-perfumes-oud-sharqia-concentrated-perfume-oil-12-ml-0204'),
('OSS-160213','cologne/rasasi-hawas-for-her-clat-eau-de-parfum-100-ml-0213'),
('OSS-160207','cologne/fariis-parfum-vibes-eau-de-parfum-100-ml-0207'),
('OSS-160044','home/hammered-rectangular-tray-lattice-print-wing-handles-0044'),
('OSS-160024','home/rectangular-serving-tray-rope-handles-floral-etching-0024'),
('OSS-160033','home/mirror-tray-lattice-frame-cut-out-handles-0033'),
('OSS-160032','home/glass-tray-key-pattern-crystal-handles-0032'));
