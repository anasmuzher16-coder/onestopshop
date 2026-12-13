-- photo-ok-h92-2026-12-13.sql: Photo wave H92: 33 items priced 2026-12-12 (hoses and bowls) on the Gemini edit method
-- Gemini B v2 per item, bagcut/gemcut, own 1:1 check, blind review by atelier design-reviewer and breaker, both passing, 3 canaries caught by both (h92 rev1)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/night/w2/h92/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1: safe to run twice.
-- Expected: up to 33 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'h92-2026-12-13';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'h92-2026-12-13';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'h92-2026-12-13');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'h92-2026-12-13', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-120005','hose/no-name-hose-with-end-and-mouthpiece-attachments-yellow'),
('OSS-120009','hose/simba-disposable-hose-white'),
('OSS-120011','hose/platinum-disposable-hose-yellow'),
('OSS-120015','hose/zanobia-premium-ice-hose-red'),
('OSS-120016','hose/zanobia-premium-ice-hose-black'),
('OSS-120017','hose/zanobia-disposable-ice-hose-white'),
('OSS-120018','hose/zanobia-disposable-ice-hose-green'),
('OSS-120022','hose/starbuzz-ribbed-hose-teal'),
('OSS-120027','hose/zanobia-washable-hose-green'),
('OSS-120028','hose/sager-washable-hose-pink'),
('OSS-120029','hose/zanobia-hose-black'),
('OSS-130002','bowl/oblako-bowl-sage'),
('OSS-130067','bowl/quasar-bowl-with-heat-management-device-black'),
('OSS-130082','bowl/phunnel-bowl-ringed-stem-red-speckle'),
('OSS-130087','bowl/phunnel-bowl-ringed-stem-terracotta'),
('OSS-130090','bowl/mottled-phunnel-bowl-tall-stem-yellow-and-brown'),
('OSS-130100','bowl/phunnel-bowl-ringed-stem-olive'),
('OSS-130112','bowl/speckled-phunnel-bowl-green'),
('OSS-180003','bowl6/huqqabaz-bowl-with-heat-management-device-0003'),
('OSS-180005','bowl6/amy-deluxe-bowl-with-heat-management-device-0005'),
('OSS-180006','bowl6/amy-deluxe-bowl-with-heat-management-device-0006'),
('OSS-180021','bowl6/carved-face-bowl-0021'),
('OSS-180022','bowl6/hj-phunnel-bowl-0022'),
('OSS-180023','bowl6/5-star-bowl-0023'),
('OSS-180025','bowl6/speckled-funnel-bowl-0025'),
('OSS-180026','bowl6/glazed-cup-bowl-bulb-stem-0026'),
('OSS-180027','bowl6/glazed-cup-bowl-bulb-stem-0027'),
('OSS-180030','bowl6/glazed-cup-bowl-bulb-stem-0030'),
('OSS-180032','bowl6/glazed-cup-bowl-bulb-stem-0032'),
('OSS-180035','bowl6/hj-phunnel-bowl-ribbed-stem-0035'),
('OSS-180036','bowl6/hj-phunnel-bowl-ringed-stem-0036'),
('OSS-180042','bowl6/glazed-phunnel-bowl-ribbed-clay-base-0042'),
('OSS-180043','bowl6/speckled-phunnel-bowl-0043')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'h92-2026-12-13'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-120005','hose/no-name-hose-with-end-and-mouthpiece-attachments-yellow'),
('OSS-120009','hose/simba-disposable-hose-white'),
('OSS-120011','hose/platinum-disposable-hose-yellow'),
('OSS-120015','hose/zanobia-premium-ice-hose-red'),
('OSS-120016','hose/zanobia-premium-ice-hose-black'),
('OSS-120017','hose/zanobia-disposable-ice-hose-white'),
('OSS-120018','hose/zanobia-disposable-ice-hose-green'),
('OSS-120022','hose/starbuzz-ribbed-hose-teal'),
('OSS-120027','hose/zanobia-washable-hose-green'),
('OSS-120028','hose/sager-washable-hose-pink'),
('OSS-120029','hose/zanobia-hose-black'),
('OSS-130002','bowl/oblako-bowl-sage'),
('OSS-130067','bowl/quasar-bowl-with-heat-management-device-black'),
('OSS-130082','bowl/phunnel-bowl-ringed-stem-red-speckle'),
('OSS-130087','bowl/phunnel-bowl-ringed-stem-terracotta'),
('OSS-130090','bowl/mottled-phunnel-bowl-tall-stem-yellow-and-brown'),
('OSS-130100','bowl/phunnel-bowl-ringed-stem-olive'),
('OSS-130112','bowl/speckled-phunnel-bowl-green'),
('OSS-180003','bowl6/huqqabaz-bowl-with-heat-management-device-0003'),
('OSS-180005','bowl6/amy-deluxe-bowl-with-heat-management-device-0005'),
('OSS-180006','bowl6/amy-deluxe-bowl-with-heat-management-device-0006'),
('OSS-180021','bowl6/carved-face-bowl-0021'),
('OSS-180022','bowl6/hj-phunnel-bowl-0022'),
('OSS-180023','bowl6/5-star-bowl-0023'),
('OSS-180025','bowl6/speckled-funnel-bowl-0025'),
('OSS-180026','bowl6/glazed-cup-bowl-bulb-stem-0026'),
('OSS-180027','bowl6/glazed-cup-bowl-bulb-stem-0027'),
('OSS-180030','bowl6/glazed-cup-bowl-bulb-stem-0030'),
('OSS-180032','bowl6/glazed-cup-bowl-bulb-stem-0032'),
('OSS-180035','bowl6/hj-phunnel-bowl-ribbed-stem-0035'),
('OSS-180036','bowl6/hj-phunnel-bowl-ringed-stem-0036'),
('OSS-180042','bowl6/glazed-phunnel-bowl-ribbed-clay-base-0042'),
('OSS-180043','bowl6/speckled-phunnel-bowl-0043'));
