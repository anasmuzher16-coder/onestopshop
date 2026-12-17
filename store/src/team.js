// Pushes to the owner's (the team's) phone beyond the new delivery order (owner 2026-12-13). Every one is an owner row in the
// outbox (src/alerts.js queueAlert's table), so the retries, the STALE_H cut-off, the email fallback and the "try N" record all
// apply as they do to a new order. All are normal priority: only a new delivery order rings as an emergency (alerts.js sendPush).
//   new_pickup       a pickup request placed (pay at pickup)                             src/checkout.js
//   cancelled_order  an order cancelled by staff (who, why) or by the expiry sweep        src/admin.js cancel, src/pay.js expirePickups
//   not_collected    a ready pickup still waiting 3 days after ready, and 2 days before   teamSweep (the 10-minute cron)
//                    the 14-day hold ends: once each per time it was made ready
//   low_stock        an item on the site sold to 0: owner 2026-12-17 "only be notified    lowStockWatch: after every back office write,
//                    when stock is out ... told to add as many as they can"            and in the 10-minute cron
//                    by any stock move: one push per crossing, items crossed together       and in the 10-minute cron
//                    in one push
//   count_reminder   each morning about 9:00 shop time, one section to count, rotating     teamSweep, once a day
//                    by day through every section that has items on sale
// Each row carries an op ("cancel:W1AB2C3", "count:2026-12-13"): it is written only when no row of its kind has that op, in one
// statement, so a second run, a second Worker or a retry never writes it twice (no database change: alerts.op already exists).
// Quiet hours: rows written after the text cut-off or before 9 am wait until 9 am (shopapp.js quietUntil), as a new order does.
// alerts_on "0" (the app's switch) stops all of these; count_reminders "0" stops the morning count alone.
// The push title names the store: "One Stop Shop " + the store_location setting (default Wyandotte; alerts.js).
import { appReady, appSettings, quietUntil, local, who } from "./shopapp.js";
import { READY_HOLD_DAYS, pickupRequestHours } from "./guard.js";

const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ','now')";
const TZ = "America/Toronto";
const money = c => "$" + ((+c || 0) / 100).toFixed(2);
const clip = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export const NUDGE_DAYS = 3, HOLD_WARN_DAYS = 2;
export const LOW_KEY = "team_low_seen";

// the link at the end of a body becomes the push's own button (alerts.js linkOf); none when this Worker knows no address
function linkTo(env, origin, path) { const o = String(env.SITE_ORIGIN || origin || "").replace(/\/$/, ""); return /^https?:\/\/[^\s]+$/.test(o) ? " " + o + path : ""; }
// The settings when these pushes are on; null when the database is behind (migration 0015) or alerts_on is "0".
async function teamOn(db) {
  if (!(await appReady(db).catch(() => false))) return null;
  const s = await appSettings(db).catch(() => null);
  return s && s.alerts_on === "1" ? s : null;
}
// One owner row, written only if none of its kind has this op yet (one statement, so two writers cannot both pass the check).
// An order's row is checked through the alerts_order index (order_id); the rest (daily count, bulk clears) are a few a day.
// `cap`: at most this many rows of the kind in the last hour (breaker 2026-12-13: junk pickup requests from a few networks could
// otherwise ring the phone 60 times a minute and use up the Pushover quota the urgent delivery pushes need).
export function queueOnce(db, { kind, op, body, order_id = null, at_iso = null, recipient = "", actor = "store", cap = 0 }) {
  const seen = order_id ? "order_id = ?3 AND kind = ?2 AND op = ?6" : "kind = ?2 AND op = ?6";
  const capped = cap > 0 ? ` AND (SELECT COUNT(*) FROM alerts WHERE kind = ?2 AND audience = 'owner' AND at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 hour')) < ${Math.round(cap)}` : "";
  return db.prepare(`INSERT INTO alerts (channel, audience, recipient, kind, order_id, body, send_after, op, actor) SELECT 'sms', 'owner', ?1, ?2, ?3, ?4, COALESCE(?5, ${NOW}), ?6, ?7
    WHERE NOT EXISTS (SELECT 1 FROM alerts WHERE ${seen})${capped}`).bind(String(recipient || ""), kind, order_id, String(body).slice(0, 640), at_iso, op, actor);
}
export const HOURLY_CAP = 12;   // new pickup pushes, and cancels by the expiry sweep, an hour at most (the rest are on the app's lists)
const write = async (db, row) => (await queueOnce(db, row).run()).meta.changes > 0;

