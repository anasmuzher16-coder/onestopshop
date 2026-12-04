-- photo-ok-o1-2026-12-03.sql: photo wave O1: 28 older priced items (Ace hookahs, bowls, hookahs, a teapot, a coffee warmer set, a crucifix, a filigree box) whose photo passed review get photo_ok = 1.
-- Each photo checked on the coal background by my own pass, then by the design reviewer and an adversarial pass with two known-bad canaries (130081 Made in China sticker, 160073 price sticker), which both failed; only items both passed are here (oss-work/regen/all/wave6/o1-design.csv, o1-breaker.csv). Items with a brand hang tag (100082, 140063, 160072) are held under the 2026-12-04 brand-sticker rule.
-- Photo files changed for 2: OSS-160004 re-cut from the box art's own pixels (no generated pixel); OSS-170079 price sticker filled from the surrounding pixels of the same photo.
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 28 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'photos-o1 2026-12-03';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'photos-o1 2026-12-03';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'photos-o1 2026-12-03');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'photos-o1 2026-12-03', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-100086','ace/ace-tsar-ultimate-gold-orange-2'),
('OSS-100092','ace/ace-tsar-h-one-black'),
('OSS-100108','ace/ace-techno-red'),
('OSS-100110','ace/ace-techno-black'),
('OSS-100111','ace/ace-techno-grey'),
('OSS-110029','acc/acc-p79'),
('OSS-110030','acc/acc-p80'),
('OSS-130020','bowl/zanobia-bowl-blue'),
('OSS-130066','bowl/quasar-bowl-with-heat-management-device-grey'),
('OSS-130071','bowl/glazed-bowl-stacked-bulb-stem-dark-green'),
('OSS-130072','bowl/glazed-cup-bowl-bulb-foot-pink'),
('OSS-130073','bowl/clay-funnel-bowl-small-terracotta'),
('OSS-130074','bowl/glazed-cup-bowl-waisted-foot-brown'),
('OSS-130075','bowl/clay-bowl-ringed-stem-natural-clay'),
('OSS-130077','bowl/two-tone-glazed-bowl-ringed-stem-dark-green-and-cream'),
('OSS-130078','bowl/clay-funnel-bowl-wide-rim-terracotta'),
('OSS-130079','bowl/metallic-rim-bowl-textured-vase-stem-blue'),
('OSS-130080','bowl/metallic-rim-bowl-textured-vase-stem-bronze'),
('OSS-130104','bowl/glazed-cup-bowl-waisted-foot-dark-brown'),
('OSS-130107','bowl/glazed-cup-bowl-waisted-foot-black'),
('OSS-140008','hookah/hg-hookah-wood-and-resin-stem-wood-and-blue'),
('OSS-140009','hookah/hg-hookah-wood-and-resin-stem-wood-and-green'),
('OSS-140060','hookah/mattpear-hookah-black-crackle-base'),
('OSS-140061','hookah/mattpear-hookah-black-clear-base'),
('OSS-160004','home/betahoff-coffee-warmer-13-20-27-oz-0004'),
('OSS-160061','home/hammered-teapot-ribbed-base-bail-handle-0061'),
('OSS-170068','home5/wooden-wall-crucifix-12-x-19-in-0068'),
('OSS-170079','home5/filigree-box-with-calligraphy-lid-lined-0079')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'photos-o1 2026-12-03'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-100086','ace/ace-tsar-ultimate-gold-orange-2'),
('OSS-100092','ace/ace-tsar-h-one-black'),
('OSS-100108','ace/ace-techno-red'),
('OSS-100110','ace/ace-techno-black'),
('OSS-100111','ace/ace-techno-grey'),
('OSS-110029','acc/acc-p79'),
('OSS-110030','acc/acc-p80'),
('OSS-130020','bowl/zanobia-bowl-blue'),
('OSS-130066','bowl/quasar-bowl-with-heat-management-device-grey'),
('OSS-130071','bowl/glazed-bowl-stacked-bulb-stem-dark-green'),
('OSS-130072','bowl/glazed-cup-bowl-bulb-foot-pink'),
('OSS-130073','bowl/clay-funnel-bowl-small-terracotta'),
('OSS-130074','bowl/glazed-cup-bowl-waisted-foot-brown'),
('OSS-130075','bowl/clay-bowl-ringed-stem-natural-clay'),
('OSS-130077','bowl/two-tone-glazed-bowl-ringed-stem-dark-green-and-cream'),
('OSS-130078','bowl/clay-funnel-bowl-wide-rim-terracotta'),
('OSS-130079','bowl/metallic-rim-bowl-textured-vase-stem-blue'),
('OSS-130080','bowl/metallic-rim-bowl-textured-vase-stem-bronze'),
('OSS-130104','bowl/glazed-cup-bowl-waisted-foot-dark-brown'),
('OSS-130107','bowl/glazed-cup-bowl-waisted-foot-black'),
('OSS-140008','hookah/hg-hookah-wood-and-resin-stem-wood-and-blue'),
('OSS-140009','hookah/hg-hookah-wood-and-resin-stem-wood-and-green'),
('OSS-140060','hookah/mattpear-hookah-black-crackle-base'),
('OSS-140061','hookah/mattpear-hookah-black-clear-base'),
('OSS-160004','home/betahoff-coffee-warmer-13-20-27-oz-0004'),
('OSS-160061','home/hammered-teapot-ribbed-base-bail-handle-0061'),
('OSS-170068','home5/wooden-wall-crucifix-12-x-19-in-0068'),
('OSS-170079','home5/filigree-box-with-calligraphy-lid-lined-0079'));
