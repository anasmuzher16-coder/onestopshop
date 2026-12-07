-- photo-ok-n9-2026-12-06.sql: Photo wave N9: 11 priced items (home goods: fruit stands, spice and soup sets, kettle, jug, tea flask, tray, cake moulds, cooker, clock) on the Gemini edit method
-- own 1:1 check, then atelier design-reviewer and breaker on blind sheets with planted canaries (revQ-revZ); gap fills cleared, mirrored kettle flipped back
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 11 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n9-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n9-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n9-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n9-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160006','home/superior-quality-fruit-tray-p2011a-0006'),
('OSS-160001','home/7-piece-spicy-set-with-metal-stand-cyde005-7p-2-0001'),
('OSS-170012','home5/hcx-pressure-cooker-7-l-24-cm-0012'),
('OSS-170010','home5/leaf-sunburst-wall-clock-0010'),
('OSS-160073','home/daydays-portable-hot-cold-water-jug-7-5-l-x-2-0073'),
('OSS-160064','home/polished-kettle-wood-look-handle-0064'),
('OSS-160002','home/7-piece-soup-set-with-metal-stand-cyde005-7p-1-0002'),
('OSS-160076','home/serving-tray-leopard-print-ornate-handles-0076'),
('OSS-160005','home/superior-quality-fruit-tray-p143-0005'),
('OSS-160072','home/always-tea-flask-dallah-shape-0072'),
('OSS-160074','home/creativity-life-cake-moulder-3-pieces-0074')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n9-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160006','home/superior-quality-fruit-tray-p2011a-0006'),
('OSS-160001','home/7-piece-spicy-set-with-metal-stand-cyde005-7p-2-0001'),
('OSS-170012','home5/hcx-pressure-cooker-7-l-24-cm-0012'),
('OSS-170010','home5/leaf-sunburst-wall-clock-0010'),
('OSS-160073','home/daydays-portable-hot-cold-water-jug-7-5-l-x-2-0073'),
('OSS-160064','home/polished-kettle-wood-look-handle-0064'),
('OSS-160002','home/7-piece-soup-set-with-metal-stand-cyde005-7p-1-0002'),
('OSS-160076','home/serving-tray-leopard-print-ornate-handles-0076'),
('OSS-160005','home/superior-quality-fruit-tray-p143-0005'),
('OSS-160072','home/always-tea-flask-dallah-shape-0072'),
('OSS-160074','home/creativity-life-cake-moulder-3-pieces-0074'));
