-- photo-ok-h92b-2026-12-13.sql: Photo wave H92 round 2: 16 items priced 2026-12-12 (hoses, bowls, foil, a box) on the Gemini edit method
-- Round-2 fixes of h92 rev1 fails plus items first reached in round 2; own 1:1 check, blind review by atelier design-reviewer and breaker, both passing, 3 canaries caught by both (h92 rev2)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/night/w2/h92/framed2
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. Shows on theonestopshop.ca only when priced as well.
-- Never touches the items the team could not find (price_cents = 999900 or name REMOVE). Guarded on sku, img, photo_ok = 0, active = 1, listed = 1: safe to run twice.
-- Expected: up to 16 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'h92b-2026-12-13';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'h92b-2026-12-13';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'h92b-2026-12-13');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'h92b-2026-12-13', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-120001','hose/aljomeyra-disposable-hose-orange'),
('OSS-120003','hose/khalil-maamoon-disposable-hose-red'),
('OSS-120004','hose/alwan-disposable-hose-bronze'),
('OSS-120008','hose/simba-disposable-hose-purple'),
('OSS-120010','hose/crown-disposable-hose-orange'),
('OSS-120012','hose/platinum-disposable-hose-black'),
('OSS-120013','hose/platinum-disposable-hose-green'),
('OSS-120014','hose/crystal-disposable-hose-orange'),
('OSS-120021','hose/starbuzz-ribbed-hose-red'),
('OSS-120026','hose/zanobia-washable-hose-yellow'),
('OSS-120030','hose/royal-disposable-hose-black'),
('OSS-150002','shop/lt-aluminium-foil'),
('OSS-170082','home5/filigree-box-with-star-lattice-sides-lined-0082'),
('OSS-180004','bowl6/glass-bowl-on-silicone-base-with-heat-management-device-0004'),
('OSS-180020','bowl6/glazed-phunnel-bowl-wrapped-stem-0020'),
('OSS-180024','bowl6/glazed-phunnel-bowl-petal-centre-0024')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'h92b-2026-12-13'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-120001','hose/aljomeyra-disposable-hose-orange'),
('OSS-120003','hose/khalil-maamoon-disposable-hose-red'),
('OSS-120004','hose/alwan-disposable-hose-bronze'),
('OSS-120008','hose/simba-disposable-hose-purple'),
('OSS-120010','hose/crown-disposable-hose-orange'),
('OSS-120012','hose/platinum-disposable-hose-black'),
('OSS-120013','hose/platinum-disposable-hose-green'),
('OSS-120014','hose/crystal-disposable-hose-orange'),
('OSS-120021','hose/starbuzz-ribbed-hose-red'),
('OSS-120026','hose/zanobia-washable-hose-yellow'),
('OSS-120030','hose/royal-disposable-hose-black'),
('OSS-150002','shop/lt-aluminium-foil'),
('OSS-170082','home5/filigree-box-with-star-lattice-sides-lined-0082'),
('OSS-180004','bowl6/glass-bowl-on-silicone-base-with-heat-management-device-0004'),
('OSS-180020','bowl6/glazed-phunnel-bowl-wrapped-stem-0020'),
('OSS-180024','bowl6/glazed-phunnel-bowl-petal-centre-0024'));
