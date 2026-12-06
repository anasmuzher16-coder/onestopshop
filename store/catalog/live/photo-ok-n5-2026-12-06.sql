-- photo-ok-n5-2026-12-06.sql: Photo wave N5: 8 priced items (8 colognes) on the Gemini edit method
-- Reviewed: own 1:1 pass, then atelier design-reviewer and breaker on blind sheets (11 codes, canaries 160113 and 160177 failed by both; 160228 held for framing); only rows passed by both
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 8 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n5-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n5-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n5-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n5-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160151','cologne/maison-alhambra-optus-v-eau-de-parfum-0151'),
('OSS-160089','cologne/bint-hooran-eau-de-parfum-0089'),
('OSS-160159','cologne/xerjoff-opera-eau-de-parfum-50-ml-0159'),
('OSS-160168','cologne/lattafa-bade-e-al-oud-sublime-0168'),
('OSS-160128','cologne/french-avenue-vulcan-baie-0128'),
('OSS-160217','cologne/french-avenue-vulcan-feu-0217'),
('OSS-160121','cologne/fariis-the-warrior-eau-de-parfum-100-ml-0121'),
('OSS-160265','cologne/lattafa-maahir-black-edition-0265')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n5-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160151','cologne/maison-alhambra-optus-v-eau-de-parfum-0151'),
('OSS-160089','cologne/bint-hooran-eau-de-parfum-0089'),
('OSS-160159','cologne/xerjoff-opera-eau-de-parfum-50-ml-0159'),
('OSS-160168','cologne/lattafa-bade-e-al-oud-sublime-0168'),
('OSS-160128','cologne/french-avenue-vulcan-baie-0128'),
('OSS-160217','cologne/french-avenue-vulcan-feu-0217'),
('OSS-160121','cologne/fariis-the-warrior-eau-de-parfum-100-ml-0121'),
('OSS-160265','cologne/lattafa-maahir-black-edition-0265'));
