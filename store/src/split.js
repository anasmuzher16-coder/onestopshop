// Shisha held at the counter on a delivery order (roadmap 1.5, migrations 0016 and 0017: order_items.pickup, orders.counter_*).
// A Worker deployed before that migration is applied must keep working: every query that reads the new columns asks here first
// and reads a plain 0 instead, and the checkout falls back to the old rule (shisha refused for delivery) until the columns exist.
// Only a yes is remembered; a no is asked again next time, so the code picks the columns up as soon as the migration lands.
let ready = false;
export async function splitReady(db) {
  if (ready) return true;
  try { await db.prepare("SELECT o.counter_cents, o.counter_done_at, o.counter_done_by, o.counter_outcome, i.pickup FROM orders o, order_items i LIMIT 0").all(); ready = true; } catch { ready = false; }   // 0016 and 0017 both in
  return ready;
}
// "i.pickup" or "0 AS pickup"; "o.counter_cents" or "0 AS counter_cents"
export const pickupCol = async (db, alias = "") => (await splitReady(db)) ? `${alias}pickup` : "0 AS pickup";
export const counterCol = async (db, alias = "") => (await splitReady(db)) ? `${alias}counter_cents` : "0 AS counter_cents";
