-- photo-ok-n26-2026-12-07.sql: Photo wave N26 (building): priced items from the parked pool, cut straight from the exact product's photo
-- 160090 Gulf Orchid Pomegranate: Amazon listing photo w004, box top cut along its own perspective slope, glass foot kept,
-- floor reflection dropped, no painted pixels; design-reviewer + breaker PASS revUD (canaries caught in revUA-UD)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else.
-- Never touches items the team could not find (price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1: safe to run twice.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n26-2026-12-07';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n26-2026-12-07';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n26-2026-12-07');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n26-2026-12-07', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160090','cologne/gulf-orchid-musk-collection-pomegrante-eau-de-parfum-60-ml-0090')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n26-2026-12-07'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160090','cologne/gulf-orchid-musk-collection-pomegrante-eau-de-parfum-60-ml-0090'));
