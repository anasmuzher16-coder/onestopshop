-- photo-ok-n21-2026-12-06.sql: Photo wave N21: 7 priced items (Recuts, studio mirrors, completed set) on the Gemini edit method
-- Kalemat from the exact product's sharp listing photo (shop photo 225 px); Al Faris and Starbuzz recut from whole shop photos; container set's cut-off medium completed by Gemini from its own half (owner ruling); 3 mirror trays get a plain studio reflection in place of the photographer and shelves (owner ruling), gold tint kept. Blind design-reviewer + breaker with mirror and sticker canaries (revSZ, revTA, revTB, revTD): all canaries caught, all 7 pass both
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 7 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n21-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n21-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n21-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n21-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160092','cologne/aura-fragrances-kalemat-100-ml-0092'),
('OSS-160113','cologne/my-perfumes-al-faris-concentrated-perfume-oil-12-ml-0113'),
('OSS-140091','hookah/hookah-egg-shaped-base-on-tripod-legs-black'),
('OSS-160008','home/double-deck-heat-preservation-set-3-pieces-0008'),
('OSS-160023','home/mirror-tray-crushed-crystal-border-0023'),
('OSS-160034','home/mirror-tray-crystal-rim-0034'),
('OSS-160014','home/oval-mirror-tray-crystal-rim-0014')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n21-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160092','cologne/aura-fragrances-kalemat-100-ml-0092'),
('OSS-160113','cologne/my-perfumes-al-faris-concentrated-perfume-oil-12-ml-0113'),
('OSS-140091','hookah/hookah-egg-shaped-base-on-tripod-legs-black'),
('OSS-160008','home/double-deck-heat-preservation-set-3-pieces-0008'),
('OSS-160023','home/mirror-tray-crushed-crystal-border-0023'),
('OSS-160034','home/mirror-tray-crystal-rim-0034'),
('OSS-160014','home/oval-mirror-tray-crystal-rim-0014'));
