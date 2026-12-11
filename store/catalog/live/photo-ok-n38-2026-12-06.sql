-- photo-ok-n38-2026-12-06.sql: Photo wave N38: 3 priced items (Steamulation Mini gold and white, Mr. Ed's big boss pro: shop mat removed, clear glass shows no shop wall) on the Gemini edit method
-- Gemini h72 + local fixes h74/h76/h78; blind reviews h73/h75/h77 (design PASS 4 on all three; breaker E-bar dashes on 140003 painted out h78, 38 px)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 3 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n38-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n38-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n38-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n38-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140002','hookah/steamulation-mini-gen-ii-gold-metallic'),
('OSS-140003','hookah/steamulation-mini-gen-ii-white-matt'),
('OSS-140012','hookah/performance-smoke-hookah-silver')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n38-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140002','hookah/steamulation-mini-gen-ii-gold-metallic'),
('OSS-140003','hookah/steamulation-mini-gen-ii-white-matt'),
('OSS-140012','hookah/performance-smoke-hookah-silver'));
