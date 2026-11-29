-- Undo img-more-2026-11-28.sql: these SKUs show their main photo only again. Only where img_more is still the value it set
-- (a later change to a row's extra photos is left alone); safe to run twice.
UPDATE products SET img_more = NULL WHERE sku = 'OSS-130040' AND img_more = '[{"img":"bowl/horned-head-bowl-with-glass-top-silver-2","lw":1440}]';
UPDATE products SET img_more = NULL WHERE sku = 'OSS-130041' AND img_more = '[{"img":"bowl/horned-head-bowl-with-glass-top-purple-2","lw":1440}]';
UPDATE products SET img_more = NULL WHERE sku = 'OSS-130042' AND img_more = '[{"img":"bowl/horned-head-bowl-with-glass-top-bronze-2","lw":1440}]';
UPDATE products SET img_more = NULL WHERE sku = 'OSS-130043' AND img_more = '[{"img":"bowl/horned-head-bowl-with-glass-top-blue-2","lw":1440}]';
UPDATE products SET img_more = NULL WHERE sku = 'OSS-130062' AND img_more = '[{"img":"bowl/carved-face-bowl-brown-2","lw":1440}]';
UPDATE products SET img_more = NULL WHERE sku = 'OSS-130063' AND img_more = '[{"img":"bowl/pirate-head-bowl-blue-2","lw":1440}]';
