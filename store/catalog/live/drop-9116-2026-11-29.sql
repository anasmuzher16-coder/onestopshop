-- OSS-9116 comes off the shop (owner 2026-11-29: "No there isn't a 38"). The shop has no 38 mm Zanobia box: OSS-9116
-- ("Zanobia Charcoal Tablets, 100 tablets, 38 mm", $12.99, a web photo) goes. OSS-9115 (100 tablets, 33 mm, $9.99, the
-- shop's own photo) is the real box and is not touched. OSS-9508 (the single roll, 38 mm: its shop photo IMG_0523 reads
-- 38MM, so the roll is real) stays on sale, but it no longer names OSS-9116 as its box (details.box_sku, the link the product
-- page reads, and the catalogue's facts_known.box_sku), and its note no longer says it is a roll "from the Zanobia Charcoal
-- Tablets box"; it is not pointed at OSS-9115, a different size.
-- Retired the catalogue's way: availability 'dropped' (never deleted: orders and the audit log may point at the row), and
-- switched off (active = 0, listed = 0), because the storefront still shows an active row whatever its availability. The
-- masters agree: store/tools/catalog/src_charcoal.py OWNER_DROPPED skips it on a rebuild, the charcoal-foil master lists it
-- under 'retired' (its shop cells parked in retired_shop), and the registry marks it retired, so no rebuild brings it back.
-- Supersedes the OSS-9116 lines of truth-fixes-2026-11-28.sql (38 mm -> 33 mm), which were taken out before ever running live.
-- Price, stock, name and every other field stay as they are.
-- Guarded: OSS-9116 only while it still has its 38 mm name and $12.99 price and is not yet off and dropped; OSS-9508 only
-- while its link still reads 'OSS-9116'. Each change is logged to audit_log first. Safe to run twice: the second run changes
-- nothing.
--
-- Rollback (run only to undo this file):
--   UPDATE products SET (active, listed, availability) = (SELECT json_extract(a.before, '$.active'), json_extract(a.before, '$.listed'), json_extract(a.before, '$.availability') FROM audit_log a WHERE a.target = 'OSS-9116' AND a.action = 'drop-9116-2026-11-29' ORDER BY a.id DESC LIMIT 1), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9116' AND EXISTS (SELECT 1 FROM audit_log WHERE target = 'OSS-9116' AND action = 'drop-9116-2026-11-29');
--   UPDATE products SET note = 'Single roll from the Zanobia Charcoal Tablets box', details = json_set(details, '$.box_sku', 'OSS-9116'), facts_known = CASE WHEN json_valid(facts_known) THEN json_set(facts_known, '$.box_sku', 'OSS-9116') ELSE facts_known END, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9508' AND json_valid(details) AND json_extract(details, '$.box_sku') IS NULL AND EXISTS (SELECT 1 FROM audit_log WHERE target = 'OSS-9508' AND action = 'drop-9116-2026-11-29');
--   (and revert the commit that added this file, or a catalogue rebuild drops OSS-9116 again)
INSERT INTO audit_log (actor, action, target, before, after) SELECT 'owner-ruling', 'drop-9116-2026-11-29', sku, json_object('active', active, 'listed', listed, 'availability', availability), json_object('active', 0, 'listed', 0, 'availability', 'dropped') FROM products WHERE sku = 'OSS-9116' AND name = 'Zanobia Charcoal Tablets, 100 tablets, 38 mm' AND price_cents = 1299 AND (active <> 0 OR listed <> 0 OR availability IS NOT 'dropped');
UPDATE products SET active = 0, listed = 0, availability = 'dropped', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9116' AND name = 'Zanobia Charcoal Tablets, 100 tablets, 38 mm' AND price_cents = 1299 AND (active <> 0 OR listed <> 0 OR availability IS NOT 'dropped');
INSERT INTO audit_log (actor, action, target, before, after) SELECT 'owner-ruling', 'drop-9116-2026-11-29', sku, json_object('details.box_sku', json_extract(CASE WHEN json_valid(details) THEN details ELSE '{}' END, '$.box_sku'), 'facts_known.box_sku', json_extract(CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END, '$.box_sku')), json_object('details.box_sku', NULL, 'facts_known.box_sku', NULL) FROM products WHERE sku = 'OSS-9508' AND ((json_valid(details) AND json_extract(details, '$.box_sku') = 'OSS-9116') OR (json_valid(facts_known) AND json_extract(facts_known, '$.box_sku') = 'OSS-9116'));
UPDATE products SET details = json_remove(details, '$.box_sku'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9508' AND json_valid(details) AND json_extract(details, '$.box_sku') = 'OSS-9116';
UPDATE products SET facts_known = json_set(facts_known, '$.box_sku', NULL), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9508' AND json_valid(facts_known) AND json_extract(facts_known, '$.box_sku') = 'OSS-9116';
-- OSS-9508's note named the box it came from ("Single roll from the Zanobia Charcoal Tablets box"), shown on its page: it now names no box. Only while it
-- still reads that and the shop has never saved the note in the back office.
INSERT INTO audit_log (actor, action, target, before, after) SELECT 'owner-ruling', 'drop-9116-2026-11-29', sku, json_object('note', note), json_object('note', 'Single roll of Zanobia charcoal tablets') FROM products WHERE sku = 'OSS-9508' AND note = 'Single roll from the Zanobia Charcoal Tablets box' AND NOT EXISTS (SELECT 1 FROM audit_log WHERE target = 'OSS-9508' AND action IN ('product.info', 'product.edit') AND json_valid(after) AND json_type(after, '$.note') IS NOT NULL);
UPDATE products SET note = 'Single roll of Zanobia charcoal tablets', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9508' AND note = 'Single roll from the Zanobia Charcoal Tablets box' AND NOT EXISTS (SELECT 1 FROM audit_log WHERE target = 'OSS-9508' AND action IN ('product.info', 'product.edit') AND json_valid(after) AND json_type(after, '$.note') IS NOT NULL);
-- What is left to do by hand (empty: nothing). OSS-9116 still on sale means its name or price changed since this was written.
SELECT sku, 'still on sale or not dropped' AS left_over FROM products WHERE sku = 'OSS-9116' AND (active <> 0 OR listed <> 0 OR availability IS NOT 'dropped');
-- Anything still linked to OSS-9116 (empty: nothing is)
SELECT sku, 'still linked to OSS-9116' AS left_over FROM products WHERE (json_valid(details) AND json_extract(details, '$.box_sku') = 'OSS-9116') OR (json_valid(facts_known) AND json_extract(facts_known, '$.box_sku') = 'OSS-9116');
