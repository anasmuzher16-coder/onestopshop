-- Photos 7, audit 2 (2026-11-29): the shop-hookah photo fixes from the site-wide inaccuracy audit (oss-work/audit2/ISSUES.csv,
-- one sheet per SKU beside it). Owner's rules: the shop's own photos are the truth, 1:1 products, no false advertising.
-- Photo columns only (img_lw, facts_known photo keys): names, prices, stock and every other fact stay as they are live.
-- Needs store/public/img/pc/** and store/src/img-versions.json deployed with the same commit.
-- 1. OSS-140055: the raw shop photo (wall, shelves, table, mat) is replaced by the audited render of it (ACCURATE,
--    oss-work/gen/audit/AUDIT.csv), cut and framed under the same file name. This is hookah-gen-2026-11-28.sql's line
--    (src_shop_hookahs.CLEANED_GEN gained their photos), with the photo_ver guard added: photo_label and photo_full go.
-- 2. OSS-140001 Steamulation Mini Gen II (silver) and OSS-140004 Steamulation Pro X II (white): the maker's web photos did not
--    match the shop's units; the shop's own photos (IMG_0686, IMG_0711) cut out (rembg birefnet-general-lite), the display mat
--    masked off below the base, framed --kind hookah with a 1440 -l, same file names. photo_src (the web page) goes.
-- Also in this deploy, with no row change: OSS-100107 Techno With Base, the audited batch-2 render of the shop's own unit
-- (IMG_0771, olive-green base; ACCURATE) under the same file name ace/ace-techno-yellow (img_lw 1440 already).
-- The six Ace bowls: img-more-3-2026-11-29.sql. Not here: OSS-140032 (two earlier cut-out and render passes held on its
-- acrylic box; its render audited MINOR with shape differences), OSS-140041 and 140070 (held by design review: the rembg cut
-- makes their clear glass read solid grey, which would misdescribe a clear base), OSS-140079 (held), and every row left for the owner.
-- Every line is guarded on the row still showing the photo it was made beside (img), on no photo uploaded in the back office
-- (photo_ver), and on there being something to change: run twice, the second run changes nothing.
-- Rollback (run only to undo this file; the photo files roll back with the deploy):
--   UPDATE products SET facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo_label', 'replace', '$.photo_full', json('true')), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140055' AND supplier_id = 'shop-hookahs';
--   UPDATE products SET img_lw = NULL, facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo_src', 'https://www.5starhookah.com/products/steamulation-mini-gen-2-hookah') WHERE sku = 'OSS-140001' AND img = 'hookah/steamulation-mini-gen-ii-silver-metallic';
--   UPDATE products SET img_lw = NULL, facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo_src', 'https://www.hookahvault.com/products/steamulation-pro-x-2-white-matt') WHERE sku = 'OSS-140004' AND img = 'hookah/steamulation-pro-x-ii-white-matt';
-- OSS-140055: hookah-gen-2026-11-28.sql's line for it
UPDATE products SET facts_known = json_remove(json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'own'), '$.photo_label', '$.photo_full'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140055' AND supplier_id = 'shop-hookahs' AND (photo_ver IS NULL OR photo_ver = 0) AND img = 'hookah/hookah-green-ribbed-base-chrome-stem-green' AND (json_extract(facts_known, '$.photo') IS NOT 'own' OR json_type(facts_known, '$.photo_label') IS NOT NULL OR json_type(facts_known, '$.photo_full') IS NOT NULL);
-- OSS-140001, 140004: the shop's own photos replace the maker's web photos
UPDATE products SET img_lw = 1440, facts_known = CASE WHEN json_valid(facts_known) THEN json_remove(facts_known, '$.photo_src', '$.photo_label', '$.photo_full') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140001' AND supplier_id = 'shop-hookahs' AND img = 'hookah/steamulation-mini-gen-ii-silver-metallic' AND (photo_ver IS NULL OR photo_ver = 0) AND (img_lw IS NOT 1440 OR (json_valid(facts_known) AND (json_type(facts_known, '$.photo_src') IS NOT NULL OR json_type(facts_known, '$.photo_label') IS NOT NULL OR json_type(facts_known, '$.photo_full') IS NOT NULL)));
UPDATE products SET img_lw = 1440, facts_known = CASE WHEN json_valid(facts_known) THEN json_remove(facts_known, '$.photo_src', '$.photo_label', '$.photo_full') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140004' AND supplier_id = 'shop-hookahs' AND img = 'hookah/steamulation-pro-x-ii-white-matt' AND (photo_ver IS NULL OR photo_ver = 0) AND (img_lw IS NOT 1440 OR (json_valid(facts_known) AND (json_type(facts_known, '$.photo_src') IS NOT NULL OR json_type(facts_known, '$.photo_label') IS NOT NULL OR json_type(facts_known, '$.photo_full') IS NOT NULL)));
