-- photo-ok-n37-2026-12-06.sql: Photo wave N37: 1 priced items (Steamulation Pro X II: bottom strip of the logo window reads as clear glass) on the Gemini edit method
-- h74 local fill (857 px); blind review h75: design PASS 4; breaker's ZS claim = mat letters (correct removal)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 1 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n37-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n37-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n37-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n37-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140004','hookah/steamulation-pro-x-ii-white-matt')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n37-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140004','hookah/steamulation-pro-x-ii-white-matt'));
