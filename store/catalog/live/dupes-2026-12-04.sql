-- dupes-2026-12-04.sql: three duplicate listings retired, each merged into the listing it duplicates (owner, 2026-12-03: "On the
-- preview we have many duplicates, whether that be the same hookah multiple times or different angles of the same product being
-- treated as different products"). Every pair was found by image hashes, feature matching, name and source-photo signals, then
-- looked at side by side and challenged by an adversarial pass (C:\dev\oss-work\dupes\CLUSTERS.csv). All three retired rows are
-- from "One stop batch 4", unpriced, stock 0, and the shop had already renamed each one "REMOVE" on the preview:
--   OSS-160065 (faceted gold kettle, other side; known pair) -> OSS-160060 Faceted Kettle with Infuser, ball knob
--              (its old note said "may be a smaller size of OSS-160060": the cut-outs cannot show size; the shop's REMOVE settles it)
--   OSS-160062 (hammered gold teapot with its lid off; known pair) -> OSS-160061 Hammered Teapot, ribbed base, bail handle
--   OSS-160083 (the cake stand's bubble bowl seen from above, its centre bolt showing) -> OSS-160082 Glass Cake Stand, bubble pattern
-- OSS-160022 (a single tray beside the OSS-160021 set) is NOT merged: whether it is part of the set or sold alone goes to the owner.
-- A retired row is never deleted: active = 0, listed = 0 (catalogue re-seeds never write listed, so they cannot bring it back on
-- view), availability 'dropped', and one change-log line 'product.merged' naming the keeper. src/worker.js retiredTo() sends the old
-- /p/<sku> address to the keeper's page (a 302: only while the keeper is in that store's catalogue; theonestopshop.ca only shows
-- priced, photo-approved items, so there an unpriced keeper leaves a plain 404).
-- No extra photo is attached to any keeper: the retired photos have not been through photo review (one shows the lid off), so
-- they wait in C:\dev\oss-work\dupes\GALLERY-LATER.csv.
-- Never touches price_cents or stock. Guarded on sku, img, price 0, stock 0 and not yet merged (retired rows) and on sku and img
-- (keepers): safe to run twice. Expected: 3 log lines and 3 retired rows the first run, 0 after.
-- Check: SELECT sku, active, listed, availability FROM products WHERE sku IN ('OSS-160065','OSS-160062','OSS-160083');
--        SELECT target, json_extract(after, '$.merged_into') FROM audit_log WHERE action = 'product.merged';
-- Rollback (name: dupes-2026-12-04-rollback): each retired row goes back to the active, listed and availability its change-log
-- line recorded before the merge, then the log lines are marked undone (which also stops the redirect):
--   UPDATE products SET
--     active = (SELECT json_extract(a.before, '$.active') FROM audit_log a WHERE a.target = products.sku AND a.action = 'product.merged' ORDER BY a.id DESC LIMIT 1),
--     listed = (SELECT json_extract(a.before, '$.listed') FROM audit_log a WHERE a.target = products.sku AND a.action = 'product.merged' ORDER BY a.id DESC LIMIT 1),
--     availability = (SELECT json_extract(a.before, '$.availability') FROM audit_log a WHERE a.target = products.sku AND a.action = 'product.merged' ORDER BY a.id DESC LIMIT 1),
--     updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
--     WHERE sku IN ('OSS-160065','OSS-160062','OSS-160083') AND active = 0 AND listed = 0
--       AND EXISTS (SELECT 1 FROM audit_log a WHERE a.target = products.sku AND a.action = 'product.merged');
--   INSERT INTO audit_log (actor, action, target, before, after) SELECT 'dupes-merge', 'product.merged.rollback', target, after, before
--     FROM audit_log WHERE action = 'product.merged' AND actor = 'dupes-merge';
--   UPDATE audit_log SET action = 'product.merged.undone' WHERE action = 'product.merged' AND actor = 'dupes-merge';
WITH m(sku, img, keeper, keeper_img, why) AS (VALUES
  ('OSS-160065', 'home/faceted-kettle-with-infuser-small-0065', 'OSS-160060', 'home/faceted-kettle-with-infuser-ball-knob-0060', 'the same faceted gold kettle from the other side in the photos; the shop renamed it REMOVE'),
  ('OSS-160062', 'home/hammered-teapot-ribbed-base-chained-lid-0062', 'OSS-160061', 'home/hammered-teapot-ribbed-base-bail-handle-0061', 'the same hammered teapot with its lid off; the shop renamed it REMOVE'),
  ('OSS-160083', 'home/bubble-glass-bowl-0083', 'OSS-160082', 'home/glass-cake-stand-bubble-pattern-0082', 'the cake stand''s bubble bowl seen from above; the shop renamed it REMOVE'))
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'dupes-merge', 'product.merged', p.sku,
       json_object('active', p.active, 'listed', p.listed, 'availability', p.availability),
       json_object('merged_into', m.keeper, 'active', 0, 'listed', 0, 'availability', 'dropped', 'why', m.why, 'file', 'dupes-2026-12-04')
FROM m JOIN products p ON p.sku = m.sku AND p.img = m.img
WHERE p.price_cents = 0 AND p.stock = 0 AND p.availability != 'dropped'
  AND EXISTS (SELECT 1 FROM products k WHERE k.sku = m.keeper AND k.img = m.keeper_img AND (k.active = 1 OR (k.listed = 1 AND k.availability != 'dropped')))
  AND NOT EXISTS (SELECT 1 FROM audit_log a WHERE a.target = p.sku AND a.action = 'product.merged');
UPDATE products SET active = 0, listed = 0, availability = 'dropped', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
WHERE (sku, img) IN (VALUES
  ('OSS-160065', 'home/faceted-kettle-with-infuser-small-0065'),
  ('OSS-160062', 'home/hammered-teapot-ribbed-base-chained-lid-0062'),
  ('OSS-160083', 'home/bubble-glass-bowl-0083'))
  AND price_cents = 0 AND stock = 0 AND NOT (active = 0 AND listed = 0 AND availability = 'dropped')
  AND EXISTS (SELECT 1 FROM audit_log a WHERE a.target = products.sku AND a.action = 'product.merged');
