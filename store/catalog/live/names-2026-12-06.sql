-- names-2026-12-06.sql: names say what the buyer gets (owner 2026-12-06: "if some serving trays come in a pair they're listed
-- accordingly"). Proposed from the shop photos (oss-work/naming/renames.csv), broken by the breaker agent (2 rejected, 7 corrected).
-- Hookahs untouched (owner 2026-12-04). Names only. Each UPDATE holds only while the name is still the old one; safe to run twice.

INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160016', json_object('name', 'Rectangular Serving Tray, rope rim, lattice centre'), json_object('name', 'Rectangular Serving Trays, rope rim, lattice centre, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160016' AND name = 'Rectangular Serving Tray, rope rim, lattice centre');
UPDATE products SET name = 'Rectangular Serving Trays, rope rim, lattice centre, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160016' AND name = 'Rectangular Serving Tray, rope rim, lattice centre';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160020', json_object('name', 'Rectangular Serving Tray, square handles, etched centre'), json_object('name', 'Rectangular Serving Trays, square handles, etched centre, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160020' AND name = 'Rectangular Serving Tray, square handles, etched centre');
UPDATE products SET name = 'Rectangular Serving Trays, square handles, etched centre, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160020' AND name = 'Rectangular Serving Tray, square handles, etched centre';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160011', json_object('name', 'Serving Tray, fan corners and bow handles'), json_object('name', 'Serving Trays, fan corners and bow handles, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160011' AND name = 'Serving Tray, fan corners and bow handles');
UPDATE products SET name = 'Serving Trays, fan corners and bow handles, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160011' AND name = 'Serving Tray, fan corners and bow handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160015', json_object('name', 'Rectangular Serving Tray, ornate rim and handles'), json_object('name', 'Rectangular Serving Trays, ornate rim and handles, Set of 3', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160015' AND name = 'Rectangular Serving Tray, ornate rim and handles');
UPDATE products SET name = 'Rectangular Serving Trays, ornate rim and handles, Set of 3', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160015' AND name = 'Rectangular Serving Tray, ornate rim and handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160029', json_object('name', 'Mirror Serving Tray, beaded loop handles'), json_object('name', 'Mirror Serving Trays, beaded loop handles, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160029' AND name = 'Mirror Serving Tray, beaded loop handles');
UPDATE products SET name = 'Mirror Serving Trays, beaded loop handles, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160029' AND name = 'Mirror Serving Tray, beaded loop handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160033', json_object('name', 'Mirror Serving Tray, lattice frame, cut-out handles'), json_object('name', 'Mirror Serving Trays, lattice frame, cut-out handles, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160033' AND name = 'Mirror Serving Tray, lattice frame, cut-out handles');
UPDATE products SET name = 'Mirror Serving Trays, lattice frame, cut-out handles, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160033' AND name = 'Mirror Serving Tray, lattice frame, cut-out handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160041', json_object('name', 'Octagonal Serving Tray, ornate centre panel, column handles'), json_object('name', 'Octagonal Serving Trays, ornate centre panel, column handles, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160041' AND name = 'Octagonal Serving Tray, ornate centre panel, column handles');
UPDATE products SET name = 'Octagonal Serving Trays, ornate centre panel, column handles, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160041' AND name = 'Octagonal Serving Tray, ornate centre panel, column handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160012', json_object('name', 'Opalina Oval Serving Tray, ring handles'), json_object('name', 'Opalina Oval Serving Trays, ring handles, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160012' AND name = 'Opalina Oval Serving Tray, ring handles');
UPDATE products SET name = 'Opalina Oval Serving Trays, ring handles, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160012' AND name = 'Opalina Oval Serving Tray, ring handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160014', json_object('name', 'Oval Mirror Serving Tray, rhinestone rim'), json_object('name', 'Oval Mirror Serving Trays, rhinestone rim, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160014' AND name = 'Oval Mirror Serving Tray, rhinestone rim');
UPDATE products SET name = 'Oval Mirror Serving Trays, rhinestone rim, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160014' AND name = 'Oval Mirror Serving Tray, rhinestone rim';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160017', json_object('name', 'Oval Serving Tray, etched centre, ornate handles'), json_object('name', 'Oval Serving Trays, etched centre, ornate handles, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160017' AND name = 'Oval Serving Tray, etched centre, ornate handles');
UPDATE products SET name = 'Oval Serving Trays, etched centre, ornate handles, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160017' AND name = 'Oval Serving Tray, etched centre, ornate handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160025', json_object('name', 'Oval Serving Tray, shell handles, etched centre'), json_object('name', 'Oval Serving Trays, shell handles, etched centre, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160025' AND name = 'Oval Serving Tray, shell handles, etched centre');
UPDATE products SET name = 'Oval Serving Trays, shell handles, etched centre, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160025' AND name = 'Oval Serving Tray, shell handles, etched centre';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160019', json_object('name', 'Rectangular Serving Tray, beaded rim, floral etching'), json_object('name', 'Rectangular Serving Trays, beaded rim, floral etching, Set of 3', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160019' AND name = 'Rectangular Serving Tray, beaded rim, floral etching');
UPDATE products SET name = 'Rectangular Serving Trays, beaded rim, floral etching, Set of 3', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160019' AND name = 'Rectangular Serving Tray, beaded rim, floral etching';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160024', json_object('name', 'Rectangular Serving Tray, rope handles, floral etching'), json_object('name', 'Rectangular Serving Trays, rope handles, floral etching, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160024' AND name = 'Rectangular Serving Tray, rope handles, floral etching');
UPDATE products SET name = 'Rectangular Serving Trays, rope handles, floral etching, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160024' AND name = 'Rectangular Serving Tray, rope handles, floral etching';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160018', json_object('name', 'Rectangular Serving Tray, scroll rim, brushed centre'), json_object('name', 'Rectangular Serving Trays, scroll rim, brushed centre, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160018' AND name = 'Rectangular Serving Tray, scroll rim, brushed centre');
UPDATE products SET name = 'Rectangular Serving Trays, scroll rim, brushed centre, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160018' AND name = 'Rectangular Serving Tray, scroll rim, brushed centre';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160004', json_object('name', 'BetaHoff Stainless Steel Coffee Warmer, 13-20-27 oz'), json_object('name', 'BetaHoff Stainless Steel Coffee Warmers, Set of 3, 13, 20 and 27 oz', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160004' AND name = 'BetaHoff Stainless Steel Coffee Warmer, 13-20-27 oz');
UPDATE products SET name = 'BetaHoff Stainless Steel Coffee Warmers, Set of 3, 13, 20 and 27 oz', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160004' AND name = 'BetaHoff Stainless Steel Coffee Warmer, 13-20-27 oz';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170038', json_object('name', 'Zanobia Tea Mugs with Saucers'), json_object('name', 'Zanobia Tea Mugs with Saucers, 6 Mugs', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170038' AND name = 'Zanobia Tea Mugs with Saucers');
UPDATE products SET name = 'Zanobia Tea Mugs with Saucers, 6 Mugs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170038' AND name = 'Zanobia Tea Mugs with Saucers';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160045', json_object('name', 'Bamboo Cutlery Set with Holder'), json_object('name', 'Bamboo Cooking Utensil Set with Holder', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160045' AND name = 'Bamboo Cutlery Set with Holder');
UPDATE products SET name = 'Bamboo Cooking Utensil Set with Holder', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160045' AND name = 'Bamboo Cutlery Set with Holder';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160073', json_object('name', 'Daydays Portable Hot and Cold Water Jug, 7.5 L x 2'), json_object('name', 'Daydays Hot and Cold Water Jug, Twin 7.5 L Tanks', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160073' AND name = 'Daydays Portable Hot and Cold Water Jug, 7.5 L x 2');
UPDATE products SET name = 'Daydays Hot and Cold Water Jug, Twin 7.5 L Tanks', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160073' AND name = 'Daydays Portable Hot and Cold Water Jug, 7.5 L x 2';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170039', json_object('name', '12-Piece Glass Tea Set, 6 Cups and 6 Plates'), json_object('name', '12-Piece Glass Tea Set, 6 Glasses and 6 Saucers', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170039' AND name = '12-Piece Glass Tea Set, 6 Cups and 6 Plates');
UPDATE products SET name = '12-Piece Glass Tea Set, 6 Glasses and 6 Saucers', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170039' AND name = '12-Piece Glass Tea Set, 6 Cups and 6 Plates';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160008', json_object('name', '3-Piece Stainless Steel Double-Deck Heat Preservation Box Set'), json_object('name', '3-Piece Stainless Steel Insulated Food Container Set, 21, 25 and 28 cm', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160008' AND name = '3-Piece Stainless Steel Double-Deck Heat Preservation Box Set');
UPDATE products SET name = '3-Piece Stainless Steel Insulated Food Container Set, 21, 25 and 28 cm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160008' AND name = '3-Piece Stainless Steel Double-Deck Heat Preservation Box Set';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170047', json_object('name', 'Rose Relief Tea Glasses with Saucers'), json_object('name', 'Rose Relief Tea Glasses with Saucers, Set of 6', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170047' AND name = 'Rose Relief Tea Glasses with Saucers');
UPDATE products SET name = 'Rose Relief Tea Glasses with Saucers, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170047' AND name = 'Rose Relief Tea Glasses with Saucers';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110029', json_object('name', 'Replacement Glass Hookah Bowl'), json_object('name', 'Replacement Glass Hookah Bowl with Glass Screen', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110029' AND name = 'Replacement Glass Hookah Bowl');
UPDATE products SET name = 'Replacement Glass Hookah Bowl with Glass Screen', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110029' AND name = 'Replacement Glass Hookah Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170007', json_object('name', 'Flower Wall Clock, cut-out petals'), json_object('name', 'Flower Wall Clock, cut-out petals, brown', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170007' AND name = 'Flower Wall Clock, cut-out petals');
UPDATE products SET name = 'Flower Wall Clock, cut-out petals, brown', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170007' AND name = 'Flower Wall Clock, cut-out petals';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160067', json_object('name', 'Glossy Teapot, angled side handle'), json_object('name', 'Glossy Teapot, angled side handle, navy blue', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160067' AND name = 'Glossy Teapot, angled side handle');
UPDATE products SET name = 'Glossy Teapot, angled side handle, navy blue', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160067' AND name = 'Glossy Teapot, angled side handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160068', json_object('name', 'Glossy Teapot, angled side handle'), json_object('name', 'Glossy Teapot, angled side handle, red', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160068' AND name = 'Glossy Teapot, angled side handle');
UPDATE products SET name = 'Glossy Teapot, angled side handle, red', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160068' AND name = 'Glossy Teapot, angled side handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160069', json_object('name', 'Glossy Teapot, angled side handle'), json_object('name', 'Glossy Teapot, angled side handle, grey', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160069' AND name = 'Glossy Teapot, angled side handle');
UPDATE products SET name = 'Glossy Teapot, angled side handle, grey', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160069' AND name = 'Glossy Teapot, angled side handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180033', json_object('name', 'Glazed Cup Bowl, bulb stem'), json_object('name', 'Glazed Cup Hookah Bowl, bulb stem, blue', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180033' AND name = 'Glazed Cup Bowl, bulb stem');
UPDATE products SET name = 'Glazed Cup Hookah Bowl, bulb stem, blue', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180033' AND name = 'Glazed Cup Bowl, bulb stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180034', json_object('name', 'Glazed Cup Bowl, bulb stem'), json_object('name', 'Glazed Cup Hookah Bowl, bulb stem, taupe', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180034' AND name = 'Glazed Cup Bowl, bulb stem');
UPDATE products SET name = 'Glazed Cup Hookah Bowl, bulb stem, taupe', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180034' AND name = 'Glazed Cup Bowl, bulb stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180007', json_object('name', 'Glazed Phunnel Bowl, wrapped stem'), json_object('name', 'Glazed Phunnel Bowl, wrapped stem, red', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180007' AND name = 'Glazed Phunnel Bowl, wrapped stem');
UPDATE products SET name = 'Glazed Phunnel Bowl, wrapped stem, red', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180007' AND name = 'Glazed Phunnel Bowl, wrapped stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180015', json_object('name', 'Speckled Funnel Bowl'), json_object('name', 'Speckled Phunnel Bowl, orange', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180015' AND name = 'Speckled Funnel Bowl');
UPDATE products SET name = 'Speckled Phunnel Bowl, orange', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180015' AND name = 'Speckled Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180017', json_object('name', 'Speckled Funnel Bowl'), json_object('name', 'Speckled Phunnel Bowl, purple', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180017' AND name = 'Speckled Funnel Bowl');
UPDATE products SET name = 'Speckled Phunnel Bowl, purple', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180017' AND name = 'Speckled Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180029', json_object('name', 'Speckled Funnel Bowl'), json_object('name', 'Speckled Phunnel Bowl, white', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180029' AND name = 'Speckled Funnel Bowl');
UPDATE products SET name = 'Speckled Phunnel Bowl, white', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180029' AND name = 'Speckled Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180031', json_object('name', 'Speckled Funnel Bowl'), json_object('name', 'Speckled Phunnel Bowl, black', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180031' AND name = 'Speckled Funnel Bowl');
UPDATE products SET name = 'Speckled Phunnel Bowl, black', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180031' AND name = 'Speckled Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180039', json_object('name', 'Speckled Funnel Bowl'), json_object('name', 'Speckled Phunnel Bowl, blue', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180039' AND name = 'Speckled Funnel Bowl');
UPDATE products SET name = 'Speckled Phunnel Bowl, blue', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180039' AND name = 'Speckled Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180016', json_object('name', 'Speckled Funnel Bowl, multi-hole'), json_object('name', 'Speckled Multi-Hole Hookah Bowl', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180016' AND name = 'Speckled Funnel Bowl, multi-hole');
UPDATE products SET name = 'Speckled Multi-Hole Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180016' AND name = 'Speckled Funnel Bowl, multi-hole';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160038', json_object('name', 'Oval Serving Tray, embossed rim, ornate handles'), json_object('name', 'Oval Serving Trays, embossed rim, ornate handles, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160038' AND name = 'Oval Serving Tray, embossed rim, ornate handles');
UPDATE products SET name = 'Oval Serving Trays, embossed rim, ornate handles, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160038' AND name = 'Oval Serving Tray, embossed rim, ornate handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160026', json_object('name', 'Rectangular Serving Tray, ornate handles, lace etching'), json_object('name', 'Rectangular Serving Trays, ornate handles, lace etching, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160026' AND name = 'Rectangular Serving Tray, ornate handles, lace etching');
UPDATE products SET name = 'Rectangular Serving Trays, ornate handles, lace etching, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160026' AND name = 'Rectangular Serving Tray, ornate handles, lace etching';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160027', json_object('name', 'Rectangular Serving Tray, rose print, branch handles'), json_object('name', 'Rectangular Serving Trays, branch handles, Set of 2', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160027' AND name = 'Rectangular Serving Tray, rose print, branch handles');
UPDATE products SET name = 'Rectangular Serving Trays, branch handles, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160027' AND name = 'Rectangular Serving Tray, rose print, branch handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180053', json_object('name', 'Qissa Eau de Parfum, 35 ml'), json_object('name', 'Qissa Eau de Parfum Pen Spray, 35 ml, grey-blue', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180053' AND name = 'Qissa Eau de Parfum, 35 ml');
UPDATE products SET name = 'Qissa Eau de Parfum Pen Spray, 35 ml, grey-blue', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180053' AND name = 'Qissa Eau de Parfum, 35 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180045', json_object('name', 'Qissa Eau de Parfum, 35 ml'), json_object('name', 'Qissa Eau de Parfum Pen Spray, 35 ml, black', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180045' AND name = 'Qissa Eau de Parfum, 35 ml');
UPDATE products SET name = 'Qissa Eau de Parfum Pen Spray, 35 ml, black', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180045' AND name = 'Qissa Eau de Parfum, 35 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-180028', json_object('name', 'Glazed Phunnel Bowl, wrapped stem'), json_object('name', 'Glazed Phunnel Bowl, wrapped stem, dark blue and cream', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-180028' AND name = 'Glazed Phunnel Bowl, wrapped stem');
UPDATE products SET name = 'Glazed Phunnel Bowl, wrapped stem, dark blue and cream', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-180028' AND name = 'Glazed Phunnel Bowl, wrapped stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170008', json_object('name', 'Flower Wall Clock, cut-out petals'), json_object('name', 'Flower Wall Clock, cut-out petals, champagne', 'by', 'names 2026-12-06')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170008' AND name = 'Flower Wall Clock, cut-out petals');
UPDATE products SET name = 'Flower Wall Clock, cut-out petals, champagne', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170008' AND name = 'Flower Wall Clock, cut-out petals';
