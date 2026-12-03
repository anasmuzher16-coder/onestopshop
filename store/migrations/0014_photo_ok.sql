-- Photo approval (owner 2026-12-03: "Things with prices but no Gemini regeneration don't get put on theonestopshop.ca, once the
-- photos are done and approved then they pass on"). theonestopshop.ca (CATALOG_SCOPE "priced", src/catalog.js scopeCatalog) shows
-- an item only when it is priced AND photo_ok = 1. The workers.dev preview shows everything, as before.
-- photo_ok is set only by dated SQL from the photo pipeline (catalog/live/photo-ok-*.sql), after its fidelity gate, the design
-- reviewer and an adversarial pass. No back-office or open-edit route writes it. photo_ok_at: the date and file that set it.
-- Applied once by `wrangler d1 migrations apply` (d1_migrations is the guard). Rollback: the columns are ignored by any older
-- code, so a rollback is the previous deploy; dropping them needs `ALTER TABLE products DROP COLUMN photo_ok_at; ... photo_ok;`.
ALTER TABLE products ADD COLUMN photo_ok INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN photo_ok_at TEXT;
