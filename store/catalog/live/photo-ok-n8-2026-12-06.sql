-- photo-ok-n8-2026-12-06.sql: Photo wave N8: 24 priced items (colognes, glass tea and serving pieces, 2 clear-glass hookahs; atelier framing rule) on the Gemini edit method
-- own 1:1 check + atelier:design-reviewer + breaker, blind with 2 canaries (both caught); re-dos re-reviewed with 2 more canaries
-- Files: store/public/img/pc/<img>{,-m,-s}.webp from oss-work/regen/all/gem/framed
-- Writes photo_ok and photo_ok_at only; never price_cents, stock or anything else. An item shows on theonestopshop.ca only
-- when it is priced as well; unpriced rows here go live the moment the shop prices them.
-- Never touches the items the team could not find (owner rule 2026-12-03: price_cents = 999900 or name REMOVE).
-- Guarded on sku, img and photo_ok = 0: safe to run twice; a row whose photo changed since is left alone.
-- Expected: 24 rows the first run, 0 after.
-- Check: SELECT COUNT(*) FROM products WHERE photo_ok_at = 'n8-2026-12-06';
-- Rollback:
--   UPDATE products SET photo_ok = 0, photo_ok_at = NULL WHERE photo_ok_at = 'n8-2026-12-06';
--   INSERT INTO audit_log (actor, action, target) VALUES ('photo-wave', 'photo_ok.rollback', 'n8-2026-12-06');
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'photo-wave', 'photo_ok', 'n8-2026-12-06', json_object('photo_ok', 0), json_object('photo_ok', 1)
WHERE EXISTS (SELECT 1 FROM products WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160036','home/octagonal-glass-tray-lace-inlay-0036'),
('OSS-160057','home/pa-i-glass-teapot-with-infuser-0057'),
('OSS-160063','home/glass-kettle-with-infuser-0063'),
('OSS-160081','home/footed-glass-bowl-wave-pattern-0081'),
('OSS-160096','cologne/ard-al-khayam-qissa-eau-de-parfum-100-ml-0096'),
('OSS-160103','cologne/victory-eau-de-parfum-0103'),
('OSS-160112','cologne/lattafa-her-confession-eau-de-parfum-100-ml-0112'),
('OSS-160149','cologne/maahir-gold-0149'),
('OSS-160155','cologne/maison-alhambra-la-vita-bella-eau-de-parfum-100-ml-0155'),
('OSS-160157','cologne/al-haramain-amber-oud-gold-edition-0157'),
('OSS-160181','cologne/ameer-black-edition-eau-de-parfum-0181'),
('OSS-160191','cologne/swiss-arabian-shaghaf-vanilla-toffee-eau-de-parfum-0191'),
('OSS-160219','cologne/arabiyat-by-my-perfumes-desert-oud-eau-de-parfum-12-ml-0219'),
('OSS-160221','cologne/arabiyat-by-my-perfumes-intense-oud-0221'),
('OSS-160229','cologne/nabeel-gold-24k-0229'),
('OSS-160235','cologne/lattafa-mayar-eau-de-parfum-0235'),
('OSS-160244','cologne/arabiyat-by-my-perfumes-white-musk-concentrated-perfume-oil-12-ml-0244'),
('OSS-160271','cologne/arabiyat-khashab-oud-gold-edition-concentrated-perfume-oil-12-ml-0271'),
('OSS-160283','cologne/ibraheem-alqurashi-sugar-musk-special-0283'),
('OSS-160286','cologne/rasasi-hawas-for-her-pink-eau-de-parfum-100-ml-0286'),
('OSS-160291','cologne/lattafa-ana-abiyedh-leather-eau-de-parfum-0291'),
('OSS-180011','bowl6/glass-bowl-tall-stem-0011'),
('OSS-140072','hookah/hookah-hexagonal-base-cream-stem-cream'),
('OSS-140082','hookah/amir-s-hookah-square-glass-base-wood-and-clear')));
UPDATE products SET photo_ok = 1, photo_ok_at = 'n8-2026-12-06'
WHERE photo_ok = 0 AND price_cents <> 999900 AND UPPER(TRIM(name, ' '||char(9)||char(10)||char(13)||char(160))) <> 'REMOVE' AND (sku, img) IN (VALUES
('OSS-160036','home/octagonal-glass-tray-lace-inlay-0036'),
('OSS-160057','home/pa-i-glass-teapot-with-infuser-0057'),
('OSS-160063','home/glass-kettle-with-infuser-0063'),
('OSS-160081','home/footed-glass-bowl-wave-pattern-0081'),
('OSS-160096','cologne/ard-al-khayam-qissa-eau-de-parfum-100-ml-0096'),
('OSS-160103','cologne/victory-eau-de-parfum-0103'),
('OSS-160112','cologne/lattafa-her-confession-eau-de-parfum-100-ml-0112'),
('OSS-160149','cologne/maahir-gold-0149'),
('OSS-160155','cologne/maison-alhambra-la-vita-bella-eau-de-parfum-100-ml-0155'),
('OSS-160157','cologne/al-haramain-amber-oud-gold-edition-0157'),
('OSS-160181','cologne/ameer-black-edition-eau-de-parfum-0181'),
('OSS-160191','cologne/swiss-arabian-shaghaf-vanilla-toffee-eau-de-parfum-0191'),
('OSS-160219','cologne/arabiyat-by-my-perfumes-desert-oud-eau-de-parfum-12-ml-0219'),
('OSS-160221','cologne/arabiyat-by-my-perfumes-intense-oud-0221'),
('OSS-160229','cologne/nabeel-gold-24k-0229'),
('OSS-160235','cologne/lattafa-mayar-eau-de-parfum-0235'),
('OSS-160244','cologne/arabiyat-by-my-perfumes-white-musk-concentrated-perfume-oil-12-ml-0244'),
('OSS-160271','cologne/arabiyat-khashab-oud-gold-edition-concentrated-perfume-oil-12-ml-0271'),
('OSS-160283','cologne/ibraheem-alqurashi-sugar-musk-special-0283'),
('OSS-160286','cologne/rasasi-hawas-for-her-pink-eau-de-parfum-100-ml-0286'),
('OSS-160291','cologne/lattafa-ana-abiyedh-leather-eau-de-parfum-0291'),
('OSS-180011','bowl6/glass-bowl-tall-stem-0011'),
('OSS-140072','hookah/hookah-hexagonal-base-cream-stem-cream'),
('OSS-140082','hookah/amir-s-hookah-square-glass-base-wood-and-clear'));
