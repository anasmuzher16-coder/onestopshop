// The owner app, phase 1 (dashboard-council/PLAN.md): "the shop asks, you tap". Routes under /api/admin/app/, reached only through
// admin() (src/admin.js) after its sign-in, same-site and request-marker checks. One question at a time; every tap is one guarded
// D1 batch keyed by the tap's own op, so a double tap, a retry or a second phone counts once and the loser sees "already done".
//
// The local delivery order, end to end (pay by e-transfer before delivery, or cash at the door):
//   placed   status 'pending', pay 'pay_at_pickup', pay_choice set; nothing taken (src/checkout.js)
//   look     the shop finds each line: "Got it" takes that line off the count and holds it; "Not here" marks it missing
//   send     the owner (or a can_confirm person) says yes: the rest is taken (takeForReady), deliver_on is set, the customer's
//            text waits out a 10 s Undo
//   money    e-transfers ticked in once they land (partial allowed); refunds owed on cancelled orders ticked when sent back
//   run      on its day: handed over (cash collected at the door), or "Can't hand over" (kept for the next run)
// No delivery order ever cancels itself (src/pay.js), and a cancel with money in always records what is owed back (src/admin.js).
import * as rates from "../public/rates-core.js";
import { splitReady, pickupCol, counterCol } from "./split.js";
import { queueAlert, UNDO_S, smsReady, pushReady, optOut, testPush } from "./alerts.js";
import { mailReady } from "./email.js";
import { strictAddr } from "./email.js";
import { IMG_VERSIONS } from "./catalog.js";
import { moneyNote, dijjiNote } from "./ledger.js";
import { teamProblem } from "./staff.js";

