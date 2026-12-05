-- The owner app, phase 1 (dashboard-council/PLAN.md section 10, 2026-12-03): "the shop asks, you tap".
-- Additive only: new columns (ADD COLUMN, with defaults the old code never reads) and new tables. No table is rebuilt and no
-- CHECK list changes, so the code already deployed keeps working on this database unchanged. Nothing here touches a price,
-- a stock count or photo_ok.
--
-- Local delivery paid by e-transfer before delivery or cash at the door. Such an order is stored the way a pay-at-the-counter
-- request already is (pay_method 'at_pickup', pay_status 'pay_at_pickup', status 'pending'), so every guard the old code has for
-- requests still holds; pay_choice says how the customer will pay, and paid_cents may be partial (an e-transfer that came in short).

-- People: Anjel gets an owner row with his own PIN (role 'owner' acts as the owner). can_confirm lets one other person send orders.
ALTER TABLE staff ADD COLUMN role TEXT NOT NULL DEFAULT 'staff';
ALTER TABLE staff ADD COLUMN can_confirm INTEGER NOT NULL DEFAULT 0;
-- The owner's phone stays signed in for 30 days (long = 1). Prices, refunds, people and settings ask for the PIN again once
-- fresh_until has passed (12 hours after the PIN was typed).
ALTER TABLE sessions ADD COLUMN long INTEGER NOT NULL DEFAULT 0;
ALTER TABLE sessions ADD COLUMN fresh_until TEXT;

ALTER TABLE orders ADD COLUMN pay_choice TEXT CHECK (pay_choice IS NULL OR pay_choice IN ('etransfer','cash'));
ALTER TABLE orders ADD COLUMN paid_by TEXT;            -- how the money came in: etransfer, cash, counter, card
ALTER TABLE orders ADD COLUMN confirmed_at TEXT;       -- "Send it": the owner's yes
ALTER TABLE orders ADD COLUMN confirmed_by TEXT;
ALTER TABLE orders ADD COLUMN look_asked_at TEXT;      -- "Ask the shop to look"
ALTER TABLE orders ADD COLUMN set_aside_at TEXT;       -- the shop found every line and set it aside (stock held)
ALTER TABLE orders ADD COLUMN set_aside_by TEXT;
ALTER TABLE orders ADD COLUMN missing TEXT;            -- {"OSS-1234": 1}: lines the shop could not find
ALTER TABLE orders ADD COLUMN deliver_on TEXT;         -- the run it goes out on, YYYY-MM-DD (shop time)
ALTER TABLE orders ADD COLUMN reminded_at TEXT;
ALTER TABLE orders ADD COLUMN refund_owed_cents INTEGER NOT NULL DEFAULT 0 CHECK (refund_owed_cents >= 0);
ALTER TABLE orders ADD COLUMN refund_sent_at TEXT;
ALTER TABLE orders ADD COLUMN delivered_at TEXT;
ALTER TABLE orders ADD COLUMN delivered_by TEXT;
ALTER TABLE orders ADD COLUMN handover_fail TEXT;      -- the last "Can't hand over": no_id, no_answer, pay_other
ALTER TABLE orders ADD COLUMN cash_back_ok TEXT;       -- reserved for the cash-back check (phase 2)
CREATE INDEX orders_run ON orders(status, deliver_on);

-- When a person last looked at the shelf for an item. Backfilled from its newest count or delivery received.
ALTER TABLE products ADD COLUMN stock_checked_at TEXT;
UPDATE products SET stock_checked_at = (SELECT MAX(m.at) FROM stock_moves m WHERE m.sku = products.sku AND m.reason IN ('count','received'));

-- Texts and emails the app sends to the owner, the shop device and customers. Until the Twilio and Resend accounts exist
-- nothing leaves: every row is kept here as 'dry_run' (the outbox), so we can read exactly what would have gone.
-- 'waiting' rows wait out the 10-second Undo (send_after); 'undone' rows were taken back.
CREATE TABLE alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL CHECK (channel IN ('sms','email')),
  audience TEXT NOT NULL CHECK (audience IN ('owner','shop','customer','us')),
  recipient TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL,
  order_id TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','dry_run','sent','failed','undone')),
  send_after TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  op TEXT,
  actor TEXT NOT NULL DEFAULT 'store',
  detail TEXT,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  sent_at TEXT
);
CREATE INDEX alerts_due ON alerts(status, send_after);
CREATE INDEX alerts_order ON alerts(order_id, at);

-- The defaults the plan set (section 12), each editable in the app's Settings. Delivery requests stay OFF until the owner turns
-- them on; e-transfer stays hidden at checkout until its email is filled in (cash only until then).
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('delivery_requests', '0'), ('etransfer_email', ''), ('delivery_days', '1,2,3,4,5,6'), ('delivery_window', '4 to 8 pm'),
  ('text_cutoff_hour', '19'), ('min_order_cents', '2500'), ('cap_bowls', '3'), ('owner_phone', ''), ('shop_email', ''), ('alerts_on', '1');
