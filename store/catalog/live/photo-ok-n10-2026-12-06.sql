-- photo-ok-n10-2026-12-06.sql: Photo wave N10: 28 priced items (colognes, home goods, hookahs and spoon sets) on the Gemini edit method
-- Gemini edit, own 1:1 check, then atelier:design-reviewer and breaker on blind sheets with planted canaries; both passed every item
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 28 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n10-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n10-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n10-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n10-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160119','cologne/ard-al-zaafaran-saheb-eau-de-parfum-0119'),
('OSS-160185','cologne/maison-alhambra-jardin-de-paris-eau-de-parfum-100-ml-0185'),
('OSS-160111','cologne/ibraheem-alqurashi-abaq-pomegranate-musk-special-0111'),
('OSS-160228','cologne/rasasi-royale-blue-pour-homme-eau-de-parfum-75-ml-0228'),
('OSS-160147','cologne/aura-fragrances-knots-love-0147'),
('OSS-160167','cologne/lattafa-musk-mood-eau-de-parfum-100-ml-0167'),
('OSS-160153','cologne/arabiyat-by-my-perfumes-intense-musk-concentrated-perfume-oil-12-ml-0153'),
('OSS-140073','hookah/hookah-amber-pyramid-base-gunmetal-stem-gunmetal'),
('OSS-160026','home/rectangular-serving-tray-ornate-handles-lace-etching-0026'),
('OSS-130009','bowl/von-funnel-bowl-blue'),
('OSS-160058','home/diamond-panel-kettle-wooden-knob-and-handle-0058'),
('OSS-180040','bowl6/von-speckled-bowl-0040'),
('OSS-180038','bowl6/faceted-glass-bowl-0038'),
('OSS-160030','home/mirror-tray-filigree-frame-bar-handles-0030'),
('OSS-130012','bowl/von-short-bowl-blue'),
('OSS-160035','home/mirror-tray-coiled-rim-and-handles-0035'),
('OSS-140092','hookah/hookah-egg-shaped-base-on-tripod-legs-green'),
('OSS-140081','hookah/hookah-clear-teardrop-base-black-stem-with-clear-tube-black'),
('OSS-140063','hookah/moze-hookah-resin-stem-purple'),
('OSS-140075','hookah/hookah-cut-glass-base-black-and-gold-fleck-stem-black-and-gold'),
('OSS-140067','hookah/hookah-smoky-teardrop-base-red-stem-red'),
('OSS-170049','home5/stainless-steel-spoons-marbled-handles-6-pieces-0049'),
('OSS-170050','home5/zhifa-spoons-marbled-handles-6-pieces-0050'),
('OSS-160101','cologne/mpf-majestic-eau-de-parfum-100-ml-0101'),
('OSS-160154','cologne/shams-al-emarat-khususi-eau-de-parfum-100-ml-0154'),
('OSS-160110','cologne/shams-al-emarat-eau-de-parfum-100-ml-0110'),
('OSS-140088','hookah/koress-k3-hookah-red-and-yellow'),
('OSS-140103','hookah/hookah-clear-base-blue-aluminium-stem-blue')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n10-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160119','cologne/ard-al-zaafaran-saheb-eau-de-parfum-0119'),
('OSS-160185','cologne/maison-alhambra-jardin-de-paris-eau-de-parfum-100-ml-0185'),
('OSS-160111','cologne/ibraheem-alqurashi-abaq-pomegranate-musk-special-0111'),
('OSS-160228','cologne/rasasi-royale-blue-pour-homme-eau-de-parfum-75-ml-0228'),
('OSS-160147','cologne/aura-fragrances-knots-love-0147'),
('OSS-160167','cologne/lattafa-musk-mood-eau-de-parfum-100-ml-0167'),
('OSS-160153','cologne/arabiyat-by-my-perfumes-intense-musk-concentrated-perfume-oil-12-ml-0153'),
('OSS-140073','hookah/hookah-amber-pyramid-base-gunmetal-stem-gunmetal'),
('OSS-160026','home/rectangular-serving-tray-ornate-handles-lace-etching-0026'),
('OSS-130009','bowl/von-funnel-bowl-blue'),
('OSS-160058','home/diamond-panel-kettle-wooden-knob-and-handle-0058'),
('OSS-180040','bowl6/von-speckled-bowl-0040'),
('OSS-180038','bowl6/faceted-glass-bowl-0038'),
('OSS-160030','home/mirror-tray-filigree-frame-bar-handles-0030'),
('OSS-130012','bowl/von-short-bowl-blue'),
('OSS-160035','home/mirror-tray-coiled-rim-and-handles-0035'),
('OSS-140092','hookah/hookah-egg-shaped-base-on-tripod-legs-green'),
('OSS-140081','hookah/hookah-clear-teardrop-base-black-stem-with-clear-tube-black'),
('OSS-140063','hookah/moze-hookah-resin-stem-purple'),
('OSS-140075','hookah/hookah-cut-glass-base-black-and-gold-fleck-stem-black-and-gold'),
('OSS-140067','hookah/hookah-smoky-teardrop-base-red-stem-red'),
('OSS-170049','home5/stainless-steel-spoons-marbled-handles-6-pieces-0049'),
('OSS-170050','home5/zhifa-spoons-marbled-handles-6-pieces-0050'),
('OSS-160101','cologne/mpf-majestic-eau-de-parfum-100-ml-0101'),
('OSS-160154','cologne/shams-al-emarat-khususi-eau-de-parfum-100-ml-0154'),
('OSS-160110','cologne/shams-al-emarat-eau-de-parfum-100-ml-0110'),
('OSS-140088','hookah/koress-k3-hookah-red-and-yellow'),
('OSS-140103','hookah/hookah-clear-base-blue-aluminium-stem-blue'));
