-- photo-unapprove-borrowed-2026-12-07.sql: five colours were approved while showing another colour's photo, so theonestopshop.ca
-- labelled them "Similar piece shown" (owner, 2026-12-07: "People aren't going to want to buy it if it says similar piece shown").
-- An approval means a reviewed photo of this exact item: these come off theonestopshop.ca until each has its own photo.
-- OSS-100080, OSS-100083 (Tsar Molotov, colour unknown, blue photo), OSS-100111 (Techno With Base), OSS-100246 (Geometry Hookah),
-- OSS-100262 (Hookah No. 76). The rest of each family stays live. Writes photo_ok and photo_ok_at only; never price, stock or name.
-- Guarded on the borrowed-photo mark and photo_ok = 1: safe to run twice. Expected: 5 rows, then 0.
-- Rollback: UPDATE products SET photo_ok = 1, photo_ok_at = (SELECT json_extract(before, '$.photo_ok_at') FROM audit_log a
--   WHERE a.action = 'photo_ok.borrowed-off' AND a.target = products.sku ORDER BY a.id DESC LIMIT 1)
--   WHERE sku IN (SELECT target FROM audit_log WHERE action = 'photo_ok.borrowed-off');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'owner-ruling', 'photo_ok.borrowed-off', sku, json_object('photo_ok', photo_ok, 'photo_ok_at', photo_ok_at), '{"photo_ok":0}' FROM products
WHERE photo_ok = 1 AND json_extract(facts_known, '$.photo') = 'family' AND sku IN ('OSS-100080','OSS-100083','OSS-100111','OSS-100246','OSS-100262');
UPDATE products SET photo_ok = 0, photo_ok_at = NULL
WHERE photo_ok = 1 AND json_extract(facts_known, '$.photo') = 'family' AND sku IN ('OSS-100080','OSS-100083','OSS-100111','OSS-100246','OSS-100262');
