-- retire-130043-2026-12-07.sql: OSS-130043 (Horned Head Hookah Bowl with Glass Top, "blue") comes off both stores (owner, 2026-12-07:
-- "it's another angle of a different product that the system thinks is its own standalone thing"). It was already off
-- theonestopshop.ca (price 9999 out-of-stock marker, photo not approved); this takes it off the preview too.
-- Never deleted (as dupes-2026-12-04.sql): active = 0, listed = 0, availability 'dropped', one change-log line with the before values.
-- Never touches price_cents, stock or the name. Guarded on sku, img and not yet retired: safe to run twice. Expected: 1 row, then 0.
-- Rollback: UPDATE products SET active = 1, listed = 1, availability = (SELECT json_extract(before, '$.availability') FROM audit_log
--   WHERE action = 'product.retired' AND target = 'OSS-130043' ORDER BY id DESC LIMIT 1) WHERE sku = 'OSS-130043';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'owner-ruling', 'product.retired', sku, json_object('active', active, 'listed', listed, 'availability', availability), '{"active":0,"listed":0,"availability":"dropped"}'
FROM products WHERE sku = 'OSS-130043' AND img = 'bowl/horned-head-bowl-with-glass-top-blue' AND NOT (active = 0 AND listed = 0 AND availability = 'dropped');
UPDATE products SET active = 0, listed = 0, availability = 'dropped', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
WHERE sku = 'OSS-130043' AND img = 'bowl/horned-head-bowl-with-glass-top-blue' AND NOT (active = 0 AND listed = 0 AND availability = 'dropped');
