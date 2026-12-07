-- photo-ok-n14-2026-12-06.sql: Photo wave N14: 14 priced items (trays, hookahs, mirrors, clock, mugs, teapot set, colognes) on the Gemini edit method
-- Gemini edit (and catalogue box-hull cut for boxed colognes), own 1:1 check, blind design-reviewer + breaker with canaries; all 14 passed both
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 14 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n14-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n14-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n14-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n14-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160010','home/oval-serving-tray-beaded-rim-and-handles-0010'),
('OSS-140078','hookah/mr-eds-hookah-gold-and-silver'),
('OSS-140064','hookah/hookah-bulb-vase-on-a-black-stand-black-and-gold'),
('OSS-170006','home5/heart-frame-wall-clock-0006'),
('OSS-170020','home5/doyalex-6-piece-mug-set-9-oz-0020'),
('OSS-180015','bowl6/speckled-funnel-bowl-0015'),
('OSS-170059','home5/ornate-full-length-mirror-rose-crest-65-x-17-5-in-0059'),
('OSS-160129','cologne/blue-wave-eau-de-parfum-100-ml-0129'),
('OSS-170001','home5/ginkgo-leaf-wall-mirror-round-0001'),
('OSS-160054','home/glass-teapot-set-5-pieces-c9510-0054'),
('OSS-160222','cologne/arabiyat-prestige-revolt-uncaged-eau-de-parfum-100-ml-0222'),
('OSS-160294','cologne/volare-la-vanto-orchid-eau-de-parfum-25-ml-0294'),
('OSS-160269','cologne/arabiyat-prestige-marwa-eau-de-parfum-100-ml-0269'),
('OSS-160143','cologne/fakhar-lattafa-0143')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n14-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160010','home/oval-serving-tray-beaded-rim-and-handles-0010'),
('OSS-140078','hookah/mr-eds-hookah-gold-and-silver'),
('OSS-140064','hookah/hookah-bulb-vase-on-a-black-stand-black-and-gold'),
('OSS-170006','home5/heart-frame-wall-clock-0006'),
('OSS-170020','home5/doyalex-6-piece-mug-set-9-oz-0020'),
('OSS-180015','bowl6/speckled-funnel-bowl-0015'),
('OSS-170059','home5/ornate-full-length-mirror-rose-crest-65-x-17-5-in-0059'),
('OSS-160129','cologne/blue-wave-eau-de-parfum-100-ml-0129'),
('OSS-170001','home5/ginkgo-leaf-wall-mirror-round-0001'),
('OSS-160054','home/glass-teapot-set-5-pieces-c9510-0054'),
('OSS-160222','cologne/arabiyat-prestige-revolt-uncaged-eau-de-parfum-100-ml-0222'),
('OSS-160294','cologne/volare-la-vanto-orchid-eau-de-parfum-25-ml-0294'),
('OSS-160269','cologne/arabiyat-prestige-marwa-eau-de-parfum-100-ml-0269'),
('OSS-160143','cologne/fakhar-lattafa-0143'));
