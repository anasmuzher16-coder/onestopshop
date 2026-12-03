-- photo-ok-w3-2026-12-03.sql: photo wave W3: new photo files for 2 items (OSS-170007: the price sticker on the top-right petal filled from the photo's own surrounding wood grain; OSS-110021: re-cut so the insert's windows show what the shop photo shows instead of see-through holes) and photo_ok = 1. Deploy the files first, then run this file.
-- Each photo is a cut-out of the shop's own photo (no generated product pixel; owner method 2026-12-03 evening), checked side by
-- side against the shop photo, by the design reviewer and by an adversarial pass with two known-bad canaries that both failed
-- (oss-work/regen/all/TRACK.csv, REVIEW-*.txt). No image file changes in this file.
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else.
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 2 rows the first run (fewer if some were unpriced rows not yet in the database), 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'photos-w3 2026-12-03';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'photos-w3 2026-12-03';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'photos-w3 2026-12-03');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'photos-w3 2026-12-03', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND (sku, img) IN (VALUES
('OSS-170007','home5/flower-wall-clock-cut-out-petals-0007'),
('OSS-110021','acc/acc-p63')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'photos-w3 2026-12-03'
WHERE photo_ok = 0 AND (sku, img) IN (VALUES
('OSS-170007','home5/flower-wall-clock-cut-out-petals-0007'),
('OSS-110021','acc/acc-p63'));