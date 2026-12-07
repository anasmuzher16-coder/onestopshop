-- photo-ok-n11-2026-12-06.sql: Photo wave N11: 18 priced items (colognes, home goods, wall art, mirrors, glass cups) on the Gemini edit method
-- Own 1:1 check, then atelier:design-reviewer and breaker blind on light and dark tiles with two planted defects per sheet; both caught every plant
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 18 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n11-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n11-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n11-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n11-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160189','cologne/arabiyat-zuhur-lak-concentrated-perfume-oil-12-ml-0189'),
('OSS-160197','cologne/lattafa-maahir-0197'),
('OSS-160114','cologne/le-falcon-bonita-la-rose-90-ml-0114'),
('OSS-160212','cologne/arabiyat-by-my-perfumes-silky-musk-concentrated-perfume-oil-12-ml-0212'),
('OSS-160138','cologne/aura-fragrances-why-you-eau-de-parfum-0138'),
('OSS-170011','home5/disc-cluster-wall-mirror-0011'),
('OSS-170002','home5/petal-wall-mirror-with-crystal-accents-0002'),
('OSS-170070','home5/love-and-cross-framed-wall-art-32-x-20-in-0070'),
('OSS-170066','home5/the-last-supper-relief-wall-art-arched-backdrop-mirror-border-0066'),
('OSS-170064','home5/the-last-supper-relief-wall-art-shell-crest-mirror-border-0064'),
('OSS-170022','home5/blinkmax-alba-cups-ktzb88-2-6-pieces-0022'),
('OSS-170060','home5/ornate-full-length-mirror-shell-crest-27-x-65-in-0060'),
('OSS-170030','home5/sahak-glass-tea-cups-sk216-260-ml-6-pieces-0030'),
('OSS-170023','home5/jx-cx-glass-cups-70-ml-6-pieces-jxzbh25002-0023'),
('OSS-170026','home5/blinkmax-hot-drink-glasses-6-pieces-0026'),
('OSS-170021','home5/pougine-arthur-cups-small-bjb503a-6-pieces-0021'),
('OSS-170029','home5/blinkmax-glass-tumblers-kty5012-6-pieces-0029'),
('OSS-170028','home5/lang-xu-glass-mugs-lxzb50-300-ml-6-pieces-0028')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n11-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160189','cologne/arabiyat-zuhur-lak-concentrated-perfume-oil-12-ml-0189'),
('OSS-160197','cologne/lattafa-maahir-0197'),
('OSS-160114','cologne/le-falcon-bonita-la-rose-90-ml-0114'),
('OSS-160212','cologne/arabiyat-by-my-perfumes-silky-musk-concentrated-perfume-oil-12-ml-0212'),
('OSS-160138','cologne/aura-fragrances-why-you-eau-de-parfum-0138'),
('OSS-170011','home5/disc-cluster-wall-mirror-0011'),
('OSS-170002','home5/petal-wall-mirror-with-crystal-accents-0002'),
('OSS-170070','home5/love-and-cross-framed-wall-art-32-x-20-in-0070'),
('OSS-170066','home5/the-last-supper-relief-wall-art-arched-backdrop-mirror-border-0066'),
('OSS-170064','home5/the-last-supper-relief-wall-art-shell-crest-mirror-border-0064'),
('OSS-170022','home5/blinkmax-alba-cups-ktzb88-2-6-pieces-0022'),
('OSS-170060','home5/ornate-full-length-mirror-shell-crest-27-x-65-in-0060'),
('OSS-170030','home5/sahak-glass-tea-cups-sk216-260-ml-6-pieces-0030'),
('OSS-170023','home5/jx-cx-glass-cups-70-ml-6-pieces-jxzbh25002-0023'),
('OSS-170026','home5/blinkmax-hot-drink-glasses-6-pieces-0026'),
('OSS-170021','home5/pougine-arthur-cups-small-bjb503a-6-pieces-0021'),
('OSS-170029','home5/blinkmax-glass-tumblers-kty5012-6-pieces-0029'),
('OSS-170028','home5/lang-xu-glass-mugs-lxzb50-300-ml-6-pieces-0028'));