// ---- 1. a new pickup request (pay at pickup). Delivery orders keep their own emergency push (shopapp.js newRequestAlerts). ----
export async function newPickupAlert(env, o, origin, now = new Date()) {
  const db = env.DB, s = await teamOn(db); if (!s) return false;
  const body = `New pickup order: ${plural(+o.units || 0, "item")}, ${money(o.total_cents)}. Set it aside and mark it ready.${linkTo(env, origin, `/admin/o/${o.id}`)}`;   // owner 2026-12-17
  return write(db, { kind: "new_pickup", op: `new:${o.id}`, order_id: o.id, body, at_iso: quietUntil(s, now), recipient: s.owner_phone, cap: HOURLY_CAP });
}

// ---- 2. an order cancelled: by staff (by, reason, note) or by the expiry sweep (auto: 'pay_at_pickup' or 'ready_unpaid') ----
const REASON = { no_show: "they never came for it", customer: "the customer asked" };
export async function cancelAlert(env, { id, by = null, reason = null, note = "", auto = null }, origin, now = new Date()) {
  const db = env.DB, s = await teamOn(db); if (!s) return false;
  // breaker 2026-12-17: "put it back" only when the order took stock (a sale move); a request never confirmed held nothing
  const o = await db.prepare("SELECT id, EXISTS (SELECT 1 FROM stock_moves WHERE ref = ?1 AND reason = 'sale') AS took FROM orders WHERE id = ?1").bind(id).first(); if (!o) return false;
  const back = o.took ? "If its items were set aside, put them back on the shelf." : "Nothing to do.";
  const body = auto === "pay_at_pickup" ? `Order ${id} cancelled: nobody confirmed it in time. ${o.took ? back : "If you set it aside, put it back on the shelf."}`
    : auto === "ready_unpaid" ? `Order ${id} cancelled: nobody picked it up. Put its items back on the shelf.`
    : `Order ${id} cancelled. ${back}`;   // owner 2026-12-17: who and why stay on the order page
  // a pickup or reminder push still waiting (quiet hours) for this order is taken back: it would ring about a closed order
  await db.prepare("UPDATE alerts SET status = 'undone', detail = 'order cancelled' WHERE order_id = ?1 AND audience = 'owner' AND status = 'waiting' AND kind IN ('new_pickup','not_collected')").bind(id).run();
  return write(db, { kind: "cancelled_order", op: `cancel:${id}`, order_id: id, body: body + linkTo(env, origin, `/admin/o/${id}`), at_iso: quietUntil(s, now), recipient: s.owner_phone, actor: by || "store", cap: auto ? HOURLY_CAP : 0 });
}
// several pickup requests cleared as junk in one tap: one push for the lot
export async function bulkCancelAlert(env, { ids, by, note, op }, origin, now = new Date()) {
  const db = env.DB, s = await teamOn(db); if (!s || !ids.length) return false;
  const list = ids.length > 6 ? ids.slice(0, 6).join(", ") + ` and ${ids.length - 6} more` : ids.join(", ");
  const body = `${plural(ids.length, "junk pickup request")} cleared: ${list}. Nothing to do.${linkTo(env, origin, "/admin")}`;   // owner 2026-12-17
  return write(db, { kind: "cancelled_order", op: `bulk:${op}`, body, at_iso: quietUntil(s, now), recipient: s.owner_phone, actor: by || "store" });
}

