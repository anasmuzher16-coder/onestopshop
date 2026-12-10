-- photo-ok-n29-2026-12-06.sql: Photo wave N29: 18 priced items (16 hookahs and cups, a teapot box, a serving tray set, a relief wall art) on the Gemini edit method
-- Gemini edit + cut, own 1:1 check, blind review by atelier design-reviewer and breaker, both passing, canaries caught every round (h56/h57/h58 rev1)
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img, photo_ok = 0, active = 1 and listed = 1 (never revives a switched-off demo sample): safe to run twice; a row whose photo changed since is left alone.
-- Expected: 18 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n29-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n29-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n29-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n29-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-100198','ace/ace-247-cutie-teal'),
('OSS-140094','hookah/amy-deluxe-hookah-gunmetal-stem-black-and-green'),
('OSS-140095','hookah/amy-deluxe-hookah-gunmetal-stem-black-and-gold'),
('OSS-140096','hookah/hookah-cobalt-tiered-base-chrome-stem-cobalt-blue'),
('OSS-140128','hookah/alpha-hookah-cube-base-clear-black-and-steel'),
('OSS-140159','hookah/cup-hookah-base-pink'),
('OSS-140160','hookah/cup-hookah-base-light-blue'),
('OSS-140162','hookah/tumbler-hookah-base-turquoise'),
('OSS-140163','hookah/tumbler-hookah-base-black'),
('OSS-140164','hookah/tumbler-hookah-base-red'),
('OSS-140166','hookah/tumbler-hookah-base-clear'),
('OSS-140167','hookah/tumbler-hookah-base-grey'),
('OSS-140169','hookah/lais-disposable-hookah-red'),
('OSS-140170','hookah/hookah-disposable-bottle-base-yellow'),
('OSS-140172','hookah/hookah-all-steel-traditional-steel'),
('OSS-160025','home/oval-serving-tray-shell-handles-etched-centre-0025'),
('OSS-160056','home/coffee-teapot-ng-14-1-4-l-0056'),
('OSS-170062','home5/the-last-supper-relief-wall-art-framed-25-x-14-5-in-0062')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n29-2026-12-06'
WHERE photo_ok = 0 AND active = 1 AND listed = 1 AND price_cents <> 999900 AND COALESCE(photo_ver, 0) = 0 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-100198','ace/ace-247-cutie-teal'),
('OSS-140094','hookah/amy-deluxe-hookah-gunmetal-stem-black-and-green'),
('OSS-140095','hookah/amy-deluxe-hookah-gunmetal-stem-black-and-gold'),
('OSS-140096','hookah/hookah-cobalt-tiered-base-chrome-stem-cobalt-blue'),
('OSS-140128','hookah/alpha-hookah-cube-base-clear-black-and-steel'),
('OSS-140159','hookah/cup-hookah-base-pink'),
('OSS-140160','hookah/cup-hookah-base-light-blue'),
('OSS-140162','hookah/tumbler-hookah-base-turquoise'),
('OSS-140163','hookah/tumbler-hookah-base-black'),
('OSS-140164','hookah/tumbler-hookah-base-red'),
('OSS-140166','hookah/tumbler-hookah-base-clear'),
('OSS-140167','hookah/tumbler-hookah-base-grey'),
('OSS-140169','hookah/lais-disposable-hookah-red'),
('OSS-140170','hookah/hookah-disposable-bottle-base-yellow'),
('OSS-140172','hookah/hookah-all-steel-traditional-steel'),
('OSS-160025','home/oval-serving-tray-shell-handles-etched-centre-0025'),
('OSS-160056','home/coffee-teapot-ng-14-1-4-l-0056'),
('OSS-170062','home5/the-last-supper-relief-wall-art-framed-25-x-14-5-in-0062'));
