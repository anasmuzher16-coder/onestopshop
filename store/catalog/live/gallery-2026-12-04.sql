-- Gallery wave 1 (2026-12-04): extra shop angles (inside, top, lid off, back) as gallery photos on 11 items that are
-- live on theonestopshop.ca. Owner, 2026-12-04, about OSS-170079: "we took multiple photos of it open and what not, we need those
-- photos because without it it's hard to tell what the product is".
-- Each gallery photo is the shop's own photo through the house method (Gemini edit B: background only, product kept; cut with
-- oss-work/gallery/gemcut.py), framed like the main photos (720x900 transparent, -m 540, -s 360; no -l). Every one was compared
-- side by side with the shop photo and passed an atelier design review on anonymised before/after sheets (oss-work/gallery/rev).
-- OSS-170079 is NOT here: its eight shots are three different boxes (owner 2026-12-04); its gallery waits on the owner's answer.
-- Writes img_more only: never price, stock, name, img or photo_ok. Guarded on sku, the main photo it was framed against (img),
-- img_more still empty, no photo uploaded in the back office (photo_ver), and never on the rows the team could not find
-- (price_cents 999900 or name REMOVE). Safe to run twice: the second run changes nothing.
-- Needs store/public/img/pc/** (the -g2.. files) and store/src/img-versions.json deployed with the same commit.
-- Plus OSS-170082 (the new lattice box from batch5c-2026-12-04.sql; off sale, preview only): its second photo. Run after batch5c.
-- Expected: 12 rows the first run (11 live items + OSS-170082), 0 after.
-- Check: SELECT sku, img_more FROM products WHERE img_more LIKE '%-g2%';
-- Rollback (only to undo this file):
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-170082' AND img_more = '[{"img":"home5/filigree-box-with-star-lattice-sides-lined-0082-g2"}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-130068' AND img_more = '[{"img":"bowl/small-glazed-funnel-bowl-yellow-g2"}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-130069' AND img_more = '[{"img":"bowl/small-glazed-funnel-bowl-brown-g2"}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-130070' AND img_more = '[{"img":"bowl/glazed-phunnel-bowl-tall-stem-yellow-g2"}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-130071' AND img_more = '[{"img":"bowl/glazed-bowl-stacked-bulb-stem-dark-green-g2"}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-130077' AND img_more = '[{"img":"bowl/two-tone-glazed-bowl-ringed-stem-dark-green-and-cream-g2"}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-130078' AND img_more = '[{"img":"bowl/clay-funnel-bowl-wide-rim-terracotta-g2"}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-130086' AND img_more = '[{"img":"bowl/small-glazed-funnel-bowl-dark-green-g2"}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-130091' AND img_more = '[{"img":"bowl/glazed-bowl-ringed-stem-cream-g2"}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-160066' AND img_more = '[{"img":"home/diamond-pattern-kettle-curved-handle-0066-g2"}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-170075' AND img_more = '[{"img":"home5/side-table-marble-look-top-cylinder-base-0075-g2"}]';
--   UPDATE products SET img_more = NULL WHERE sku = 'OSS-170078' AND img_more = '[{"img":"home5/decorative-plate-with-arabic-calligraphy-0078-g2"}]';
-- OSS-130068: IMG_0780: inside from above (holes)
UPDATE products SET img_more = '[{"img":"bowl/small-glazed-funnel-bowl-yellow-g2"}]' WHERE sku = 'OSS-130068' AND img = 'bowl/small-glazed-funnel-bowl-yellow' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
-- OSS-130069: IMG_0782: inside from above (holes)
UPDATE products SET img_more = '[{"img":"bowl/small-glazed-funnel-bowl-brown-g2"}]' WHERE sku = 'OSS-130069' AND img = 'bowl/small-glazed-funnel-bowl-brown' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
-- OSS-130070: IMG_0783: inside from above (centre hole)
UPDATE products SET img_more = '[{"img":"bowl/glazed-phunnel-bowl-tall-stem-yellow-g2"}]' WHERE sku = 'OSS-130070' AND img = 'bowl/glazed-phunnel-bowl-tall-stem-yellow' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
-- OSS-130071: IMG_0785: inside from above (centre hole)
UPDATE products SET img_more = '[{"img":"bowl/glazed-bowl-stacked-bulb-stem-dark-green-g2"}]' WHERE sku = 'OSS-130071' AND img = 'bowl/glazed-bowl-stacked-bulb-stem-dark-green' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
-- OSS-130077: IMG_0793: inside from above (unglazed inside; holes)
UPDATE products SET img_more = '[{"img":"bowl/two-tone-glazed-bowl-ringed-stem-dark-green-and-cream-g2"}]' WHERE sku = 'OSS-130077' AND img = 'bowl/two-tone-glazed-bowl-ringed-stem-dark-green-and-cream' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
-- OSS-130078: IMG_0795: inside from above (holes)
UPDATE products SET img_more = '[{"img":"bowl/clay-funnel-bowl-wide-rim-terracotta-g2"}]' WHERE sku = 'OSS-130078' AND img = 'bowl/clay-funnel-bowl-wide-rim-terracotta' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
-- OSS-130086: IMG_0808: inside from above (holes)
UPDATE products SET img_more = '[{"img":"bowl/small-glazed-funnel-bowl-dark-green-g2"}]' WHERE sku = 'OSS-130086' AND img = 'bowl/small-glazed-funnel-bowl-dark-green' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
-- OSS-130091: IMG_0816: inside from above (holes; shelf tag removed)
UPDATE products SET img_more = '[{"img":"bowl/glazed-bowl-ringed-stem-cream-g2"}]' WHERE sku = 'OSS-130091' AND img = 'bowl/glazed-bowl-ringed-stem-cream' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
-- OSS-160066: IMG_4267: lid off beside the kettle
UPDATE products SET img_more = '[{"img":"home/diamond-pattern-kettle-curved-handle-0066-g2"}]' WHERE sku = 'OSS-160066' AND img = 'home/diamond-pattern-kettle-curved-handle-0066' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
-- OSS-170075: IMG_4834: three-quarter view from above (marble top)
UPDATE products SET img_more = '[{"img":"home5/side-table-marble-look-top-cylinder-base-0075-g2"}]' WHERE sku = 'OSS-170075' AND img = 'home5/side-table-marble-look-top-cylinder-base-0075' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
-- OSS-170078: IMG_4845: back of the plate with its hanger
UPDATE products SET img_more = '[{"img":"home5/decorative-plate-with-arabic-calligraphy-0078-g2"}]' WHERE sku = 'OSS-170078' AND img = 'home5/decorative-plate-with-arabic-calligraphy-0078' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
-- OSS-170082 (new, Price TBD, off, photo not approved; preview only): IMG_4852, the box from above with the lid open
UPDATE products SET img_more = '[{"img":"home5/filigree-box-with-star-lattice-sides-lined-0082-g2"}]' WHERE sku = 'OSS-170082' AND img = 'home5/filigree-box-with-star-lattice-sides-lined-0082' AND img_more IS NULL AND (photo_ver IS NULL OR photo_ver = 0) AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE';
