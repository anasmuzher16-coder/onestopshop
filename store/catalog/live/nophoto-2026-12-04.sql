-- nophoto-2026-12-04.sql: live gate (owner 2026-12-03: priced + approved photo). 6 baseline-approved rows have no photo at all
-- and showed "Photo coming soon" on theonestopshop.ca (owner's iPhone recording 2026-12-04). Writes photo_ok/photo_ok_at only.
-- Guarded: only rows still without an img. Expected 6 the first run, 0 after.
-- Rollback: UPDATE products SET photo_ok = 1, photo_ok_at = '2026-12-03 baseline' WHERE photo_ok_at = 'nophoto-hold 2026-12-04';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'nophoto-hold 2026-12-04', json_object('photo_ok', 1), json_object('photo_ok', 0)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 1 AND (img IS NULL OR img = '') AND sku IN ('OSS-9147','OSS-9155','OSS-9310','OSS-140046','OSS-140047','OSS-140048'));
UPDATE products SET photo_ok = 0, photo_ok_at = 'nophoto-hold 2026-12-04'
WHERE photo_ok = 1 AND (img IS NULL OR img = '') AND sku IN ('OSS-9147','OSS-9155','OSS-9310','OSS-140046','OSS-140047','OSS-140048');