// ---- 3. not picked up yet: 3 days after ready, and 2 days before the hold ends ----
// Measured from when it was made ready (COALESCE(ready_at, updated_at), as the expiry sweep measures). The op carries that time, so
// an order taken back and made ready again is reminded again. The hold warning is only for an order the sweep would really let go
// (unpaid, pay at pickup, with an expiry); once inside the last 2 days the 3-day one is skipped, so a late start never sends both.
const iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
const day = ms => new Date(ms).toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric", timeZone: TZ });
export async function pickupNudges(env, s, now = new Date(), origin = "") {
  const db = env.DB, t = now.getTime(), warnAt = (READY_HOLD_DAYS - HOLD_WARN_DAYS) * 864e5;
  const rows = (await db.prepare(`SELECT id, name, phone, total_cents, paid_cents, pay_status, pay_expires_at, COALESCE(ready_at, updated_at) AS r FROM orders
    WHERE status = 'ready' AND COALESCE(ship_service, '') <> 'Local delivery' AND release_op IS NULL AND cancel_op IS NULL AND COALESCE(ready_at, updated_at) <= ?1 AND COALESCE(ready_at, updated_at) > ?2 ORDER BY r LIMIT 50`)
    .bind(iso(t - NUDGE_DAYS * 864e5), iso(t - READY_HOLD_DAYS * 864e5)).all()).results;
  // the first run after deploy only marks the time (settings team_nudge_since): a reminder is due only if its moment (3 days after
  // ready, or 2 days before the hold ends) came after it, so the shop's older ready orders do not all ring at once (breaker 2026-12-13)
  await db.prepare(`INSERT INTO settings (key, value, updated_by, updated_at) VALUES ('team_nudge_since', ?1, 'alerts', ${NOW}) ON CONFLICT(key) DO NOTHING`).bind(iso(t)).run();
  const since = Date.parse(await db.prepare("SELECT value FROM settings WHERE key = 'team_nudge_since'").first("value"));
  const quiet = quietUntil(s, now); let n = 0;
  for (const o of rows) {
    const r = Date.parse(String(o.r).replace(/Z?$/, "Z")), age = t - r, held = o.pay_status === "pay_at_pickup" && !(o.paid_cents > 0) && !!o.pay_expires_at;
    const ph = String(o.phone || "").trim(), call = ph ? `Call ${clip(String(o.name || "").trim().split(/\s+/)[0], 20) || "the customer"} at ${clip(ph, 24)}.` : "Call the customer.", link = linkTo(env, origin, `/admin/o/${o.id}`);
    if (held && age >= warnAt) { if (r + warnAt >= since) n += +(await write(db, { kind: "not_collected", op: `hold2:${o.id}:${o.r}`, order_id: o.id, at_iso: quiet, recipient: s.owner_phone,
      body: `Order ${o.id}: last day to pick it up is ${day(r + (READY_HOLD_DAYS - 1) * 864e5)}. ${call}${link}` })); }
    else if (r + NUDGE_DAYS * 864e5 >= since) n += +(await write(db, { kind: "not_collected", op: `ready3:${o.id}:${o.r}`, order_id: o.id, at_iso: quiet, recipient: s.owner_phone,
      body: `Order ${o.id} still not picked up. ${call}${link}` }));
  }
  return n;
}

