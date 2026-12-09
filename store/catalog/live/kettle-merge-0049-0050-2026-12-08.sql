-- 2026-12-08, the owner's call from a phone screenshot: OSS-160049 (Faceted Tea Kettle with Infuser, wood-look handle, $16.99) and
-- OSS-160050 (Faceted Teapot, wood-look side handle, $21.99) are the same product. OSS-160050 keeps its price and stock and takes
-- 160049's photo and, so the name matches the photo (the shop photo is the truth), its name; OSS-160049 comes off the shop
-- (active 0, listed 0; the row stays, nothing deleted). Guarded on sku + img: safe to run twice.
UPDATE products SET img = 'home/faceted-kettle-with-infuser-wood-look-handle-0049', name = 'Faceted Tea Kettle with Infuser, wood-look handle', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-160050' AND img = 'home/faceted-teapot-wood-look-side-handle-0050';
UPDATE products SET active = 0, listed = 0, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
 WHERE sku = 'OSS-160049' AND img = 'home/faceted-kettle-with-infuser-wood-look-handle-0049' AND (active = 1 OR listed = 1);
INSERT INTO audit_log (actor, action, target, before, after)
 SELECT 'owner (via Claude)', 'catalog.merge', 'OSS-160049 -> OSS-160050', 'two listings', 'one listing' WHERE changes() > 0;
