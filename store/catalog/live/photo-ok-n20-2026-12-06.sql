-- photo-ok-n20-2026-12-06.sql: Photo wave N20: 8 priced items (Pameer cutlery sets) on the Gemini edit method
-- One clean Pameer card built from the shop's own photos (sticker patch from another copy of the same card) and placed on each pack; Gemini playbook prompt for table/hands only; cut with shop pixels. Blind design-reviewer + breaker with mirror and sticker canaries (revSY): both canaries caught; 7 pass both, 170054 passed breaker and the design fail was the shop photo's sticker (listing checked clean at full size); every card's barcode and URL checked at full size
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 8 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n20-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n20-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n20-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n20-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-170051','home5/forks-chevron-band-handles-6-pieces-0051'),
('OSS-170052','home5/forks-swoosh-handles-6-pieces-0052'),
('OSS-170053','home5/forks-embossed-handles-6-pieces-0053'),
('OSS-170054','home5/spoons-mesh-band-handles-6-pieces-0054'),
('OSS-170055','home5/spoons-swoosh-handles-6-pieces-0055'),
('OSS-170056','home5/spoons-plated-finish-6-pieces-0056'),
('OSS-170057','home5/forks-plated-finish-6-pieces-0057'),
('OSS-170058','home5/spoons-engraved-handles-6-pieces-0058')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n20-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-170051','home5/forks-chevron-band-handles-6-pieces-0051'),
('OSS-170052','home5/forks-swoosh-handles-6-pieces-0052'),
('OSS-170053','home5/forks-embossed-handles-6-pieces-0053'),
('OSS-170054','home5/spoons-mesh-band-handles-6-pieces-0054'),
('OSS-170055','home5/spoons-swoosh-handles-6-pieces-0055'),
('OSS-170056','home5/spoons-plated-finish-6-pieces-0056'),
('OSS-170057','home5/forks-plated-finish-6-pieces-0057'),
('OSS-170058','home5/spoons-engraved-handles-6-pieces-0058'));
