-- photo-ok-n31-2026-12-06.sql: Photo wave N31: 6 priced items (3 glass hookahs, a carved mirror, two mirror-bordered relief wall arts) on the Gemini edit method
-- Gemini edit (black/white matte for glass, shop pixels for lettering and relief), own 1:1 check, blind review by atelier design-reviewer and breaker, both passing, canaries caught (h61/h62 rev1)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 6 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n31-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n31-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n31-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n31-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140084','hookah/hookah-red-glass-base-rifle-rail-stem-red-and-copper'),
('OSS-140101','hookah/hookah-lion-head-glass-base-black-stem-smoky-and-black'),
('OSS-140140','hookah/smokah-hookah-glass-hourglass-clear-and-bronze'),
('OSS-170061','home5/framed-wall-mirror-carved-frame-28-x-40-in-0061'),
('OSS-170069','home5/crucifix-relief-wall-art-mirror-border-28-5-x-20-25-in-0069'),
('OSS-170072','home5/holy-family-relief-wall-art-mirror-border-frame-32-x-26-25-in-0072')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n31-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140084','hookah/hookah-red-glass-base-rifle-rail-stem-red-and-copper'),
('OSS-140101','hookah/hookah-lion-head-glass-base-black-stem-smoky-and-black'),
('OSS-140140','hookah/smokah-hookah-glass-hourglass-clear-and-bronze'),
('OSS-170061','home5/framed-wall-mirror-carved-frame-28-x-40-in-0061'),
('OSS-170069','home5/crucifix-relief-wall-art-mirror-border-28-5-x-20-25-in-0069'),
('OSS-170072','home5/holy-family-relief-wall-art-mirror-border-frame-32-x-26-25-in-0072'));
