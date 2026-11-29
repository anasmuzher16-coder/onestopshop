-- Generated studio photos for packs and Ace accessories with weak photos ("upscale") (2026-11-28; owner's choice: re-render the weak photos by
-- image generation from the photo on the site or the shop's own photo, check each against it, then frame it like its
-- category). Each render was cut out (rembg birefnet-general-lite) and framed like the photos beside it (frame_cutouts.py:
-- --kind pack for the shop's charcoal/foil/shisha boxes, --kind bowl for the Ace accessories), and went in under the photo's existing file name (all sizes, a 1440 -l where the render carries it;
-- store/src/img-versions.json bumped). OSS-9661 Karizma Guava: the old photo was the wrong tin; the new one is its own.
-- Held after design review and breaker (not here; reasons in oss-work/hk-claims/<SKU>/GEN-HOLD.txt): OSS-9103, 9108, 9116,
-- 9130, 9140, 9161, 9501, 9502, 9503, 9504, 9507, 9304, 110020, 110002, 110013, 100093, 100094, 100095, 100096.
-- Items: OSS-9661, OSS-9105, OSS-9107, OSS-9138, OSS-9305, OSS-110019, OSS-110038.
-- Photo columns only, per row: img_lw (1440 with a -l file, else NULL); shop rows details.photo 'upscale' -> 'approved'
-- (OSS-9661: 'replace' -> 'approved'); Ace rows facts_known.photo_label 'upscale' removed (OSS-110019 carried none:
-- it was soft but unflagged). Guarded on the row still showing the same photo (img) and on
-- there being something to change: safe to run twice. Needs store/public/img/pc/** and store/src/img-versions.json deployed
-- with the same commit. The Ace kept files are recorded in suppliers/ace-acc/upscaled.json (photos_acc.py keeps
-- them on a rebuild; the ace-acc master reads them as ready, so a re-seed puts no label back). The shop rows' img and
-- details.photo values guarded here are the live ones (checked on /api/catalog 2026-11-28); the local seed leaves img empty.
-- Rollback (unguarded: run only to undo this file; the photo files roll back with the deploy):
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'replace') WHERE sku = 'OSS-9661';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9105';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9107';
--   UPDATE products SET img_lw = NULL WHERE sku = 'OSS-9138';   (its photo was already 'approved')
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9305';
--   UPDATE products SET img_lw = NULL WHERE sku = 'OSS-110019';   (and put photo_label 'upscale' back only if it carried one)
--   UPDATE products SET img_lw = NULL WHERE sku = 'OSS-110038';   (and put photo_label 'upscale' back only if it carried one)
UPDATE products SET img_lw = NULL, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale', 'replace') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9661' AND img = 'oss-9661'
   AND (img_lw IS NOT NULL OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale', 'replace')));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9105' AND img = 'oss-9105'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale')));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9107' AND img = 'oss-9107'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale')));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9138' AND img = 'oss-9138'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale')));
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') IN ('upscale') THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9305' AND img = 'oss-9305'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') IN ('upscale')));
UPDATE products SET img_lw = 1440, facts_known = CASE WHEN json_valid(facts_known) AND json_extract(facts_known, '$.photo_label') = 'upscale' THEN json_remove(facts_known, '$.photo_label', '$.photo_upscale') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-110019' AND img = 'acc/acc-p52'
   AND (img_lw IS NOT 1440 OR (json_valid(facts_known) AND json_extract(facts_known, '$.photo_label') = 'upscale'));
UPDATE products SET img_lw = 1440, facts_known = CASE WHEN json_valid(facts_known) AND json_extract(facts_known, '$.photo_label') = 'upscale' THEN json_remove(facts_known, '$.photo_label', '$.photo_upscale') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-110038' AND img = 'acc/acc-p99'
   AND (img_lw IS NOT 1440 OR (json_valid(facts_known) AND json_extract(facts_known, '$.photo_label') = 'upscale'));
