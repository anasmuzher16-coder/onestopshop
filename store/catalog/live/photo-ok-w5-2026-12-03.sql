-- photo-ok-w5-2026-12-03.sql: photo wave W5: OSS-170027 (footed glass mug) gets photo_ok = 1 on its new photo file.
-- The photo is a cut-out of the shop's own photo IMG_4660 (no generated product pixel; owner method 2026-12-03 evening): the round
-- sticker filled from the glass around it, and the cardboard box seen through the right wall (brown flecks) filled from the
-- surrounding dark glass and neutralised to grey, alpha kept. Checked side by side against the shop photo, by the design reviewer
-- and by an adversarial pass with two known-bad canaries that both failed (oss-work/regen/all/cw/REVIEW-colognes.txt).
-- Needs store/public/img/pc/home5/footed-glass-mugs-10-oz-jyzb070-2-pieces-0027*.webp and store/src/img-versions.json deployed
-- with the same commit. Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else.
-- Guarded on sku, img and photo_ok = 0: safe to run twice.
-- Expected: 1 row the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'photos-w5 2026-12-03';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'photos-w5 2026-12-03';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'photos-w5 2026-12-03');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'photos-w5 2026-12-03', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND (sku, img) IN (VALUES
('OSS-170027','home5/footed-glass-mugs-10-oz-jyzb070-2-pieces-0027')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'photos-w5 2026-12-03'
WHERE photo_ok = 0 AND (sku, img) IN (VALUES
('OSS-170027','home5/footed-glass-mugs-10-oz-jyzb070-2-pieces-0027'));
