-- cobra-sort-2026-11-30.sql: run once on the live database (2026-11-30, prices being entered through the item panel today). Safe twice.
-- 1. The owner's cobra hookah (2026-11-30): "Hookah, cobra stand with skull base", OSS-140212, Price TBD, on view, not counted,
--    flagged for the shop to confirm (the owner is not sure the shop has it; Jamal checks today): facts needs_confirm with its
--    reason in confirm_why (back office only). The row is the shop-hookahs master's own (catalog.py seed --supplier shop-hookahs).
-- 2. Sort ties from allnow-2026-11-29.sql: five new rows shared a sort value with an older row (OSS-140149/140155 with
--    140146/140147 in Hookahs, OSS-140159/160/161 with 140173/174/175, as read on the live database 2026-11-30; the repo's
--    test seed has other values for the neighbours, so no UPDATE there finds its old value except these five). Each gets
--    5901-5905: nothing in the live database or the test seed sits above 5811, so they can never tie. Guarded on the old value.
INSERT OR IGNORE INTO products (sku, name, category_id, price_cents, weight_g, box_id, glass, ship_class, note, stock, low_stock_at, active, sort, availability, listed, supplier_id, supplier_ref, supplier_price_cents, family, variant_label, swatch_hex, img, img_lw, height_cm, facts_known) VALUES ('OSS-140212', 'Hookah, cobra stand with skull base', 'hookahs', 0, 1, 'T', 1, 'standard', '', 0, 1, 0, 5811, 'in_store_uncounted', 1, 'shop-hookahs', 'Hookah, cobra stand with skull base (the owner''s picture)', NULL, 'hookah-hookah-cobra-stand-with-skull-base', 'Bronze and clear', '#8a7550', 'hookah/hookah-cobra-stand-with-skull-base-bronze-and-clear', NULL, NULL, '{"colour_confirmed": true, "confirm_why": "confirm in shop: the owner is not sure the shop has it (from the owner''s picture, not a shop photo); named by what the photo shows (no brand or model readable on the piece): give it its real name", "needs_confirm": true, "photo": "own", "stamp": "shelf", "weight_g": null}');
-- the earlier files' sweeps drop any shop-hookahs row they do not list; on a database that already had this row (the test seed) it comes back
-- on view, unless it was retired on purpose (switched off and unlisted), as batch3 and allnow do
UPDATE products SET availability = 'in_store_uncounted' WHERE sku = 'OSS-140212' AND supplier_id = 'shop-hookahs' AND availability = 'dropped' AND (active <> 0 OR listed <> 0);
UPDATE products SET sort = 5901 WHERE sku = 'OSS-140149' AND sort = 5745;
UPDATE products SET sort = 5902 WHERE sku = 'OSS-140155' AND sort = 5746;
UPDATE products SET sort = 5903 WHERE sku = 'OSS-140159' AND sort = 5756;
UPDATE products SET sort = 5904 WHERE sku = 'OSS-140160' AND sort = 5757;
UPDATE products SET sort = 5905 WHERE sku = 'OSS-140161' AND sort = 5758;
