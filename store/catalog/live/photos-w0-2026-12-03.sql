-- Photo wave W0 (2026-12-03): four priced hookahs whose live photo is not 1:1 with the shop's own photo show the drawn
-- "Photo coming" stand-in until the shop reshoots them off the display mat (regen/TRACK.csv, regen/W0-sheet.html).
-- Items:
--   OSS-140046, OSS-140047, OSS-140048 (ACE Spring Hookah, red / blue / lavender): generated renders whose cut-crystal or
--     fluted lower base was invented; the display mat hides that part in the shop photos (PXL_20261128_005129760,
--     _005343131, _011555355).
--   OSS-140024 (Tsar Hookah): the base shows violet-blue and near opaque; in the shop photo (IMG_0705) it is clear aqua glass.
-- What it does: img to '' (the storefront draws coming-hookah.svg with "Photo coming") and facts_known.photo to 'none'.
-- Price, stock, name, active and listed are not touched. The photo files stay in public/img/pc for the reshoot's rollback.
-- Guarded on sku, supplier and the exact current img, so it changes only rows still on those photos; safe to run twice.
-- Expected: 4 rows changed on the first run, 0 after. Each change writes one audit_log line first (same guard), which also
-- tells every Worker its catalogue copy is old (src/catalog.js version()).
-- Order: seeds after drive2, hookah-clean-b and hookah-gen. Re-running any of those (or shop-hookahs-2026-11-27.sql) live
-- would put the old photos back (their guards test img IS NOT the old photo); run this file again after them.
-- Rollback (restores the photos as they were on 2026-12-03):
--   INSERT INTO audit_log (actor, action, target, before, after) SELECT 'photo-wave', 'photos-w0-2026-12-03', sku, json_object('img', img), json_object('img', '') FROM products WHERE sku = 'OSS-140046' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-cut-crystal-base-spring-stem-red';
INSERT INTO audit_log (actor, action, target, before, after) SELECT 'photo-wave', 'photos-w0-2026-12-03', sku, json_object('img', img), json_object('img', '') FROM products WHERE sku = 'OSS-140047' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-cut-crystal-base-spring-stem-blue';
INSERT INTO audit_log (actor, action, target, before, after) SELECT 'photo-wave', 'photos-w0-2026-12-03', sku, json_object('img', img), json_object('img', '') FROM products WHERE sku = 'OSS-140048' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-cut-crystal-base-spring-stem-lavender';
INSERT INTO audit_log (actor, action, target, before, after) SELECT 'photo-wave', 'photos-w0-2026-12-03', sku, json_object('img', img), json_object('img', '') FROM products WHERE sku = 'OSS-140024' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-blue-glass-base-silver-stem-blue';
UPDATE products SET img = 'hookah/hookah-cut-crystal-base-spring-stem-red', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'own'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140046' AND supplier_id = 'shop-hookahs' AND img = '';
--   UPDATE products SET img = 'hookah/hookah-cut-crystal-base-spring-stem-blue', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'own'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140047' AND supplier_id = 'shop-hookahs' AND img = '';
--   UPDATE products SET img = 'hookah/hookah-cut-crystal-base-spring-stem-lavender', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'own'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140048' AND supplier_id = 'shop-hookahs' AND img = '';
--   UPDATE products SET img = 'hookah/hookah-blue-glass-base-silver-stem-blue', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'own'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140024' AND supplier_id = 'shop-hookahs' AND img = '';
UPDATE products SET img = '', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'none'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140046' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-cut-crystal-base-spring-stem-red';
UPDATE products SET img = '', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'none'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140047' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-cut-crystal-base-spring-stem-blue';
UPDATE products SET img = '', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'none'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140048' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-cut-crystal-base-spring-stem-lavender';
UPDATE products SET img = '', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'none'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140024' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-blue-glass-base-silver-stem-blue';
