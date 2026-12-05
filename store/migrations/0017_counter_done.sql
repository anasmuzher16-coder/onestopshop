-- Shisha held at the counter (roadmap 1.5, after 0016): the counter part's own end. Additive only, like 0016.
-- The counter part's own end: picked up and paid at the counter ('paid'), or never collected and put back on the shelf ('back'),
-- tapped in the shop app (src/shopapp.js, /orders/<id>/counter). Until then the shop app lists it as waiting at the counter.
ALTER TABLE orders ADD COLUMN counter_done_at TEXT;
ALTER TABLE orders ADD COLUMN counter_done_by TEXT;
ALTER TABLE orders ADD COLUMN counter_outcome TEXT CHECK (counter_outcome IS NULL OR counter_outcome IN ('paid','back'));
