-- photo-ok-h92c-2026-12-13.sql: Photo wave H92 round 3: 4 items priced 2026-12-12 (a heat manager, a hose, two bowls)
-- Round-3 fixes of h92 rev2 fails; own 1:1 check, blind review by atelier design-reviewer and breaker, both passing, 3 canaries caught by both (h92 rev3)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/night/w2/h92/framed3
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. Shows on theonestopshop.ca only when priced as well.
-- Never touches price_cents = 999900 or name REMOVE. Guarded on sku, img, photo_ok = 0, active = 1, listed = 1: safe to run twice.
-- Expected: up to 4 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'h92c-2026-12-13';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'h92c-2026-12-13';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'h92c-2026-12-13');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'h92c-2026-12-13', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-110004','acc/acc-p11'),
('OSS-120006','hose/super-al-ameer-disposable-hose-black'),
('OSS-180019','bowl6/hj-phunnel-bowl-petal-centre-0019'),
('OSS-180056','bowl6/textured-funnel-bowl-multi-hole-0056')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'h92c-2026-12-13'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-110004','acc/acc-p11'),
('OSS-120006','hose/super-al-ameer-disposable-hose-black'),
('OSS-180019','bowl6/hj-phunnel-bowl-petal-centre-0019'),
('OSS-180056','bowl6/textured-funnel-bowl-multi-hole-0056'));
