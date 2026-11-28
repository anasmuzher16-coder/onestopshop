-- Pack photos, round 2 (2026-11-28): two charcoal boxes from pack-photos-2026-11-28.sql get a cleaner photo of the same box.
-- Photo columns only (img); names, prices, stock, facts, img_lw, img_more and details are never touched.
-- OSS-9125 Cleopatra: the glare across CLEOPATRA wiped out the O in IMG_0530. The owner's own second shot, IMG_0531 (Drive
--   file 1QModDoPEx7v7gxCvDPPzm5Kt7cT_jc8H, DRIVE-MANIFEST "second shot of IMG_0530 (Cleopatra)"), has no glare: cut with rembg
--   birefnet-general-lite and framed like the other charcoal boxes (720x900, inside 619x810 from x 50, foot on row 828, centred;
--   -m 540x675, -s 360x450; no -l). Nothing retouched.
-- OSS-9136 Memtaz: IMG_0532, the torn raw-cardboard strip on the lid's top edge taken off. The new top follows the box's own black
--   lid in three straight pieces (left lid, middle flap, right lid, the real steps between them kept); light fibre specks in the
--   lid band, the wall's shadow the cut-out kept at the top-left corner and a crushed chip past the top-right edge removed, each
--   from the box's own pixels round them (LaMa). Print, logo and colours unchanged. Framed as above.
-- Files: store/public/img/pc/oss-9125-r2{,-m,-s}.webp and oss-9136-r2{,-m,-s}.webp (new names, so the first photos stay on
-- disk and this file can be undone). Needs store/public/img/pc/** and store/src/img-versions.json deployed first.
-- Each UPDATE is guarded on the row still showing the round-1 photo with its approved status: run twice, the second run changes
-- nothing. Run after pack-photos-2026-11-28.sql (a database where that file has not run keeps img '' and is not touched).
-- Rollback (unguarded: run only to undo this file; updated_at moves on):
--   UPDATE products SET img = 'oss-9125', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9125' AND img = 'oss-9125-r2';
--   UPDATE products SET img = 'oss-9136', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9136' AND img = 'oss-9136-r2';
UPDATE products SET img = 'oss-9125-r2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')   -- IMG_0531: Cleopatra charcoal box, the glare-free second shot
 WHERE sku = 'OSS-9125' AND img = 'oss-9125' AND json_extract(CASE WHEN json_valid(details) THEN details ELSE '{}' END, '$.photo') = 'approved';
UPDATE products SET img = 'oss-9136-r2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')   -- IMG_0532: Memtaz charcoal box, torn lid edge retouched
 WHERE sku = 'OSS-9136' AND img = 'oss-9136' AND json_extract(CASE WHEN json_valid(details) THEN details ELSE '{}' END, '$.photo') = 'approved';
