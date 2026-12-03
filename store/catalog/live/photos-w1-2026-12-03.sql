-- Photo wave W1 (2026-12-03): two priced hookahs get photos made from the shop's own photo, nothing drawn
-- (oss-work/regen/w1/TRACK-W1.csv, oss-work/regen/w1/SHEET-w1-1.html).
-- Items:
--   OSS-140032 (LED Hookah, acrylic frame, yellow): the photo was the raw shop photo (door, shelves, table) filling the tile
--     ("Photo to be replaced"). The file hookah/led-hookah-acrylic-frame-yellow is now a rembg cut of the same photo
--     (PXL_20261128_001131337), framed like the other hookahs, so the full-tile and replace keys go.
--   OSS-140024 (Tsar Hookah): wave W0 showed "Photo coming" because the base was violet and near opaque. The file
--     hookah/hookah-blue-glass-base-silver-stem-blue is re-cut from IMG_0705 with the glass colour read off that photo
--     (clear aqua, see-through; body colour within dE 3.1 of the shop photo), so the photo goes back on.
-- Only img and the photo keys of facts_known move. Price, stock, name, active and listed are not touched.
-- Guarded on sku, supplier and the exact current state, so it changes only rows still as described; safe to run twice.
-- Expected: 1 row for OSS-140032 on the first run; 1 row for OSS-140024 if W0's file ran first, else 0 (its img was never
-- cleared, and the new file alone fixes it). 0 rows after.
-- Rollback:
--   UPDATE products SET facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo_full', json('true'), '$.photo_label', 'replace'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140032' AND supplier_id = 'shop-hookahs' AND img = 'hookah/led-hookah-acrylic-frame-yellow';
--   UPDATE products SET img = '', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'none'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140024' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-blue-glass-base-silver-stem-blue';
--   (and restore the four files of each stem from git, commit before this one)
UPDATE products SET facts_known = json_remove(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo_full', '$.photo_label'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140032' AND supplier_id = 'shop-hookahs' AND img = 'hookah/led-hookah-acrylic-frame-yellow' AND json_valid(facts_known) AND (json_type(facts_known, '$.photo_full') IS NOT NULL OR json_type(facts_known, '$.photo_label') IS NOT NULL);
UPDATE products SET img = 'hookah/hookah-blue-glass-base-silver-stem-blue', facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'own'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140024' AND supplier_id = 'shop-hookahs' AND img = '';
