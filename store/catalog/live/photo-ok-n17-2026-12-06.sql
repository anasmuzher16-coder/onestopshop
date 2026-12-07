-- photo-ok-n17-2026-12-06.sql: Photo wave N17: 5 priced items (teapot and serving-tray sets) on the Gemini edit method
-- own 1:1 check, then design-reviewer and breaker blind with mirror and sticker canaries; trays retouched by Gemini (stand and photographer reflection removed)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 5 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n17-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n17-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n17-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n17-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160055','home/square-golden-teapot-fh-13-1-3-l-0055'),
('OSS-160018','home/rectangular-serving-tray-scroll-rim-brushed-centre-0018'),
('OSS-160017','home/oval-serving-tray-etched-centre-ornate-handles-0017'),
('OSS-160019','home/rectangular-serving-tray-beaded-rim-floral-etching-0019'),
('OSS-160028','home/rectangular-serving-tray-scroll-handles-flower-etching-0028')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n17-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160055','home/square-golden-teapot-fh-13-1-3-l-0055'),
('OSS-160018','home/rectangular-serving-tray-scroll-rim-brushed-centre-0018'),
('OSS-160017','home/oval-serving-tray-etched-centre-ornate-handles-0017'),
('OSS-160019','home/rectangular-serving-tray-beaded-rim-floral-etching-0019'),
('OSS-160028','home/rectangular-serving-tray-scroll-handles-flower-etching-0028'));
