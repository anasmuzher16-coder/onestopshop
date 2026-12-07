-- photo-ok-n18-2026-12-06.sql: Photo wave N18: 6 priced items (kettle, bakeware, bowl set box, Al Faris oil, two glass mug sets) on the Gemini edit method
-- Own 1:1 check, then blind design-reviewer + breaker with mirror and sticker canaries (revSQ revSR revSS revST revSU revSV): every item passed both, every canary caught
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 6 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n18-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n18-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n18-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n18-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160052','home/kettle-with-infuser-patterned-band-0052'),
('OSS-160075','home/yi-dian-fang-bakeware-3-pieces-0075'),
('OSS-160085','home/glasstar-12-pcs-bowls-and-dishes-set-0085'),
('OSS-160113','cologne/my-perfumes-al-faris-concentrated-perfume-oil-12-ml-0113'),
('OSS-170034','home5/deli-glass-mugs-tz2829-290-ml-6-per-set-0034'),
('OSS-170033','home5/g-horse-glass-mugs-bmzb46-6-pieces-0033')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n18-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160052','home/kettle-with-infuser-patterned-band-0052'),
('OSS-160075','home/yi-dian-fang-bakeware-3-pieces-0075'),
('OSS-160085','home/glasstar-12-pcs-bowls-and-dishes-set-0085'),
('OSS-160113','cologne/my-perfumes-al-faris-concentrated-perfume-oil-12-ml-0113'),
('OSS-170034','home5/deli-glass-mugs-tz2829-290-ml-6-per-set-0034'),
('OSS-170033','home5/g-horse-glass-mugs-bmzb46-6-pieces-0033'));