// ---- 4. out of stock: one push per item running out, items out together in one push ----
// Owner 2026-12-17: no low-stock warnings and no counts to read; a push only when an item reaches 0, telling them to add stock.
// The state lives in settings (LOW_KEY): {"m": the last stock move seen, "s": {sku: "low"|"out"}} for every item on sale at or
// below its warn level. A run reads the state, the newest move id and the items at or below their level in one batch (one
// snapshot), then: an item newly low (or newly at 0) that has a stock move since the last run has crossed; an item that got there
// with no move (its warn level raised, switched on) is only noted; an item back above its level is taken off, so its next fall
// counts again. The state is written by compare-and-set and the push in the same batch only if that write won: two runs at
// once push once, and the loser looks again. The very first run only notes what is low already (no flood on the day it ships).
export async function lowStockWatch(env, origin = "", now = new Date()) {
  const db = env.DB, s = await teamOn(db); if (!s) return 0;
  const M = `COALESCE((SELECT CAST(json_extract(value, '$.m') AS INTEGER) FROM settings WHERE key = '${LOW_KEY}'), 9e18)`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const [st, mx, low] = await db.batch([
      db.prepare(`SELECT value FROM settings WHERE key = '${LOW_KEY}'`),
      db.prepare("SELECT COALESCE(MAX(id), 0) AS m FROM stock_moves"),
      // breaker 2026-12-17: only items customers can see (priced, not a REMOVE marker, photo approved: catalog.js liveShown), and only
      // when a sale took the last one; "Gone" or a count to 0 is staff saying it is missing, not a reason to tell them to restock
      db.prepare(`SELECT p.sku, p.name, EXISTS (SELECT 1 FROM stock_moves sm WHERE sm.sku = p.sku AND sm.id > ${M} AND sm.reason = 'sale') AS moved FROM products p WHERE p.active = 1 AND p.stock <= 0 AND p.price_cents > 0 AND p.price_cents <> 999900 AND COALESCE(p.photo_ok, 0) = 1 AND LOWER(TRIM(p.name)) <> 'remove' ORDER BY p.name`),
    ]);
    const old = st.results[0] ? st.results[0].value : null, m = mx.results[0].m, next = {}, crossed = [];
    let prev = {}; try { prev = (JSON.parse(old || "{}") || {}).s || {}; } catch {}
    for (const p of low.results) {
      next[p.sku] = "out";
      if (old !== null && p.moved && prev[p.sku] !== "out") crossed.push(p);
    }
    const value = JSON.stringify({ m, s: next });
    if (old === null) { await db.prepare(`INSERT INTO settings (key, value, updated_by, updated_at) VALUES ('${LOW_KEY}', ?1, 'alerts', ${NOW}) ON CONFLICT(key) DO NOTHING`).bind(value).run(); return 0; }
    if (value === old) return 0;
    const stmts = [db.prepare(`UPDATE settings SET value = ?2, updated_by = 'alerts', updated_at = ${NOW} WHERE key = '${LOW_KEY}' AND value = ?1`).bind(old, value)];
    if (crossed.length) {
      const words = crossed.map(p => clip(p.name, 48)), link = linkTo(env, origin, "/admin");
      let list = words[0];   // as many names as fit, then "and N more", so the link at the end is never cut off
      for (let i = 1; i < words.length; i++) { if ((list + "; " + words[i]).length > 480 - link.length) { list += `; and ${words.length - i} more`; break; } list += "; " + words[i]; }
      stmts.push(db.prepare(`INSERT INTO alerts (channel, audience, recipient, kind, body, send_after, op, actor) SELECT 'sms', 'owner', ?1, 'low_stock', ?2, COALESCE(?3, ${NOW}), ?4, 'store' WHERE changes() = 1`)
        .bind(String(s.owner_phone || ""), `Out of stock: ${list}. Add as many as you can: Stock, then Receive.${link}`.slice(0, 640), quietUntil(s, now), `low:${m}:${crossed.map(p => p.sku).join(",")}`.slice(0, 200)));
    }
    const res = await db.batch(stmts);
    if (res[0].meta.changes) return crossed.length;
  }
  return 0;
}

// ---- 5. the morning count: one section a day ----
// Sections are the shop's categories that have items on sale (active), in their own order. The day picks one: days since
// 1970-01-01 (shop time) modulo how many there are, so every section comes round in turn. Sent once a day (op count:<date>), from
// 9:00 until noon shop time, so a missed 9:00 run is made up by the next and a late start never pushes in the evening.
export const COUNT_FROM_HOUR = 9, COUNT_UNTIL_HOUR = 12;
export async function countSections(db) {
  return (await db.prepare("SELECT c.id, c.name, COUNT(p.sku) AS n FROM categories c JOIN products p ON p.category_id = c.id AND p.active = 1 WHERE c.active = 1 GROUP BY c.id ORDER BY c.sort, c.id").all()).results;
}
export const sectionFor = (sections, date) => sections.length ? sections[Math.floor(Date.parse(date + "T00:00:00Z") / 864e5) % sections.length] : null;
export async function countReminder(env, s, now = new Date(), origin = "") {
  if (s.count_reminders !== "1") return false;
  const l = local(now); if (l.hour < COUNT_FROM_HOUR || l.hour >= COUNT_UNTIL_HOUR) return false;
  const db = env.DB, sec = sectionFor(await countSections(db), l.date); if (!sec) return false;
  return write(env.DB, { kind: "count_reminder", op: `count:${l.date}`, recipient: s.owner_phone,
    body: `Today's count: ${clip(sec.name, 40)}, ${plural(sec.n, "item")}. Count that section in the back office (Count mode).${linkTo(env, origin, "/admin")}` });
}

// The 10-minute cron's part (src/worker.js scheduled): reminders, the morning count and the low-stock look. Never throws.
export async function teamSweep(env, now = new Date()) {
  const s = await teamOn(env.DB).catch(() => null); if (!s) return { off: true };
  const out = {};
  for (const [k, f] of [["nudged", () => pickupNudges(env, s, now)], ["count", () => countReminder(env, s, now)], ["low", () => lowStockWatch(env, "", now)]]) {
    try { out[k] = await f(); } catch (e) { console.error(JSON.stringify({ at: "team-alerts", step: k, message: String(e && e.message || e) })); }
  }
  return out;
}
