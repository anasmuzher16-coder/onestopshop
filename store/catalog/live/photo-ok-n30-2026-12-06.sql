-- photo-ok-n30-2026-12-06.sql: Photo wave N30: 16 priced items (15 glass and acrylic hookahs and cups, a rhinestone wall clock) on the Gemini edit method
-- Gemini black/white difference matte for clear glass, own 1:1 check, blind review by atelier design-reviewer and breaker, both passing, canaries caught (h59/h60 rev1)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 16 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n30-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n30-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n30-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n30-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140083','hookah/hookah-football-base-gold-trophy-stem-gold'),
('OSS-140085','hookah/hookah-clear-tube-on-a-lit-black-base-black'),
('OSS-140089','hookah/hookah-cut-glass-base-comic-print-stem-purple'),
('OSS-140090','hookah/hookah-cut-glass-base-comic-print-stem-red'),
('OSS-140093','hookah/hookah-canister-base-on-tripod-legs-silver'),
('OSS-140114','hookah/al-fakher-glass-hookah-peacock-print-clear-with-white-print'),
('OSS-140145','hookah/deezer-phunnel-hookah-on-stand-gold'),
('OSS-140147','hookah/hookah-acrylic-cube-base-gold-flakes-clear-and-gold'),
('OSS-140149','hookah/deezer-phunnel-hookah-on-stand-blue'),
('OSS-140152','hookah/hookah-acrylic-triangle-base-black-and-clear'),
('OSS-140156','hookah/zanobia-glass-hookah-clear'),
('OSS-140161','hookah/cup-hookah-base-green'),
('OSS-140182','hookah/khalil-maamoon-hookah-gold-twisted-stem-gold'),
('OSS-140191','hookah/hookah-crest-base-copper-stem-copper'),
('OSS-140212','hookah/hookah-cobra-stand-with-skull-base-bronze-and-clear'),
('OSS-170003','home5/love-script-wall-clock-with-crystal-accents-0003')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n30-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-140083','hookah/hookah-football-base-gold-trophy-stem-gold'),
('OSS-140085','hookah/hookah-clear-tube-on-a-lit-black-base-black'),
('OSS-140089','hookah/hookah-cut-glass-base-comic-print-stem-purple'),
('OSS-140090','hookah/hookah-cut-glass-base-comic-print-stem-red'),
('OSS-140093','hookah/hookah-canister-base-on-tripod-legs-silver'),
('OSS-140114','hookah/al-fakher-glass-hookah-peacock-print-clear-with-white-print'),
('OSS-140145','hookah/deezer-phunnel-hookah-on-stand-gold'),
('OSS-140147','hookah/hookah-acrylic-cube-base-gold-flakes-clear-and-gold'),
('OSS-140149','hookah/deezer-phunnel-hookah-on-stand-blue'),
('OSS-140152','hookah/hookah-acrylic-triangle-base-black-and-clear'),
('OSS-140156','hookah/zanobia-glass-hookah-clear'),
('OSS-140161','hookah/cup-hookah-base-green'),
('OSS-140182','hookah/khalil-maamoon-hookah-gold-twisted-stem-gold'),
('OSS-140191','hookah/hookah-crest-base-copper-stem-copper'),
('OSS-140212','hookah/hookah-cobra-stand-with-skull-base-bronze-and-clear'),
('OSS-170003','home5/love-script-wall-clock-with-crystal-accents-0003'));
