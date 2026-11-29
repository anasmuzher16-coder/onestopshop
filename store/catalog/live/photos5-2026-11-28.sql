-- Photos, deploy 5 (2026-11-28): the shop's own photos and audited generated photos from oss-work/gen/DEPLOY-QUEUE.txt. Photo
-- columns only (img, img_lw, img_more, details.photo; facts_known photo keys on three shop hookahs): names, prices, stock and every
-- other fact stay as they are live. Needs store/public/img/pc/** and store/src/img-versions.json deployed with the same commit.
-- 1. Main photos. The shop's own Drive photos (oss-work/drive3/ready: cut off the counter with rembg birefnet-general-lite and
--    framed like the pack photos, 1440x1800 down to 360x450): OSS-9115, 9306, 9307, 9649, 9661 under their existing file name,
--    OSS-9142 and 9683 (no photo until now) as oss-9142 / oss-9683. Generated studio renders graded ACCURATE at strict 1:1
--    (oss-work/gen/audit/AUDIT.csv), cut (rembg) and framed (frame_cutouts.py --kind pack) under their existing file name:
--    OSS-9641, 9648, 9682 (oss-9682-h), 9503. img_lw 1440 where a -l file exists, else NULL; the "Photo to be replaced",
--    "Photo to be upscaled" or "Photo coming soon" label goes (details.photo -> 'approved').
-- 2. Three shop hookahs, OSS-140033 (LED, acrylic frame), OSS-140079 (Smokah, frosted print base) and OSS-140077 (cut-glass base,
--    black and gold stem, mat removed): generated studio renders (ACCURATE) cut and framed --kind hookah under their existing file
--    name. The three lines are hookah-gen-2026-11-28.sql's own (src_shop_hookahs.CLEANED_GEN gained IMG_0735, IMG_0704, IMG_0682): photo_label and photo_full go, photo stays 'own'.
-- 3. Extra angles (products.img_more, migration 0013): the shop's own photos, framed like their main photo with a 1440 -l, for
--    six Ace bowls, the Ace Gun bronze variant (OSS-100114, two views; the centre gun of its family photo) and Baseball Bat, and four rifle-stem shop hookahs, as <main>-2 (and -3).
-- File swaps with no row change (same file name, same img_lw, label already off): OSS-140100, 110038 (acc-p99) and the re-cut
-- OSS-9134, 9157, 9149 (eaten edges fixed).
-- Every line is guarded on the row still showing the photo it was made beside (img; '' for the two with no photo) and on there
-- being something to change; img_more only where it is empty: run twice, the second run changes nothing.
-- Rollback (run only to undo this file; the photo files roll back with the deploy):
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'replace') WHERE sku = 'OSS-9115' AND img = 'oss-9115';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'replace') WHERE sku = 'OSS-9306' AND img = 'oss-9306';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'replace') WHERE sku = 'OSS-9307' AND img = 'oss-9307';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'replace') WHERE sku = 'OSS-9649' AND img = 'oss-9649';
--   UPDATE products SET img_lw = NULL WHERE sku = 'OSS-9661' AND img = 'oss-9661';
--   UPDATE products SET img = '', img_lw = NULL, details = json_set(details, '$.photo', 'coming') WHERE sku = 'OSS-9142' AND img = 'oss-9142';
--   UPDATE products SET img = '', img_lw = NULL, details = json_remove(details, '$.photo') WHERE sku = 'OSS-9683' AND img = 'oss-9683';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9641' AND img = 'oss-9641';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9648' AND img = 'oss-9648';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9682' AND img = 'oss-9682-h';
--   UPDATE products SET img_lw = NULL, details = json_set(details, '$.photo', 'upscale') WHERE sku = 'OSS-9503' AND img = 'oss-9503';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-110016' AND img_more = '[{"img":"acc/acc-p45-2","lw":1440}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-110017' AND img_more = '[{"img":"acc/acc-p46-2","lw":1440}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-110018' AND img_more = '[{"img":"acc/acc-p50-2","lw":1440}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-110020' AND img_more = '[{"img":"acc/acc-p58-2","lw":1440}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-110021' AND img_more = '[{"img":"acc/acc-p63-2","lw":1440}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-110022' AND img_more = '[{"img":"acc/acc-p65-2","lw":1440}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-100114' AND img_more = '[{"img":"ace/ace-gun-bronze-2","lw":1440},{"img":"ace/ace-gun-bronze-3","lw":1440}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-100116' AND img_more = '[{"img":"ace/ace-baseball-bat-black-2","lw":1440}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-140035' AND img_more = '[{"img":"hookah/hookah-black-base-rifle-stem-black-and-gold-2","lw":1440}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-140036' AND img_more = '[{"img":"hookah/mob-hookah-rifle-stem-rose-gold-2","lw":1440}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-140037' AND img_more = '[{"img":"hookah/mob-hookah-rifle-stem-magenta-2","lw":1440}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-140084' AND img_more = '[{"img":"hookah/hookah-red-glass-base-rifle-rail-stem-red-and-copper-2","lw":1440}]';
--   UPDATE products SET facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo_label', 'replace', '$.photo_full', json('true')), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140033' AND supplier_id = 'shop-hookahs';
--   UPDATE products SET facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo_label', 'replace', '$.photo_full', json('true')), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140077' AND supplier_id = 'shop-hookahs';
--   UPDATE products SET facts_known = json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo_label', 'replace', '$.photo_full', json('true')), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140079' AND supplier_id = 'shop-hookahs';
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'replace' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9115' AND img = 'oss-9115'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') = 'replace'));   -- the shop's own photo IMG_0525 (the 33 mm box) replaces the stand-in
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'replace' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9306' AND img = 'oss-9306'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') = 'replace'));   -- the shop's own photo IMG_0515 (box reads 35 MIC) replaces the stand-in
UPDATE products SET img_lw = NULL, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'replace' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9307' AND img = 'oss-9307'
   AND (img_lw IS NOT NULL OR (json_valid(details) AND json_extract(details, '$.photo') = 'replace'));   -- the shop's own photo IMG_0512 (box reads 30 MIC) replaces the stand-in; no -l (small in the photo)
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'replace' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9649' AND img = 'oss-9649'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') = 'replace'));   -- the shop's own photo IMG_0506 (the whole tub) replaces the lid-label crop
UPDATE products SET img_lw = 1440, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9661' AND img = 'oss-9661'
   AND (img_lw IS NOT 1440);   -- the shop's own photo IMG_0510 replaces the generated render of the tin
UPDATE products SET img = 'oss-9142', img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'coming' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9142' AND (img IS NULL OR img = '')
   AND (1);   -- had no photo: the shop's own photo IMG_0539
UPDATE products SET img = 'oss-9683', img_lw = 1440, details = CASE WHEN json_valid(details) AND json_type(details, '$.photo') IS NULL THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9683' AND (img IS NULL OR img = '')
   AND (1);   -- had no photo: the shop's own photo IMG_0529
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'upscale' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9641' AND img = 'oss-9641'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') = 'upscale'));   -- generated studio render, audited ACCURATE (1:1 with the source)
UPDATE products SET img_lw = 1440, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'upscale' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9648' AND img = 'oss-9648'
   AND (img_lw IS NOT 1440 OR (json_valid(details) AND json_extract(details, '$.photo') = 'upscale'));   -- generated studio render, audited ACCURATE (1:1 with the source)
UPDATE products SET img_lw = NULL, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'upscale' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9682' AND img = 'oss-9682-h'
   AND (img_lw IS NOT NULL OR (json_valid(details) AND json_extract(details, '$.photo') = 'upscale'));   -- generated studio render, audited ACCURATE; no -l (product small in the render)
UPDATE products SET img_lw = NULL, details = CASE WHEN json_valid(details) AND json_extract(details, '$.photo') = 'upscale' THEN json_set(details, '$.photo', 'approved') ELSE details END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-9503' AND img = 'oss-9503'
   AND (img_lw IS NOT NULL OR (json_valid(details) AND json_extract(details, '$.photo') = 'upscale'));   -- generated studio render v3, seam blended, audited ACCURATE; no -l
UPDATE products SET img_more = '[{"img":"acc/acc-p45-2","lw":1440}]' WHERE sku = 'OSS-110016' AND img = 'acc/acc-p45' AND (img_more IS NULL OR img_more = '');   -- IMG_0584
UPDATE products SET img_more = '[{"img":"acc/acc-p46-2","lw":1440}]' WHERE sku = 'OSS-110017' AND img = 'acc/acc-p46' AND (img_more IS NULL OR img_more = '');   -- IMG_0586
UPDATE products SET img_more = '[{"img":"acc/acc-p50-2","lw":1440}]' WHERE sku = 'OSS-110018' AND img = 'acc/acc-p50' AND (img_more IS NULL OR img_more = '');   -- IMG_0593
UPDATE products SET img_more = '[{"img":"acc/acc-p58-2","lw":1440}]' WHERE sku = 'OSS-110020' AND img = 'acc/acc-p58' AND (img_more IS NULL OR img_more = '');   -- IMG_0602
UPDATE products SET img_more = '[{"img":"acc/acc-p63-2","lw":1440}]' WHERE sku = 'OSS-110021' AND img = 'acc/acc-p63' AND (img_more IS NULL OR img_more = '');   -- IMG_0632
UPDATE products SET img_more = '[{"img":"acc/acc-p65-2","lw":1440}]' WHERE sku = 'OSS-110022' AND img = 'acc/acc-p65' AND (img_more IS NULL OR img_more = '');   -- IMG_0594
UPDATE products SET img_more = '[{"img":"ace/ace-gun-bronze-2","lw":1440},{"img":"ace/ace-gun-bronze-3","lw":1440}]' WHERE sku = 'OSS-100114' AND img = 'ace/ace-gun-bronze' AND (img_more IS NULL OR img_more = '');   -- PXL_20261128_002808548, PXL_20261128_002858051
UPDATE products SET img_more = '[{"img":"ace/ace-baseball-bat-black-2","lw":1440}]' WHERE sku = 'OSS-100116' AND img = 'ace/ace-baseball-bat-black' AND (img_more IS NULL OR img_more = '');   -- IMG_0708
UPDATE products SET img_more = '[{"img":"hookah/hookah-black-base-rifle-stem-black-and-gold-2","lw":1440}]' WHERE sku = 'OSS-140035' AND img = 'hookah/hookah-black-base-rifle-stem-black-and-gold' AND (img_more IS NULL OR img_more = '');   -- PXL_20261128_001722455
UPDATE products SET img_more = '[{"img":"hookah/mob-hookah-rifle-stem-rose-gold-2","lw":1440}]' WHERE sku = 'OSS-140036' AND img = 'hookah/mob-hookah-rifle-stem-rose-gold' AND (img_more IS NULL OR img_more = '');   -- PXL_20261128_002051136
UPDATE products SET img_more = '[{"img":"hookah/mob-hookah-rifle-stem-magenta-2","lw":1440}]' WHERE sku = 'OSS-140037' AND img = 'hookah/mob-hookah-rifle-stem-magenta' AND (img_more IS NULL OR img_more = '');   -- PXL_20261128_002153165
UPDATE products SET img_more = '[{"img":"hookah/hookah-red-glass-base-rifle-rail-stem-red-and-copper-2","lw":1440}]' WHERE sku = 'OSS-140084' AND img = 'hookah/hookah-red-glass-base-rifle-rail-stem-red-and-copper' AND (img_more IS NULL OR img_more = '');   -- IMG_0729
UPDATE products SET facts_known = json_remove(json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'own'), '$.photo_label', '$.photo_full'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140033' AND supplier_id = 'shop-hookahs' AND img = 'hookah/led-hookah-acrylic-frame-blue' AND (json_extract(facts_known, '$.photo') IS NOT 'own' OR json_type(facts_known, '$.photo_label') IS NOT NULL OR json_type(facts_known, '$.photo_full') IS NOT NULL);
UPDATE products SET facts_known = json_remove(json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'own'), '$.photo_label', '$.photo_full'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140077' AND supplier_id = 'shop-hookahs' AND img = 'hookah/hookah-cut-glass-base-black-and-gold-stem-black-and-gold' AND (json_extract(facts_known, '$.photo') IS NOT 'own' OR json_type(facts_known, '$.photo_label') IS NOT NULL OR json_type(facts_known, '$.photo_full') IS NOT NULL);
UPDATE products SET facts_known = json_remove(json_set(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.photo', 'own'), '$.photo_label', '$.photo_full'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-140079' AND supplier_id = 'shop-hookahs' AND img = 'hookah/smokah-hookah-frosted-print-base' AND (json_extract(facts_known, '$.photo') IS NOT 'own' OR json_type(facts_known, '$.photo_label') IS NOT NULL OR json_type(facts_known, '$.photo_full') IS NOT NULL);
