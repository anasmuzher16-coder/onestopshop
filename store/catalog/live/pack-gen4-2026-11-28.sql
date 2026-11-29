-- Generated studio photos, fourth batch, 2026-11-28 (owner's 1:1 rule: every photo here graded ACCURATE at strict 1:1 in
-- oss-work/gen/audit/AUDIT.csv). Shop packs OSS-9681 Majalis Mint (img oss-9681-h), OSS-9609 Zanobia Triple Threat, OSS-9140
-- Starlight Bamboo Sticks, OSS-9504 Three Kings roll (roll only, as listed): cut and framed --kind pack, under the photo's existing
-- file name (1440 -l on all but 9504, whose render is too small for one); recorded in suppliers/charcoal-foil/upscaled.json.
-- (Ace Flash Bang OSS-100093-96 held: the cut-out turned the clear glass base solid white, which reads as milky glass on the
-- coloured product cards.) OSS-140056 v2 (measured geometry) goes in
-- under its file name with no row change (already approved by hookah-gen). store/src/img-versions.json bumped.
-- Photo columns only: img_lw 1440 where a -l exists (9504 stays NULL); shop rows details.photo 'upscale' -> 'approved'.
-- Guarded on the row still showing the same photo (img) and on there
-- being something to change: safe to run twice. Needs the photo files and img-versions.json deployed with the same commit.
-- Rollback (unguarded: run only to undo this file; the photo files roll back with the deploy):
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku IN ('OSS-9681', 'OSS-9140', 'OSS-9504');
--   UPDATE products SET img_lw = NULL WHERE sku = 'OSS-9609';   (its photo was already 'approved')
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9681' AND img = 'oss-9681-h'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale')));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9609' AND img = 'oss-9609'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale')));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9140' AND img = 'oss-9140'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale')));
UPDATE products SET img_lw = NULL, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9504' AND img = 'oss-9504'
   AND (img_lw IS NOT NULL OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale')));
