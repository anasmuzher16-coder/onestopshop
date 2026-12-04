-- photo-ok-w4-2026-12-03.sql: photo wave W4: 38 priced items whose existing listing photo is the shop's own cut-out (bowls, a hookah, two glass pieces, two clocks, a sculpture, a plate) or, for OSS-100025/100026, Ace's catalogue image of that exact model, get photo_ok = 1. No file changes.
-- Each photo is a cut-out of the shop's own photo (no generated product pixel; owner method 2026-12-03 evening), checked side by
-- side against the shop photo, by the design reviewer and by an adversarial pass with two known-bad canaries that both failed
-- (oss-work/regen/all/TRACK.csv, REVIEW-*.txt). No image file changes in this file.
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else.
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 38 rows the first run (fewer if some were unpriced rows not yet in the database), 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'photos-w4 2026-12-03';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'photos-w4 2026-12-03';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'photos-w4 2026-12-03');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'photos-w4 2026-12-03', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND (sku, img) IN (VALUES
('OSS-100025','ace/ace-dmx-black'),
('OSS-100026','ace/ace-dmx-blue'),
('OSS-130040','bowl/horned-head-bowl-with-glass-top-silver'),
('OSS-130041','bowl/horned-head-bowl-with-glass-top-purple'),
('OSS-130042','bowl/horned-head-bowl-with-glass-top-bronze'),
('OSS-130043','bowl/horned-head-bowl-with-glass-top-blue'),
('OSS-130044','bowl/glass-bowl-on-silicone-base-orange'),
('OSS-130045','bowl/glass-bowl-on-silicone-base-blue'),
('OSS-130046','bowl/glass-bowl-on-silicone-base-green'),
('OSS-130047','bowl/glass-bowl-on-painted-base-multicolour'),
('OSS-130048','bowl/silicone-bowl-with-clay-insert-blue'),
('OSS-130049','bowl/silicone-bowl-with-clay-insert-red'),
('OSS-130050','bowl/silicone-bowl-with-clay-insert-green'),
('OSS-130051','bowl/glazed-flower-bowl-light-blue'),
('OSS-130052','bowl/glazed-flower-bowl-red'),
('OSS-130053','bowl/glazed-flower-bowl-olive'),
('OSS-130054','bowl/glazed-flower-bowl-brown-and-cream'),
('OSS-130055','bowl/glazed-tiered-bowl-amber'),
('OSS-130056','bowl/glazed-tiered-bowl-brown'),
('OSS-130057','bowl/glazed-tiered-bowl-grey'),
('OSS-130058','bowl/glazed-tiered-bowl-dark-brown'),
('OSS-130059','bowl/faceted-bowl-black'),
('OSS-130062','bowl/carved-face-bowl-brown'),
('OSS-130063','bowl/pirate-head-bowl-blue'),
('OSS-130064','bowl/glass-bowl-with-screen-clear'),
('OSS-130065','bowl/silicone-bowl-with-metal-insert-blue'),
('OSS-130068','bowl/small-glazed-funnel-bowl-yellow'),
('OSS-130069','bowl/small-glazed-funnel-bowl-brown'),
('OSS-130070','bowl/glazed-phunnel-bowl-tall-stem-yellow'),
('OSS-130086','bowl/small-glazed-funnel-bowl-dark-green'),
('OSS-130091','bowl/glazed-bowl-ringed-stem-cream'),
('OSS-140055','hookah/hookah-green-ribbed-base-chrome-stem-green'),
('OSS-160078','home/footed-glass-bowl-oval-0078'),
('OSS-160080','home/glass-candy-jar-with-lid-ribbed-0080'),
('OSS-170005','home5/mirror-petal-wall-clock-with-crystal-accents-0005'),
('OSS-170008','home5/flower-wall-clock-cut-out-petals-0008'),
('OSS-170074','home5/figure-on-sphere-sculpture-0074'),
('OSS-170078','home5/decorative-plate-with-arabic-calligraphy-0078')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'photos-w4 2026-12-03'
WHERE photo_ok = 0 AND (sku, img) IN (VALUES
('OSS-100025','ace/ace-dmx-black'),
('OSS-100026','ace/ace-dmx-blue'),
('OSS-130040','bowl/horned-head-bowl-with-glass-top-silver'),
('OSS-130041','bowl/horned-head-bowl-with-glass-top-purple'),
('OSS-130042','bowl/horned-head-bowl-with-glass-top-bronze'),
('OSS-130043','bowl/horned-head-bowl-with-glass-top-blue'),
('OSS-130044','bowl/glass-bowl-on-silicone-base-orange'),
('OSS-130045','bowl/glass-bowl-on-silicone-base-blue'),
('OSS-130046','bowl/glass-bowl-on-silicone-base-green'),
('OSS-130047','bowl/glass-bowl-on-painted-base-multicolour'),
('OSS-130048','bowl/silicone-bowl-with-clay-insert-blue'),
('OSS-130049','bowl/silicone-bowl-with-clay-insert-red'),
('OSS-130050','bowl/silicone-bowl-with-clay-insert-green'),
('OSS-130051','bowl/glazed-flower-bowl-light-blue'),
('OSS-130052','bowl/glazed-flower-bowl-red'),
('OSS-130053','bowl/glazed-flower-bowl-olive'),
('OSS-130054','bowl/glazed-flower-bowl-brown-and-cream'),
('OSS-130055','bowl/glazed-tiered-bowl-amber'),
('OSS-130056','bowl/glazed-tiered-bowl-brown'),
('OSS-130057','bowl/glazed-tiered-bowl-grey'),
('OSS-130058','bowl/glazed-tiered-bowl-dark-brown'),
('OSS-130059','bowl/faceted-bowl-black'),
('OSS-130062','bowl/carved-face-bowl-brown'),
('OSS-130063','bowl/pirate-head-bowl-blue'),
('OSS-130064','bowl/glass-bowl-with-screen-clear'),
('OSS-130065','bowl/silicone-bowl-with-metal-insert-blue'),
('OSS-130068','bowl/small-glazed-funnel-bowl-yellow'),
('OSS-130069','bowl/small-glazed-funnel-bowl-brown'),
('OSS-130070','bowl/glazed-phunnel-bowl-tall-stem-yellow'),
('OSS-130086','bowl/small-glazed-funnel-bowl-dark-green'),
('OSS-130091','bowl/glazed-bowl-ringed-stem-cream'),
('OSS-140055','hookah/hookah-green-ribbed-base-chrome-stem-green'),
('OSS-160078','home/footed-glass-bowl-oval-0078'),
('OSS-160080','home/glass-candy-jar-with-lid-ribbed-0080'),
('OSS-170005','home5/mirror-petal-wall-clock-with-crystal-accents-0005'),
('OSS-170008','home5/flower-wall-clock-cut-out-petals-0008'),
('OSS-170074','home5/figure-on-sphere-sculpture-0074'),
('OSS-170078','home5/decorative-plate-with-arabic-calligraphy-0078'));