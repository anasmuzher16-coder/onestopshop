-- Photos, deploy 6 (2026-11-29): audited generated photos from oss-work/gen/DEPLOY-QUEUE.txt (owner: every audited 1:1 photo
-- goes live as soon as it is ready). Photo columns only (img_lw, details.photo, facts_known photo keys): names, prices, stock
-- and every other fact stay as they are live. Needs store/public/img/pc/** and store/src/img-versions.json deployed with the
-- same commit. Each render was cut out (rembg birefnet-general-lite) and framed (frame_cutouts.py), under the photo's existing
-- file name, all four sizes with a 1440 -l, and checked on coal, bone and cobalt.
-- 1. Shop packs, renders graded ACCURATE at strict 1:1 (oss-work/gen/audit/AUDIT.csv), --kind pack: Laziz OSS-9643, 9644, 9646,
--    9647, 9650 and MYA Genie Coco OSS-9121 (oss-9121-r12). img_lw 1440; details.photo 'upscale' -> 'approved'.
--    Recorded in store/catalog/suppliers/charcoal-foil/upscaled.json.
-- 2. Ace rows, renders of the Ace catalogue image (ACCURATE; OSS-100109 the owner's best-effort option B, audit MINOR):
--    OSS-110029 (acc-p79) and 110032 (acc-p82) --kind bowl; OSS-100128 Glass Hookah and the Techno OSS-100107, 100108,
--    100109 --kind hookah. img_lw 1440; facts_known.photo_label 'upscale' goes. The three Techno photos were web photos
--    (shishazone.ca); the renders replace them, so their photo_src goes too (web-photos.json no longer lists them;
--    ace/upscaled.json and ace-acc/upscaled.json do, so photos.py keeps them on a rebuild).
-- 3. OSS-140072 (Hookah, hexagonal base, cream stem): the shop's photo re-rendered on a studio background (owner's option B,
--    best effort), --kind hookah. The line is hookah-gen-2026-11-28.sql's own (CLEANED_GEN gained PXL_20261128_011508060):
--    photo_label and photo_full go, photo stays 'own'.
-- Every line is guarded on the row still showing the photo it was made beside (img) and on there being something to change:
-- run twice, the second run changes nothing.
-- Rollback (run only to undo this file; the photo files roll back with the deploy):
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9643' AND img = 'oss-9643';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9644' AND img = 'oss-9644';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9646' AND img = 'oss-9646';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9647' AND img = 'oss-9647';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9650' AND img = 'oss-9650';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9121' AND img = 'oss-9121-r12';
--   UPDATE products SET img_lw = NULL, facts_known = json_set(facts_known, '$.photo_label', 'upscale') WHERE sku = 'OSS-110029' AND img = 'acc/acc-p79' AND json_valid(facts_known);
--   UPDATE products SET img_lw = NULL, facts_known = json_set(facts_known, '$.photo_label', 'upscale') WHERE sku = 'OSS-110032' AND img = 'acc/acc-p82' AND json_valid(facts_known);
--   UPDATE products SET img_lw = NULL, facts_known = json_set(facts_known, '$.photo_label', 'upscale') WHERE sku = 'OSS-100128' AND img = 'ace/ace-glass-silver' AND json_valid(facts_known);
--   UPDATE products SET img_lw = NULL, facts_known = json_set(facts_known, '$.photo_label', 'upscale', '$.photo_src', 'https://shishazone.ca/product/techno-hookah/') WHERE sku = 'OSS-100107' AND img = 'ace/ace-techno-yellow' AND json_valid(facts_known);
--   UPDATE products SET img_lw = NULL, facts_known = json_set(facts_known, '$.photo_label', 'upscale', '$.photo_src', 'https://shishazone.ca/product/techno-hookah/') WHERE sku = 'OSS-100108' AND img = 'ace/ace-techno-red' AND json_valid(facts_known);
--   UPDATE products SET img_lw = NULL, facts_known = json_set(facts_known, '$.photo_label', 'upscale', '$.photo_src', 'https://shishazone.ca/product/techno-hookah/') WHERE sku = 'OSS-100109' AND img = 'ace/ace-techno-blue' AND json_valid(facts_known);
--   UPDATE products SET facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo_label', 'replace', '$.photo_full', json('true')), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140072' AND supplier_id = 'shop-hookahs';
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'upscale' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9643' AND img = 'oss-9643'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') = 'upscale'));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'upscale' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9644' AND img = 'oss-9644'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') = 'upscale'));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'upscale' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9646' AND img = 'oss-9646'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') = 'upscale'));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'upscale' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9647' AND img = 'oss-9647'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') = 'upscale'));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'upscale' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9650' AND img = 'oss-9650'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') = 'upscale'));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'upscale' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9121' AND img = 'oss-9121-r12'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') = 'upscale'));
UPDATE products SET img_lw = 1440, facts_known = CASE WHEN json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale') THEN json_remove(facts_known, '$.photo_label', '$.photo_upscale') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-110029' AND img = 'acc/acc-p79'
   AND (img_lw IS NOT 1440 OR (json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale')));
UPDATE products SET img_lw = 1440, facts_known = CASE WHEN json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale') THEN json_remove(facts_known, '$.photo_label', '$.photo_upscale') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-110032' AND img = 'acc/acc-p82'
   AND (img_lw IS NOT 1440 OR (json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale')));
UPDATE products SET img_lw = 1440, facts_known = CASE WHEN json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale') THEN json_remove(facts_known, '$.photo_label', '$.photo_upscale') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-100128' AND img = 'ace/ace-glass-silver'
   AND (img_lw IS NOT 1440 OR (json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale')));
UPDATE products SET img_lw = 1440, facts_known = CASE WHEN json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale' OR json_type(facts_known, '$.photo_src') IS NOT NULL) THEN json_remove(facts_known, '$.photo_label', '$.photo_upscale', '$.photo_src') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-100107' AND img = 'ace/ace-techno-yellow'
   AND (img_lw IS NOT 1440 OR (json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale' OR json_type(facts_known, '$.photo_src') IS NOT NULL)));
UPDATE products SET img_lw = 1440, facts_known = CASE WHEN json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale' OR json_type(facts_known, '$.photo_src') IS NOT NULL) THEN json_remove(facts_known, '$.photo_label', '$.photo_upscale', '$.photo_src') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-100108' AND img = 'ace/ace-techno-red'
   AND (img_lw IS NOT 1440 OR (json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale' OR json_type(facts_known, '$.photo_src') IS NOT NULL)));
UPDATE products SET img_lw = 1440, facts_known = CASE WHEN json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale' OR json_type(facts_known, '$.photo_src') IS NOT NULL) THEN json_remove(facts_known, '$.photo_label', '$.photo_upscale', '$.photo_src') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-100109' AND img = 'ace/ace-techno-blue'
   AND (img_lw IS NOT 1440 OR (json_valid(facts_known) AND (json_extract(facts_known, '$.photo_label') = 'upscale' OR json_type(facts_known, '$.photo_src') IS NOT NULL)));
UPDATE products SET facts_known = json_remove(json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'own'), '$.photo_label', '$.photo_full'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140072' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-hexagonal-base-cream-stem-cream' AND (json_extract(facts_known, '$.photo') IS NOT 'own' OR json_type(facts_known, '$.photo_label') IS NOT NULL OR json_type(facts_known, '$.photo_full') IS NOT NULL);
