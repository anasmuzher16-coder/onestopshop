-- Generated studio photos for three shop packs, 2026-11-28 (owner: ready generated photos go live; owner's 1:1 rule: only photos
-- the accuracy audit graded ACCURATE, oss-work/gen/audit/AUDIT.csv): OSS-9601 Zanobia Double Apple and OSS-9645 Laziz
-- Honeydew (re-rendered from the photo on the site), OSS-9502 Starbuzz 35 mm roll (third version: plain barcode bars with no
-- digits, the red warning band blurred like the source). Each render was cut out (rembg birefnet-general-lite) and framed like
-- the shop's charcoal/foil/shisha photos (frame_cutouts.py --kind pack), under the photo's existing file name, all four sizes
-- with a 1440 -l (store/src/img-versions.json bumped); recorded in store/catalog/suppliers/charcoal-foil/upscaled.json.
-- Photo columns only: img_lw 1440; details.photo 'upscale' -> 'approved' where it was 'upscale' (9645, 9502; 9601 carries no
-- photo key). Guarded on the row still showing the same photo (img) and on there being something to change: safe to run twice.
-- Needs store/public/img/pc/** and store/src/img-versions.json deployed with the same commit.
-- Rollback (unguarded: run only to undo this file; the photo files roll back with the deploy):
--   UPDATE products SET img_lw = NULL WHERE sku = 'OSS-9601';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9645';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9502';
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9601' AND img = 'oss-9601'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale')));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9645' AND img = 'oss-9645'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale')));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9502' AND img = 'oss-9502'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale')));