const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ','now')";
const LOCAL = "Local delivery", TZ = "America/Toronto";
const parse = s => { try { const v = JSON.parse(s || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
const cleanOp = v => typeof v === "string" && /^[A-Za-z0-9-]{16,64}$/.test(v) ? v : null;
const money = c => "$" + (c / 100).toFixed(2);
const first = name => String(name || "").trim().split(/\s+/)[0] || "there";
// An sms: link that opens the phone's Messages app to the customer with the words filled in. "?&body=" is the form both iPhone and
// Android read. A 10-digit North American number gets +1. Null for anything that is not a phone number.
export const smsHref = (phone, body) => { let d = String(phone || "").replace(/[^\d+]/g, ""); if (/^\d{10}$/.test(d)) d = "+1" + d; else if (/^1\d{10}$/.test(d)) d = "+" + d;
  return /^\+\d{10,15}$/.test(d) ? `sms:${d}?&body=${encodeURIComponent(String(body || ""))}` : null; };
export const who = a => a === "owner" ? "The owner" : String(a || "").replace(/ #\d+$/, "").replace(/^preview \(open\) \S+ \((.*)\)$/, "$1");

// ---- is migration 0015 in? (the preview runs against the shared database, which may be behind this code) ----
let ready = false, checkedAt = 0;
export async function appReady(db) {
  if (ready) return true;
  if (Date.now() - checkedAt < 20000) return false;
  checkedAt = Date.now();
  ready = await db.prepare("SELECT o.pay_choice, o.refund_owed_cents, s.long, st.role, a.id, p.stock_checked_at FROM orders o, sessions s, staff st, alerts a, products p LIMIT 0").all().then(() => true, () => false);
  return ready;
}

// ---- settings (PLAN.md section 12), every one editable in the app ----
export const APP_DEFAULTS = { delivery_requests: "0", etransfer_email: "", delivery_days: "1,2,3,4,5,6", delivery_window: "4 to 8 pm", text_cutoff_hour: "19", min_order_cents: "2500", cap_bowls: "3", owner_phone: "", shop_email: "", alerts_on: "1",
  // the owner's answers at sign-up (the one-time sign-up page, removed after use; owner 2026-12-04: "I want Anjel's questions built into his sign up"). "" is "not sure yet".
  //   delivery_drivers  {"1":"me","6":12}: who drives on each delivery day, "me" (the owner) or an active staff id; the run card says who
  //                     drives today. The name is looked up when shown, only among active staff (driverMap below)
  //   cash_float_cents  change the driver carries; the run card says to take it. "0" none
  //   etransfer_autodeposit  yes / no: Autodeposit on for etransfer_email (records; the money check relies on it)
  //   shisha_delivery   "1" shisha may go by our local delivery (src/checkout.js, public/app.js); "0" shisha stays a pickup
  //   legal_name, hst_number  the terms page's "Who you are buying from" (a TBD mark and an app flag while blank)
  //   till_cash         driver_till / ring_in: how cash taken at the door reaches the till (records)
  //   orders_backup     the one other person who may send orders (their staff row has can_confirm), or "none": only him
  //   pickup_hours, shop_phone  his own words for the counter's hours and number. shop_phone, when it is a whole North American number
  //                     other than the printed one, replaces 519-255-2222 on every page (src/worker.js counterFacts, public/app.js ownNumber;
  //                     roadmap 1.9; emails and texts still print the built-in one). pickup_hours is a record only: the site's hours come
  //                     from one table (public/rates-core.js SHOP_HOURS) until a structured hours setting exists
  delivery_drivers: "", cash_float_cents: "", etransfer_autodeposit: "", shisha_delivery: "0", legal_name: "", hst_number: "", till_cash: "", orders_backup: "", pickup_hours: "", shop_phone: "",
  // team pushes (src/team.js, owner 2026-12-13): one Pushover account per store. store_location names the store in the push title
  // ("One Stop Shop Wyandotte"); a second store later gets its own keys (alerts.js pushKeys). count_reminders "0" stops the morning count push
  store_location: "Wyandotte", count_reminders: "0" };   // owner 2026-12-17: no counting pushes by default
// Someone who stops qualifying as the named "who else can send orders" (orders_backup) is cleared from it, so the setting never names
// a person who cannot send or is gone: losing "Can send orders", being made an owner (who sends already), or being removed. keeps is
// true while they still qualify (can_confirm on, role staff, still on the team). Statements for the same batch as the change (Office >
// Team, its Remove, and the People list all use it), so a new person later added under the same name never inherits the pick.
export const backupDropped = (db, st, keeps, actor) => keeps ? [] : [
  db.prepare(`UPDATE settings SET value = '', updated_by = ?2, updated_at = ${NOW} WHERE key = 'orders_backup' AND lower(value) = lower(?1)`).bind(st.name, actor),
  db.prepare("INSERT INTO audit_log (actor, action, target, before, after) SELECT ?1, 'settings.orders_backup', 'settings', ?2, ?3 WHERE changes() = 1").bind(actor, JSON.stringify({ value: st.name }), JSON.stringify({ value: "" }))];
export const phoneish = v => /^\+?[\d\s().-]{10,20}$/.test(v) && v.replace(/\D/g, "").length >= 10;
export const VALID = {
  delivery_requests: v => v === "0" || v === "1", alerts_on: v => v === "0" || v === "1",
  etransfer_email: v => v === "" || (strictAddr(v) && v.length <= 120), shop_email: v => v === "" || (strictAddr(v) && v.length <= 120),
  delivery_days: v => /^[0-6](,[0-6]){0,6}$/.test(v) && new Set(v.split(",")).size === v.split(",").length,
  delivery_window: v => /^[\p{L}\p{N} :.,-]{3,30}$/u.test(v),
  text_cutoff_hour: v => /^\d{1,2}$/.test(v) && +v >= 12 && +v <= 23, min_order_cents: v => /^\d{1,6}$/.test(v) && +v <= 100000,
  cap_bowls: v => /^[1-9]\d?$/.test(v),   // at least 1: a cap of 0 would show every bowl sold out online while the page data says in stock (breaker, 2026-12-04)
  owner_phone: v => v === "" || phoneish(v),
  delivery_drivers: v => { if (v === "") return true; if (v.length > 400) return false; let o; try { o = JSON.parse(v); } catch { return false; } return !!o && typeof o === "object" && !Array.isArray(o) && Object.entries(o).every(([d, n]) => /^[0-6]$/.test(d) && ((typeof n === "string" && (/^me$/i.test(n) || /^[1-9]\d{0,8}$/.test(n))) || (Number.isInteger(n) && n > 0 && n < 1e9))); },
  cash_float_cents: v => v === "" || (/^\d{1,6}$/.test(v) && +v <= 100000),
  etransfer_autodeposit: v => v === "" || v === "yes" || v === "no",
  shisha_delivery: v => v === "0" || v === "1",
  legal_name: v => v === "" || /^[\p{L}\p{N}][\p{L}\p{N} .,'&()-]{1,79}$/u.test(v),
  hst_number: v => v === "" || /^\d{9}( ?RT ?\d{4})?$/.test(v),
  till_cash: v => v === "" || v === "driver_till" || v === "ring_in",
  orders_backup: v => v === "" || v === "none" || /^[\p{L}\p{M}][\p{L}\p{M} .'-]{0,29}$/u.test(v),
  pickup_hours: v => v === "" || /^[\p{L}\p{N} :.,;-]{3,120}$/u.test(v),
  shop_phone: v => v === "" || phoneish(v),
  store_location: v => /^[\p{L}][\p{L} .'-]{1,29}$/u.test(v), count_reminders: v => v === "0" || v === "1",
};
export async function appSettings(db) {
  const rows = (await db.prepare(`SELECT key, value FROM settings WHERE key IN (${Object.keys(APP_DEFAULTS).map(() => "?").join(",")})`).bind(...Object.keys(APP_DEFAULTS)).all()).results;
  return { ...APP_DEFAULTS, ...Object.fromEntries(rows.map(r => [r.key, r.value])) };
}
// Delivery requests (e-transfer or cash) are taken only when the owner switched them on and the database has migration 0015.
let onCache = { at: 0, v: null };
export async function deliveryWays(env, fresh = false) {
  if (!fresh && onCache.v && Date.now() - onCache.at < 30000) return onCache.v;
  let v = { on: false, etransfer: false, cash: false, min_cents: 0, window: APP_DEFAULTS.delivery_window };
  try {
    if (await appReady(env.DB)) { const s = await appSettings(env.DB); v.legal_name = s.legal_name; v.hst_number = s.hst_number; v.pickup_hours = s.pickup_hours; v.shop_phone = s.shop_phone;   // his own words for the hours and number (/setup), printed in the footer and checkout (roadmap 1.9)
      // "solo": he said only he sends orders (orders_backup "none"), so an order waits while he is away (the checkout says so)
      if (s.delivery_requests === "1") v = { ...v, on: true, etransfer: !!s.etransfer_email, cash: true, min_cents: +s.min_order_cents || 0, window: s.delivery_window, days: s.delivery_days, etransfer_email: s.etransfer_email, cut: +s.text_cutoff_hour || 19,
        shisha: s.shisha_delivery === "1", solo: s.orders_backup === "none" }; }
  } catch {}
  onCache = { at: Date.now(), v };
  return v;
}

// ---- the shop's clock ----
// Test suites may pin "now" with X-OSS-Test-Now, only on a local store with SAMPLES_TEST_ONLY=1 and never with LIVE=1 (as samples).
export function shopNow(env, request, url) {
  const t = request && request.headers.get("X-OSS-Test-Now");
  if (t && env.SAMPLES_TEST_ONLY === "1" && env.LIVE !== "1" && url && ["127.0.0.1", "localhost"].includes(url.hostname) && Number.isFinite(Date.parse(t))) return new Date(t);
  return new Date();
}
export function local(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short" }).formatToParts(d).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour % 24, dow: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}
const addDays = (date, n) => { const [y, m, d] = date.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const dowOf = date => new Date(date + "T12:00:00Z").getUTCDay();
// The next run strictly after `date` on one of the delivery days (the plan's next-day run).
export function nextRun(settings, date) {
  const days = new Set(String(settings.delivery_days || APP_DEFAULTS.delivery_days).split(",").map(Number));
  for (let i = 1; i <= 7; i++) { const d = addDays(date, i); if (days.has(dowOf(d))) return d; }
  return addDays(date, 1);
}
export const dayWords = (date, today) => date === today ? "today" : date === addDays(today, 1) ? "tomorrow" : "on " + new Date(date + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "long", timeZone: "UTC" });
// Quiet hours for texts to the owner: after the cut-off, or before 9 am, a text waits until 9 am shop time.
export function quietUntil(settings, now) {
  const l = local(now), cut = +settings.text_cutoff_hour || 19;
  if (l.hour >= 9 && l.hour < cut) return null;
  const day = l.hour >= cut ? addDays(l.date, 1) : l.date;
  for (const off of [4, 5]) { const t = new Date(`${day}T${String(9 + off).padStart(2, "0")}:00:00Z`); if (local(t).hour === 9) return t.toISOString().slice(0, 19) + "Z"; }
  return null;
}

// What the team's tablet reads about a delivery order (owner 2026-12-16: "who ordered what, and where it is going"): the items
// with their counts, as many as fit, then "and N more", and the street with the city and postal code.
const squash = (v, n) => { v = String(v || "").replace(/\s+/g, " ").trim(); return v.length > n ? v.slice(0, n - 1) + "…" : v; };
export function itemsWords(items, room = 220) {
  const list = (items || []).filter(i => i && i.name && +i.qty > 0), units = list.reduce((t, i) => t + +i.qty, 0);
  if (!list.length) return "";
  const words = list.map(i => `${squash(i.name, 72)}${+i.qty > 1 ? " x" + +i.qty : ""}`);
  let out = words[0];
  for (let k = 1; k < words.length; k++) { if ((out + ", " + words[k]).length > room) { out += `, and ${words.length - k} more`; break; } out += ", " + words[k]; }
  return `${units} ${units === 1 ? "item" : "items"} (${out})`;
}
export const whereWords = a => [squash(a.line1, 60), [squash(a.city, 40), squash(a.postal, 8).toUpperCase()].filter(Boolean).join(" ")].filter(Boolean).join(", ");
const payWords = o => o.pay_choice === "etransfer" ? "e-transfer" : "cash at the door";
const deliveryItems = async (db, id) => (await db.prepare("SELECT name, qty FROM order_items WHERE order_id = ? AND pickup = 0 ORDER BY sku").bind(id).all()).results;
const teamLink = (env, url, id) => { const o = String(env.SITE_ORIGIN || (url && url.origin) || "").replace(/\/$/, ""); return /^https?:\/\/[^\s]+$/.test(o) ? ` ${o}/admin/o/${id}` : ""; };

// ---- alerts for a new delivery request (called by src/checkout.js) ----
export async function newRequestAlerts(env, o, origin) {
  const db = env.DB; if (!(await appReady(db))) return;
  const s = await appSettings(db), now = new Date(), a = parse(o.address), quiet = quietUntil(s, now);
  const link = `${String(env.SITE_ORIGIN || origin || "").replace(/\/$/, "")}/admin/o/${o.id}`;
  const area = whereWords(a) || [a.city, String(a.postal || "").slice(0, 3)].filter(Boolean).join(" ");
  const pays = payWords(o), what = itemsWords(o.items);
  const stmts = [
    queueAlert(db, { audience: "customer", recipient: o.phone || "", kind: "order_placed", order_id: o.id, body: `One Stop Shop: order ${o.id} is in. We check the shelf, then text you to confirm. Nothing is paid yet.` }),
    queueAlert(db, { audience: "owner", recipient: s.owner_phone, kind: "new_order", order_id: o.id, at_iso: quiet, body: `New delivery order: ${what ? what + ", " : ""}${money(o.total_cents)}. Find the items, then tap Got it, set aside. ${link}` }),   // owner 2026-12-17: one thing to do
    queueAlert(db, { audience: "shop", recipient: "shop device", kind: "look", order_id: o.id, body: `Look for order ${o.id}` }),
  ];
  // the shop inbox (shop_email, else OWNER_EMAIL) already gets the full new-order email (src/pay.js receipt); the push falls back to email by itself (src/alerts.js)
  await db.batch(s.alerts_on === "1" ? stmts : [stmts[0], stmts[2]]);
}

// ---- the routes ----
export async function appRoute(c) {
  const { request, env, url, db, session, json } = c, method = request.method, path = c.path.replace(/^\/app/, ""), actor = session.actor;
  if (!(await appReady(db))) return json({ error: "The app is not available right now. Try again in a few minutes.", needs_migration: true }, 503);
  const canConfirm = !!(session.owner || session.can_confirm);
  const body = method === "GET" ? {} : await request.json().catch(() => ({}));
  const settings = await appSettings(db), now = shopNow(env, request, url), today = local(now).date;
  const audit = (action, target, before, after) => db.prepare("INSERT INTO audit_log (actor, action, target, before, after) VALUES (?,?,?,?,?)").bind(actor, action, target, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null);
  const auditIf = (action, target, before, after) => db.prepare("INSERT INTO audit_log (actor, action, target, before, after) SELECT ?,?,?,?,? WHERE changes() = 1").bind(actor, action, target, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null);
  const ONLY = "Only the owner sends orders and ticks money in. Ask them, or set it aside for them.";
  let m;

  if (path === "/home" && method === "GET") return json(await home(db, session, settings, today, url.searchParams.get("focus"), env));

  // "Text them": a customer text no service sends goes from the shop's own phone (roadmap 1.3). Tapping the button opens Messages
  // with the words filled in and ticks the text as sent by that person; Undo within 10 minutes puts it back on the card.
  if ((m = path.match(/^\/alerts\/(\d{1,12})\/(texted|untexted)$/)) && method === "POST") {
    if (!canConfirm) return json({ error: "Only the owner, or someone who can send orders, texts customers." }, 403);
    const id = +m[1];
    if (m[2] === "texted") {
      const r = await db.prepare(`UPDATE alerts SET status = 'sent', detail = ?2, sent_at = ${NOW} WHERE id = ?1 AND audience = 'customer' AND channel = 'sms' AND status = 'waiting' AND send_after <= ${NOW}`).bind(id, "texted by hand by " + who(actor)).run();
      return r.meta.changes ? json({ ok: true }) : json({ error: "That text is already done.", already: true }, 409);
    }
    const r = await db.prepare(`UPDATE alerts SET status = 'waiting', detail = NULL, sent_at = NULL WHERE id = ?1 AND audience = 'customer' AND status = 'sent' AND detail LIKE 'texted by hand by %' AND sent_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-10 minutes')`).bind(id).run();
    return r.meta.changes ? json({ ok: true }) : json({ error: "Too late to undo here." }, 409);
  }

  // one order, for a link from a text that is no longer on the cards (already sent, or cancelled): who did it and when
  if ((m = path.match(/^\/orders\/([A-Z0-9]{3,12})$/)) && method === "GET") {
    const o = await db.prepare("SELECT id, name, status, pay_status, confirmed_at, confirmed_by, delivered_at, delivered_by, cancelled_at, cancelled_by, deliver_on, total_cents, paid_cents FROM orders WHERE id = ?").bind(m[1]).first();
    return o ? json({ order: { ...o, confirmed_by: who(o.confirmed_by), delivered_by: who(o.delivered_by), cancelled_by: who(o.cancelled_by) } }) : json({ error: "No such order." }, 404);
  }

  if ((m = path.match(/^\/orders\/([A-Z0-9]{3,12})\/(send|unsend|ask|line|money|unmoney|refund-sent|handover|unhandover|cant|counter)$/)) && method === "POST") {
    const id = m[1], act = m[2], op = cleanOp(body.op);
    if (!op) return json({ error: "Refresh and tap again." }, 400);
    const o = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first();
    if (o && act === "refund-sent") {   // any order with money owed back, delivery or not
      if (!canConfirm) return json({ error: ONLY }, 403);
      const res = await db.batch([db.prepare(`UPDATE orders SET refund_sent_at = ${NOW}, updated_at = ${NOW} WHERE id = ? AND refund_owed_cents > 0 AND refund_sent_at IS NULL`).bind(id), auditIf("order.refund_sent", id, null, { amount_cents: o.refund_owed_cents, op })]);
      return res[0].meta.changes ? json({ ok: true }) : json({ error: "Already ticked as sent back.", already: true }, 409);
    }
    if (!o || o.ship_service !== LOCAL) return json({ error: "No such delivery order." }, 404);
    // a tap whose answer was lost and is sent again (same op) answers ok and changes nothing
    if (["money", "unmoney", "cant", "handover", "ask", "counter"].includes(act) && await db.prepare("SELECT 1 AS y FROM audit_log WHERE target = ? AND json_extract(after, '$.op') = ? LIMIT 1").bind(id, op).first("y")) return json({ ok: true, replayed: true });
    const done = () => json({ error: o.confirmed_at ? `${who(o.confirmed_by)} sent this at ${hm(o.confirmed_at)}.` : o.status === "cancelled" ? `${who(o.cancelled_by) || "Someone"} cancelled this order.` : "This order changed. It is up to date now.", already: true }, 409);
    const isRequest = o.status === "pending" && o.pay_status === "pay_at_pickup" && !o.release_op && !o.cancel_op && !o.confirmed_at;
    const items = (await db.prepare(`SELECT i.sku, i.name, i.qty, ${await pickupCol(db, "i.")}, COALESCE(p.stock, 0) AS stock, EXISTS (SELECT 1 FROM stock_moves sm WHERE sm.ref = i.order_id AND sm.sku = i.sku AND sm.reason = 'sale') AS held FROM order_items i LEFT JOIN products p ON p.sku = i.sku WHERE i.order_id = ? ORDER BY i.sku`).bind(id).all()).results;
    const missing = parse(o.missing);

    // The shisha held at the counter (roadmap 1.5) ends one of two ways: the customer picked it up and paid ("paid": anyone in the
    // shop), or never came, so it goes back on the shelf ("back": the owner or a can_confirm person; the stock taken at send returns)
    if (act === "counter") {
      const outcome = body.outcome === "paid" ? "paid" : body.outcome === "back" ? "back" : null;
      if (!outcome) return json({ error: "Send outcome: paid or back." }, 400);
      if (outcome === "back" && !canConfirm) return json({ error: "Only the owner, or the person he lets send orders, puts shisha back on the shelf." }, 403);
      if (!(o.counter_cents > 0) || !o.confirmed_at || o.status === "cancelled") return json({ error: "Nothing is waiting at the counter for this order." }, 409);
      if (o.counter_done_at) return json({ error: `${who(o.counter_done_by)} already ${o.counter_outcome === "back" ? "put it back on the shelf" : "marked it picked up"} at ${hm(o.counter_done_at)}.`, already: true }, 409);
      const back = outcome === "back" ? items.filter(i => i.pickup && i.held) : [], gone = outcome === "paid" ? items.filter(i => i.pickup && i.held) : [];
      const res = await db.batch([
        db.prepare(`UPDATE orders SET counter_done_at = ${NOW}, counter_done_by = ?2, counter_outcome = ?3, updated_at = ${NOW} WHERE id = ?1 AND counter_done_at IS NULL AND counter_cents > 0 AND confirmed_at IS NOT NULL AND status IN ('ready','collected')`).bind(id, actor, outcome),
        auditIf("order.counter_" + outcome, id, null, { counter_cents: o.counter_cents, op }),
        ...back.flatMap(i => [
          db.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor) SELECT ?1, ?2, 'released', ?3, ?4 WHERE EXISTS (SELECT 1 FROM orders WHERE id = ?3 AND counter_outcome = 'back' AND counter_done_by = ?4) AND NOT EXISTS (SELECT 1 FROM stock_moves WHERE ref = ?3 AND sku = ?1 AND reason = 'released')").bind(i.sku, i.qty, id, actor),   // stock_moves.op is unique: the tap's op lives in the audit row
          db.prepare(`UPDATE products SET stock = stock + ?2, updated_at = ${NOW} WHERE sku = ?1 AND changes() = 1`).bind(i.sku, i.qty)]),
        // picked up and paid: the shisha is the counter's sale now, not the order's, so cancelling the delivered rest later never puts it
        // back (TAKEN_SQL counts the order's own sale less released moves). The stock count itself does not change: +qty, -qty.
        ...gone.flatMap(i => [
          db.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor) SELECT ?1, ?2, 'released', ?3, ?4 WHERE EXISTS (SELECT 1 FROM orders WHERE id = ?3 AND counter_outcome = 'paid' AND counter_done_by = ?4) AND NOT EXISTS (SELECT 1 FROM stock_moves WHERE ref = ?3 AND sku = ?1 AND reason = 'released')").bind(i.sku, i.qty, id, actor),
          db.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor) SELECT ?1, -?2, 'sale', 'counter ' || ?3, ?4 WHERE changes() = 1").bind(i.sku, i.qty, id, actor)]),
      ]);
      if (!res[0].meta.changes) return json({ error: "This order changed. It is up to date now.", already: true }, 409);
      // shisha the customer may have paid for, marked put back: Dijji hears it as it happens (src/ledger.js), once per order; the
      // statement flags it when money was recorded for it, and the customer's handed-over email shows the outcome
      if (outcome === "back") await dijjiNote(env, `shisha-back:${id}`, id, `order ${id}: the shisha held at the counter was put back on the shelf by ${who(actor)}`,
        [["Order", id], ["Shisha at the counter", money(o.counter_cents)], ["Paid in on the order", money(o.paid_cents || 0)], ["Order total, delivered lines", money(o.total_cents)], ["Put back by", who(actor).replace(/[<>&"']/g, "")]]);
      return json({ ok: true, outcome, cents: o.counter_cents });
    }

    if (act === "ask") {
      if (!isRequest) return done();
      await db.batch([db.prepare(`UPDATE orders SET look_asked_at = ${NOW}, updated_at = ${NOW} WHERE id = ? AND look_asked_at IS NULL`).bind(id), auditIf("order.ask_look", id, null, { op }),
        queueAlert(db, { audience: "shop", recipient: "shop device", kind: "look_asked", order_id: id, body: `${who(actor)} asked: look for order ${id}`, op, actor })]);
      return json({ ok: true });
    }

    if (act === "line") {   // the shop's look at the shelf, one line at a time
      if (!isRequest) return done();
      const it = items.find(i => i.sku === body.sku); if (!it) return json({ error: "That item is not on this order." }, 404);
      if (body.found === true) {
        if (!it.held) {
          const ref = `look ${id}`;
          await db.batch([
            // they are looking at it: a count lower than the order is written up to it first (a count move, with their name)
            db.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor) SELECT sku, ?2 - stock, 'count', ?3, ?4 FROM products WHERE sku = ?1 AND stock < ?2 AND NOT EXISTS (SELECT 1 FROM stock_moves WHERE ref = ?5 AND sku = ?1 AND reason = 'sale') AND EXISTS (SELECT 1 FROM orders WHERE id = ?5 AND status = 'pending' AND cancel_op IS NULL AND release_op IS NULL AND confirmed_at IS NULL)").bind(it.sku, it.qty, ref, actor, id),
            db.prepare(`UPDATE products SET stock = ?2, updated_at = ${NOW} WHERE sku = ?1 AND stock < ?2 AND NOT EXISTS (SELECT 1 FROM stock_moves WHERE ref = ?5 AND sku = ?1 AND reason = 'sale') AND EXISTS (SELECT 1 FROM orders WHERE id = ?5 AND status = 'pending' AND cancel_op IS NULL AND release_op IS NULL AND confirmed_at IS NULL)`).bind(it.sku, it.qty, null, null, id),
            db.prepare(`UPDATE products SET stock = stock - ?1, stock_checked_at = ${NOW}, updated_at = ${NOW} WHERE sku = ?2 AND stock >= ?1 AND EXISTS (SELECT 1 FROM orders WHERE id = ?3 AND status = 'pending' AND cancel_op IS NULL AND release_op IS NULL AND confirmed_at IS NULL) AND NOT EXISTS (SELECT 1 FROM stock_moves WHERE ref = ?3 AND sku = ?2 AND reason = 'sale')`).bind(it.qty, it.sku, id),
            db.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor, op) SELECT ?2, -?1, 'sale', ?3, ?4, ?5 WHERE changes() = 1").bind(it.qty, it.sku, id, actor, op),
          ]);
        }
        delete missing[it.sku];
      } else if (body.found === false) { if (it.held) return json({ error: "That one is already set aside." }, 409); missing[it.sku] = it.qty; }
      else return json({ error: "Send found: true or false." }, 400);
      const now = (await db.prepare("SELECT i.sku, EXISTS (SELECT 1 FROM stock_moves sm WHERE sm.ref = i.order_id AND sm.sku = i.sku AND sm.reason = 'sale') AS held FROM order_items i WHERE i.order_id = ?").bind(id).all()).results;
      const all = now.every(i => i.held);
      await db.batch([db.prepare(`UPDATE orders SET missing = ?2, set_aside_at = CASE WHEN ?3 = 1 THEN COALESCE(set_aside_at, ${NOW}) ELSE NULL END, set_aside_by = CASE WHEN ?3 = 1 THEN COALESCE(set_aside_by, ?4) ELSE NULL END, updated_at = ${NOW} WHERE id = ?1`).bind(id, Object.keys(missing).length ? JSON.stringify(missing) : null, all ? 1 : 0, actor),
        audit("order.look", id, null, { sku: it.sku, found: body.found, op })]);
      return json({ ok: true, held: now.filter(i => i.held).map(i => i.sku), missing, set_aside: all });
    }

    if (act === "send") {
      if (!canConfirm) return json({ error: ONLY }, 403);
      if (!isRequest) return done();
      // "Send the rest": lines he says are missing come off the order first (never one already set aside), and the total is redone
      const drop = Array.isArray(body.drop) ? [...new Set(body.drop)].filter(s => items.some(i => i.sku === s && !i.held)) : [];
      // pickup lines (shisha held at the counter, roadmap 1.5) never go with the driver, so they alone are nothing to send
      if (drop.length && items.every(i => i.pickup || drop.includes(i.sku))) return json({ error: "Nothing would be left to send. Cancel the order instead." }, 409);
      if (drop.length) {
        const keep = items.filter(i => !drop.includes(i.sku)), rows = (await db.prepare("SELECT i.sku, i.unit_cents, p.category_id FROM order_items i LEFT JOIN products p ON p.sku = i.sku WHERE i.order_id = ?").bind(id).all()).results, unit = new Map(rows.map(r => [r.sku, r.unit_cents])), catOf = new Map(rows.map(r => [r.sku, r.category_id]));
        // the delivered lines carry the order's figures; the pickup lines left keep their own counter figure with tax
        const sent = keep.filter(i => !i.pickup), subtotal = sent.reduce((t, i) => t + unit.get(i.sku) * i.qty, 0), q = parse(o.ship_quote);
        // the deals are worked out again on what is left (rates-core dropDeal), and the minimum, free delivery and tax follow it
        const line = i => ({ sku: i.sku, cat: catOf.get(i.sku), cents: unit.get(i.sku), qty: i.qty });
        const deal = rates.dropDeal(items.filter(i => !i.pickup).map(line), sent.map(line), rates.dealOf(o)), paid = subtotal - deal, reward = Math.min(o.reward_cents || 0, paid);
        const heldSub = keep.filter(i => i.pickup).reduce((t, i) => t + unit.get(i.sku) * i.qty, 0), counterCents = heldSub ? rates.orderTotals(heldSub, 0, "ON").total : 0, split = await splitReady(db);
        const shipping = Number.isInteger(q.base_fee_cents) ? Math.min(o.shipping_cents, rates.localDue(q.base_fee_cents, paid)) : o.shipping_cents, t = rates.orderTotals(paid - reward, shipping, "ON");   // never more than the customer agreed to
        const res = await db.batch([
          db.prepare(`UPDATE orders SET subtotal_cents = ?2, shipping_cents = ?3, tax_cents = ?4, total_cents = ?5, missing = ?6, reward_cents = ?10, ${split ? "counter_cents = ?9," : ""} updated_at = ${NOW} WHERE id = ?1 AND status = 'pending' AND confirmed_at IS NULL AND cancel_op IS NULL AND total_cents = ?7 AND NOT EXISTS (SELECT 1 FROM stock_moves WHERE ref = ?1 AND reason = 'sale' AND sku IN (SELECT value FROM json_each(?8)))`).bind(id, subtotal, shipping, t.tax, t.total, JSON.stringify(Object.fromEntries(drop.map(s => [s, items.find(i => i.sku === s).qty]))), o.total_cents, JSON.stringify(drop), split ? counterCents : 0, reward),   // the reward written back too, so the deal reads back true (rates.dealOf)
          db.prepare("DELETE FROM order_items WHERE order_id = ?1 AND sku IN (SELECT value FROM json_each(?2)) AND changes() = 1").bind(id, JSON.stringify(drop)),
          audit("order.drop_lines", id, { total_cents: o.total_cents }, { dropped: drop, total_cents: t.total, op }),
        ]);
        if (!res[0].meta.changes) return done();
      }
      // his yes beats the record: a count lower than the order is written up to it, so the take below never fails on an old count
      const left = items.filter(i => !i.held && !drop.includes(i.sku) && i.stock < i.qty);
      if (left.length) await db.batch(left.flatMap(i => [
        db.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor) SELECT sku, ?2 - stock, 'count', ?3, ?4 FROM products WHERE sku = ?1 AND stock < ?2 AND NOT EXISTS (SELECT 1 FROM stock_moves WHERE ref = ?5 AND sku = ?1 AND reason = 'sale') AND EXISTS (SELECT 1 FROM orders WHERE id = ?5 AND status = 'pending' AND cancel_op IS NULL AND release_op IS NULL AND confirmed_at IS NULL)").bind(i.sku, i.qty, `send ${id}`, actor, id),
        db.prepare(`UPDATE products SET stock = ?2, updated_at = ${NOW} WHERE sku = ?1 AND stock < ?2 AND NOT EXISTS (SELECT 1 FROM stock_moves WHERE ref = ?5 AND sku = ?1 AND reason = 'sale') AND EXISTS (SELECT 1 FROM orders WHERE id = ?5 AND status = 'pending' AND cancel_op IS NULL AND release_op IS NULL AND confirmed_at IS NULL)`).bind(i.sku, i.qty, null, null, id)]));
      const r = await c.takeForReady(db, id, actor);
      if (r.error) { const now = await db.prepare("SELECT confirmed_at, confirmed_by, status, cancelled_by FROM orders WHERE id = ?").bind(id).first(); if (now && (now.confirmed_at || now.status === "cancelled")) { Object.assign(o, now); return done(); } return r.error; }
      // the run the site promised when the order came in (rates-core.js nextDelivery), unless today's next run is later: a send late at
      // night never names a day sooner than the order page did, so the text and the page always agree
      const fresh = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first(), soonest = nextRun(settings, today);
      const promised = rates.nextDelivery({ days: settings.delivery_days, window: settings.delivery_window, cut: settings.text_cutoff_hour }, new Date(String(fresh.created_at).replace(/Z?$/, "Z")))?.run;
      const day = promised && promised > soonest ? promised : soonest;
      const pay = fresh.pay_choice === "etransfer" && settings.etransfer_email ? `Please send ${money(fresh.total_cents)} by e-transfer to ${settings.etransfer_email}. IMPORTANT: write ${id} in the e-transfer message, or we cannot match your payment.` : `Pay ${money(fresh.total_cents)} cash at the door.`;
      const gone = drop.length ? `${drop.map(s => items.find(i => i.sku === s).name).join(" and ")} ${drop.length > 1 ? "were" : "was"} not on the shelf, so we took ${drop.length > 1 ? "them" : "it"} off. ` : "";
      // shisha on the order stays at the counter (roadmap 1.5): the text says so, with what to pay there
      const heldNames = items.filter(i => i.pickup && !drop.includes(i.sku)).map(i => i.name), counterSay = heldNames.length && fresh.counter_cents > 0 ? ` Your shisha waits at the counter: pay ${money(fresh.counter_cents)} when you pick it up.` : "";
      const text = `Hi ${first(fresh.name)}, it's One Stop Shop. ${gone}Your order ${id} is ready and comes ${dayWords(day, today)}, ${settings.delivery_window}. ${pay}${counterSay}`;
      const res = await db.batch([
        db.prepare(`UPDATE orders SET confirmed_at = ${NOW}, confirmed_by = ?2, deliver_on = ?3, updated_at = ${NOW} WHERE id = ?1 AND confirmed_at IS NULL AND status = 'ready'`).bind(id, actor, day),
        auditIf("order.send", id, null, { deliver_on: day, op }),   // only the tap that sent it is logged (a losing double tap writes no send)
        queueAlert(db, { audience: "customer", recipient: fresh.phone || "", kind: "order_confirmed", order_id: id, body: text, delay_s: UNDO_S, op, actor }),
        // the team's tablet hears it is going out (owner 2026-12-16); it waits out the same Undo. No quiet hours: sends and handovers
        // happen in the 4 to 8 pm delivery window, so a push held to 9 am would tell the team nothing
        ...(settings.alerts_on === "1" ? [queueAlert(db, { audience: "owner", recipient: settings.owner_phone, kind: "out_for_delivery", order_id: id, op, actor,
          delay_s: UNDO_S,
          body: `Sent for delivery ${dayWords(day, today)}: order ${id}, ${first(fresh.name)}, ${itemsWords(await deliveryItems(db, id)) || money(fresh.total_cents)}, to ${whereWords(parse(fresh.address))}, ${money(fresh.total_cents)}, ${payWords(fresh)}. Sent by ${who(actor).replace(/^The owner$/, "the owner")}.${teamLink(env, url, id)}` })] : []),
      ]);
      // a losing double tap changed nothing, so its own customer text and "Sent for delivery" push are undone (the winner's are under the
      // winner's op). A retry carrying the winner's own op keeps the winner's first text of each kind and undoes only its copies, as
      // handover does.
      if (!res[0].meta.changes) {
        await db.prepare(`UPDATE alerts SET status = 'undone', detail = 'double tap' WHERE order_id = ?1 AND op = ?2 AND kind IN ('order_confirmed','out_for_delivery') AND status = 'waiting'
          AND (NOT EXISTS (SELECT 1 FROM audit_log WHERE target = ?1 AND action = 'order.send' AND json_extract(after, '$.op') = ?2) OR id > (SELECT MIN(b.id) FROM alerts b WHERE b.order_id = ?1 AND b.op = ?2 AND b.kind = alerts.kind))`).bind(id, op).run();
        return done();
      }
      return json({ ok: true, deliver_on: day, day: dayWords(day, today), undo_s: UNDO_S, text, to: first(fresh.name) });
    }

    if (act === "unsend") {   // inside the Undo window only: the text has not gone, the order goes back on his card (its stock stays set aside)
      if (!canConfirm) return json({ error: ONLY }, 403);
      if (o.counter_done_at) return json({ error: "The shisha at the counter is already ticked off, so this send stays." }, 409);   // roadmap 1.5
      const res = await db.batch([
        db.prepare(`UPDATE alerts SET status = 'undone', detail = ?3 WHERE order_id = ?1 AND op = ?2 AND kind = 'order_confirmed' AND status = 'waiting'`).bind(id, op, "undone by " + actor),
        db.prepare(`UPDATE orders SET status = 'pending', confirmed_at = NULL, confirmed_by = NULL, deliver_on = NULL, ready_at = NULL, set_aside_at = COALESCE(set_aside_at, ${NOW}), set_aside_by = COALESCE(set_aside_by, confirmed_by), updated_at = ${NOW} WHERE id = ?1 AND status = 'ready' AND confirmed_at IS NOT NULL AND paid_cents = 0 AND changes() = 1${(await splitReady(db)) ? " AND counter_done_at IS NULL" : ""}`).bind(id),
        auditIf("order.unsend", id, null, { op }),
        // the team's "Sent for delivery" push goes with it, only once the order really went back (its own statement: the two above count on changes() = 1)
        db.prepare(`UPDATE alerts SET status = 'undone', detail = ?3 WHERE order_id = ?1 AND op = ?2 AND kind = 'out_for_delivery' AND status = 'waiting' AND EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND status = 'pending' AND confirmed_at IS NULL)`).bind(id, op, "undone by " + actor),
      ]);
      if (!res[1].meta.changes) { if (res[0].meta.changes) await db.prepare("UPDATE alerts SET status = 'waiting', detail = NULL WHERE order_id = ?1 AND op = ?2 AND kind = 'order_confirmed' AND status = 'undone' AND detail = ?3").bind(id, op, "undone by " + actor).run();   // only what this Undo took, never a double tap's copy
        return json({ error: "Too late to take back: the text went, or money is already in. Call or text them if something changed." }, 409); }
      return json({ ok: true });
    }

    if (act === "money" || act === "unmoney") {
      if (!canConfirm) return json({ error: ONLY }, 403);
      if (o.status !== "ready" || !o.confirmed_at || o.pay_choice !== "etransfer") return done();
      const owed = o.total_cents - o.paid_cents, amt = body.amount_cents === undefined ? owed : body.amount_cents;
      if (act === "money") {
        if (owed <= 0) return json({ error: "That one is already paid.", already: true }, 409);
        if (!Number.isInteger(amt) || amt < 1 || amt > owed) return json({ error: `Type what came in, up to ${money(owed)}.` }, 400);
        const res = await db.batch([
          db.prepare(`UPDATE orders SET paid_cents = paid_cents + ?2, paid_by = 'etransfer', payment_ref = 'etransfer', pay_status = CASE WHEN paid_cents + ?2 >= total_cents THEN 'paid' ELSE pay_status END, paid_at = CASE WHEN paid_cents + ?2 >= total_cents THEN ${NOW} ELSE paid_at END, updated_at = ${NOW} WHERE id = ?1 AND status = 'ready' AND paid_cents = ?3`).bind(id, amt, o.paid_cents),
          auditIf("order.etransfer_in", id, { paid_cents: o.paid_cents, pay_status: o.pay_status }, { amount_cents: amt, op }),
        ]);
        if (!res[0].meta.changes) return done();
        // owner 2026-12-18: an e-transfer ticked in pushes the team to check with Duraid that the money landed
        if (settings.alerts_on === "1") await queueAlert(db, { audience: "owner", recipient: settings.owner_phone, kind: "etransfer_in", order_id: id, op, actor,
          body: `E-transfer marked paid: order ${id}, ${money(amt)}${amt < owed ? `, ${money(owed - amt)} still to come` : ""}, by ${who(actor).replace(/^The owner$/, "the owner")}. Check with Duraid that it landed in the shop's account before it goes out.${teamLink(env, url, id)}` }).run();
        // ticked in by the owner (not collected by a driver at the door), or short of the total: Dijji hears it now (src/ledger.js)
        await moneyNote(env, { id, key: op, by: actor, owner: !!session.owner, amount_cents: amt, total_cents: o.total_cents, paid_before: o.paid_cents, how: "e-transfer ticked in" });
        return json({ ok: true, amount_cents: amt, short_cents: owed - amt });
      }
      if (!Number.isInteger(amt) || amt < 1) return json({ error: "Which amount?" }, 400);
      const res = await db.batch([
        db.prepare(`UPDATE orders SET paid_cents = paid_cents - ?2, pay_status = 'pay_at_pickup', paid_at = NULL, paid_by = CASE WHEN paid_cents - ?2 = 0 THEN NULL ELSE paid_by END, payment_ref = CASE WHEN paid_cents - ?2 = 0 THEN NULL ELSE payment_ref END, updated_at = ${NOW} WHERE id = ?1 AND status = 'ready' AND paid_cents >= ?2`).bind(id, amt),
        auditIf("order.etransfer_undo", id, null, { amount_cents: amt, op })]);
      // a mistaken tick undone before the 10-minute send: the "check with Duraid" push never goes out (T3 job 51)
      if (res[0].meta.changes) await db.prepare("UPDATE alerts SET status = 'undone', detail = ?2 WHERE order_id = ?1 AND kind = 'etransfer_in' AND status = 'waiting'").bind(id, "undone by " + actor).run();
      return res[0].meta.changes ? json({ ok: true }) : done();
    }


    if (act === "handover") {   // anyone signed in: the driver at the door. Cash owed must be collected, never a handover unpaid.
      if (o.status !== "ready" || !o.confirmed_at) return json({ error: o.status === "collected" ? `${who(o.delivered_by)} handed this over at ${hm(o.delivered_at)}.` : "This order is not out for delivery.", already: o.status === "collected" }, 409);
      const collect = o.total_cents - o.paid_cents, got = body.got_cents ?? 0;
      if (collect > 0 && got !== collect) return json({ error: `Collect ${money(collect)} first.`, collect_cents: collect }, 409);
      if (collect <= 0 && got !== 0) return json({ error: "This one is paid. Nothing to collect." }, 409);
      const by = got > 0 ? (o.paid_cents > 0 ? "etransfer+cash" : "cash") : o.paid_by;
      const res = await db.batch([
        db.prepare(`UPDATE orders SET status = 'collected', delivered_at = ${NOW}, delivered_by = ?2, id_checked_by = ?2, id_checked_at = ${NOW}, paid_cents = total_cents, pay_status = 'paid', paid_by = ?3, payment_ref = COALESCE(payment_ref, ?3), paid_at = COALESCE(paid_at, ${NOW}), handover_fail = NULL, updated_at = ${NOW} WHERE id = ?1 AND status = 'ready' AND paid_cents = ?4`).bind(id, actor, by, o.paid_cents),
        auditIf("order.delivered", id, { paid_cents: o.paid_cents, pay_status: o.pay_status, paid_by: o.paid_by, paid_at: o.paid_at, payment_ref: o.payment_ref }, { got_cents: got, id_checked: true, op }),
        db.prepare("INSERT INTO alerts (channel, audience, recipient, kind, order_id, body, send_after, op, actor) SELECT 'sms', 'customer', ?2, 'delivered', ?1, ?3, strftime('%Y-%m-%dT%H:%M:%SZ','now','+" + UNDO_S + " seconds'), ?4, ?5 WHERE EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND status = 'collected' AND delivered_by = ?5)")
          .bind(id, o.phone || "", optOut(`Thanks ${first(o.name)}. Order ${id} from One Stop Shop is handed over${got ? `, ${money(got)} cash received` : ""}. Questions? Call 519-255-2222.`), op, actor),
        // the team's tablet hears it arrived (owner 2026-12-16), once the 2-minute undo below has closed, so an undone handover never rings
        ...(settings.alerts_on === "1" ? [db.prepare("INSERT INTO alerts (channel, audience, recipient, kind, order_id, body, send_after, op, actor) SELECT 'sms', 'owner', ?2, 'handed_over', ?1, ?3, strftime('%Y-%m-%dT%H:%M:%SZ','now','+125 seconds'), ?4, ?5 WHERE EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND status = 'collected' AND delivered_by = ?5)")
          .bind(id, String(settings.owner_phone || ""), `Delivered: order ${id} to ${first(o.name)} by ${who(actor).replace(/^The owner$/, "the owner")}${got ? `, ${money(got)} cash collected` : ", already paid"}.${teamLink(env, url, id)}`.slice(0, 640), op, actor)] : []),
      ]);
      // a losing double tap (the other tap handed it over first, by the same person) took nothing, so its own texts are undone, as
      // send does. A retry carrying the winner's own op keeps the winner's first text of each kind and undoes only its copies.
      if (!res[0].meta.changes) {
        await db.prepare(`UPDATE alerts SET status = 'undone', detail = 'double tap' WHERE order_id = ?1 AND op = ?2 AND kind IN ('delivered','handed_over') AND status = 'waiting'
          AND (NOT EXISTS (SELECT 1 FROM audit_log WHERE target = ?1 AND action = 'order.delivered' AND json_extract(after, '$.op') = ?2) OR id > (SELECT MIN(b.id) FROM alerts b WHERE b.order_id = ?1 AND b.op = ?2 AND b.kind = alerts.kind))`).bind(id, op).run();
        return done();
      }
      return json({ ok: true, got_cents: got });
    }
    if (act === "unhandover") {   // a minute to take a wrong tap back
      const a = await db.prepare("SELECT before FROM audit_log WHERE target = ? AND action = 'order.delivered' AND json_extract(after, '$.op') = ? ORDER BY id DESC LIMIT 1").bind(id, op).first();
      if (!a) return json({ error: "Nothing to undo." }, 404);
      const b = parse(a.before);
      const res = await db.batch([
        db.prepare(`UPDATE orders SET status = 'ready', delivered_at = NULL, delivered_by = NULL, id_checked_by = NULL, id_checked_at = NULL, paid_cents = ?2, pay_status = ?3, paid_by = ?4, paid_at = ?5, payment_ref = ?6, updated_at = ${NOW} WHERE id = ?1 AND status = 'collected' AND delivered_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-2 minutes')`).bind(id, b.paid_cents ?? 0, b.pay_status || "pay_at_pickup", b.paid_by ?? null, b.paid_at ?? null, b.payment_ref ?? null),
        db.prepare("UPDATE alerts SET status = 'undone' WHERE order_id = ? AND op = ? AND kind = 'delivered' AND status = 'waiting' AND changes() = 1").bind(id, op),
        auditIf("order.delivered_undo", id, null, { op }),
        db.prepare("UPDATE alerts SET status = 'undone' WHERE order_id = ?1 AND op = ?2 AND kind = 'handed_over' AND status = 'waiting' AND EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND status = 'ready')").bind(id, op)]);
      if (!res[0].meta.changes) return json({ error: "Too late to undo here. Open the order under More." }, 409);
      // a handover taken back is a red flag for Dijji, as it happens (src/ledger.js); the customer is asked after a day if it is not redone
      await dijjiNote(env, `takeback:${id}:${op}`, id, `order ${id}: a handover was taken back by ${who(actor)}`, [["Order", id], ["Total", money(o.total_cents)], ["Taken back by", who(actor).replace(/[<>&"']/g, "")]]);
      return json({ ok: true });
    }
    if (act === "cant") {   // kept for the next run; the customer hears when
      const why = ["no_id", "no_answer", "pay_other"].includes(body.why) ? body.why : null; if (!why) return json({ error: "Pick what happened." }, 400);
      if (o.status !== "ready" || !o.confirmed_at) return done();
      const day = nextRun(settings, today), words = dayWords(day, today);
      const said = why === "no_answer" ? `We came by with order ${o.id} and missed you. We bring it again ${words}, ${settings.delivery_window}. Reply to pick another day.`
        : why === "pay_other" ? `We could not take payment for order ${o.id} at the door. We bring it again ${words}. Reply and we sort out how you pay.`
        : `We could not hand over order ${o.id} today. We bring it again ${words}, ${settings.delivery_window}. Reply with any questions.`;
      await db.batch([db.prepare(`UPDATE orders SET deliver_on = ?2, handover_fail = ?3, updated_at = ${NOW} WHERE id = ?1 AND status = 'ready'`).bind(id, day, why),
        audit("order.cant_hand_over", id, { deliver_on: o.deliver_on }, { deliver_on: day, why, op }),
        queueAlert(db, { audience: "customer", recipient: o.phone || "", kind: "missed", order_id: id, body: `One Stop Shop: ${said}`, op, actor })]);
      return json({ ok: true, deliver_on: day, day: words });
    }
  }

  // ---- floor sales: "Sold one" ----
  if (path === "/tiles" && method === "GET") {
    const top = (await db.prepare(`SELECT p.sku, p.name, p.img, p.img_dark, p.photo_ver, p.stock, p.category_id, p.details, COALESCE(SUM(-m.delta), 0) AS sold FROM products p LEFT JOIN stock_moves m ON m.sku = p.sku AND m.reason = 'sale' AND m.ref NOT LIKE 'counter %' AND m.at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-60 days')
      WHERE p.active = 1 AND p.price_cents > 0 AND p.stock > 0 GROUP BY p.sku ORDER BY sold DESC, p.sort, p.sku LIMIT 6`).all()).results;
    return json({ tiles: top.map(tile) });
  }
  if (path === "/find" && method === "GET") {
    const q = String(url.searchParams.get("q") || "").trim().toLowerCase();
    if (q.length < 2 || q.length > 60) return json({ items: [] });
    const like = "%" + q.replace(/[\\%_]/g, x => "\\" + x) + "%";
    const r = (await db.prepare("SELECT sku, name, img, img_dark, photo_ver, stock, category_id, details, price_cents, active FROM products WHERE (active = 1 OR listed = 1) AND (lower(name) LIKE ?1 ESCAPE '\\' OR lower(sku) LIKE ?1 ESCAPE '\\') ORDER BY active DESC, sort, sku LIMIT 20").bind(like).all()).results;
    return json({ items: r.map(p => ({ ...tile(p), price_cents: p.price_cents, on_sale: p.active === 1 && p.price_cents > 0 })) });
  }
  if (path === "/sold" && method === "POST") {
    const op = cleanOp(body.op), sku = typeof body.sku === "string" && /^OSS-\d{4,6}$/.test(body.sku) ? body.sku : null;
    if (!op || !sku) return json({ error: "Tap the item again." }, 400);
    const res = await db.batch([
      db.prepare(`UPDATE products SET stock = stock - 1, updated_at = ${NOW} WHERE sku = ?1 AND stock >= 1 AND NOT EXISTS (SELECT 1 FROM stock_moves WHERE op = ?2)`).bind(sku, op),
      db.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor, op) SELECT ?1, -1, 'sale', 'floor', ?2, ?3 WHERE changes() = 1").bind(sku, actor, op),
      db.prepare("SELECT name, stock FROM products WHERE sku = ?").bind(sku)]);
    const p = res[2].results[0]; if (!p) return json({ error: "No such item." }, 404);
    if (!res[0].meta.changes) { const again = await db.prepare("SELECT 1 AS y FROM stock_moves WHERE op = ?").bind(op).first("y"); return json({ ok: true, stock: p.stock, name: p.name, ...(again ? { replayed: true } : { was_zero: true }) }); }
    return json({ ok: true, stock: p.stock, name: p.name });
  }
  if (path === "/sold/undo" && method === "POST") {
    const ops = Array.isArray(body.ops) ? body.ops.map(cleanOp).filter(Boolean).slice(0, 20) : [];
    if (!ops.length) return json({ error: "Nothing to undo." }, 400);
    const stmts = ops.flatMap(op => {
      const back = (op + "-u").slice(0, 64), sale = "SELECT sku FROM stock_moves WHERE op = ?1 AND reason = 'sale' AND ref = 'floor' AND at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-10 minutes')";
      return [db.prepare(`UPDATE products SET stock = stock + 1, updated_at = ${NOW} WHERE sku = (${sale}) AND NOT EXISTS (SELECT 1 FROM stock_moves WHERE op = ?2)`).bind(op, back),
        db.prepare(`INSERT INTO stock_moves (sku, delta, reason, ref, actor, op) SELECT sku, 1, 'correction', 'floor undo', ?3, ?2 FROM stock_moves WHERE op = ?1 AND changes() = 1`).bind(op, back, actor)];
    });
    const res = await db.batch(stmts);
    return json({ ok: true, undone: res.filter((r, i) => i % 2 === 1 && r.meta.changes).length });
  }
  // "Gone / can't find it": the shelf has none. The count goes to 0 (a count move, with the person's name), logged as gone.
  if (path === "/gone" && method === "POST") {
    const sku = typeof body.sku === "string" && /^OSS-\d{4,6}$/.test(body.sku) ? body.sku : null; if (!sku) return json({ error: "Which item?" }, 400);
    return c.itemInfo(db, sku, request, session, "/app/gone", { gone: true });
  }

  // ---- settings, people and the long sign-in (owner) ----
  if (path === "/settings" && method === "GET") {
    if (!session.owner) return json({ error: "Only the owner can open settings." }, 403);
    const staff = (await db.prepare("SELECT id, name, role, can_confirm FROM staff WHERE active = 1 ORDER BY lower(name)").all()).results;
    const phones = await db.prepare(`SELECT COUNT(*) AS n FROM sessions WHERE long = 1 AND expires_at > ${NOW}`).first("n");
    const outbox = (await db.prepare("SELECT id, channel, audience, kind, order_id, body, status, detail, at FROM alerts ORDER BY id DESC LIMIT 15").all()).results;
    const dt = settings.delivery_drivers ? await driverTeam(db) : null;
    return json({ settings: { ...settings, delivery_drivers: dt ? driversJson(settings.delivery_drivers, dt.staff, dt.since) : "" }, staff, long_sessions: phones, outbox, sms_live: smsReady(env), push_live: pushReady(env), mail_live: mailReady(env) });
  }
  if (path === "/settings" && method === "PUT") {
    if (!session.owner) return json({ error: "Only the owner can change settings." }, 403);
    const changes = Object.entries(body || {}).filter(([k]) => Object.hasOwn(VALID, k)).map(([k, v]) => [k, typeof v === "number" ? String(v) : typeof v === "string" ? v.trim() : null]);
    const bad = changes.filter(([k, v]) => v === null || !VALID[k](v)).map(([k]) => k);
    if (!changes.length) return json({ error: "Nothing to save." }, 400);
    if (bad.length) return json({ error: "Check: " + bad.join(", ").replace(/_/g, " ") + ".", fields: bad }, 400);
    // orders_backup names the one other person who may send orders, so a new name must be someone on the team (not an owner, who
    // can send already); it is stored as the team list spells it, and that person gets "Can send orders" (can_confirm) in the same
    // batch, their sign-ins ended so it applies from the next one, as a change on the People list does. Unchanged, it is left alone.
    // The person it named before loses "Can send orders" when the pick changes (to someone else, "Only me" or not sure), so the
    // setting and the People list never disagree; a change on the People list clears the setting the same way (backupDropped).
    const extra = [], bi = changes.findIndex(([k]) => k === "orders_backup"), bv = bi < 0 ? "" : changes[bi][1], was = String(settings.orders_backup || "");
    const rights = (p, can) => p.can_confirm === can ? [] : [db.prepare("UPDATE staff SET can_confirm = ?2 WHERE id = ?1").bind(p.id, can), db.prepare("DELETE FROM sessions WHERE staff_id = ?").bind(p.id),
      audit("staff.rights", `staff #${p.id}`, { role: p.role, can_confirm: p.can_confirm }, { role: p.role, can_confirm: can })];
    if (bi >= 0 && bv.toLowerCase() !== was.toLowerCase()) {
      if (bv !== "" && bv !== "none") {
        const p = await db.prepare("SELECT id, name, role, can_confirm FROM staff WHERE lower(name) = lower(?) AND active = 1 AND role = 'staff'").bind(bv).first();
        if (!p) return json({ error: "Pick who else can send orders from the people on the team.", fields: ["orders_backup"] }, 400);
        changes[bi] = ["orders_backup", p.name]; extra.push(...rights(p, 1));
      }
      const old = was && was !== "none" ? await db.prepare("SELECT id, name, role, can_confirm FROM staff WHERE lower(name) = lower(?) AND active = 1 AND role = 'staff'").bind(was).first() : null;
      if (old) extra.push(...rights(old, 0));
    }
    // Who drives each delivery day (owner 2026-12-16): "me" (the owner, any case) or any active person on the team by their staff id,
    // using their own staff sign-in (no driver list, role or login of its own). An id that is not an active person is refused, unless
    // it is the day's pick as saved before (a form opened before that person was removed): that day is left not set, the rest saves.
    const di = changes.findIndex(([k]) => k === "delivery_drivers");
    if (di >= 0 && changes[di][1] !== "") {
      let before = {}; try { before = JSON.parse(settings.delivery_drivers || "{}") || {}; } catch {}
      const team = (await db.prepare("SELECT id FROM staff WHERE active = 1").all()).results.map(r => r.id), out = {};
      for (const [d, n] of Object.entries(JSON.parse(changes[di][1]))) {
        if (typeof n === "string" && /^me$/i.test(n)) { out[d] = "me"; continue; }
        if (!team.includes(+n)) { if (before && Object.hasOwn(before, d) && String(before[d]) === String(n)) continue; return json({ error: "Pick who drives from the people on the team.", fields: ["delivery_drivers"] }, 400); }
        out[d] = +n;
      }
      changes[di] = ["delivery_drivers", Object.keys(out).length ? JSON.stringify(out) : ""];
    }
    await db.batch([...extra, ...changes.flatMap(([k, v]) => [
      db.prepare(`INSERT INTO settings (key, value, updated_by, updated_at) VALUES (?1, ?2, ?3, ${NOW}) ON CONFLICT(key) DO UPDATE SET value = ?2, updated_by = ?3, updated_at = ${NOW}`).bind(k, v, actor),
      audit("settings." + k, "settings", { value: settings[k] }, { value: v })])]);
    onCache = { at: 0, v: null };
    return json({ ok: true, settings: await appSettings(db) });
  }
  // "Send a test push" (owner only; admin() already checked same site, JSON and the request marker): straight through Pushover
  if (path === "/settings/test-push" && method === "POST") {
    if (!session.owner) return json({ error: "Only the owner can send a test push." }, 403);
    const r = await testPush(env, actor);
    await audit("alerts.test_push", "settings", null, { ok: r.ok, code: r.code || "sent" }).run();
    return r.ok ? json({ ok: true, message: r.message }) : json({ error: r.message, code: r.code }, r.code === "wait" ? 429 : r.code === "no_keys" ? 409 : 502);
  }
  if ((m = path.match(/^\/staff\/(\d{1,9})$/)) && method === "PUT") {
    if (!session.owner) return json({ error: "Only the owner can change who does what." }, 403);
    const st = await db.prepare("SELECT id, name, role, can_confirm FROM staff WHERE id = ? AND active = 1").bind(+m[1]).first(); if (!st) return json({ error: "No such person." }, 404);
    const role = body.role === undefined ? st.role : ["owner", "staff"].includes(body.role) ? body.role : null, can = body.can_confirm === undefined ? st.can_confirm : body.can_confirm === true ? 1 : body.can_confirm === false ? 0 : null;
    if (role === null || can === null || (body.role === undefined && body.can_confirm === undefined)) return json({ error: "Send role (owner or staff) or can_confirm (true or false)." }, 400);
    // the same rule as Office > Team: only the passcode gives or takes owner powers, nobody changes their own (src/staff.js)
    const no = teamProblem(session, st, "rights", { role, can_confirm: can }); if (no) return json({ error: no }, 403);
    if (role === st.role && can === st.can_confirm) return json({ ok: true, changed: false });   // nothing to change: no sign-out, no log line
    // a change of rights ends that person's sign-ins, so the new rights apply from their next sign-in
    await db.batch([db.prepare("UPDATE staff SET role = ?2, can_confirm = ?3 WHERE id = ?1").bind(st.id, role, can), db.prepare("DELETE FROM sessions WHERE staff_id = ?").bind(st.id),
      audit("staff.rights", `staff #${st.id}`, { role: st.role, can_confirm: st.can_confirm }, { role, can_confirm: can }), ...backupDropped(db, st, !!can && role === "staff", actor)]);
    return json({ ok: true, changed: true });
  }
  if (path === "/sessions/revoke-all" && method === "POST") {
    if (!session.owner) return json({ error: "Only the owner can do this." }, 403);
    const r = await db.batch([db.prepare("DELETE FROM sessions WHERE long = 1"), audit("session.revoke_all", "sessions", null, { op: cleanOp(body.op) })]);
    return json({ ok: true, ended: r[0].meta.changes });
  }
  return json({ error: "Not found" }, 404);
}

const hm = iso => new Date(String(iso).replace(/Z?$/, "Z")).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", timeZone: TZ }).replace(/\./g, "").replace(/\s?([ap])m/i, " $1m");
// versioned like the store's own photos (img-versions.json), so a photo replaced in place is fetched again (breaker, 2026-12-04)
const thumb = p => p.photo_ver ? `/api/photo/${p.sku}?v=${p.photo_ver}` : p.img ? `img/pc/${p.img}-s.webp${IMG_VERSIONS[p.img] ? "?v=" + IMG_VERSIONS[p.img] : ""}` : null;
const tile = p => ({ sku: p.sku, name: p.name, img: thumb(p), stock: p.stock });

// Everything the home screen shows, for the person holding the phone. Cards in the plan's order: orders to send (owner) or to look for
// (shop), the money check, the run; then the three quiet numbers. Each list is capped; the client shows one card at a time.
// Who drives (delivery_drivers): {"<day 0-6>": "me" | <staff id>}. Only active staff count: a removed person's id matches nobody, so
// their day reads as not set, and a new person with the same name never inherits it. Saves from before 2026-12-16 held names: a name
// that is exactly one active person's maps to their id here, only if that person was already on the team when the setting was saved
// (staff.created_at <= since, the setting's updated_at), so a new person added later under an old name never inherits it; anything
// else (gone, unknown, shared, joined later) drops to not set. No migration.
export function driverMap(raw, staff, since = null) {
  let o = {}; try { o = JSON.parse(raw || "{}") || {}; } catch {}
  const out = {}; if (typeof o !== "object" || Array.isArray(o)) return out;
  for (const [d, v] of Object.entries(o)) {
    if (!/^[0-6]$/.test(d)) continue;
    if (typeof v === "string" && /^me$/i.test(v)) { out[d] = "me"; continue; }
    const id = Number.isInteger(v) ? v : typeof v === "string" && /^[1-9]\d{0,8}$/.test(v) ? +v : null;
    const hit = id !== null ? staff.filter(p => p.id === id) : typeof v === "string" && since ? staff.filter(p => p.name === v && p.created_at && p.created_at <= since) : [];
    if (hit.length === 1) out[d] = hit[0].id;
  }
  return out;
}
export const driversJson = (raw, staff, since) => { const m = driverMap(raw, staff, since); return Object.keys(m).length ? JSON.stringify(m) : ""; };
// the active team and when who-drives was last saved, for driverMap
export async function driverTeam(db) {
  const [t, s] = await db.batch([db.prepare("SELECT id, name, created_at FROM staff WHERE active = 1"), db.prepare("SELECT updated_at FROM settings WHERE key = 'delivery_drivers'")]);
  return { staff: t.results, since: s.results[0] ? s.results[0].updated_at : null };
}
// who drives on a day: "You" on that person's own phone (the owner's for "me"), else their name, "The owner" for "me"; null if not set.
// staff: the active team ({ id, name, created_at }), the only people a day can name; since: when the setting was saved (driverTeam)
export function driverOn(settings, date, session, staff = [], since = null) {
  const n = driverMap(settings.delivery_drivers, staff, since)[String(new Date(date + "T12:00:00Z").getUTCDay())]; if (!n) return null;
  if (n === "me") return session && session.owner ? "You" : "The owner";
  return session && session.staff_id === n ? "You" : staff.find(p => p.id === n).name;
}
async function home(db, session, settings, today, focus, env = {}) {
  const canConfirm = !!(session.owner || session.can_confirm);
  const REQ = `o.status = 'pending' AND o.pay_status = 'pay_at_pickup' AND o.release_op IS NULL AND o.cancel_op IS NULL AND o.ship_service = '${LOCAL}' AND o.confirmed_at IS NULL`;
  const split = await splitReady(db), cc = await counterCol(db, "o."), ip = await pickupCol(db, "i.");
  const [reqs, money, refunds, run, later, quiet, pickups] = await db.batch([
    db.prepare(`SELECT o.id, o.name, o.phone, o.address, o.total_cents, MAX(0, o.subtotal_cents + o.shipping_cents + o.tax_cents - o.reward_cents - o.total_cents) AS deal_cents, ${cc}, o.pay_choice, o.created_at, o.look_asked_at, o.set_aside_at, o.set_aside_by, o.missing, o.ship_quote FROM orders o WHERE ${REQ} ORDER BY o.created_at, o.id LIMIT 30`),
    db.prepare(`SELECT o.id, o.name, o.total_cents, o.paid_cents, o.deliver_on FROM orders o WHERE o.status = 'ready' AND o.ship_service = '${LOCAL}' AND o.confirmed_at IS NOT NULL AND o.pay_choice = 'etransfer' AND o.paid_cents < o.total_cents ORDER BY o.deliver_on, o.confirmed_at LIMIT 30`),
    db.prepare("SELECT o.id, o.name, o.refund_owed_cents, o.pay_choice FROM orders o WHERE o.refund_owed_cents > 0 AND o.refund_sent_at IS NULL ORDER BY o.cancelled_at LIMIT 20"),
    db.prepare(`SELECT o.id, o.name, o.phone, o.address, o.total_cents, o.paid_cents, o.pay_choice, o.deliver_on, o.handover_fail, ${cc}, (SELECT SUM(qty) FROM order_items i WHERE i.order_id = o.id${split ? " AND i.pickup = 0" : ""}) AS units FROM orders o WHERE o.status = 'ready' AND o.ship_service = '${LOCAL}' AND o.confirmed_at IS NOT NULL AND o.deliver_on <= ?1 LIMIT 40`).bind(today),
    db.prepare(`SELECT deliver_on, COUNT(*) AS n FROM orders WHERE status = 'ready' AND ship_service = '${LOCAL}' AND confirmed_at IS NOT NULL AND deliver_on > ?1 GROUP BY deliver_on ORDER BY deliver_on LIMIT 1`).bind(today),
    db.prepare(`SELECT (SELECT COUNT(*) FROM orders WHERE date(created_at, '-5 hours') = ?1 AND status NOT IN ('cancelled','refunded') AND COALESCE(pay_status,'') NOT IN ('expired','failed')) AS online_n,
      (SELECT COALESCE(SUM(total_cents), 0) FROM orders WHERE date(created_at, '-5 hours') = ?1 AND status NOT IN ('cancelled','refunded') AND COALESCE(pay_status,'') NOT IN ('expired','failed')) AS online_cents,
      (SELECT COALESCE(SUM(-delta), 0) FROM stock_moves WHERE ref IN ('floor','floor undo') AND date(at, '-5 hours') = ?1) AS shop_sold`).bind(today),
    db.prepare("SELECT COUNT(*) AS n FROM orders o WHERE o.method = 'pickup' AND o.status = 'pending' AND o.pay_status = 'pay_at_pickup' AND o.release_op IS NULL AND NOT EXISTS (SELECT 1 FROM stock_moves sm WHERE sm.ref = o.id AND sm.reason = 'sale')"),
  ]);
  const ids = reqs.results.map(o => o.id);
  const items = ids.length ? (await db.prepare(`SELECT i.order_id, i.sku, i.name, i.qty, ${ip}, p.img, p.photo_ver, p.stock, EXISTS (SELECT 1 FROM stock_moves sm WHERE sm.ref = i.order_id AND sm.sku = i.sku AND sm.reason = 'sale') AS held FROM order_items i LEFT JOIN products p ON p.sku = i.sku WHERE i.order_id IN (SELECT value FROM json_each(?1)) ORDER BY i.order_id, i.sku`).bind(JSON.stringify(ids)).all()).results : [];
  const area = o => { const a = parse(o.address), q = parse(o.ship_quote); return { street: a.line1 || "", city: a.city || "", postal: a.postal || "", km: Number.isFinite(q.metres) ? Math.round(q.metres / 100) / 10 : null }; };
  const orders = reqs.results.map(o => {
    const lines = items.filter(i => i.order_id === o.id).map(i => ({ sku: i.sku, name: i.name, qty: i.qty, pickup: !!i.pickup, img: thumb(i), stock: i.stock ?? 0, held: !!i.held, missing: o.missing ? parse(o.missing)[i.sku] > 0 : false, last: (i.stock ?? 0) <= i.qty }));
    const { address, ship_quote, missing, ...rest } = o;
    return { ...rest, ...area(o), first: first(o.name), set_aside_by: o.set_aside_by ? who(o.set_aside_by) : null, lines, set_aside: lines.length > 0 && lines.every(l => l.held), any_missing: lines.some(l => l.missing) };
  });
  // the run never carries a pickup line (shisha held at the counter, roadmap 1.5): the card names them so the driver leaves them behind
  const runIds = run.results.filter(o => o.counter_cents > 0).map(o => o.id);
  const stay = runIds.length && split ? (await db.prepare("SELECT order_id, name, qty FROM order_items WHERE pickup = 1 AND order_id IN (SELECT value FROM json_each(?1)) ORDER BY order_id, sku").bind(JSON.stringify(runIds)).all()).results : [];
  const stops = run.results.map(o => { const { address, ...rest } = o, a = area(o); return { ...rest, ...a, first: first(o.name), collect_cents: Math.max(0, o.total_cents - o.paid_cents), stays: stay.filter(i => i.order_id === o.id).map(i => ({ name: i.name, qty: i.qty })) }; })
    .sort((a, b) => a.postal.localeCompare(b.postal) || a.street.localeCompare(b.street));
  // shisha waiting at the counter for orders already sent (roadmap 1.5): picked up and paid, or put back if they never come
  const waiting = split ? (await db.prepare(`SELECT o.id, o.name, o.counter_cents, o.deliver_on, o.status FROM orders o WHERE o.counter_cents > 0 AND o.counter_done_at IS NULL AND o.confirmed_at IS NOT NULL AND o.status IN ('ready','collected') ORDER BY o.confirmed_at LIMIT 30`).all()).results : [];
  const waitItems = waiting.length ? (await db.prepare("SELECT order_id, name, qty FROM order_items WHERE pickup = 1 AND order_id IN (SELECT value FROM json_each(?1)) ORDER BY order_id, sku").bind(JSON.stringify(waiting.map(o => o.id))).all()).results : [];
  const counter = waiting.map(o => ({ id: o.id, first: first(o.name), counter_cents: o.counter_cents, delivered: o.status === "collected", items: waitItems.filter(i => i.order_id === o.id).map(i => ({ name: i.name, qty: i.qty })) }));
  let focusOrder = null;
  if (focus && /^[A-Z0-9]{3,12}$/.test(focus) && !ids.includes(focus)) {
    const f = await db.prepare("SELECT id, name, status, confirmed_at, confirmed_by, delivered_at, delivered_by, cancelled_by, deliver_on, COALESCE(ship_service, '') = 'Local delivery' AS local FROM orders WHERE id = ?").bind(focus).first();
    if (f) focusOrder = { id: f.id, pickup: !f.local, first: first(f.name), status: f.status, confirmed_by: f.confirmed_by ? who(f.confirmed_by) : null, confirmed_at: f.confirmed_at, delivered_by: f.delivered_by ? who(f.delivered_by) : null, delivered_at: f.delivered_at, cancelled_by: f.cancelled_by ? who(f.cancelled_by) : null, deliver_on: f.deliver_on };
  }
  const q = quiet.results[0], next = later.results[0];
  // customer texts due now that no text service sends: each is a "Text them" button (sms: link) for whoever holds the shop phone
  const texts = canConfirm && !smsReady(env) ? (await db.prepare(`SELECT a.id, a.order_id, a.kind, a.body, a.recipient, o.name FROM alerts a LEFT JOIN orders o ON o.id = a.order_id
    WHERE a.audience = 'customer' AND a.channel = 'sms' AND a.status = 'waiting' AND a.send_after <= ${NOW} AND a.at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-3 days') AND a.recipient <> '' AND (a.kind = 'cancelled' OR COALESCE(o.status, '') <> 'cancelled') AND NOT (a.kind = 'order_placed' AND EXISTS (SELECT 1 FROM alerts b WHERE b.order_id = a.order_id AND b.audience = 'customer' AND b.id > a.id AND b.status IN ('waiting','sent'))) ORDER BY a.id LIMIT 20`).all()).results
    .map(a => ({ id: a.id, order_id: a.order_id, kind: a.kind, first: first(a.name), phone: a.recipient, body: a.body, sms: smsHref(a.recipient, a.body) })).filter(t => t.sms) : [];
  return { me: { actor: session.actor, name: who(session.actor), owner: !!session.owner, can_confirm: canConfirm, long: !!session.long },
    today, window: settings.delivery_window, delivery_on: settings.delivery_requests === "1", etransfer_email: settings.etransfer_email,
    driver: await (async () => { if (!settings.delivery_drivers) return null; const t = await driverTeam(db); return driverOn(settings, today, session, t.staff, t.since); })(), float_cents: settings.cash_float_cents === "" ? null : +settings.cash_float_cents,
    flags: session.owner && (!settings.legal_name || !settings.hst_number) ? ["legal"] : [],
    orders, money: canConfirm ? money.results.map(o => ({ ...o, first: first(o.name), owed_cents: o.total_cents - o.paid_cents })) : [],
    refunds: canConfirm ? refunds.results.map(o => ({ ...o, first: first(o.name) })) : [], run: stops,
    quiet: { online_n: q.online_n, online_cents: q.online_cents, shop_sold: q.shop_sold, next_day: next ? next.deliver_on : null, next_n: next ? next.n : 0, next_words: next ? dayWords(next.deliver_on, today) : null },
    pickups: pickups.results[0].n, focus: focusOrder, texts, counter };
}
