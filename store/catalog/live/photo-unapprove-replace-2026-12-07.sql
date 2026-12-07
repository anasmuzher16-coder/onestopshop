-- photo-unapprove-replace-2026-12-07.sql: four items showed on theonestopshop.ca labelled "Photo to be replaced" (a stand-in photo).
-- Owner, 2026-12-07: take them off for now. An approval means a reviewed photo of this exact item: these come off until each has its own.
-- OSS-9117 (Sultana charcoal 100 pcs), OSS-9507 (Zanobia charcoal roll), OSS-9311 (Richman foil 30 sheets), OSS-140070 (clear base hookah).
-- Writes photo_ok and photo_ok_at only; never price, stock or name. Guarded on the replace mark and photo_ok = 1: safe to run twice.
-- Expected: 8 changes (4 audit rows, 4 products), then 0.
-- Rollback: UPDATE products SET photo_ok = 1, photo_ok_at = (SELECT json_extract(before, '$.photo_ok_at') FROM audit_log a
--   WHERE a.action = 'photo_ok.replace-off' AND a.target = products.sku ORDER BY a.id DESC LIMIT 1)
--   WHERE sku IN (SELECT target FROM audit_log WHERE action = 'photo_ok.replace-off');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'owner-ruling', 'photo_ok.replace-off', sku, json_object('photo_ok', photo_ok, 'photo_ok_at', photo_ok_at), '{"photo_ok":0}' FROM products
WHERE photo_ok = 1 AND (json_extract(facts_known, '$.photo_label') = 'replace' OR json_extract(details, '$.photo') = 'replace')
  AND sku IN ('OSS-9117','OSS-9507','OSS-9311','OSS-140070');
UPDATE products SET photo_ok = 0, photo_ok_at = NULL
WHERE photo_ok = 1 AND (json_extract(facts_known, '$.photo_label') = 'replace' OR json_extract(details, '$.photo') = 'replace')
  AND sku IN ('OSS-9117','OSS-9507','OSS-9311','OSS-140070');
