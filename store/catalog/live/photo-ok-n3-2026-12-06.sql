-- photo-ok-n3-2026-12-06.sql: Photo wave N3: 27 priced items (serving trays, wall clocks and mirrors, wall art, kettles, colognes) on the Gemini edit method
-- Reviewed: own 1:1 pass, then atelier design-reviewer and breaker on blind sheets (35 codes, canary 170059 failed by both); only rows passed by both
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 27 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n3-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n3-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n3-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n3-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160009','home/dalebrook-premium-classic-enamel-coffee-warmer-set-6-pieces-0009'),
('OSS-160011','home/serving-tray-fan-corners-and-bow-handles-0011'),
('OSS-160012','home/opalina-oval-serving-tray-ring-handles-0012'),
('OSS-160015','home/rectangular-serving-tray-ornate-rim-and-handles-0015'),
('OSS-160016','home/rectangular-serving-tray-rope-rim-lattice-centre-0016'),
('OSS-160020','home/rectangular-serving-tray-square-handles-etched-centre-0020'),
('OSS-160021','home/hammered-serving-tray-embossed-rim-0021'),
('OSS-160027','home/rectangular-serving-tray-rose-print-branch-handles-0027'),
('OSS-160029','home/mirror-tray-beaded-loop-handles-0029'),
('OSS-160037','home/mirror-tray-filigree-frame-ornate-handles-0037'),
('OSS-160040','home/round-serving-tray-scroll-band-ribbed-handles-0040'),
('OSS-160042','home/rectangular-serving-tray-wavy-rim-scroll-motif-0042'),
('OSS-160043','home/rectangular-serving-tray-swirl-print-ornate-bar-handles-0043'),
('OSS-160045','home/bamboo-cutlery-set-with-holder-0045'),
('OSS-160051','home/polished-kettle-with-infuser-flat-bail-handle-0051'),
('OSS-160070','home/polished-teapot-domed-lid-0070'),
('OSS-160077','home/serving-tray-snakeskin-texture-carved-frame-0077'),
('OSS-160162','cologne/rasasi-hawas-for-him-eau-de-parfum-100-ml-0162'),
('OSS-160166','cologne/lattafa-bade-e-al-oud-oud-for-glory-0166'),
('OSS-160258','cologne/lattafa-al-noble-wazeer-eau-de-parfum-100-ml-0258'),
('OSS-170004','home5/ginkgo-leaf-wall-clock-with-bead-spokes-0004'),
('OSS-170009','home5/ginkgo-sunburst-wall-mirror-with-bead-spokes-0009'),
('OSS-170063','home5/the-last-supper-relief-wall-art-mirror-border-27-5-x-18-in-0063'),
('OSS-170067','home5/the-last-supper-framed-print-49-x-30-in-0067'),
('OSS-170076','home5/lattice-side-tables-with-glass-tops-set-of-3-0076'),
('OSS-170080','home5/box-with-calligraphy-medallion-lid-lined-0080'),
('OSS-170081','home5/decorative-sword-with-wall-plaque-0081')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n3-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160009','home/dalebrook-premium-classic-enamel-coffee-warmer-set-6-pieces-0009'),
('OSS-160011','home/serving-tray-fan-corners-and-bow-handles-0011'),
('OSS-160012','home/opalina-oval-serving-tray-ring-handles-0012'),
('OSS-160015','home/rectangular-serving-tray-ornate-rim-and-handles-0015'),
('OSS-160016','home/rectangular-serving-tray-rope-rim-lattice-centre-0016'),
('OSS-160020','home/rectangular-serving-tray-square-handles-etched-centre-0020'),
('OSS-160021','home/hammered-serving-tray-embossed-rim-0021'),
('OSS-160027','home/rectangular-serving-tray-rose-print-branch-handles-0027'),
('OSS-160029','home/mirror-tray-beaded-loop-handles-0029'),
('OSS-160037','home/mirror-tray-filigree-frame-ornate-handles-0037'),
('OSS-160040','home/round-serving-tray-scroll-band-ribbed-handles-0040'),
('OSS-160042','home/rectangular-serving-tray-wavy-rim-scroll-motif-0042'),
('OSS-160043','home/rectangular-serving-tray-swirl-print-ornate-bar-handles-0043'),
('OSS-160045','home/bamboo-cutlery-set-with-holder-0045'),
('OSS-160051','home/polished-kettle-with-infuser-flat-bail-handle-0051'),
('OSS-160070','home/polished-teapot-domed-lid-0070'),
('OSS-160077','home/serving-tray-snakeskin-texture-carved-frame-0077'),
('OSS-160162','cologne/rasasi-hawas-for-him-eau-de-parfum-100-ml-0162'),
('OSS-160166','cologne/lattafa-bade-e-al-oud-oud-for-glory-0166'),
('OSS-160258','cologne/lattafa-al-noble-wazeer-eau-de-parfum-100-ml-0258'),
('OSS-170004','home5/ginkgo-leaf-wall-clock-with-bead-spokes-0004'),
('OSS-170009','home5/ginkgo-sunburst-wall-mirror-with-bead-spokes-0009'),
('OSS-170063','home5/the-last-supper-relief-wall-art-mirror-border-27-5-x-18-in-0063'),
('OSS-170067','home5/the-last-supper-framed-print-49-x-30-in-0067'),
('OSS-170076','home5/lattice-side-tables-with-glass-tops-set-of-3-0076'),
('OSS-170080','home5/box-with-calligraphy-medallion-lid-lined-0080'),
('OSS-170081','home5/decorative-sword-with-wall-plaque-0081'));
