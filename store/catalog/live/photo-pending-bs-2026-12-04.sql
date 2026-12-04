-- photo-pending-bs-2026-12-04.sql: owner rule 2026-12-04 (brand stickers and brand hang tags come off too): OSS-160256 Le Falcone
-- Bonita, approved in photos-c1 2026-12-03, shows a leather BONITA brand hang tag on the bottle (recheck oss-work/regen/all/wave6/
-- bs-review.csv). Its photo goes back to pending until it is re-cut without the tag. The row is Price TBD, so nothing on the site moves.
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else.
-- Guarded on sku, img and photo_ok = 1: safe to run twice. Expected: 1 row the first run, 0 after.
-- Rollback: UPDATE products SET photo_ok = 1, photo_ok_at = 'photos-c1 2026-12-03' WHERE sku = 'OSS-160256' AND photo_ok_at = 'pending-bs 2026-12-04';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'pending-bs 2026-12-04', json_object('photo_ok', 1), json_object('photo_ok', 0)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 1 AND sku = 'OSS-160256' AND img = 'cologne/le-falcon-bonita-pour-femme-100-ml-0256');
UPDATE products SET photo_ok = 0, photo_ok_at = 'pending-bs 2026-12-04'
WHERE photo_ok = 1 AND sku = 'OSS-160256' AND img = 'cologne/le-falcon-bonita-pour-femme-100-ml-0256';
