-- Shisha in a delivery cart (roadmap 1.5, 2026-12-05). While the owner has not said shisha may go by our local delivery
-- (settings shisha_delivery), a delivery order can still carry shisha: those lines stay at the counter and are paid there,
-- and only the rest goes out with the driver. Additive only (ADD COLUMN with defaults the old code never reads), so the code
-- already deployed keeps working on this database unchanged. Nothing here touches a price, a stock count or photo_ok.
--
-- order_items.pickup = 1: this line is held at the counter for the customer to pick up and pay there; the driver never takes it.
-- The order's subtotal, delivery fee, tax and total cover the delivered lines only (what the door or the e-transfer collects).
-- orders.counter_cents: what the pickup lines cost with tax, paid at the counter (0 when the order has none).
ALTER TABLE order_items ADD COLUMN pickup INTEGER NOT NULL DEFAULT 0 CHECK (pickup IN (0, 1));
ALTER TABLE orders ADD COLUMN counter_cents INTEGER NOT NULL DEFAULT 0 CHECK (counter_cents >= 0);
