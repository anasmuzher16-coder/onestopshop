-- photo-ok-g1-2026-12-04.sql: Gemini wave G1: 12 colognes (10 with box security seals removed per owner Q-C-1) on the Gemini edit method (B), photo_ok
-- Reviewed: own pass, atelier design reviewer and breaker on anonymised sheets; canaries 160254 and 160206 (old cuts) failed by both; only rows passed by both reviewers are here.
-- New photo files in store/public/img/pc/cologne (720x900 transparent, -m, -s)
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 12 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'photos-g1 2026-12-04';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'photos-g1 2026-12-04';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'photos-g1 2026-12-04');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'photos-g1 2026-12-04', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160102','cologne/sahari-supreme-malaki-blue-lazuli-eau-de-parfum-100-ml-0102'),
('OSS-160273','cologne/arabiyat-by-my-perfumes-khashab-oud-white-concentrated-perfume-oil-12-ml-0273'),
('OSS-160131','cologne/arabiyat-by-my-perfumes-oud-al-faris-concentrated-perfume-oil-12-ml-0131'),
('OSS-160140','cologne/lattafa-qaed-al-fursan-unlimited-90-ml-0140'),
('OSS-160124','cologne/ard-al-zaafaran-saif-al-batal-eau-de-parfum-3-4-fl-oz-0124'),
('OSS-160263','cologne/arabiyat-khashab-oud-concentrated-perfume-oil-12-ml-0263'),
('OSS-160160','cologne/bouquet-of-euphoria-eau-de-parfum-0160'),
('OSS-160142','cologne/ramz-lattafa-0142'),
('OSS-160158','cologne/malikah-eau-de-parfum-100-ml-0158'),
('OSS-160180','cologne/maison-alhambra-versencia-crystal-eau-de-parfum-100-ml-0180'),
('OSS-160282','cologne/my-perfumes-submerge-eau-de-parfum-100-ml-0282'),
('OSS-160104','cologne/lattafa-ameer-al-oudh-intense-oud-eau-de-parfum-100-ml-0104')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'photos-g1 2026-12-04'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160102','cologne/sahari-supreme-malaki-blue-lazuli-eau-de-parfum-100-ml-0102'),
('OSS-160273','cologne/arabiyat-by-my-perfumes-khashab-oud-white-concentrated-perfume-oil-12-ml-0273'),
('OSS-160131','cologne/arabiyat-by-my-perfumes-oud-al-faris-concentrated-perfume-oil-12-ml-0131'),
('OSS-160140','cologne/lattafa-qaed-al-fursan-unlimited-90-ml-0140'),
('OSS-160124','cologne/ard-al-zaafaran-saif-al-batal-eau-de-parfum-3-4-fl-oz-0124'),
('OSS-160263','cologne/arabiyat-khashab-oud-concentrated-perfume-oil-12-ml-0263'),
('OSS-160160','cologne/bouquet-of-euphoria-eau-de-parfum-0160'),
('OSS-160142','cologne/ramz-lattafa-0142'),
('OSS-160158','cologne/malikah-eau-de-parfum-100-ml-0158'),
('OSS-160180','cologne/maison-alhambra-versencia-crystal-eau-de-parfum-100-ml-0180'),
('OSS-160282','cologne/my-perfumes-submerge-eau-de-parfum-100-ml-0282'),
('OSS-160104','cologne/lattafa-ameer-al-oudh-intense-oud-eau-de-parfum-100-ml-0104'));
