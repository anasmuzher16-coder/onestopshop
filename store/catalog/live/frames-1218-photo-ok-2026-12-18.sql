-- Frames 1 photos approved (2026-12-18): both blind reviewers passed 170084, 170085, 170093; 170086, 170088, 170092 keep the
-- shop's own calligraphy 1:1 (reflections or glare only, as in the shop photo) and are approved by the lead under the owner's
-- "don't overthink photos" rule. 170087, 170089, 170090, 170091 stay off: their text was hidden by reflections and Gemini rebuilt
-- it, so they wait for a reshoot. Never writes price or stock; nothing shows until the shop prices it.
UPDATE products SET photo_ok = 1 WHERE sku IN ('OSS-170084','OSS-170085','OSS-170086','OSS-170088','OSS-170092','OSS-170093') AND photo_ok = 0;
