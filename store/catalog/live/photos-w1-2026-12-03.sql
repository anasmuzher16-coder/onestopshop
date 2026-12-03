-- Photo wave W1 (2026-12-03): two priced hookahs get photos made from the shop's own photo, nothing drawn
-- (oss-work/regen/w1/TRACK-W1.csv, oss-work/regen/w1/SHEET-w1-1.html).
-- Items:
--   OSS-140032 (LED Hookah, acrylic frame, yellow): the photo was the raw shop photo (door, shelves, table) filling the tile
--     ("Photo to be replaced"). The file hookah/led-hookah-acrylic-frame-yellow is now a rembg cut of the same photo
--     (PXL_20261128_001131337), framed like the other hookahs, so the full-tile and replace keys go.
--   OSS-140024 (Tsar Hookah): wave W0 showed "Photo coming" because the base was violet and near opaque. The file
--     hookah/hookah-blue-glass-base-silver-stem-blue is re-cut from IMG_0705 with the glass colour read off that photo
--     (clear aqua, see-through; body colour within dE 3.1 of the shop photo), so the photo goes back on.
-- Only img and the photo keys of facts_known move; an audit_log line goes in before each change under the same guard, so
-- every Worker drops its catalogue copy (src/catalog.js version(), as photos-w0). Price, stock, name, active and listed are not touched.
-- Guarded on sku, supplier, img and the photo keys (140032: img is its stem and a full-tile key is still set; 140024: img is ''
-- and photo is 'none', W0's stand-in), so it changes only rows still as described; safe to run twice.
-- Deploy first (the new files at the same stems), then run this file right after: run before the deploy, OSS-140024 would
-- get its old violet photo back for the minutes between.
-- Order: run AFTER photos-w0-2026-12-03.sql (live and in seed-files); W0 run after this file would clear OSS-140024 again.
-- Expected (rows, each with its audit_log line): 1 for OSS-140032 on the first run; 1 for OSS-140024 if W0's file ran first, else 0 (its img was never
-- cleared, and the new file alone fixes it). 0 rows after.
-- Rollback:
--   INSERT INTO audit_log (actor, action, target, before, after) VALUES ('photo-wave', 'photos-w1-2026-12-03 rollback', 'OSS-140032', '{"photo_full":null}', '{"photo_full":true,"photo_label":"replace"}');
--   UPDATE products SET facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo_full', json('true'), '$.photo_label', 'replace'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140032' AND supplier_id = 'shop-hookahs' AND img = 'hookah/led-hookah-acrylic-frame-yellow';
--   (OSS-140024's line only if this file changed its row, i.e. W0 had run: it puts W0's stand-in back)
--   INSERT INTO audit_log (actor, action, target, before, after) VALUES ('photo-wave', 'photos-w1-2026-12-03 rollback', 'OSS-140024', '{"img":"hookah/hookah-blue-glass-base-silver-stem-blue"}', '{"img":""}');
--   UPDATE products SET img = '', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'none'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140024' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-blue-glass-base-silver-stem-blue';
--   (and restore the four files of each stem from git, commit before this one)
INSERT INTO audit_log (actor, action, target, before, after) SELECT 'photo-wave', 'photos-w1-2026-12-03', sku, json_object('photo_full', CASE json_type(facts_known, '$.photo_full') WHEN 'true' THEN json('true') ELSE json_extract(facts_known, '$.photo_full') END, 'photo_label', json_extract(facts_known, '$.photo_label')), json_object('photo_full', NULL, 'photo_label', NULL) FROM products WHERE sku = 'OSS-140032' AND supplier_id = 'shop-hookahs' AND img = 'hookah/led-hookah-acrylic-frame-yellow' AND json_valid(facts_known) AND (json_type(facts_known, '$.photo_full') IS NOT NULL OR json_type(facts_known, '$.photo_label') IS NOT NULL);
UPDATE products SET facts_known = json_remove(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo_full', '$.photo_label'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140032' AND supplier_id = 'shop-hookahs' AND img = 'hookah/led-hookah-acrylic-frame-yellow' AND json_valid(facts_known) AND (json_type(facts_known, '$.photo_full') IS NOT NULL OR json_type(facts_known, '$.photo_label') IS NOT NULL);
INSERT INTO audit_log (actor, action, target, before, after) SELECT 'photo-wave', 'photos-w1-2026-12-03', sku, json_object('img', img), json_object('img', 'hookah/hookah-blue-glass-base-silver-stem-blue') FROM products WHERE sku = 'OSS-140024' AND supplier_id = 'shop-hookahs' AND img = '' AND json_valid(facts_known) AND json_extract(facts_known, '$.photo') = 'none';
UPDATE products SET img = 'hookah/hookah-blue-glass-base-silver-stem-blue', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'own'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140024' AND supplier_id = 'shop-hookahs' AND img = '' AND json_valid(facts_known) AND json_extract(facts_known, '$.photo') = 'none';
