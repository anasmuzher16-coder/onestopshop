-- photo-ok-n15-2026-12-06.sql: Photo wave N15: 6 priced items (Dream Girl, Regent hookahs, Maxx, Khalil Mamoon, glass base) on the Gemini edit method
-- catalogue photos cut from white with a new clear-glass method; both blind reviewers passed each, both planted fakes caught every round
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 6 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n15-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n15-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n15-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n15-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160118','cologne/dream-girl-eau-de-parfum-100-ml-0118'),
('OSS-1017','hookah40'),
('OSS-1018','hookah41'),
('OSS-2002','base01'),
('OSS-1032','hookah78'),
('OSS-1020','hookah46')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n15-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160118','cologne/dream-girl-eau-de-parfum-100-ml-0118'),
('OSS-1017','hookah40'),
('OSS-1018','hookah41'),
('OSS-2002','base01'),
('OSS-1032','hookah78'),
('OSS-1020','hookah46'));
