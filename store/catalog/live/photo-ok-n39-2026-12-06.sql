-- photo-ok-n39-2026-12-06.sql: Photo wave N39: 19 priced items (19 colognes from the shop's link images) on the Gemini edit method
-- Gemini sticker/seal/watermark removal, straight-edge recuts; both blind reviewers passed every item with canaries caught
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 19 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n39-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n39-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n39-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n39-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160120','cologne/lattafa-ana-abiyedh-eau-de-parfum-0120'),
('OSS-160161','cologne/dirham-eau-de-parfum-100-ml-0161'),
('OSS-160183','cologne/lg-maryam-eau-de-parfum-100-ml-0183'),
('OSS-160187','cologne/al-dirgham-limited-edition-eau-de-parfum-100-ml-0187'),
('OSS-160203','cologne/summit-perfumes-sabaya-eau-de-parfum-100-ml-0203'),
('OSS-160226','cologne/jacques-bogart-furyo-eau-de-toilette-100-ml-0226'),
('OSS-160230','cologne/armaf-club-de-nuit-woman-eau-de-parfum-105-ml-0230'),
('OSS-160202','cologne/alhambra-avant-eau-de-parfum-100-ml-0202'),
('OSS-160220','cologne/mpf-snowberry-for-her-eau-de-parfum-100-ml-0220'),
('OSS-160225','cologne/muse-the-score-eau-de-parfum-100-ml-0225'),
('OSS-160178','cologne/lattafa-liam-eau-de-parfum-100-ml-0178'),
('OSS-160236','cologne/lattafa-yara-tous-100-ml-0236'),
('OSS-160239','cologne/hareer-dream-eau-de-parfum-100-ml-0239'),
('OSS-160252','cologne/berries-weekend-pink-edition-eau-de-parfum-100-ml-0252'),
('OSS-160264','cologne/lattafa-sutoor-eau-de-parfum-0264'),
('OSS-160270','cologne/raghba-eau-de-parfum-100-ml-0270'),
('OSS-160208','cologne/lattafa-rouat-al-musk-eau-de-parfum-100-ml-0208'),
('OSS-160287','cologne/saheb-intense-eau-de-parfum-0287'),
('OSS-160245','cologne/ghala-zayed-100-ml-0245')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n39-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160120','cologne/lattafa-ana-abiyedh-eau-de-parfum-0120'),
('OSS-160161','cologne/dirham-eau-de-parfum-100-ml-0161'),
('OSS-160183','cologne/lg-maryam-eau-de-parfum-100-ml-0183'),
('OSS-160187','cologne/al-dirgham-limited-edition-eau-de-parfum-100-ml-0187'),
('OSS-160203','cologne/summit-perfumes-sabaya-eau-de-parfum-100-ml-0203'),
('OSS-160226','cologne/jacques-bogart-furyo-eau-de-toilette-100-ml-0226'),
('OSS-160230','cologne/armaf-club-de-nuit-woman-eau-de-parfum-105-ml-0230'),
('OSS-160202','cologne/alhambra-avant-eau-de-parfum-100-ml-0202'),
('OSS-160220','cologne/mpf-snowberry-for-her-eau-de-parfum-100-ml-0220'),
('OSS-160225','cologne/muse-the-score-eau-de-parfum-100-ml-0225'),
('OSS-160178','cologne/lattafa-liam-eau-de-parfum-100-ml-0178'),
('OSS-160236','cologne/lattafa-yara-tous-100-ml-0236'),
('OSS-160239','cologne/hareer-dream-eau-de-parfum-100-ml-0239'),
('OSS-160252','cologne/berries-weekend-pink-edition-eau-de-parfum-100-ml-0252'),
('OSS-160264','cologne/lattafa-sutoor-eau-de-parfum-0264'),
('OSS-160270','cologne/raghba-eau-de-parfum-100-ml-0270'),
('OSS-160208','cologne/lattafa-rouat-al-musk-eau-de-parfum-100-ml-0208'),
('OSS-160287','cologne/saheb-intense-eau-de-parfum-0287'),
('OSS-160245','cologne/ghala-zayed-100-ml-0245'));
