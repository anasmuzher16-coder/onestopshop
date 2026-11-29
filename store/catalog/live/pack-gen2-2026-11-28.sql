-- Generated studio photo for OSS-100101 (Ace Connoisseur, page 32), 2026-11-28 (owner: every ready generated photo goes live).
-- Its old photo was a hand-crop flag ("Photo to be upscaled"): three products overlap in Ace's photo. The new one is a
-- generated studio render of that Ace image (checked side by side by atelier:design-reviewer), cut out (rembg
-- birefnet-general-lite) and framed like the shop hookahs (frame_cutouts.py --kind hookah), under the photo's existing file
-- name (store/public/img/pc/ace/ace-connoisseur-bronze{,-l,-m,-s}.webp; store/src/img-versions.json bumped). The kept files
-- are recorded in store/catalog/suppliers/ace/upscaled.json, so photos.py keeps them, and its 'ready' status, on a rebuild.
-- Photo columns only: img_lw 1440 (a -l file now exists) and facts_known.photo_label 'upscale' removed. Guarded on the row
-- still showing the same photo (img) and on there being something to change: safe to run twice. Needs the photo files and
-- img-versions.json deployed with the same commit. Run after any re-seed of the ace supplier (a re-seed from the master
-- before this commit would put the label back; the master in this commit no longer carries it).
-- Rollback (unguarded: run only to undo this file; the photo files roll back with the deploy):
--   UPDATE products SET img_lw = NULL, facts_known = json_set(facts_known, '$.photo_label', 'upscale'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-100101' AND json_valid(facts_known);
UPDATE products SET img_lw = 1440, facts_known = CASE WHEN json_valid(facts_known) AND json_extract(facts_known, '$.photo_label') = 'upscale' THEN json_remove(facts_known, '$.photo_label', '$.photo_upscale') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-100101' AND img = 'ace/ace-connoisseur-bronze'
   AND (img_lw IS NOT 1440 OR (json_valid(facts_known) AND json_extract(facts_known, '$.photo_label') = 'upscale'));
