-- photo-ok-n2-2026-12-06.sql: Photo wave N2: 36 priced items (32 hookah bowls, 4 colognes) on the Gemini edit method
-- Reviewed: own 1:1 pass, then atelier design-reviewer and breaker on blind sheets (40 codes, canaries 180015 and 130093 failed by both); only rows passed by both
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 36 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n2-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n2-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n2-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n2-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-130083','bowl/matte-black-bowl-banded-foot-black'),
('OSS-130085','bowl/glazed-bowl-stacked-stem-light-green'),
('OSS-130088','bowl/clay-bowl-dimpled-egg-shape-light-terracotta'),
('OSS-130089','bowl/clay-bowl-flared-rim-natural-clay'),
('OSS-130092','bowl/glazed-bowl-cream-rim-black'),
('OSS-130094','bowl/matte-black-bowl-glossy-inside-black'),
('OSS-130095','bowl/clay-bowl-patterned-stem-terracotta'),
('OSS-130097','bowl/glazed-phunnel-bowl-stepped-stem-dark-brown'),
('OSS-130098','bowl/clay-bowl-wide-rim-terracotta'),
('OSS-130099','bowl/mottled-phunnel-bowl-short-stem-yellow-and-brown'),
('OSS-130101','bowl/clay-bowl-moulded-lettering-light-terracotta'),
('OSS-130102','bowl/clay-funnel-bowl-tall-terracotta'),
('OSS-130103','bowl/textured-funnel-bowl-bronze'),
('OSS-130105','bowl/glazed-phunnel-bowl-petal-centre-amber'),
('OSS-130106','bowl/clay-bowl-stamped-foot-terracotta'),
('OSS-130108','bowl/glazed-funnel-bowl-tall-brown'),
('OSS-130109','bowl/speckled-glaze-bowl-yellow'),
('OSS-130110','bowl/two-tone-bowl-ribbed-clay-stem-red'),
('OSS-130111','bowl/speckled-glaze-bowl-blue'),
('OSS-130113','bowl/speckled-glaze-bowl-green'),
('OSS-160170','cologne/le-aura-rouge-eau-de-parfum-50-ml-0170'),
('OSS-160198','cologne/oud-al-youm-eau-de-parfum-100-ml-0198'),
('OSS-160206','cologne/mirada-black-arena-eau-de-parfum-85-ml-0206'),
('OSS-160215','cologne/orientica-oud-saffron-eau-de-parfum-0215'),
('OSS-180002','bowl6/glazed-phunnel-bowl-ribbed-stem-0002'),
('OSS-180007','bowl6/glazed-phunnel-bowl-wrapped-stem-0007'),
('OSS-180016','bowl6/speckled-funnel-bowl-multi-hole-0016'),
('OSS-180017','bowl6/speckled-funnel-bowl-0017'),
('OSS-180018','bowl6/5-star-bowl-0018'),
('OSS-180028','bowl6/glazed-phunnel-bowl-wrapped-stem-0028'),
('OSS-180029','bowl6/speckled-funnel-bowl-0029'),
('OSS-180031','bowl6/speckled-funnel-bowl-0031'),
('OSS-180033','bowl6/glazed-cup-bowl-bulb-stem-0033'),
('OSS-180034','bowl6/glazed-cup-bowl-bulb-stem-0034'),
('OSS-180039','bowl6/speckled-funnel-bowl-0039'),
('OSS-180041','bowl6/faceted-phunnel-bowl-ribbed-stem-0041')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n2-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-130083','bowl/matte-black-bowl-banded-foot-black'),
('OSS-130085','bowl/glazed-bowl-stacked-stem-light-green'),
('OSS-130088','bowl/clay-bowl-dimpled-egg-shape-light-terracotta'),
('OSS-130089','bowl/clay-bowl-flared-rim-natural-clay'),
('OSS-130092','bowl/glazed-bowl-cream-rim-black'),
('OSS-130094','bowl/matte-black-bowl-glossy-inside-black'),
('OSS-130095','bowl/clay-bowl-patterned-stem-terracotta'),
('OSS-130097','bowl/glazed-phunnel-bowl-stepped-stem-dark-brown'),
('OSS-130098','bowl/clay-bowl-wide-rim-terracotta'),
('OSS-130099','bowl/mottled-phunnel-bowl-short-stem-yellow-and-brown'),
('OSS-130101','bowl/clay-bowl-moulded-lettering-light-terracotta'),
('OSS-130102','bowl/clay-funnel-bowl-tall-terracotta'),
('OSS-130103','bowl/textured-funnel-bowl-bronze'),
('OSS-130105','bowl/glazed-phunnel-bowl-petal-centre-amber'),
('OSS-130106','bowl/clay-bowl-stamped-foot-terracotta'),
('OSS-130108','bowl/glazed-funnel-bowl-tall-brown'),
('OSS-130109','bowl/speckled-glaze-bowl-yellow'),
('OSS-130110','bowl/two-tone-bowl-ribbed-clay-stem-red'),
('OSS-130111','bowl/speckled-glaze-bowl-blue'),
('OSS-130113','bowl/speckled-glaze-bowl-green'),
('OSS-160170','cologne/le-aura-rouge-eau-de-parfum-50-ml-0170'),
('OSS-160198','cologne/oud-al-youm-eau-de-parfum-100-ml-0198'),
('OSS-160206','cologne/mirada-black-arena-eau-de-parfum-85-ml-0206'),
('OSS-160215','cologne/orientica-oud-saffron-eau-de-parfum-0215'),
('OSS-180002','bowl6/glazed-phunnel-bowl-ribbed-stem-0002'),
('OSS-180007','bowl6/glazed-phunnel-bowl-wrapped-stem-0007'),
('OSS-180016','bowl6/speckled-funnel-bowl-multi-hole-0016'),
('OSS-180017','bowl6/speckled-funnel-bowl-0017'),
('OSS-180018','bowl6/5-star-bowl-0018'),
('OSS-180028','bowl6/glazed-phunnel-bowl-wrapped-stem-0028'),
('OSS-180029','bowl6/speckled-funnel-bowl-0029'),
('OSS-180031','bowl6/speckled-funnel-bowl-0031'),
('OSS-180033','bowl6/glazed-cup-bowl-bulb-stem-0033'),
('OSS-180034','bowl6/glazed-cup-bowl-bulb-stem-0034'),
('OSS-180039','bowl6/speckled-funnel-bowl-0039'),
('OSS-180041','bowl6/faceted-phunnel-bowl-ribbed-stem-0041'));
