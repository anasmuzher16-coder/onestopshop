-- The Dijji ledger (2026-12-16, branch dijji-ledger). Dijji takes 5% of online sales instead of a monthly fee, and the money
-- (e-transfer, cash at the door, the counter) goes straight to the shop, so the count must be one the shop cannot quietly change.
-- Additive only: two new tables and two triggers. No existing table, column, CHECK or row is touched, so the code already
-- deployed keeps working on this database unchanged.

-- The customer's own word on an order, asked by email (src/ledger.js askConfirms):
--   ask 'handed'      the order was handed over or collected: "Yes, that's right" (right) or "Something's wrong" (wrong, with a note)
--   ask 'cancelled'   an order already ready or sent was cancelled: "I got it" (got_it) or "That's right, I didn't" (not_got)
--   ask 'taken_back'  a handover was taken back and the order was not handed over again within a day: the same two answers
--   ask 'refunded'    an order already handed over was refunded in full at the till: "Yes, refunded" (refunded) or "No, I paid
--                     and kept nothing" (not_refunded, with a note), the second a top flag on the statement
-- One row per order and question, written when the email is written; the answer is filled in once, by the customer's link.
-- No back office or app route reads or writes this table except the owner's read-only statement.
CREATE TABLE order_confirms (
  order_id TEXT NOT NULL,
  ask TEXT NOT NULL CHECK (ask IN ('handed','cancelled','taken_back','refunded')),
  email_id INTEGER,                                  -- the emails row that carried the links (NULL if the customer gave no address)
  asked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  answer TEXT CHECK (answer IS NULL OR answer IN ('right','wrong','got_it','not_got','refunded','not_refunded')),
  note TEXT CHECK (note IS NULL OR length(note) <= 500),
  answered_at TEXT,
  PRIMARY KEY (order_id, ask)
);
CREATE INDEX order_confirms_answered ON order_confirms(answered_at) WHERE answered_at IS NOT NULL;
-- An answer is final: once given it can never be changed or removed, by any route, now or later (only a new migration could).
CREATE TRIGGER order_confirms_final_update BEFORE UPDATE ON order_confirms WHEN OLD.answer IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'a customer answer is final'); END;
CREATE TRIGGER order_confirms_final_delete BEFORE DELETE ON order_confirms
BEGIN SELECT RAISE(ABORT, 'customer confirmations are never deleted'); END;

-- The statements emailed to Dijji (src/ledger.js): the month's on the 1st (period '2026-12') and the week's on Monday (period
-- 'week:2026-12-07', the Monday it starts). One row per period, claimed before anything is sent, so two cron runs (or the preview
-- and live Workers) never send one twice. The figures sent are kept as they were that day.
CREATE TABLE dijji_statements (
  period TEXT PRIMARY KEY CHECK (period GLOB '20[2-9][0-9]-[01][0-9]' OR period GLOB 'week:20[2-9][0-9]-[01][0-9]-[0-3][0-9]'),
  sent_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  sales_cents INTEGER NOT NULL,
  dijji_cents INTEGER NOT NULL,
  sent_to TEXT NOT NULL,
  snapshot TEXT NOT NULL                             -- the statement JSON as sent
);
CREATE TRIGGER dijji_statements_final BEFORE UPDATE ON dijji_statements
BEGIN SELECT RAISE(ABORT, 'a sent statement is final'); END;
CREATE TRIGGER dijji_statements_keep BEFORE DELETE ON dijji_statements
BEGIN SELECT RAISE(ABORT, 'sent statements are never deleted'); END;

-- The statement reads money lines from the change log by kind and month (src/report.js statement).
CREATE INDEX audit_log_action_at ON audit_log(action, at);

-- The instant copies to Dijji (src/ledger.js dijjiNote): each order as it is placed, and each red flag as it happens. The op names
-- the event ('placed:W1AB2CD', 'cancel:W1AB2CD', 'money:W1AB2CD:<audit id>', 'answer:W1AB2CD:cancelled'); it is the claim, written
-- before the email, so one event emails once however many paths see it.
-- email_id is the emails row that carried it: a claimed note whose email is missing or held is sent again by the live Worker.
CREATE TABLE dijji_notes (
  op TEXT PRIMARY KEY,
  order_id TEXT,
  email_id INTEGER,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE TRIGGER dijji_notes_keep BEFORE DELETE ON dijji_notes
BEGIN SELECT RAISE(ABORT, 'Dijji copies are never deleted'); END;

-- The shop's funnel, counted per day (shop time): cart page views and checkout starts (once per browser tab), taps on a tel: link,
-- and orders placed (counted by the server as each order is written). Only the day, the event and a number: no person, no address,
-- no cookie. A sudden gap between checkouts started and orders placed, or a jump in calls, is how off-site diversion shows up.
CREATE TABLE funnel_days (
  day TEXT NOT NULL CHECK (day GLOB '20[2-9][0-9]-[01][0-9]-[0-3][0-9]'),
  event TEXT NOT NULL CHECK (event IN ('cart','checkout','order','call')),
  n INTEGER NOT NULL DEFAULT 0 CHECK (n >= 0),
  PRIMARY KEY (day, event)
);
