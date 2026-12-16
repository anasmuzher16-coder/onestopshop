import { orderShipped, pickupReady, writeEmail, resendEmail, mailReady } from "./email.js";
import { snapshot } from "./backup.js";
import { pickupCol } from "./split.js";
import { CHARCOAL, knownWeightG, weightGrams, isCharcoalRow } from "./catalog.js";
import { adminPay, lowNote } from "./pay.js";
import { sameSecret, hashPin, checkPin, pinProblem, cleanName, teamProblem } from "./staff.js";
import { report, reportCsv, monthOf, statement, statementCsv } from "./report.js";
import { hideLinks, dijjiNote, linkSecret } from "./ledger.js";
import { isSample } from "./samples.js";
import { sourceOf, TAKEN_SQL, keyedHash, normEmailSql, normEmail, phoneKey } from "./guard.js";
import { openScope, openActor } from "./preview.js";
import { appRoute, appReady, backupDropped } from "./shopapp.js";
import { queueAlert } from "./alerts.js";
import { cancelAlert, bulkCancelAlert } from "./team.js";
// The shop's back office: sign-in, shop numbers, stock and orders. Every route here needs the admin cookie,
// and every write also needs a same-site JSON request, so another website cannot trigger one.
// Two kinds of sign-in: the owner's passcode (ADMIN_KEY), and named staff with a 6-digit PIN. Every change is
// written down with the name of whoever was signed in. Staff can do the daily work; only the owner manages
// staff, settings, the monthly report and the full backup.
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers } });
const COOKIE = "oss_admin";
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const sha = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const cookieToken = request => ((request.headers.get("Cookie") || "").match(/(?:^|;\s*)oss_admin=([a-f0-9]{64})/) || [])[1];
const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ','now')";
export async function signedIn(request, env, { touch = true } = {}) {
  // each sign-in is its own random token, kept only as a hash. It ends after 12 hours, after 2 hours left alone,
  // on sign-out, and (for staff) the moment the owner removes that person.
  const t = cookieToken(request); if (!t) return null;
  // The owner's phone (sessions.long, migration 0015) stays signed in for 30 days without the 2-hour idle end; it is "fresh" for
  // 12 hours after the PIN or passcode was typed, and prices, refunds, people and settings need a fresh sign-in (admin() below).
  // A staff row with role 'owner' (Anjel's own PIN) acts as the owner; can_confirm lets one other person send orders.
  const h = await sha(t), app = await appReady(env.DB);
  const s = await env.DB.prepare(`SELECT s.actor, s.staff_id, s.last_seen, st.active${app ? `, s.long, s.fresh_until > ${NOW} AS fresh, st.role, st.can_confirm` : ""} FROM sessions s LEFT JOIN staff st ON st.id = s.staff_id
    WHERE s.token_hash = ? AND s.expires_at > ${NOW} AND (${app ? "s.long = 1 OR " : ""}s.last_seen IS NULL OR s.last_seen > strftime('%Y-%m-%dT%H:%M:%SZ','now','-2 hours'))`).bind(h).first();
  if (!s || (s.staff_id !== null && s.active !== 1)) return null;
  if (touch && (!s.last_seen || Date.parse(s.last_seen) < Date.now() - 5 * 60e3)) await env.DB.prepare(`UPDATE sessions SET last_seen = ${NOW} WHERE token_hash = ?`).bind(h).run();
  return { actor: s.actor, staff_id: s.staff_id, owner: s.staff_id === null || s.role === "owner", can_confirm: s.can_confirm === 1, long: s.long === 1, fresh: s.long !== 1 || s.fresh === 1 };
}
const LOCKED = "Too many wrong tries. Wait 15 minutes and try again.";
const NAME_DAY_CAP = 20;   // wrong tries on one staff name in a day from unfamiliar devices and places (docs/BACKEND-NOTES.md)
const NAME_LOCKED = "Too many wrong tries for this name today. Sign in from a phone or computer that has signed in here before, or ask the owner.";
const DEVICE_WRONG_CAP = 10, PLACE_WRONG_CAP = 10;   // wrong tries in a day after which a familiar device is treated as unfamiliar
// The known-device cookie (2026-11-27): a random id and an HMAC of it keyed with the Worker secret, set at every correct sign-in and
// recorded then (login_attempts, who = "d:" + keyed hash, ok = 1, staff_id). It counts as familiar only while that record is under
// 400 days old and the person who signed in there is still on the staff list (or it was the owner). It never signs anyone in.
const DEV_COOKIE = "oss_dev", DEVICE_DAYS = 400;
const deviceSig = async (env, id) => { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("dev|" + (env.PIN_PEPPER || env.ADMIN_KEY || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(id))); };
async function deviceFrom(request, env) {
  const m = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)oss_dev=([a-f0-9]{32})\.([a-f0-9]{64})(?:;|$)/); if (!m) return null;
  return await sameSecret(m[2], await deviceSig(env, m[1])) ? m[1] : null;
}
export const shopDevice = async (request, env) => !!(await deviceFrom(request, env)) && !!(await env.DB.prepare("SELECT 1 AS x FROM login_attempts a LEFT JOIN staff st ON st.id = a.staff_id WHERE a.who = ? AND a.ok = 1 AND a.at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-400 days') AND (a.staff_id IS NULL OR st.active = 1) LIMIT 1").bind("d:" + await keyedHash(env, "dev", await deviceFrom(request, env))).first("x"));
// The test suites switch a few demo samples back on in their own throwaway local database (tools/fixtures/samples-on.mjs), so
// they have items of kinds the shop does not sell yet. Only with SAMPLES_TEST_ONLY=1 (set by the test runners, never in
// wrangler.jsonc), on a store reached at 127.0.0.1 or localhost, never with LIVE=1, and only when the fixture marks its own request
// (X-OSS-Test-Samples: 1), so a suite can still check that an ordinary save is refused. Everywhere else a sample stays off.
const samplesForTests = (env, url, request) => env.SAMPLES_TEST_ONLY === "1" && env.LIVE !== "1" && ["127.0.0.1", "localhost"].includes(url.hostname) && request.headers.get("X-OSS-Test-Samples") === "1";
const cleanOp = v => typeof v === "string" && /^[A-Za-z0-9-]{16,64}$/.test(v) ? v : null;   // a tap's own key, so a repeat counts once
// Whether migration 0011 (email retries) is applied, so the order sheet still opens on a database that is behind the code.
let retryCols = null;
const hasRetry = async db => retryCols ||= await db.prepare("SELECT next_try_at, tries FROM emails LIMIT 0").all().then(() => true, () => false);
const log = (event, fields) => console.log(JSON.stringify({ at: "admin", event, ...fields }));   // never a PIN, passcode or token
const CHARCOAL_ITEM = `(p.category_id = '${CHARCOAL}' OR p.details LIKE '%"charcoal":true%')`;   // Heat (foil, heat management) is not charcoal since 2026-11-24
// A product added to the charcoal section, and any charcoal item saved later, is stored as charcoal, pickup or local delivery only, whatever the form sent.
// (The storefront and checkout enforce the same from the section alone; this keeps the stored row honest too.)
function charcoalRules(out, was) {
  out.ship_class = "pickup_only";
  const d = "details" in out ? JSON.parse(out.details) : was;
  out.details = JSON.stringify({ ...d, charcoal: true });
}
const NOT_YOURS = "Only the owner can change prices. Ask the owner, or sign in with the owner passcode.";
const SOLD = "('paid','packed','shipped','ready','collected')";
// Pickup requests (2026-11-27): a pay-at-the-counter order takes no stock when placed. STOCKED: the order's own stock moves show it
// holds stock now. TO_CONFIRM: still a request the shop has to check against the shelf and mark ready (nothing held yet).
const STOCKED = t => `EXISTS (SELECT 1 FROM ${TAKEN_SQL(`${t}.id`)})`;
const TO_CONFIRM = t => `${t}.status = 'pending' AND ${t}.pay_status = 'pay_at_pickup' AND ${t}.release_op IS NULL AND NOT EXISTS (SELECT 1 FROM stock_moves sm WHERE sm.ref = ${t}.id AND sm.reason = 'sale')`;
// Other open pickup orders with the same email (as one person) that were placed from a different network (2026-11-27): a stranger
// typing a customer's email shows up this way, so staff can see it on the list and cancel it. Counted only for open pickup orders,
// and only between orders whose network is on record (order_attempts, migration 0012; "o:" = IPv4 or IPv6 /56).
const OPEN_PICKUP = t => `${t}.pay_status = 'pay_at_pickup' AND ${t}.status IN ('pending','ready') AND ${t}.release_op IS NULL`;
const noTable = err => /no such table/i.test(String(err && err.message));   // a database without migration 0012: the note is left out
// Worked out here in JS with the very rules the order limits use (src/guard.js normEmail and phoneKey: separators, an extension,
// a 00/011 prefix and a leading North American 1 all dropped), so "519-555-0101 x2" on mobile and "5195550101" at home are one
// person and never flagged (breaker, 2026-11-27: the old SQL copy of the phone rule kept extensions and prefixes). No migration.
// Answers a Map: order id -> { n: how many such other orders, net: a short tag of the network it came from (8 characters of the
// keyed hash already stored, never the address), so staff can pick every request from one network to clear junk }.
async function netNotes(db, email = null) {
  const where = OPEN_PICKUP("o") + (email !== null ? ` AND ${normEmailSql("o.email")} = ?1` : ""), args = email !== null ? [normEmail(email)] : [];
  let rows, nets;
  try { [rows, nets] = await db.batch([db.prepare(`SELECT o.id, o.email, o.phone, o.created_at FROM orders o WHERE ${where} ORDER BY o.created_at, o.id`).bind(...args),
    db.prepare(`SELECT a.order_id, a.who FROM order_attempts a JOIN orders o ON o.id = a.order_id WHERE a.who LIKE 'o:%' AND ${where} ORDER BY a.id`).bind(...args)]); }
  catch (err) { if (noTable(err)) return new Map(); throw err; }
  const netsOf = new Map(); for (const a of nets.results) { if (!netsOf.has(a.order_id)) netsOf.set(a.order_id, new Set()); netsOf.get(a.order_id).add(a.who); }
  const groups = new Map(), out = new Map();
  for (const o of rows.results) { const k = normEmail(o.email); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); }
  for (const list of groups.values()) {
    const byNet = new Map(), byPhone = new Map(), withNet = list.filter(o => netsOf.has(o.id));
    for (const o of withNet) { for (const w of netsOf.get(o.id)) { if (!byNet.has(w)) byNet.set(w, new Set()); byNet.get(w).add(o.id); }
      const pk = phoneKey(o.phone); if (pk) { if (!byPhone.has(pk)) byPhone.set(pk, new Set()); byPhone.get(pk).add(o.id); } }
    const sameAs = o => { const s = new Set([o.id]); for (const w of netsOf.get(o.id) || []) for (const id of byNet.get(w)) s.add(id); const pk = phoneKey(o.phone); if (pk && byPhone.has(pk)) for (const id of byPhone.get(pk)) s.add(id); return s; };
    for (const o of list) {
      const mine = netsOf.get(o.id); if (!mine) { out.set(o.id, { n: 0, net: null }); continue; }
      const n = withNet.length - sameAs(o).size;
      out.set(o.id, { n, net: [...mine][0].slice(2, 10) });
    }
  }
  return out;
}
// The order list (breaker, 2026-11-27: a flat newest-200 let ~200 junk requests push real requests and ready orders out of reach).
// Every open order always comes back, whatever the count; finished ones (sent, collected, cancelled, lapsed, refunded) come newest
// first a page at a time ("Show older"). OPEN_CAP is only a guard on the answer's size, for requests only: every open order that is
// not a request always comes back; past OPEN_CAP requests the oldest and newest halves do, and the answer says it was cut.
const FINISHED = "('shipped','collected','cancelled','refunded')", OPEN_CAP = 5000, FIN_PAGE = 50, FIND_MAX = 50, BULK_MAX = 100;
const ROW = `o.id, o.status, o.method, o.name, o.phone, o.total_cents, o.pay_method, o.pay_status, o.tax_province, o.ship_service, o.tracking, o.created_at, CASE WHEN o.status = 'ready' THEN COALESCE(o.ready_at, o.updated_at) END AS ready_at, o.source, (SELECT SUM(qty) FROM order_items i WHERE i.order_id = o.id) AS units, ${STOCKED("o")} AS stock_taken, (${TO_CONFIRM("o")}) AS to_confirm,
  EXISTS (SELECT 1 FROM order_items i JOIN products p ON p.sku = i.sku WHERE i.order_id = o.id AND ${CHARCOAL_ITEM}) AS charcoal`;
const withNets = (list, notes) => list.map(o => { const x = notes.get(o.id); return { ...o, other_networks: x ? x.n : 0, ...(x && x.net ? { net: x.net } : {}) }; });
const cursorOf = o => `${o.created_at}|${o.id}`;
const LOCAL = "'-5 hours'"; // the shop's clock (Windsor), close enough for day totals
const clampInt = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
// A product name as the shop types it: newlines and tabs become spaces; other control characters and the invisible direction
// overrides (U+202A-202E, U+2066-2069, plus the marks U+200E/200F/061C) are dropped; normal punctuation and accents stay.
export const cleanItemName = v => typeof v !== "string" ? v : v.replace(/[\t\r\n\u2028\u2029\u000b\u000c\u0085]+/g, " ").replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\u200e\u200f\u061c]/g, "").replace(/[­ᅟᅠ᠎​-‍⁠-⁯ㅤ﻿￹-￻\u{e0000}-\u{e007f}]/gu, "").replace(/ {2,}/g, " ").trim();
const text = (v, max) => typeof v === "string" && v.trim().length <= max ? v.trim() : null;
// The colours the shop has for one item, from the item editor: [{ name, hex? }]. A name is letters (and spaces, & / ' -),
// up to 24; a hex only for a colour the shop added itself. The same name twice counts once. [] means "not known".
export function cleanColours(list) {
  if (!Array.isArray(list) || list.length > 16) return null;
  const out = [], seen = new Set();
  for (const c of list) {
    const raw = typeof c === "string" ? c : c && typeof c === "object" ? c.name : null;
    if (typeof raw !== "string") return null;
    const name = raw.replace(/\s+/g, " ").trim();
    if (!/^[\p{L}][\p{L} &/'-]{0,23}$/u.test(name)) return null;
    const hex = c && typeof c === "object" && c.hex != null ? (typeof c.hex === "string" && /^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex.toLowerCase() : false) : null;
    if (hex === false) return null;
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase()); out.push(hex ? { name, hex } : { name });
  }
  return out;
}
export const joinColours = names => names.length < 2 ? names[0] || "" : names.slice(0, -1).join(", ") + " and " + names.at(-1);
// What an item on view still needs from the shop before it reads complete: its price, its colours (Ace catalogue items),
// its shelf count, and a check of its name and length when the catalogue marked it unsure (facts needs_confirm: the shop's
// own hoses matched to the recording by best guess, 2026-11-27) until the shop ticks it checked in the item editor.
// Never its weight (owner, 2026-12-13).
// Shown as the "Needs info" list in the back office, in the order the list is in.
export function needsInfo(p) {
  let f = {}, d = {}; try { f = JSON.parse(p.facts_known || "{}") || {}; } catch {} try { d = JSON.parse(p.details || "{}") || {}; } catch {}
  const ace = ["ace", "ace-acc"].includes(p.supplier_id);
  const onView = (p.active === 1 || p.listed === 1) && p.availability !== "dropped" && !(ace && f.stamp === "none") && !isSample(p.sku);
  if (!onView) return [];
  // never its colours (owner, 2026-11-30: each colour is its own listing; the editor has no colour picker any more)
  // never a name check or a length (business partner, 2026-12-16): only the price and the shelf count are asked for
  return [!(p.price_cents > 0) && "price", ["in_store_uncounted", "special_order"].includes(p.availability) && "stock"].filter(Boolean);
  // never a weight (owner, 2026-12-13: staff will never enter weights; national shipping will be flat rates, not per-item weight). An item
  // with no known weight stays pickup or local only (src/catalog.js weightUnknown) until flat-rate shipping is built; nothing is "missing".
}

// A row that is one colour of a family (an Ace hookah, or one of the shop's own hoses, bowls or hookahs): its colours name that
// one colour. One rule for the save (itemInfo) and the open edit panel (ownColours, family_row), so a bowl is treated the same
// in both (breaker, 2026-11-29: the panel left bowls out while the save counted them).
const FAMILY_ROW = /^(ace|hose|bowl|hookah)-/;
// The item editor's save (PUT /api/admin/products/<sku>/info), shared with the preview's open edit (/api/open-edit/<sku>,
// src/preview.js). The same rules whoever calls it: the session decides the name in the log and whether a price may change.
async function itemInfo(db, sku, request, session, path, parsed) {
  const m = [null, sku], actor = session.actor;
    const before = await db.prepare("SELECT * FROM products WHERE sku = ?").bind(m[1]).first(); if (!before) return json({ error: "No such product." }, 404);
    const body = parsed !== undefined ? parsed : await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Send the fields as JSON." }, 400);
    const out = {}, bad = [];
    if ("name" in body) { const v = text(cleanItemName(body.name), 80); if (!v) bad.push("name (1 to 80 letters)"); else if (v !== before.name) out.name = v; }
    let colours = null;
    if ("colours" in body) { colours = cleanColours(body.colours); if (!colours) bad.push("colours (up to 16, each a name of up to 24 letters)"); }
    let price = null;
    if ("price_cents" in body) {
      price = Number.isInteger(body.price_cents) ? clampInt(body.price_cents, 1, 5000000) : null;
      if (price === null) bad.push("price (more than $0, up to $50,000, in cents)");
    }
    let count = null;
    if ("stock" in body) {
      const s = body.stock || {}, whole = v => Number.isInteger(v) ? clampInt(v, 0, 99999) : null;
      count = { counted: whole(s.counted), seen: whole(s.seen) };
      if (count.counted === null) bad.push("stock (a whole number, 0 to 99999)"); else if (count.seen === null) return json({ error: "Reload the item and count again." }, 400);
    }
    // "Name and length checked" on an item the catalogue marked unsure: only true is taken (the tick cannot be taken back here)
    if ("checked" in body && body.checked !== true) bad.push("checked (true only)");
    // a hose's length, as the shop says it ("60.5 inches"); only for items whose catalogue facts carry a length
    let length = null;
    if ("length" in body) {
      let lf = false; try { lf = "length" in (JSON.parse(before.facts_known || "{}") || {}); } catch {}
      length = text(typeof body.length === "string" ? body.length.replace(/\s+/g, " ") : body.length, 30);
      if (!lf) bad.push("length (only for items that have one)"); else if (!length || !/^[\p{L}\p{N} .,'"/-]{1,30}$/u.test(length)) bad.push("length (up to 30 letters and numbers, like 60.5 inches)");
    }
    // a weight sent through the API ("250 g", "1.2 kg"): whole grams in products.weight_g, the weight rates and checkout read. No screen
    // asks for one any more (owner, 2026-12-13: staff never enter weights; flat-rate shipping later); the API still takes and checks it.
    let grams = null;
    if ("weight" in body) { grams = weightGrams(body.weight); if (grams === null) bad.push("weight (like 250 g or 1.2 kg, from 1 g up to 30 kg)"); }
    // "Gone / can't find it" (owner, 2026-12-03: it replaces typing $9,999 or REMOVE): the shelf has none, so the count goes to 0,
    // written as a count move like any count and logged as gone. Whatever the count was a moment ago, gone wins.
    const gone = body.gone === true;
    if ("gone" in body && !gone) bad.push("gone (true only)");
    if (gone) { if (count) bad.push("gone or a count, not both"); else count = { counted: 0, seen: before.stock }; }
    if (bad.length) return json({ error: "Check: " + bad.join(", ") + "." }, 400);
    if (price !== null && price !== before.price_cents && !session.owner) { log("forbidden", { actor, path, field: "price" }); return json({ error: NOT_YOURS }, 403); }
    if (price !== null && price !== before.price_cents && session.long && !session.fresh) return json({ error: "Type your PIN again to change a price.", reauth: true }, 401);
    if (price !== null && price !== before.price_cents) out.price_cents = price;
    let had = {}; try { had = JSON.parse(before.details || "{}") || {}; } catch {}
    if (colours) {
      const d = { ...had }; delete d.colours; delete d.colour_hex;
      const hex = Object.fromEntries(colours.filter(c => c.hex).map(c => [c.name, c.hex]));
      if (colours.length) { d.colours = colours.map(c => c.name); if (Object.keys(hex).length) d.colour_hex = hex; }
      // A hookah family's row is one colour of that hookah: its colours become its chip name ("Black and Gold"), unless the
      // shop already typed a name for it in the full form (that name is kept; only a name this editor wrote is replaced).
      if (FAMILY_ROW.test(String(before.family || ""))) {   // a hookah colour, or a colour of one of the shop's hoses, bowls or hookahs
        const ours = !had.colour || (Array.isArray(had.colours) && had.colour === joinColours(had.colours));
        if (ours) { if (colours.length) d.colour = joinColours(d.colours); else delete d.colour; }
        if (ours && colours.length && d.colour.length > 40) return json({ error: "Check: colours (a colour's name is up to 40 letters; pick fewer)." }, 400);
      }
      if (JSON.stringify(d) !== JSON.stringify(had)) out.details = JSON.stringify(d);
    }
    if (body.checked === true && had.checked !== true) { const d = out.details ? JSON.parse(out.details) : { ...had }; d.checked = true; out.details = JSON.stringify(d); }
    if (length && length !== had.length) { const d = out.details ? JSON.parse(out.details) : { ...had }; d.length = length; out.details = JSON.stringify(d); }
    const weighNow = grams !== null && (grams !== before.weight_g || had.weighed !== true);
    if (weighNow) { if (grams !== before.weight_g) out.weight_g = grams; const d = out.details ? JSON.parse(out.details) : { ...had }; d.weighed = true; out.details = JSON.stringify(d); }
    if (out.details && (had.charcoal || String(before.family || "").startsWith("charcoal-"))) charcoalRules(out, JSON.parse(out.details));   // charcoal stays pickup or local only
    // A first price on an item on view with "Price TBD" puts it on sale, so it can be bought as soon as the shop has priced it.
    // Only an item that had no price (an item priced and switched off stays off), already on view: never a made-up sample,
    // an unticked catalogue page or a colour the supplier dropped.
    const ticked = !["ace", "ace-acc"].includes(before.supplier_id) || (() => { try { return (JSON.parse(before.facts_known || "{}") || {}).stamp !== "none"; } catch { return false; } })();
    if ("price_cents" in out && !(before.price_cents > 0) && before.active === 0 && before.listed === 1 && before.availability !== "dropped" && ticked && !isSample(before.sku)) out.active = 1;
    const cols = Object.keys(out);
    const was = {}; for (const k of cols) was[k] = before[k];
    if (weighNow) was.weight_g = before.weight_g;
    const STALE = "An order changed this to %n while you were counting. Nothing was saved: check the shelf, then save again.";
    if (count && count.seen !== before.stock) return json({ error: STALE.replace("%n", before.stock), stock: before.stock, changed: true }, 409);
    const logged = { ...out }; if (logged.details) { if (colours) logged.colours = colours.map(c => c.name); if (body.checked === true && !had.checked) logged.checked = true; if (length && length !== had.length) logged.length = length; delete logged.details; }
    if (weighNow) logged.weight_g = grams;   // the audit log names a weight change, even one that only marks a placeholder as weighed
    if (count) logged.stock = count.counted;
    if (gone) logged.gone = true;
    if (!cols.length && !count) return json({ ok: true, changed: false, stock: before.stock });
    // One transaction. With a count, every statement holds only while the stock is still the number the screen showed, so an
    // order landing mid-save leaves the whole save unwritten (never half of it, never a log line for a count that did not happen).
    const seen = count ? count.seen : null, still = "(?9 IS NULL OR stock = ?9)";
    const stmts = [];
    if (cols.length) stmts.push(db.prepare(`UPDATE products SET ${cols.map((k, i) => `${k} = ?${i + 1}`).join(", ")}, updated_at = ${NOW} WHERE sku = ?8 AND ${still}`).bind(...cols.map(k => out[k]), ...Array(7 - cols.length).fill(null), m[1], seen));
    stmts.push(db.prepare(`INSERT INTO audit_log (actor, action, target, before, after) SELECT ?1, 'product.info', ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM products WHERE sku = ?2 AND (?5 IS NULL OR stock = ?5))`)
      .bind(actor, m[1], JSON.stringify(count ? { ...was, stock: before.stock } : was), JSON.stringify(logged), seen));
    let countAt = -1;
    if (count) {   // the shelf count, written as a count move like Count mode, and the item marked as counted
      countAt = stmts.length;
      stmts.push(db.prepare(`INSERT INTO stock_moves (sku, delta, reason, ref, actor) SELECT sku, ?2 - stock, 'count', ?4, ?3 FROM products WHERE sku = ?1 AND stock = ?5`).bind(m[1], count.counted, actor, gone ? "gone" : "counted " + count.counted, count.seen));
      stmts.push(db.prepare(`UPDATE products SET stock = ?2, availability = CASE WHEN availability = 'dropped' THEN availability ELSE 'counted' END, updated_at = ${NOW} WHERE sku = ?1 AND changes() = 1`).bind(m[1], count.counted));
    }
    stmts.push(db.prepare("SELECT stock, price_cents, active, availability FROM products WHERE sku = ?").bind(m[1]));
    let res;
    try { res = await db.batch(stmts); }
    catch (e) { if (/Set the shop price/.test(String(e && e.message))) return json({ error: "Set the shop price before turning this item on." }, 409); throw e; }
    const now = res.at(-1).results[0];
    if (count && !res[countAt].meta.changes) return json({ error: STALE.replace("%n", now.stock), stock: now.stock, changed: true }, 409);
    return json({ ok: true, changed: true, stock: now.stock, price_cents: now.price_cents, on_sale: now.active === 1 && now.price_cents > 0, counted: now.availability === "counted" });
}

// The preview's open edit (src/preview.js), from an item's own page: GET the item editor's fields for one item, PUT them back
// through the very same save (itemInfo), as the owner, logged "preview (open) <tag>" (or the signed-in person's name, if any).
// Answers 404 as an unknown address unless the switch is on. Only an item a shopper can open (onShop: the storefront's own
// catalogue) and that the needs-info rules count as on view: never a made-up sample, an unticked catalogue page or a dropped colour.
// Writes need what every back office write needs: same site (Fetch Metadata and Origin), JSON, and the X-OSS-Admin marker.
const OPEN_BODY_MAX = 16 * 1024;
const OPEN_COLS = "sku, name, category_id, price_cents, weight_g, stock, active, listed, availability, family, variant_label, details, supplier_id, facts_known";
// The colours the panel starts on: the ones saved on the item, else (a member of a colour family) the item's own colour, which is
// what its page shows (details.colour, or the family chip name), so the panel matches the page.
function ownColours(d, p) {
  const saved = (Array.isArray(d.colours) ? d.colours : []).filter(n => typeof n === "string");
  if (saved.length || !FAMILY_ROW.test(String(p.family || ""))) return saved;
  const own = String(d.colour || p.variant_label || "").split(/,| and /).map(s => s.replace(/\s+/g, " ").trim()).filter(s => /^[\p{L}][\p{L} &/'-]{0,23}$/u.test(s));
  return [...new Set(own)].slice(0, 4);
}
// who (2026-12-13 portal, src/portal.js): a real signed-in session, for /api/item-edit/<sku> from the storefront's staff view. Then the
// save runs with that person's own rights (staff: stock and details; a price change is the owner's, and a kept phone past its 12 fresh
// hours is asked for the PIN again), is logged under their own name, and the open switch plays no part. Without who, the preview's open
// path is exactly as it was.
export async function openEdit(request, env, url, onShop, who = null) {
  if (!who && !openScope(env)) return json({ error: "Not found" }, 404);
  const m = url.pathname.match(who ? /^\/api\/item-edit\/(OSS-\d{4,6})$/ : /^\/api\/open-edit\/(OSS-\d{4,6})$/), method = request.method, db = env.DB;
  if (!m) return json({ error: "Not found" }, 404);
  if (method !== "GET" && method !== "PUT") return json({ error: "Method not allowed" }, 405);
  if (method === "PUT") {   // the same guards on both paths (src/portal.js checks them again before it gets here)
    const site = request.headers.get("Sec-Fetch-Site"); if (site && site !== "same-origin") return json({ error: "Wrong origin." }, 403);
    if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) return json({ error: "Send JSON." }, 415);
    if (request.headers.get("X-OSS-Admin") !== "1") return json({ error: "Missing request marker." }, 400);
    const origin = request.headers.get("Origin"); if (origin && origin !== url.origin) return json({ error: "Wrong origin." }, 403);
  }
  // the body is read here, capped (~16 KB) before it is parsed; the save gets it already parsed
  let parsed;
  if (method === "PUT") {
    // read in pieces and stop at the cap, so an oversized body is never held whole in memory
    const chunks = []; let got = 0, over = false;
    if (request.body) { const rd = request.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.byteLength; if (got > OPEN_BODY_MAX) { over = true; rd.cancel().catch(() => {}); break; } chunks.push(value); } }
    if (over) return json({ error: "That is too big." }, 413);
    const buf = new Uint8Array(got); let at = 0; for (const c of chunks) { buf.set(c, at); at += c.byteLength; }
    const raw = new TextDecoder().decode(buf);
    try { parsed = JSON.parse(raw); } catch { parsed = null; }
  }
  const p = onShop.has(m[1]) ? await db.prepare(`SELECT ${OPEN_COLS} FROM products WHERE sku = ?`).bind(m[1]).first() : null;
  const onView = p && (p.active === 1 || p.listed === 1) && p.availability !== "dropped" && !isSample(p.sku) && (!["ace", "ace-acc"].includes(p.supplier_id) || (() => { try { return (JSON.parse(p.facts_known || "{}") || {}).stamp !== "none"; } catch { return false; } })());
  // an item a shopper can open but nobody may edit here: the page is told so (a 200, so the page logs no failed request); a save is refused
  if (!onView) return method === "GET" && p ? json({ sku: p.sku, editable: false }) : json({ error: "No such item." }, 404);
  if (method === "PUT") {
    if (who) return await itemInfo(db, p.sku, request, who, "/item-edit/" + p.sku, parsed);   // the person's own rights and name
    // always logged as the open visitor; someone signed in on this browser is named beside it (they act with the open rights, not their own)
    const s = await signedIn(request, env), tag = await openActor(env, request), session = { actor: s ? `${tag} (${s.actor})` : tag, staff_id: null, owner: true };
    return await itemInfo(db, p.sku, request, session, "/open-edit/" + p.sku, parsed);
  }
  // the next item still needing info, in the back office's own list order after this one (going round), among items a shopper can open
  const rows = (await db.prepare(`SELECT ${OPEN_COLS} FROM products ORDER BY active DESC, sort, sku`).all()).results;
  const i = rows.findIndex(r => r.sku === p.sku), next = [...rows.slice(i + 1), ...rows.slice(0, i)].find(r => onShop.has(r.sku) && needsInfo(r).length);
  const left = rows.filter(r => onShop.has(r.sku) && needsInfo(r).length).length;
  let d = {}, fk = {}; try { d = JSON.parse(p.details || "{}") || {}; } catch {} try { fk = JSON.parse(p.facts_known || "{}") || {}; } catch {}
  const needs = needsInfo(p), curLen = [d.length, fk.length].find(v => typeof v === "string" && v.trim()), hasLen = "length" in fk && !!curLen;   // a length field only where one is already known
  const hex = d.colour_hex && typeof d.colour_hex === "object" ? d.colour_hex : {};
  return json({ sku: p.sku, editable: true, name: p.name, price_cents: p.price_cents > 0 ? p.price_cents : null, stock: p.stock, counted: p.availability === "counted", on_sale: p.active === 1 && p.price_cents > 0,
    colours: ownColours(d, p).map(n => Object.hasOwn(hex, n) && /^#[0-9a-f]{6}$/i.test(hex[n]) ? { name: n, hex: hex[n] } : { name: n }),
    hookah_row: /^(ace|hookah)-/.test(String(p.family || "")), family_row: FAMILY_ROW.test(String(p.family || "")), needs, weight_g: knownWeightG(p), ...(isCharcoalRow(p) || d.charcoal === true ? { charcoal: true } : {}), ...(hasLen ? { length: curLen || "", has_length: true } : {}), next: next ? next.sku : null, left, scope: who ? "staff" : openScope(env),
    // the staff view: whose rights these are, so the editor can show the price as the owner's and ask for the right PIN again
    ...(who ? { staff: true, owner: !!who.owner, actor: who.actor, long: !!who.long } : {}) });
}
// why an unsure item needs its name and length checked (back office only; the storefront never sees facts_known's notes)
const checkWhy = s => { try { const w = (JSON.parse(s || "{}") || {}).confirm_why; return typeof w === "string" ? w.slice(0, 300) : ""; } catch { return ""; } };

export async function admin(request, env, url) {
  const path = url.pathname.replace(/^\/api\/admin/, ""), method = request.method, db = env.DB;
  // a browser says when a request comes from another site (Fetch Metadata); any write that does is refused, sign-in included
  const site = request.headers.get("Sec-Fetch-Site");
  if (method !== "GET" && site && site !== "same-origin") return json({ error: "Wrong origin." }, 403);
  if ((path === "/login" || path === "/logout") && method === "POST" && (!(request.headers.get("Content-Type") || "").startsWith("application/json") || request.headers.get("X-OSS-Admin") !== "1")) return json({ error: "Missing request marker." }, 400);   // no sign-in or sign-out from a plain form on another site
  if (path === "/login" && method === "POST") {
    if (!env.ADMIN_KEY) return json({ error: "The admin passcode has not been set up yet." }, 503);
    const body = await request.json().catch(() => ({}));
    const staffLogin = typeof body.name === "string" || typeof body.pin === "string";
    if (staffLogin && env.LIVE === "1" && !env.PIN_PEPPER) return json({ error: "Staff sign-in is not set up yet. Sign in with the owner passcode." }, 503);
    const name = staffLogin ? cleanName(body.name) : null;
    // Sign-in limits (docs/BACKEND-NOTES.md; reworked 2026-11-27 twice so no set of addresses can lock the shop out and a 6-digit PIN
    // cannot be guessed online). A request already over a limit is refused BEFORE anything is written, so it cannot keep adding tries;
    // a try that gets through is written down, then counted again, so a burst of tries at once is still counted in full.
    //  - one address (IPv4, or IPv6 by its /56), 15 minutes: more than 5 wrong tries and that address waits. Its wider IPv6 /48: 5 in all.
    //  - one staff name, a day, from devices and places the shop has not seen sign in: past 3 wrong tries each try is slowed
    //    (doubling from 500 ms, up to 8 s); at NAME_DAY_CAP (20) they are refused for that name for the rest of the day. 20 a day
    //    puts the expected time to guess one PIN at about 68 years. Only names on the staff list count against a name: a name that
    //    does not exist is counted under its own separate key with the same rules (so the answers never show who works here), and
    //    a staff member added later starts clean, so a common first name cannot be locked in advance.
    //  - familiar devices and places are not held by the name's count: a phone or computer where THIS person signed in correctly
    //    before (a signed oss_dev cookie, recorded at that sign-in with their staff id, while they are still on the staff list; for
    //    the owner, a device the owner signed in on), or an address where someone still on the staff list (or the owner) signed in
    //    correctly in the last 30 days. Each has its own ceiling: 10 wrong tries in a day from that device, or from that address,
    //    and it is treated as unfamiliar for the rest of the day. So a stranger hammering a name never locks the real person out at
    //    their own phone or the counter, and neither a device nor a place is a way round the day's ceiling (breaker, 2026-11-27).
    //    Not covered: anyone sharing the counter's public address can still use up that address's 5 tries in 15 minutes.
    //  - the owner's passcode: no shop-wide lock. Past 20 wrong tries shop-wide, each try from an unfamiliar device and place is
    //    slowed (doubling, up to 8 s). The passcode (ADMIN_KEY) must be long and random.
    // Addresses, names and devices are stored only as keyed hashes (src/guard.js keyedHash). Signed-in sessions are never touched.
    const app = await appReady(db);
    let staff = staffLogin && name ? await db.prepare(`SELECT id, name, pin_hash${app ? ", role" : ""} FROM staff WHERE lower(name) = lower(?) AND active = 1`).bind(name).first() : null;
    const nameKey = (staff ? "n:" : "u:") + await keyedHash(env, "name", (name || String(body.name || "")).toLowerCase());
    const who = await keyedHash(env, "who", sourceOf(request)), side = (staffLogin ? "s:" : "p:") + await keyedHash(env, "from", sourceOf(request, 48));   // the /48, its own count
    const dev = await deviceFrom(request, env), devKey = dev ? "d:" + await keyedHash(env, "dev", dev) : null, devWrong = dev ? "e:" + await keyedHash(env, "dev", dev) : null;
    const count = () => db.prepare(`SELECT COALESCE(SUM(ok = 0 AND who = ?1 AND at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-15 minutes')),0) AS mine, COALESCE(SUM(ok = 0 AND who = ?1),0) AS mine_day, COALESCE(SUM(ok = 0 AND who = ?2),0) AS name_day,
      COALESCE(SUM(ok = 0 AND who = ?3 AND at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-15 minutes')),0) AS place, COALESCE(SUM(ok = 0 AND who = ?4),0) AS dev_wrong,
      COALESCE(SUM(ok = 0 AND who LIKE 'p:%' AND at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-15 minutes')),0) AS owner_all FROM login_attempts WHERE at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day') AND ok = 0`).bind(who, nameKey, side, devWrong || "-").first();
    // a place: someone still on the staff list (or the owner) signed in there; a device: this very person (or, for the passcode, the owner)
    const [placeKnown, devKnown] = await db.batch([db.prepare("SELECT 1 AS x FROM login_attempts a LEFT JOIN staff st ON st.id = a.staff_id WHERE a.who = ? AND a.ok = 1 AND a.at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days') AND (a.staff_id IS NULL OR st.active = 1) LIMIT 1").bind(who),
      db.prepare("SELECT 1 AS x FROM login_attempts a LEFT JOIN staff st ON st.id = a.staff_id WHERE a.who = ?1 AND a.ok = 1 AND a.at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-400 days') AND ((?2 = 0 AND a.staff_id IS NULL) OR (?2 = 1 AND a.staff_id = ?3 AND st.active = 1)) LIMIT 1").bind(devKey || "-", staffLogin ? 1 : 0, staff ? staff.id : -1)]);
    let tries = await count();
    const familiar = t => (placeKnown.results.length > 0 && t.mine_day < PLACE_WRONG_CAP) || (devKnown.results.length > 0 && t.dev_wrong < DEVICE_WRONG_CAP);
    const locked = t => t.mine > 5 || t.place > 5 || (staffLogin && !familiar(t) && t.name_day >= NAME_DAY_CAP);
    const lockWords = t => t.mine > 5 || t.place > 5 ? LOCKED : NAME_LOCKED;
    if (locked(tries)) { log("login_locked", { staff: staffLogin }); return json({ error: lockWords(tries) }, 429); }
    // the device's own wrong-try row is written with the others, before the PIN is checked (and taken back on success), so tries
    // at the same moment from many addresses are counted in full against the device's ceiling
    const mark = await db.batch([db.prepare("INSERT INTO login_attempts (who, ok) VALUES (?, 0)").bind(who), db.prepare("INSERT INTO login_attempts (who, ok) VALUES (?, 0)").bind(side),
      db.prepare("DELETE FROM login_attempts WHERE ok = 0 AND at < strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')"), db.prepare("INSERT INTO login_attempts (who, ok) VALUES (?, 0)").bind(devWrong || "e:none")]);
    const own = t => ({ ...t, mine_day: t.mine_day - 1, dev_wrong: t.dev_wrong - (devWrong ? 1 : 0) });   // from here this try's own rows are in the count
    tries = own(await count());
    if (locked(tries)) { log("login_locked", { staff: staffLogin }); return json({ error: lockWords(tries) }, 429); }
    // the name's own row only once this address is through its own limit, so one address's burst cannot use up a name; a familiar
    // device or place writes none, so the real person signing in from their own phone never adds to a stranger's count
    let nameRow = null;
    if (staffLogin && !familiar(tries)) { nameRow = await db.prepare("INSERT INTO login_attempts (who, ok) VALUES (?, 0)").bind(nameKey).run(); tries = own(await count()); if (locked({ ...tries, name_day: tries.name_day - 1 })) { log("login_locked", { staff: true }); return json({ error: NAME_LOCKED }, 429); } }
    const slow = familiar(tries) ? 0 : staffLogin ? (tries.name_day > 3 ? Math.min(8000, 500 * 2 ** (tries.name_day - 4)) : 0) : (tries.owner_all > 20 ? Math.min(8000, 250 * 2 ** Math.floor((tries.owner_all - 21) / 10)) : 0);
    if (slow) await new Promise(r => setTimeout(r, slow));
    if (!staffLogin && env.LIVE === "1" && String(env.ADMIN_KEY).length < 16) console.error(JSON.stringify({ at: "admin", problem: "ADMIN_KEY is shorter than 16 characters: set a long random passcode (docs/BACKEND-NOTES.md)" }));
    let right = false;
    if (staffLogin) right = await checkPin(env, typeof body.pin === "string" ? body.pin : "", staff && staff.pin_hash) && !!staff;   // the same work whether or not the name exists
    else right = typeof body.passcode === "string" && await sameSecret(body.passcode, env.ADMIN_KEY);
    if (!right) {
      // the same write whether or not the name exists, so the answer's timing does not show who works here
      await db.prepare("UPDATE login_attempts SET staff_id = ? WHERE id = ?").bind(staff ? staff.id : null, mark[0].meta.last_row_id).run();
      log("login_failed", { staff: staffLogin }); return json({ error: staffLogin ? "That name and PIN do not match." : "That passcode is not right." }, 401);
    }
    if (!staffLogin) staff = null;
    const device = dev || hex(crypto.getRandomValues(new Uint8Array(16))), deviceKey = "d:" + await keyedHash(env, "dev", device);
    await db.batch([db.prepare("UPDATE login_attempts SET ok = 1, staff_id = ? WHERE id = ?").bind(staff ? staff.id : null, mark[0].meta.last_row_id), db.prepare("DELETE FROM login_attempts WHERE id IN (?, ?)").bind(mark[1].meta.last_row_id, mark[3].meta.last_row_id), ...(nameRow ? [db.prepare("DELETE FROM login_attempts WHERE id = ?").bind(nameRow.meta.last_row_id)] : []),
      // this device is now familiar for this person (deviceFrom); one row per device and person a day, so rows do not pile up
      db.prepare("INSERT INTO login_attempts (who, ok, staff_id) SELECT ?1, 1, ?2 WHERE NOT EXISTS (SELECT 1 FROM login_attempts WHERE who = ?1 AND ok = 1 AND staff_id IS ?2 AND at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day'))").bind(deviceKey, staff ? staff.id : null)]);
    const actor = staff ? `${staff.name} #${staff.id}` : "owner", t = hex(crypto.getRandomValues(new Uint8Array(32)));
    // "Keep me signed in on this phone": the owner only (the passcode, or a staff row with role owner), 30 days (sessions.long)
    const keep = app && body.keep === true && (!staff || staff.role === "owner"), life = keep ? "+30 days" : "+12 hours";
    await db.batch([
      app ? db.prepare(`INSERT INTO sessions (token_hash, expires_at, actor, staff_id, last_seen, long, fresh_until) VALUES (?, strftime('%Y-%m-%dT%H:%M:%SZ','now','${life}'), ?, ?, ${NOW}, ?, strftime('%Y-%m-%dT%H:%M:%SZ','now','+12 hours'))`).bind(await sha(t), actor, staff ? staff.id : null, keep ? 1 : 0)
        : db.prepare(`INSERT INTO sessions (token_hash, expires_at, actor, staff_id, last_seen) VALUES (?, strftime('%Y-%m-%dT%H:%M:%SZ','now','+12 hours'), ?, ?, ${NOW})`).bind(await sha(t), actor, staff ? staff.id : null),
      db.prepare(`DELETE FROM sessions WHERE expires_at <= strftime('%Y-%m-%dT%H:%M:%SZ','now') OR (last_seen <= strftime('%Y-%m-%dT%H:%M:%SZ','now','-2 hours')${app ? " AND long = 0" : ""})`), db.prepare("DELETE FROM login_attempts WHERE ok = 0 AND at < strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')"),
      db.prepare("INSERT INTO audit_log (actor, action) VALUES (?, 'session.login')").bind(actor),
    ]);
    const secure = url.protocol === "https:" ? " Secure;" : "";
    const h = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    h.append("Set-Cookie", `${COOKIE}=${t}; Path=/; HttpOnly;${secure} SameSite=Strict; Max-Age=${keep ? 30 * 86400 : 60 * 60 * 12}`);
    h.append("Set-Cookie", `${DEV_COOKIE}=${device}.${await deviceSig(env, device)}; Path=/; HttpOnly;${secure} SameSite=Strict; Max-Age=${DEVICE_DAYS * 86400}`);
    return new Response(JSON.stringify({ ok: true, actor, owner: !staff || staff.role === "owner", long: keep }), { status: 200, headers: h });
  }
  if (path === "/logout" && method === "POST") { const t = cookieToken(request); if (t) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha(t)).run(); }
  if (path === "/logout" && method === "POST") return json({ ok: true }, 200, { "Set-Cookie": `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0` });
  // the preview's open switch at "all" (src/preview.js): no sign-in, every visitor is the owner, every change logged as "preview (open) <tag>"
  // (a signed-in staff member gets the same owner rights as an unsigned visitor there, never fewer)
  const signed = await signedIn(request, env), all = openScope(env) === "all";
  const session = signed ? (all && !signed.owner ? { ...signed, actor: `${await openActor(env, request)} (${signed.actor})`, owner: true } : signed) : all ? { actor: await openActor(env, request), staff_id: null, owner: true } : null;
  if (!session) return json({ error: "Sign in first." }, 401);
  if (method !== "GET") {
    if (!(request.headers.get("Content-Type") || "").startsWith("application/json") && !path.endsWith("/photo")) return json({ error: "Send JSON." }, 415);
    if (request.headers.get("X-OSS-Admin") !== "1") return json({ error: "Missing request marker." }, 400);
    const origin = request.headers.get("Origin"); if (origin && origin !== url.origin) return json({ error: "Wrong origin." }, 403);
  }
  const actor = session.actor;
  // the open preview at "all" never reaches people's PINs, the owner's settings or the full backup (which holds them): only a real
  // owner sign-in does (the owner's one-time sign-up, 2026-12-04, since removed)
  const openOnly = all && !(signed && signed.owner);
  if (openOnly && (path.startsWith("/backup") || /^\/app\/(settings|staff|sessions)/.test(path) || (method !== "GET" && /^\/(staff|settings)/.test(path)) || path.startsWith("/report/dijji"))) { log("forbidden", { actor, path }); return json({ error: "Sign in as the owner to do this." }, 403); }
  const ownerOnly = /^\/(staff|settings|report|backup)/.test(path);
  if (ownerOnly && !session.owner) { log("forbidden", { actor, path }); return json({ error: "Only the owner can open this." }, 403); }
  // a phone kept signed in for 30 days asks for the PIN again (after 12 hours) before money, prices, people or settings
  const sensitive = ownerOnly || /\/(refund|counter-refund)$/.test(path) || (path === "/products" && method === "POST") || (/^\/app\/(settings|staff|sessions)/.test(path) && method !== "GET");
  if (session.long && !session.fresh && sensitive) return json({ error: "Type your PIN again to do this.", reauth: true }, 401);
  const canConfirm = !!(session.owner || session.can_confirm);
  if (path === "/me" && method === "GET") return json({ actor, owner: session.owner, can_confirm: canConfirm, long: !!session.long });
  if (path.startsWith("/app/")) {
    const r = await appRoute({ request, env, url, path, db, session, json, takeForReady, itemInfo });
    // the open preview sees the app's home without his sign-up answers (who drives, the change float)
    if (openOnly && path === "/app/home" && r.ok) { const d = await r.json(); delete d.driver; delete d.float_cents; delete d.flags; return json(d); }
    return r;
  }

  if (path === "/summary" && method === "GET") {
    const [tot, daily, top, slow, low, prov, ship, value, todo, demo] = await db.batch([
      db.prepare(`SELECT
        COALESCE(SUM(CASE WHEN date(created_at,${LOCAL}) = date('now',${LOCAL}) THEN total_cents END),0) AS today_cents,
        COUNT(CASE WHEN date(created_at,${LOCAL}) = date('now',${LOCAL}) THEN 1 END) AS today_orders,
        COALESCE(SUM(CASE WHEN created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-7 days') THEN total_cents END),0) AS week_cents,
        COUNT(CASE WHEN created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-7 days') THEN 1 END) AS week_orders,
        COALESCE(SUM(CASE WHEN created_at < strftime('%Y-%m-%dT%H:%M:%SZ','now','-7 days') AND created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-14 days') THEN total_cents END),0) AS prev_week_cents,
        COALESCE(SUM(CASE WHEN created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days') THEN total_cents END),0) AS month_cents,
        COUNT(CASE WHEN created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days') THEN 1 END) AS month_orders
        FROM orders WHERE status IN ${SOLD}`),
      db.prepare(`SELECT date(created_at,${LOCAL}) AS day, SUM(total_cents) AS cents, COUNT(*) AS orders FROM orders WHERE status IN ${SOLD} AND created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days') GROUP BY day ORDER BY day`),
      db.prepare(`SELECT i.sku, i.name, SUM(i.qty) AS qty, SUM(i.qty * i.unit_cents) AS cents FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.status IN ${SOLD} AND o.created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days') GROUP BY i.sku ORDER BY cents DESC LIMIT 6`),
      db.prepare(`SELECT p.sku, p.name, p.stock, p.price_cents FROM products p WHERE p.active = 1 AND p.stock > 0 AND NOT EXISTS (SELECT 1 FROM order_items i JOIN orders o ON o.id = i.order_id WHERE i.sku = p.sku AND o.created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days')) ORDER BY p.stock * p.price_cents DESC LIMIT 6`),
      db.prepare("SELECT sku, name, stock, low_stock_at FROM products WHERE active = 1 AND stock <= low_stock_at ORDER BY stock, name LIMIT 40"),
      db.prepare(`SELECT tax_province AS province, COUNT(*) AS orders, SUM(total_cents) AS cents FROM orders WHERE status IN ${SOLD} AND created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days') GROUP BY tax_province ORDER BY orders DESC`),
      db.prepare(`SELECT COALESCE(SUM(shipping_cents),0) AS collected, COALESCE(SUM(label_cents),0) AS paid, COUNT(*) AS parcels FROM orders WHERE method = 'ship' AND label_cents IS NOT NULL AND status IN ${SOLD} AND created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days')`),
      db.prepare("SELECT COALESCE(SUM(stock * COALESCE(cost_cents, 0)),0) AS cost_cents, COALESCE(SUM(stock * price_cents),0) AS retail_cents, COALESCE(SUM(stock),0) AS units, COUNT(*) AS products FROM products WHERE active = 1"),
      db.prepare(`SELECT SUM(status = 'paid') AS to_pack, SUM(status = 'packed') AS to_ship, SUM(status = 'ready') AS waiting_pickup, SUM(status = 'ready' AND COALESCE(ready_at, updated_at) <= strftime('%Y-%m-%dT%H:%M:%SZ','now','-3 days')) AS pickup_overdue, SUM(${TO_CONFIRM("orders")}) AS to_confirm FROM orders WHERE status IN ('paid','packed','ready','pending')`),
      db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE id GLOB 'S[0-9]*' AND email = 'sample@example.com' AND status IN ${SOLD} AND created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days')`),
    ]);
    // EVERY pickup request still to confirm, for Today's own list (2026-11-27): while the shop's mail is not connected no new-order note
    // reaches anyone, so Today is where staff see a new request: name, phone, when, and how many items. Never only the newest few
    // (breaker, 2026-11-27: a flood of junk pushed real requests off a newest-25 list). Past OPEN_CAP the oldest and newest halves are kept, and it says so.
    const C = `SELECT o.id, o.name, o.phone, o.created_at, o.pay_expires_at, o.total_cents, COALESCE((SELECT SUM(qty) FROM order_items i WHERE i.order_id = o.id), 0) AS units FROM orders o WHERE ${TO_CONFIRM("o")}`;
    const [cOld, cNew] = await db.batch([db.prepare(`${C} ORDER BY o.created_at ASC, o.id ASC LIMIT ${OPEN_CAP / 2}`), db.prepare(`${C} ORDER BY o.created_at DESC, o.id DESC LIMIT ${OPEN_CAP / 2}`)]);
    const cm = new Map([...cOld.results, ...cNew.results].map(o => [o.id, o])), confirm = [...cm.values()].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
    // the demo's seeded orders (tools/seed.mjs: S1001 and up, sample@example.com) are in these figures: Today says "Sample numbers" only then
    return json({ sample: demo.results[0].n > 0, totals: tot.results[0], daily: daily.results, top: top.results, slow: slow.results, low: low.results, provinces: prov.results, shipping: ship.results[0], value: value.results[0], todo: todo.results[0], confirm, confirm_cut: (todo.results[0].to_confirm || 0) > confirm.length, mail_on: mailReady(env), actor, owner: session.owner });
  }

  if (path === "/products" && method === "GET") {
    const [p, c, b] = await db.batch([
      db.prepare("SELECT sku, name, category_id, price_cents, cost_cents, weight_g, box_id, glass, ship_class, height_cm, note, img, img_dark, photo_ver, details, stock, low_stock_at, active, listed, family, variant_label, availability, supplier_id, facts_known, updated_at FROM products ORDER BY active DESC, sort, sku"),
      db.prepare("SELECT id, name, tone FROM categories ORDER BY sort"), db.prepare("SELECT id, label, l_cm, w_cm, h_cm FROM boxes ORDER BY l_cm * w_cm * h_cm"),
    ]);
    // the demo's made-up samples are marked, so nobody switches one back on taking it for the shop's own stock (2026-11-24)
    // each row also says what it still needs from the shop (price, colours, shelf count), for the "Needs info" list and its count
    return json({ products: p.results.map(r => { const { supplier_id, facts_known, ...row } = r, needs = needsInfo(r); const kw = knownWeightG(r); return { ...row, ...(isSample(r.sku) ? { sample: true } : {}), ...(needs.length ? { needs } : {}), ...(kw ? { weight_known_g: kw } : {}), ...(needs.includes("check") ? { check_why: checkWhy(facts_known) } : {}), ...(["ace", "ace-acc"].includes(supplier_id) ? { catalogue: true } : {}) }; }), categories: c.results, boxes: b.results });
  }

  // one product: fields to save, validated here so nothing odd reaches the storefront
  const fields = async body => {
    const out = {}, bad = [];
    const set = (k, v, label) => { if (v === null) bad.push(label); else out[k] = v; };
    if ("name" in body) set("name", text(cleanItemName(body.name), 80) || null, "name");
    if ("category_id" in body) set("category_id", (await db.prepare("SELECT id FROM categories WHERE id = ?").bind(String(body.category_id)).first("id")) ?? null, "section");
    if ("price_cents" in body) set("price_cents", clampInt(body.price_cents, 0, 5000000), "price");
    if ("cost_cents" in body) out.cost_cents = body.cost_cents === null || body.cost_cents === "" ? null : clampInt(body.cost_cents, 0, 5000000);
    if ("weight_g" in body) set("weight_g", clampInt(body.weight_g, 1, 30000), "weight");
    if ("box_id" in body) set("box_id", (await db.prepare("SELECT id FROM boxes WHERE id = ?").bind(String(body.box_id)).first("id")) ?? null, "box");
    if ("ship_class" in body) set("ship_class", ["standard", "ground_only", "pickup_only"].includes(body.ship_class) ? body.ship_class : null, "shipping type");
    if ("glass" in body) out.glass = body.glass ? 1 : 0;
    if ("active" in body) out.active = body.active ? 1 : 0;
    if ("note" in body) set("note", text(body.note, 200), "description");
    // a catalogue colour's name (the photo's guess until the shop corrects it); an empty name is allowed and shows "Colours TBD"
    // Kept in details (a shop column) so a later catalogue import, which refreshes variant_label, never overwrites the shop's word.
    if ("variant_label" in body) { const v = body.variant_label === null ? "" : text(body.variant_label, 40); if (v === null) bad.push("colour name"); else out.colour = v; }
    if ("low_stock_at" in body) set("low_stock_at", clampInt(body.low_stock_at, 0, 9999), "low stock level");
    if ("details" in body) { const d = body.details || {}; out.details = JSON.stringify({ ...(clampInt(d.ml, 1, 5000) ? { ml: clampInt(d.ml, 1, 5000) } : {}), ...(text(d.kind, 40) ? { kind: text(d.kind, 40) } : {}), ...(text(d.notes, 120) ? { notes: text(d.notes, 120) } : {}) }); }
    return { out, bad };
  };
  const audit = (action, target, before, after) => db.prepare("INSERT INTO audit_log (actor, action, target, before, after) VALUES (?,?,?,?,?)").bind(actor, action, target, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null);

  // Prices are the shop's, so the owner sets them (owner, 2026-11-24). Staff keep the daily work: counting, receiving,
  // names, photos, the on/off switch. A new product always carries a price, so adding one is the owner's too.
  // Checked here, on the server, for every request (OWASP Authorization Cheat Sheet: deny by default, enforce server side).
  const PRICE_FIELDS = ["price_cents", "cost_cents"];
  if (path === "/products" && method === "POST" && !session.owner) { log("forbidden", { actor, path }); return json({ error: "Only the owner can add products, because a new product needs the shop's price." }, 403); }
  if (path === "/products" && method === "POST") {
    const body = await request.json().catch(() => ({}));
    const { out, bad } = await fields({ ship_class: "standard", note: "", low_stock_at: 1, ...body });
    delete out.colour;   // colour names belong to catalogue colours, never to a new back-office item
    for (const k of ["name", "category_id", "price_cents", "box_id"]) if (!(k in out)) bad.push(k.replace(/_.*/, ""));
    // No weight is asked for (owner, 2026-11-30: "weights will not be added"). The column needs one, so a new item gets the
    // import's placeholder, 1 g with facts_known {"weight_g":null}: weight unknown, so pickup or local only (src/catalog.js
    // weightUnknown) until flat-rate shipping is built (owner, 2026-12-13: staff never enter weights). A weight sent through the API is still taken as before.
    if (!("weight_g" in body) && !bad.length) { out.weight_g = 1; out.facts_known = JSON.stringify({ weight_g: null }); }
    if (bad.length) return json({ error: "Check: " + [...new Set(bad)].join(", ") + "." }, 400);
    if (out.category_id === CHARCOAL) charcoalRules(out, {});
    const prefix = { hookahs: 1, bases: 2, bowls: 3, heat: 4, hoses: 5, parts: 6, cologne: 7, misc: 8 }[out.category_id] || 9;
    const last = await db.prepare("SELECT MAX(CAST(substr(sku, 5) AS INTEGER)) AS n FROM products WHERE sku LIKE ? AND length(sku) = 8").bind(`OSS-${prefix}%`).first("n"); // 4-digit numbers only: OSS-SSNNNN catalogue numbers belong to store/catalog/registry.json
    const sku = "OSS-" + String(Math.max(prefix * 1000, last || 0) + 1);
    const cols = Object.keys(out), stock = clampInt(body.stock ?? 0, 0, 99999) ?? 0;
    const stmts = [db.prepare(`INSERT INTO products (sku, sort, stock, ${cols.join(", ")}) VALUES (?, 9999, ?, ${cols.map(() => "?").join(", ")})`).bind(sku, stock, ...cols.map(k => out[k])), audit("product.create", sku, null, out)];
    if (stock) stmts.push(db.prepare("INSERT INTO stock_moves (sku, delta, reason, actor) VALUES (?,?, 'count', ?)").bind(sku, stock, actor));
    await db.batch(stmts);
    return json({ ok: true, sku }, 201);
  }

  let m;
  if ((m = path.match(/^\/products\/(OSS-\d{4,6})$/)) && method === "PUT") {
    const before = await db.prepare("SELECT * FROM products WHERE sku = ?").bind(m[1]).first(); if (!before) return json({ error: "No such product." }, 404);
    const { out, bad } = await fields(await request.json().catch(() => ({})));
    if (bad.length) return json({ error: "Check: " + bad.join(", ") + "." }, 400);
    // a made-up demo sample never goes back on sale, from any form (breaker, 2026-11-27; the item editor refuses the same)
    if (out.active === 1 && isSample(m[1]) && !samplesForTests(env, url, request)) { log("refused", { actor, path, why: "sample" }); return json({ error: "This is an old listing, not the shop's stock, so it stays hidden. Add the real item as a new product." }, 409); }
    if (!session.owner) {   // the edit form sends every field back; an unchanged price from staff is fine, a changed one is refused whole
      if (PRICE_FIELDS.some(k => k in out && out[k] !== before[k])) { log("forbidden", { actor, path, field: "price" }); return json({ error: NOT_YOURS }, 403); }
      for (const k of PRICE_FIELDS) delete out[k];
    }
    if (session.long && !session.fresh && PRICE_FIELDS.some(k => k in out && out[k] !== before[k])) return json({ error: "Type your PIN again to change a price.", reauth: true }, 401);
    // The form edits only the cologne fields. Everything else in details (the charcoal mark, photo status, brand,
    // source lines, a roll's box) is kept, so saving a charcoal item in the back office never erases its rules.
    let had = {}; try { had = JSON.parse(before.details || "{}"); } catch {}
    if ("details" in out) { const { ml, kind, notes, ...keep } = had; out.details = JSON.stringify({ ...keep, ...JSON.parse(out.details) }); }
    if ("colour" in out) {   // the shop's confirmed colour name; empty takes it back to the photo's guess ("Colours TBD")
      const base = "details" in out ? JSON.parse(out.details) : { ...had }; if (out.colour) base.colour = out.colour; else delete base.colour;
      out.details = JSON.stringify(base); delete out.colour;
    }
    // charcoal stays charcoal, an item from the charcoal list too, wherever it is moved. An ordinary item moved into Charcoal is
    // charcoal by its section while it is there (src/catalog.js), and goes back to what it was if it is moved out again.
    if (had.charcoal || String(before.family || "").startsWith("charcoal-")) charcoalRules(out, had);
    const cols = Object.keys(out); if (!cols.length) return json({ ok: true });
    const was = {}; for (const k of cols) was[k] = before[k];
    try { await db.batch([db.prepare(`UPDATE products SET ${cols.map(k => k + " = ?").join(", ")}, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = ?`).bind(...cols.map(k => out[k]), m[1]), audit("product.edit", m[1], was, out)]); }
    catch (e) { if (/Set the shop price/.test(String(e && e.message))) return json({ error: "Set the shop price before turning this item on." }, 409); throw e; }
    return json({ ok: true });
  }
  // The item editor (owner, 2026-11-26: "put fields for the client to fill out on each item"): name, the colours the shop
  // has, the shelf count and the price, filled in by the shop itself item by item. Nothing is ever filled in for them:
  // a field left out of the request is left as it is. Prices stay the owner's (same rule as the full form above).
  if ((m = path.match(/^\/products\/(OSS-\d{4,6})\/info$/)) && method === "PUT") return await itemInfo(db, m[1], request, session, path);
  // Stock changes. Each is one database transaction (a D1 batch): the move is written only if the count changed, the
  // count can never go below zero, and a tap's key (op) lets a repeated request count once and answer the same.
  const replayed = async op => { const r = await db.prepare("SELECT m.sku, p.stock FROM stock_moves m JOIN products p ON p.sku = m.sku WHERE m.op = ?").bind(op).first(); return r; };
  if ((m = path.match(/^\/products\/(OSS-\d{4,6})\/(stock|receive)$/)) && method === "POST") {
    const body = await request.json().catch(() => ({})), receive = m[2] === "receive", op = cleanOp(body.op);
    const delta = !Number.isInteger(receive ? body.qty : body.delta) ? null : receive ? clampInt(body.qty, 1, 9999) : clampInt(body.delta, -9999, 9999);
    const reason = receive ? "received" : ["received", "damaged", "correction", "return"].includes(body.reason) ? body.reason : "correction";
    const ref = receive ? text(body.ref ?? "", 60) : null;
    if (!delta) return json({ error: receive ? "Enter how many arrived, 1 or more." : "Nothing to change." }, 400);
    if (ref === null && receive) return json({ error: "Keep the delivery note under 60 characters." }, 400);
    if (op) { const r = await replayed(op); if (r) return r.sku === m[1] ? json({ ok: true, stock: r.stock, replayed: true }) : json({ error: "That tap key was already used." }, 409); }
    const res = await db.batch([
      db.prepare(`UPDATE products SET stock = stock + ?1, updated_at = ${NOW} WHERE sku = ?2 AND stock + ?1 >= 0 AND (?3 IS NULL OR NOT EXISTS (SELECT 1 FROM stock_moves WHERE op = ?3))`).bind(delta, m[1], op),
      db.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor, op) SELECT ?2, ?1, ?3, ?5, ?4, ?6 WHERE changes() = 1").bind(delta, m[1], reason, actor, ref || null, op),
      db.prepare("SELECT stock FROM products WHERE sku = ?").bind(m[1]),
    ]);
    if (!res[2].results.length) return json({ error: "No such product." }, 404);
    if (!res[0].meta.changes) { const r = op && await replayed(op); if (r) return r.sku === m[1] ? json({ ok: true, stock: r.stock, replayed: true }) : json({ error: "That tap key was already used." }, 409); return json({ error: "Stock cannot go below zero.", stock: res[2].results[0].stock }, 409); }
    return json({ ok: true, stock: res[2].results[0].stock });
  }
  // Count mode: the shelf count typed in. The server works out the difference and writes it as a "count" move, even
  // when nothing changed (a count that matched is worth knowing). If an order took stock since the screen was loaded
  // (seen no longer matches), nothing is saved and the new number is shown, so a sale is never counted away by mistake.
  if ((m = path.match(/^\/products\/(OSS-\d{4,6})\/count$/)) && method === "POST") {
    const body = await request.json().catch(() => ({})), counted = clampInt(body.counted, 0, 99999), op = cleanOp(body.op);
    const whole = v => (Number.isInteger(v) || (typeof v === "string" && /^\d{1,5}$/.test(v.trim()))) ? clampInt(v, 0, 99999) : null;
    const seen = whole(body.seen);
    if (whole(body.counted) === null) return json({ error: "Type the number on the shelf, a whole number, 0 or more." }, 400);
    if (seen === null) return json({ error: "Reload the list and count again." }, 400);   // the number the screen showed is required: a count never overwrites a sale it did not see
    if (op) { const r = await replayed(op); if (r) return r.sku === m[1] ? json({ ok: true, stock: r.stock, replayed: true }) : json({ error: "That tap key was already used." }, 409); }
    const res = await db.batch([
      db.prepare(`INSERT INTO stock_moves (sku, delta, reason, ref, actor, op) SELECT sku, ?2 - stock, 'count', ?6, ?4, ?5 FROM products WHERE sku = ?1 AND (?3 IS NULL OR stock = ?3) AND (?5 IS NULL OR NOT EXISTS (SELECT 1 FROM stock_moves WHERE op = ?5))`).bind(m[1], counted, seen, actor, op, "counted " + counted),
      db.prepare(`UPDATE products SET stock = ?2, updated_at = ${NOW} WHERE sku = ?1 AND changes() = 1`).bind(m[1], counted),
      db.prepare("SELECT stock FROM products WHERE sku = ?").bind(m[1]),
      db.prepare("SELECT delta FROM stock_moves WHERE id = last_insert_rowid() AND sku = ?").bind(m[1]),
    ]);
    if (!res[2].results.length) return json({ error: "No such product." }, 404);
    if (!res[0].meta.changes) {
      const r = op && await replayed(op); if (r) return r.sku === m[1] ? json({ ok: true, stock: r.stock, replayed: true }) : json({ error: "That tap key was already used." }, 409);
      return json({ error: `An order changed this to ${res[2].results[0].stock} while you were counting. Check the shelf again.`, stock: res[2].results[0].stock, changed: true }, 409);
    }
    return json({ ok: true, stock: res[2].results[0].stock, delta: res[3].results[0]?.delta ?? null });
  }
  if ((m = path.match(/^\/products\/(OSS-\d{4,6})\/history$/)) && method === "GET") {
    const [mv, au] = await db.batch([
      db.prepare("SELECT delta, reason, ref, actor, at FROM stock_moves WHERE sku = ? ORDER BY id DESC LIMIT 12").bind(m[1]),
      db.prepare("SELECT action, actor, before, after, at FROM audit_log WHERE target = ? ORDER BY id DESC LIMIT 8").bind(m[1]),
    ]);
    return json({ moves: mv.results, changes: au.results });
  }
  if ((m = path.match(/^\/products\/(OSS-\d{4,6})\/photo$/)) && method === "POST") {
    const type = (request.headers.get("Content-Type") || "").split(";")[0];
    if (!["image/webp", "image/jpeg", "image/png"].includes(type)) return json({ error: "Use a JPEG, PNG or WebP photo." }, 415);
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength < 200 || bytes.byteLength > 600000) return json({ error: "That photo is too large after resizing." }, 413);
    const b = new Uint8Array(bytes.slice(0, 12)), isImg = (b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50) || (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57);
    if (!isImg) return json({ error: "That file is not a photo." }, 415);
    const ok = await db.prepare("SELECT sku FROM products WHERE sku = ?").bind(m[1]).first(); if (!ok) return json({ error: "No such product." }, 404);
    await db.batch([
      db.prepare("INSERT INTO product_photos (sku, type, bytes) VALUES (?,?,?) ON CONFLICT(sku) DO UPDATE SET type = excluded.type, bytes = excluded.bytes, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')").bind(m[1], type, bytes),
      db.prepare("UPDATE products SET photo_ver = photo_ver + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = ?").bind(m[1]), audit("product.photo", m[1], null, { bytes: bytes.byteLength }),
    ]);
    return json({ ok: true });
  }

  if (path === "/orders" && method === "GET") {
    // ?before=<created_at>|<id> asks for the next page of finished orders only (the cursor the last answer gave as finished_more)
    const before = url.searchParams.get("before"), cur = before === null ? null : before.match(/^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ)\|([A-Z0-9]{3,12})$/);
    if (before !== null && !cur) return json({ error: "That page link is not right. Reload the orders." }, 400);
    const fin = db.prepare(`SELECT ${ROW} FROM orders o WHERE o.status IN ${FINISHED}${cur ? " AND (o.created_at < ?1 OR (o.created_at = ?1 AND o.id < ?2))" : ""} ORDER BY o.created_at DESC, o.id DESC LIMIT ${FIN_PAGE + 1}`).bind(...(cur ? [cur[1], cur[2]] : []));
    if (cur) {
      const f = (await fin.all()).results;
      return json({ orders: f.slice(0, FIN_PAGE).map(o => ({ ...o, other_networks: 0 })), finished_more: f.length > FIN_PAGE ? cursorOf(f[FIN_PAGE - 1]) : null, mail_on: mailReady(env) });
    }
    // every open order that is not a request, always; requests all of them up to OPEN_CAP, past it the oldest and newest halves
    const half = OPEN_CAP / 2, REQ = TO_CONFIRM("o");
    const [other, oldReq, newReq, nReq, f] = await db.batch([db.prepare(`SELECT ${ROW} FROM orders o WHERE o.status NOT IN ${FINISHED} AND NOT (${REQ})`),
      db.prepare(`SELECT ${ROW} FROM orders o WHERE ${REQ} ORDER BY o.created_at ASC, o.id ASC LIMIT ${half}`), db.prepare(`SELECT ${ROW} FROM orders o WHERE ${REQ} ORDER BY o.created_at DESC, o.id DESC LIMIT ${half}`),
      db.prepare(`SELECT COUNT(*) AS n FROM orders o WHERE ${REQ}`), fin]);
    const reqs = new Map([...oldReq.results, ...newReq.results].map(o => [o.id, o])), cut = nReq.results[0].n > reqs.size;
    const keep = [...other.results, ...reqs.values()].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
    const notes = await netNotes(db), done = f.results.slice(0, FIN_PAGE);
    return json({ orders: [...withNets(keep, notes), ...done.map(o => ({ ...o, other_networks: 0 }))], open_count: keep.length, open_cut: cut, requests_total: nReq.results[0].n,
      finished_more: f.results.length > FIN_PAGE ? cursorOf(done[FIN_PAGE - 1]) : null, mail_on: mailReady(env) });
  }
  // Find an order (2026-11-27) by its number, the customer's name, phone or email, on the server, so an order is never out of reach
  // whatever the list shows. Signed-in staff and owner only (every route here is), 2 to 80 characters, at most FIND_MAX answers.
  // A phone is compared as one person (phoneKey), so "(519) 555-0101 ext 4", "+1 519 555 0101" and "5195550101" all find it.
  if (path === "/orders/find" && method === "GET") {
    const q = String(url.searchParams.get("q") || "").trim();
    if (q.length < 2 || q.length > 80) return json({ error: "Type at least 2 characters: an order number, a name, a phone number or an email." }, 400);
    const like = "%" + q.toLowerCase().replace(/[\\%_]/g, c => "\\" + c) + "%", stmts = [];
    // SQLite lowers ASCII only, so a name with an accented capital ("Élodie") is also matched as typed and with each word's first
    // letter capitalised (breaker, 2026-11-27)
    const raw = s => "%" + s.replace(/[\\%_]/g, c => "\\" + c) + "%", titled = q.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
    stmts.push(db.prepare(`SELECT ${ROW} FROM orders o WHERE upper(o.id) LIKE ?1 ESCAPE '\\' OR lower(o.name) LIKE ?2 ESCAPE '\\' OR lower(o.email) LIKE ?2 ESCAPE '\\' OR o.name LIKE ?4 ESCAPE '\\' OR o.name LIKE ?5 ESCAPE '\\'${q.includes("@") ? ` OR ${normEmailSql("o.email")} = ?3` : ""} ORDER BY o.created_at DESC, o.id DESC LIMIT ${FIND_MAX + 1}`)
      .bind(like.toUpperCase(), like, q.includes("@") ? normEmail(q) : null, raw(q), raw(titled)));
    // a phone: at least 4 digits and nothing but phone characters. The database narrows by the last digits; phoneKey decides.
    const pk = phoneKey(q), phoneish = /^\+?[\d\s().\-]+(?:\s*(?:x|ext\.?)\s*\d{1,6})?$/i.test(q) && pk.length >= 4;
    const tail = phoneish ? pk.slice(-Math.min(7, pk.length)) : null;
    if (phoneish) stmts.push(db.prepare(`SELECT ${ROW} FROM orders o WHERE replace(replace(replace(replace(replace(replace(COALESCE(o.phone,''),' ',''),'-',''),'(',''),')',''),'.',''),'+','') LIKE ?1 ORDER BY o.created_at DESC, o.id DESC LIMIT 2001`).bind("%" + tail + "%"));
    const res = await db.batch(stmts), seen = new Map();
    for (const o of res[0].results) seen.set(o.id, o);
    if (phoneish) for (const o of res[1].results) if (phoneKey(o.phone).includes(pk) && !seen.has(o.id)) seen.set(o.id, o);
    const all = [...seen.values()].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
    const notes = await netNotes(db);
    // more: there may be matches not shown (the name/email query or the phone candidates hit their cap): type more to narrow it
    return json({ q, orders: withNets(all.slice(0, FIND_MAX), notes), more: all.length > FIND_MAX || res[0].results.length > FIND_MAX || (phoneish && res[1].results.length > 2000) });
  }
  // Clear junk (2026-11-27): cancel several pickup requests in one go. Only requests still to confirm (nothing taken off the shelf, so
  // nothing to put back), at most BULK_MAX a time, and the request must say how many it means (the screen asks first). Each order is
  // marked cancelled with the person's name and gets its own log line; an order that is no longer a request (got ready, paid,
  // cancelled meanwhile) is left alone and named in the answer. One transaction; the same tap key twice cancels nothing more.
  if (path === "/orders/bulk-cancel" && method === "POST") {
    const body = await request.json().catch(() => ({})), ids = Array.isArray(body.ids) ? [...new Set(body.ids)] : null;
    if (!ids || !ids.length || ids.length > BULK_MAX || !ids.every(i => typeof i === "string" && /^[A-Z0-9]{3,12}$/.test(i))) return json({ error: `Pick 1 to ${BULK_MAX} requests to cancel.` }, 400);
    if (body.confirm !== ids.length) return json({ error: "Confirm how many requests to cancel." }, 400);
    const note = text(body.note ?? "", 200); if (note === null) return json({ error: "Keep the note under 200 characters." }, 400);
    const op = cleanOp(body.op) || crypto.randomUUID(), why = note || "Cleared as junk", list = JSON.stringify(ids);
    const after = JSON.stringify({ status: "cancelled", reason: "other", note: why, bulk: ids.length });
    // a delivery order is the owner's to cancel (or a can_confirm person's); nothing with money in is ever cleared as junk
    const mine = t => `${t}.paid_cents = 0 AND (${canConfirm ? 1 : 0} = 1 OR COALESCE(${t}.ship_service, '') <> 'Local delivery')`;
    const res = await db.batch([
      db.prepare(`INSERT INTO audit_log (actor, action, target, before, after) SELECT ?2, 'order.cancel', o.id, '{"status":"pending"}', ?3 FROM orders o WHERE o.id IN (SELECT value FROM json_each(?1)) AND ${TO_CONFIRM("o")} AND o.cancel_op IS NULL AND ${mine("o")}`).bind(list, actor, after),
      db.prepare(`UPDATE orders SET status = 'cancelled', cancelled_at = ${NOW}, cancelled_by = ?2, cancel_reason = 'other', cancel_note = ?3, cancel_op = ?4 || ':' || id, updated_at = ${NOW} WHERE id IN (SELECT value FROM json_each(?1)) AND ${TO_CONFIRM("orders")} AND cancel_op IS NULL AND ${mine("orders")}`).bind(list, actor, why, op),
      db.prepare("SELECT id, status, cancel_op FROM orders WHERE id IN (SELECT value FROM json_each(?1))").bind(list),
    ]);
    const now = new Map(res[2].results.map(r => [r.id, r])), cancelled = ids.filter(i => now.get(i)?.cancel_op === op + ":" + i);
    const skipped = ids.filter(i => !cancelled.includes(i)).map(i => ({ id: i, why: !now.has(i) ? "No such order." : now.get(i).status === "cancelled" ? "Already cancelled." : "No longer a request to confirm, or a delivery order only the owner cancels: open it to cancel." }));
    log("bulk_cancel", { actor, asked: ids.length, cancelled: res[1].meta.changes });
    if (cancelled.length) await bulkCancelAlert(env, { ids: cancelled, by: actor, note: why, op }, url.origin).catch(e => console.error(JSON.stringify({ at: "team-alerts", problem: "bulk cancel push not written", message: String(e && e.message || e) })));
    return json({ ok: true, cancelled, skipped });
  }
  if ((m = path.match(/^\/orders\/([A-Z0-9]{3,12})$/)) && method === "GET") {
    const [o, i, mail, trail] = await db.batch([db.prepare("SELECT * FROM orders WHERE id = ?").bind(m[1]), db.prepare(`SELECT i.sku, i.name, i.qty, i.unit_cents, ${await pickupCol(db, "i.")}, p.img, p.img_dark, p.photo_ver, p.box_id, p.category_id, p.details FROM order_items i LEFT JOIN products p ON p.sku = i.sku WHERE i.order_id = ?`).bind(m[1]),
      db.prepare(`SELECT id, kind, recipient, subject, status, at, ${await hasRetry(db) ? "tries, next_try_at," : "0 AS tries, NULL AS next_try_at,"} detail LIKE 'gave up%' AS gave_up FROM emails WHERE order_id = ? ORDER BY id`).bind(m[1]),
      db.prepare("SELECT action, actor, before, after, at FROM audit_log WHERE target = ? ORDER BY id").bind(m[1])]);
    if (!o.results.length) return json({ error: "No such order." }, 404);
    const { cancel_op, ...order } = o.results[0];
    const st = await db.prepare(`SELECT ${STOCKED("o")} AS stock_taken, (${TO_CONFIRM("o")}) AS to_confirm FROM orders o WHERE o.id = ?`).bind(m[1]).first();
    order.stock_taken = st.stock_taken; order.to_confirm = st.to_confirm;
    { const x = (await netNotes(db, order.email)).get(order.id); order.other_networks = x ? x.n : 0; if (x && x.net) order.net = x.net; }
    return json({ order, items: i.results, emails: mail.results, trail: trail.results, mail_on: mailReady(env) });
  }
  // Cancel and put the stock back. Exactly one request can win the change to "cancelled" (the row records that
  // request's own key), and only the winner's statements put stock back, all in one transaction. A second tap,
  // a retry or two people at once can never restock twice.
  if ((m = path.match(/^\/orders\/([A-Z0-9]{3,12})\/cancel$/)) && method === "POST") {
    const body = await request.json().catch(() => ({})), op = cleanOp(body.op) || crypto.randomUUID();
    const reason = ["no_show", "customer", "other"].includes(body.reason) ? body.reason : null, note = text(body.note ?? "", 200);
    if (!reason) return json({ error: "Pick why it is cancelled." }, 400);
    if (note === null) return json({ error: "Keep the note under 200 characters." }, 400);
    if (reason === "other" && !note) return json({ error: "Say why in a few words." }, 400);
    const o = await db.prepare("SELECT status, cancel_op, pay_status, pay_method, ship_service, paid_cents, refunded_cents, name, phone FROM orders WHERE id = ?").bind(m[1]).first();
    if (!o) return json({ error: "No such order." }, 404);
    if (o.cancel_op && o.cancel_op === op) return json({ ok: true, status: "cancelled", replayed: true });
    // a delivery order, and any order with money in, is cancelled by the owner (or a can_confirm person) only (PLAN.md, roles)
    if (o.ship_service === "Local delivery" && !canConfirm) { log("forbidden", { actor, path }); return json({ error: "Only the owner can cancel a delivery order." }, 403); }
    // a pay-at-counter pickup is still "pending" (nothing paid): it can be cancelled too, which is the usual no-show
    if (!["paid", "packed", "ready"].includes(o.status) && !(o.status === "pending" && o.pay_status === "pay_at_pickup")) return json({ error: o.status === "cancelled" ? "This order is already cancelled." : "Only orders not yet sent or collected can be cancelled here." }, 409);
    // Part of a counter payment already given back at the till: a cancel would count the order as given back whole while
    // only that part is on the report, and a cancelled order takes no more till refunds. The rest is recorded as a till refund.
    const tillPart = "NOT (COALESCE(pay_method, '') = 'at_pickup' AND COALESCE(pay_status, '') = 'part_refunded')";
    if (o.pay_method === "at_pickup" && o.pay_status === "part_refunded") return json({ error: "Part of this order was already given back at the till. Record the rest as a counter refund instead of cancelling." }, 409);
    // Every statement asks the same question of the order as it was before this transaction: still open, never
    // cancelled. The order is flipped last. A retry, or a second tap, sees the flipped order and changes nothing.
    const open = `EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND (status IN ('paid','packed','ready') OR (status = 'pending' AND pay_status = 'pay_at_pickup' AND release_op IS NULL)) AND cancel_op IS NULL AND ${tillPart})`;
    // A card order took its stock when it was placed, so it gets back what it ordered (unchanged). A pay-at-the-counter order takes
    // stock only when the shop marks it ready (2026-11-27), so it gets back exactly what its own stock moves show it took, once:
    // a request never confirmed gives back nothing, a ready order gives back what readying took.
    const back = o.pay_method === "at_pickup" ? TAKEN_SQL("?1") : "(SELECT sku, qty FROM order_items WHERE order_id = ?1)";
    // Money in and not given back by card (an e-transfer, cash, a counter payment): what was paid less what was refunded is owed back,
    // and recorded on the order so the money check shows it until someone ticks it sent (before 2026-12-03 only cards were named).
    const owed = o.pay_method === "card" ? 0 : Math.max(0, (o.paid_cents || 0) - (o.refunded_cents || 0)), app = await appReady(db);
    const res = await db.batch([
      db.prepare(`UPDATE products SET stock = stock + (SELECT t.qty FROM ${back} t WHERE t.sku = products.sku), updated_at = ${NOW} WHERE sku IN (SELECT t.sku FROM ${back} t) AND ${open}`).bind(m[1]),
      db.prepare(`INSERT INTO stock_moves (sku, delta, reason, ref, actor) SELECT t.sku, t.qty, 'released', ?1, ?2 FROM ${back} t WHERE ${open}`).bind(m[1], actor),
      db.prepare(`INSERT INTO audit_log (actor, action, target, before, after) SELECT ?2, 'order.cancel', ?1, ?3, ?4 WHERE ${open}`).bind(m[1], actor, JSON.stringify({ status: o.status }), JSON.stringify({ status: "cancelled", reason, ...(note ? { note } : {}) })),
      db.prepare(`UPDATE orders SET status = 'cancelled', cancelled_at = ${NOW}, cancelled_by = ?3, cancel_reason = ?4, cancel_note = ?5, cancel_op = ?2, updated_at = ${NOW} WHERE id = ?1 AND (status IN ('paid','packed','ready') OR (status = 'pending' AND pay_status = 'pay_at_pickup' AND release_op IS NULL)) AND cancel_op IS NULL AND ${tillPart}`).bind(m[1], op, actor, reason, note || null),
      db.prepare("SELECT status, cancel_op FROM orders WHERE id = ?1").bind(m[1]),
      ...(app ? [db.prepare("UPDATE orders SET refund_owed_cents = ?3 WHERE id = ?1 AND cancel_op = ?2 AND ?3 > 0").bind(m[1], op, owed),
        db.prepare("UPDATE alerts SET status = 'undone', detail = 'order cancelled' WHERE order_id = ?1 AND status = 'waiting' AND kind IN ('order_confirmed','delivered') AND EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND cancel_op = ?2)").bind(m[1], op)] : []),
    ]);
    const now = res[4].results[0];
    if (!res[3].meta.changes) return now.cancel_op === op ? json({ ok: true, status: "cancelled", replayed: true }) : json({ error: now.status === "cancelled" ? "This order is already cancelled." : "This order changed. Reload it." }, 409);
    // a delivery customer hears it by text (the outbox, src/alerts.js), with the money owed back if they had paid
    if (app && o.ship_service === "Local delivery" && o.pay_method === "at_pickup") await queueAlert(db, { audience: "customer", recipient: o.phone || "", kind: "cancelled", order_id: m[1], op, actor,
      body: `One Stop Shop: sorry ${String(o.name || "").split(" ")[0]}, we had to cancel order ${m[1]}.${owed ? ` We send your $${(owed / 100).toFixed(2)} back by e-transfer.` : " Nothing was charged."} Questions? Call 519-255-2222.` }).run();
    // a ready or sent order cancelled is a red flag for Dijji, copied at the tap (src/ledger.js; the 10-minute sweep sends the same op for any it missed)
    if (["ready", "packed"].includes(o.status)) await dijjiNote(env, `cancel:${m[1]}`, m[1], `order ${m[1]} was cancelled after it was ready or sent`, [["Order", m[1]], ["Was", o.status], ["Cancelled by", actor.replace(/[<>&"']/g, "")], ["Reason", [reason, note].filter(Boolean).join(": ").replace(/[<>&"']/g, "")], ["Paid in so far", "$" + ((o.paid_cents || 0) / 100).toFixed(2)]]);
    // the owner's phone hears who cancelled it and why (src/team.js), once per order
    await cancelAlert(env, { id: m[1], by: actor, reason, note }, url.origin).catch(e => console.error(JSON.stringify({ at: "team-alerts", order: m[1], problem: "cancel push not written", message: String(e && e.message || e) })));
    // a card payment is not given back by cancelling: the sheet keeps the refund button until it is refunded; any other money in is owed back
    return json({ ok: true, status: "cancelled", restocked: res[1].meta.changes, refund_owed: (o.pay_method === "card" && ["paid", "part_refunded"].includes(o.pay_status)) || owed > 0, ...(owed ? { refund_owed_cents: owed } : {}) });
  }
  // Staff-only: the ID tick on a charcoal order. Never part of anything a customer sees (order page, emails, catalogue).
  if ((m = path.match(/^\/orders\/([A-Z0-9]{3,12})\/id-check$/)) && method === "POST") {
    const body = await request.json().catch(() => ({})), on = body.checked === true;
    if (typeof body.checked !== "boolean") return json({ error: "Send checked: true or false." }, 400);
    const ok = await db.prepare(`SELECT o.id FROM orders o WHERE o.id = ? AND o.status IN ('paid','packed','ready','shipped','collected') AND EXISTS (SELECT 1 FROM order_items i JOIN products p ON p.sku = i.sku WHERE i.order_id = o.id AND ${CHARCOAL_ITEM})`).bind(m[1]).first();
    if (!ok) return json({ error: "Only open or finished charcoal orders have an ID check." }, 404);
    await db.batch([db.prepare(`UPDATE orders SET id_checked_by = ?, id_checked_at = ${on ? NOW : "NULL"} WHERE id = ?`).bind(on ? actor : null, m[1]), audit("order.id_check", m[1], null, { checked: on })]);
    return json({ ok: true, checked: on, by: on ? actor : null });
  }
  if ((m = path.match(/^\/orders\/([A-Z0-9]{3,12})\/status$/)) && method === "POST") {
    const body = await request.json().catch(() => ({})), o = await db.prepare("SELECT status, method, pay_status, ship_service FROM orders WHERE id = ?").bind(m[1]).first();
    if (!o) return json({ error: "No such order." }, 404);
    // a pay-at-counter pickup can be got ready before it is paid, but never handed over unpaid
    const next = { paid: o.method === "pickup" ? ["ready"] : ["packed"], packed: ["shipped"], ready: ["collected"], pending: o.pay_status === "pay_at_pickup" ? ["ready"] : [] }[o.status] || [];
    if (body.status === "collected" && o.pay_status === "pay_at_pickup") return json({ error: "Take the payment first, then mark it paid." }, 409);
    if (!next.includes(body.status)) return json({ error: "That step is not available for this order." }, 409);
    // A pickup request (pay at the counter, nothing taken yet) is confirmed here: marking it ready takes its stock (takeForReady).
    const confirming = o.status === "pending" && o.pay_status === "pay_at_pickup" && body.status === "ready";
    if (o.ship_service === "Local delivery" && o.pay_status === "pay_at_pickup") { log("refused", { actor, path, why: "delivery request" }); return json({ error: canConfirm ? "Send delivery orders from the app's Now screen: it sets the run and texts the customer." : "Only the owner sends delivery orders. Set it aside in the app instead." }, canConfirm ? 409 : 403); }
    if (confirming) {
      const r = await takeForReady(db, m[1], actor);
      if (r.error) return r.error;
      if (r.took) { try { await lowNote(env, m[1], r.skus); } catch (e) { console.error(JSON.stringify({ at: "admin", problem: "low-stock note not written", message: String(e && e.message || e) })); } }
    } else {
      // only the request that actually moved the order writes the log line and the customer email (two taps, one email)
      const moved = await db.batch([db.prepare(`UPDATE orders SET status = ?, updated_at = ${NOW}${body.status === "ready" ? `, ready_at = ${NOW}` : ""} WHERE id = ? AND status = ?`).bind(body.status, m[1], o.status),
        db.prepare("INSERT INTO audit_log (actor, action, target, before, after) SELECT ?, 'order.status', ?, ?, ? WHERE changes() = 1").bind(actor, m[1], JSON.stringify({ status: o.status }), JSON.stringify({ status: body.status }))]);
      if (!moved[0].meta.changes) return json({ error: "Someone else just changed this order. Reload it." }, 409);
    }
    let call = null;
    if (body.status === "shipped" || body.status === "ready") {
      const [full, items] = await db.batch([db.prepare("SELECT * FROM orders WHERE id = ?").bind(m[1]), db.prepare("SELECT sku, name, qty, unit_cents FROM order_items WHERE order_id = ? ORDER BY sku").bind(m[1])]);
      const site = env.SITE_NAME || "One Stop Shop", ord = full.results[0];
      await writeEmail(env, m[1], ord.email, (body.status === "shipped" ? orderShipped : pickupReady)(site, ord, items.results));
      // with the mail service not connected the email above is only kept: staff are told to call or text the customer instead
      if (!mailReady(env) && body.status === "ready") call = { phone: ord.phone || null };
    }
    return json({ ok: true, status: body.status, ...(call ? { call } : {}) });
  }
  if ((m = path.match(/^\/orders\/([A-Z0-9]{3,12})\/(refund|paid|counter-refund)$/)) && method === "POST") {   // src/pay.js
    if (m[2] !== "paid" && !session.owner) { log("forbidden", { actor, path }); return json({ error: m[2] === "refund" ? "Only the owner can refund to a card." : "Only the owner can record a refund." }, 403); }   // money back is the owner's call; staff take counter payments
    if (m[2] === "paid" && (await db.prepare("SELECT ship_service FROM orders WHERE id = ? AND pay_status = 'pay_at_pickup'").bind(m[1]).first("ship_service")) === "Local delivery") { log("refused", { actor, path }); return json({ error: "A delivery order is paid through the app: the money check for an e-transfer, the run for cash at the door." }, 409); }
    return adminPay(request, env, m[1], m[2], actor, !!session.owner);
  }
  if ((m = path.match(/^\/orders\/([A-Z0-9]{3,12})\/refunds$/)) && method === "GET") return json({ refunds: (await db.prepare("SELECT amount_cents, status, reason, actor, detail, at FROM refunds WHERE order_id = ? ORDER BY id").bind(m[1]).all()).results });
  if ((m = path.match(/^\/emails\/(\d{1,9})$/)) && method === "GET") {
    // only order and stock emails open here: a customer's sign-in code (and their account mail) is theirs, never the back office's
    const e = await db.prepare(`SELECT id, kind, recipient, subject, html, status, detail, at, ${await hasRetry(db) ? "tries, next_try_at" : "0 AS tries, NULL AS next_try_at"} FROM emails WHERE id = ? AND kind IN ('order_placed','order_shipped','pickup_ready','low_stock','new_order')`).bind(+m[1]).first();
    return e ? json({ email: { ...e, html: hideLinks(e.html) } }) : json({ error: "No such email." }, 404);   // a confirm link shown here would let the shop answer for the customer (src/ledger.js)
  }
  // Send again, by hand, an order email that gave up after a day of tries (owner only; src/email.js resendEmail). Logged.
  if ((m = path.match(/^\/emails\/(\d{1,9})\/resend$/)) && method === "POST") {
    if (!session.owner) { log("forbidden", { actor, path }); return json({ error: "Only the owner can send an email again." }, 403); }
    const r = await resendEmail(env, +m[1]), e = await db.prepare("SELECT order_id, status FROM emails WHERE id = ?").bind(+m[1]).first();
    if (e && r.status !== 404) await audit("email.resend", e.order_id || String(m[1]), null, { email: +m[1], sent: !!r.ok, ...(r.ok ? {} : { why: r.error }) }).run();
    return r.ok ? json({ ok: true, email: r.email }) : json({ error: r.error }, r.status);
  }
  // ---- owner only: staff, settings, the monthly report ----
  if (path === "/staff" && method === "GET") {
    const r = await db.prepare(`SELECT st.id, st.name, st.created_at, st.created_by, st.role, st.can_confirm, (SELECT MAX(at) FROM login_attempts a WHERE a.staff_id = st.id AND a.ok = 1) AS last_in FROM staff st WHERE st.active = 1 ORDER BY lower(st.name)`).all();
    // passcode: only the owner's passcode gives or takes owner powers (src/staff.js teamProblem); me: the signed-in person's own row
    return json({ staff: r.results, passcode: session.staff_id === null, me: session.staff_id });
  }
  // Every PIN is hashed with the PIN_PEPPER secret (src/staff.js). A PIN set before the pepper exists would be hashed with the
  // fallback and stop working the moment the pepper is created, so on the live site no PIN is set until it exists.
  if (env.LIVE === "1" && !env.PIN_PEPPER && method === "POST" && (path === "/staff" || /^\/staff\/\d{1,9}\/pin$/.test(path))) return json({ error: "Staff sign-in is not switched on yet, so staff cannot be added." }, 503);
  if (path === "/staff" && method === "POST") {
    const body = await request.json().catch(() => ({})), name = cleanName(body.name), bad = pinProblem(body.pin);
    if (!name) return json({ error: "Give a first name, letters only, up to 30.", field: "name" }, 400);
    if (bad) return json({ error: bad, field: "pin" }, 400);
    if (await db.prepare("SELECT 1 AS x FROM staff WHERE lower(name) = lower(?) AND active = 1").bind(name).first("x")) return json({ error: `There is already a ${name}. Add a last initial.`, field: "name" }, 409);
    const hash = await hashPin(env, body.pin);
    try {
      const r = await db.batch([db.prepare("INSERT INTO staff (name, pin_hash, created_by) VALUES (?, ?, ?)").bind(name, hash, actor), db.prepare("INSERT INTO audit_log (actor, action, target, after) VALUES (?, 'staff.add', 'staff #' || last_insert_rowid(), ?)").bind(actor, JSON.stringify({ name }))]);
      return json({ ok: true, id: r[0].meta.last_row_id, name }, 201);
    } catch (e) { if (/UNIQUE/i.test(String(e && e.message))) return json({ error: `There is already a ${name}. Add a last initial.`, field: "name" }, 409); throw e; }
  }
  if ((m = path.match(/^\/staff\/(\d{1,9})$/)) && method === "DELETE") {
    const st = await db.prepare("SELECT id, name, role FROM staff WHERE id = ? AND active = 1").bind(+m[1]).first();
    if (!st) return json({ error: "No such person." }, 404);
    const no = teamProblem(session, st, "remove"); if (no) { log("forbidden", { actor, path }); return json({ error: no }, 403); }
    // removed at once: the row stays (history names them), every sign-in they had ends now, and they stop being the named
    // "who else can send orders" (a new person added later under the same name must not inherit it)
    await db.batch([db.prepare(`UPDATE staff SET active = 0, removed_at = ${NOW} WHERE id = ?`).bind(st.id), db.prepare("DELETE FROM sessions WHERE staff_id = ?").bind(st.id),
      audit("staff.remove", `staff #${st.id}`, { name: st.name }, null), ...backupDropped(db, st, false, actor)]);
    return json({ ok: true });
  }
  if ((m = path.match(/^\/staff\/(\d{1,9})\/pin$/)) && method === "POST") {
    const body = await request.json().catch(() => ({})), bad = pinProblem(body.pin);
    if (bad) return json({ error: bad, field: "pin" }, 400);
    const st = await db.prepare("SELECT id, name, role FROM staff WHERE id = ? AND active = 1").bind(+m[1]).first();
    if (!st) return json({ error: "No such person." }, 404);
    const no = teamProblem(session, st, "pin"); if (no) { log("forbidden", { actor, path }); return json({ error: no }, 403); }
    await db.batch([db.prepare("UPDATE staff SET pin_hash = ? WHERE id = ?").bind(await hashPin(env, body.pin), st.id), db.prepare("DELETE FROM sessions WHERE staff_id = ?").bind(st.id), audit("staff.pin", `staff #${st.id}`, null, { name: st.name })]);
    return json({ ok: true });
  }
  // Office > Team: full owner powers (role 'owner') and "Can send orders" (can_confirm). Only the passcode gives or takes owner
  // powers, an owner-level PIN cannot touch another owner, and nobody changes their own (src/staff.js teamProblem). Owner only and
  // a fresh sign-in, as every /staff route (ownerOnly, sensitive above). Audited, and that person's sign-ins end so it applies at once.
  if ((m = path.match(/^\/staff\/(\d{1,9})\/rights$/)) && method === "PUT") {
    const body = await request.json().catch(() => ({}));
    const st = await db.prepare("SELECT id, name, role, can_confirm FROM staff WHERE id = ? AND active = 1").bind(+m[1]).first();
    if (!st) return json({ error: "No such person." }, 404);
    const role = body.role === undefined ? st.role : ["owner", "staff"].includes(body.role) ? body.role : null;
    const can = body.can_confirm === undefined ? st.can_confirm : body.can_confirm === true ? 1 : body.can_confirm === false ? 0 : null;
    if (role === null || can === null || (body.role === undefined && body.can_confirm === undefined)) return json({ error: "Send role (owner or staff) or can_confirm (true or false)." }, 400);
    const no = teamProblem(session, st, "rights", { role, can_confirm: can }); if (no) { log("forbidden", { actor, path }); return json({ error: no }, 403); }
    if (role === st.role && can === st.can_confirm) return json({ ok: true, role, can_confirm: can, changed: false });
    await db.batch([db.prepare("UPDATE staff SET role = ?2, can_confirm = ?3 WHERE id = ?1 AND active = 1").bind(st.id, role, can), db.prepare("DELETE FROM sessions WHERE staff_id = ?").bind(st.id),
      audit("staff.rights", `staff #${st.id}`, { role: st.role, can_confirm: st.can_confirm }, { role, can_confirm: can }), ...backupDropped(db, st, !!can && role === "staff", actor)]);
    return json({ ok: true, role, can_confirm: can, changed: true });
  }
  // on the open preview, only the studio share (no phone, emails or other owner settings)
  if (path === "/settings" && method === "GET") return json({ settings: Object.fromEntries((await db.prepare("SELECT key, value FROM settings WHERE substr(key, 1, 6) <> 'setup_'" + (openOnly ? " AND substr(key, 1, 13) = 'studio_share_'" : "")).all()).results.map(r => [r.key, r.value])) });
  // the share is fixed in code (src/report.js DIJJI_CUT, 2026-12-16): nothing here changes it, so a basis change is refused
  if (path === "/settings" && method === "PUT") return json({ error: "This setting cannot be changed here." }, 403);
  if (path === "/report" && method === "GET") {
    const mo = monthOf(url.searchParams.get("month")); if (!mo) return json({ error: "Month looks like 2026-11." }, 400);
    return json(await report(db, mo));
  }
  if (path === "/report.csv" && method === "GET") {
    const mo = monthOf(url.searchParams.get("month")); if (!mo) return json({ error: "Month looks like 2026-11." }, 400);
    return new Response(reportCsv(await report(db, mo, true)), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="one-stop-shop-sales-${mo}.csv"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  }
  // The Dijji statement (src/report.js statement, 2026-12-16): read only. Nothing here or anywhere in the back office writes the
  // customers' answers or the sent statements (migration 0018 triggers refuse it anyway).
  if (path === "/report/dijji" && method === "GET") {
    const mo = monthOf(url.searchParams.get("month")); if (!mo) return json({ error: "Month looks like 2026-11." }, 400);
    return json(await statement(db, mo, { keyMissing: !linkSecret(env) }));
  }
  if (path === "/report/dijji.csv" && method === "GET") {
    const mo = monthOf(url.searchParams.get("month")); if (!mo) return json({ error: "Month looks like 2026-11." }, 400);
    return new Response(statementCsv(await statement(db, mo, { keyMissing: !linkSecret(env) })), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="one-stop-shop-dijji-statement-${mo}.csv"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  }
  // the shop's questionnaire answers (public/intake.js): the owner reads the list of sends, or one send by its key
  if (path === "/intake" && method === "GET") {
    if (!session.owner) return json({ error: "Only the owner can read the shop's answers." }, 403);
    // Every send is its own dated file. A fixed "intake/latest.json" is never read or listed: before 2026-11-26 the public link
    // could overwrite it, so it is not trusted. Asking for that name gets the newest dated send instead.
    const sends = []; let cursor;
    // each send carries the short tag of the place it came from (a keyed hash, worker.js intakeSave) and its country, so a send from
    // somewhere new stands out; "from_n" counts the sends from that same place. Older sends (before 2026-11-27) have no tag.
    do { const l = await env.BACKUPS.list({ prefix: "intake/", cursor, limit: 1000, include: ["customMetadata"] }); for (const o of l.objects) if (o.key !== "intake/latest.json") sends.push({ key: o.key, size: o.size, at: o.uploaded, from: /^[0-9a-f]{8}$/.test(o.customMetadata?.from || "") ? o.customMetadata.from : null, country: /^[A-Z]{2}$/.test(o.customMetadata?.country || "") ? o.customMetadata.country : null, ...(o.customMetadata?.shop === "1" ? { shop: true } : {}) }); cursor = l.truncated ? l.cursor : undefined; } while (cursor && sends.length < 5000);
    sends.sort((a, b) => b.key.localeCompare(a.key));
    { const n = {}; for (const s of sends) if (s.from) n[s.from] = (n[s.from] || 0) + 1; for (const s of sends) s.from_n = s.from ? n[s.from] : null; }
    let key = url.searchParams.get("key");
    if (key === "intake/latest.json") { if (!sends.length) return json({ error: "No such send." }, 404); key = sends[0].key; }
    if (key) {
      if (!/^intake\/[\w.-]+\.json$/.test(key)) return json({ error: "No such send." }, 400);
      const o = await env.BACKUPS.get(key); if (!o) return json({ error: "No such send." }, 404);
      return new Response(o.body, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    }
    // the page reads the newest send by the name "intake/latest.json" (public/admin.js), so that name leads the list
    return json({ sends: sends.length ? [{ key: "intake/latest.json", size: sends[0].size, at: sends[0].at, newest: sends[0].key, from: sends[0].from, country: sends[0].country, from_n: sends[0].from_n }, ...sends] : [] });
  }
  // The owner removes questionnaire sends (breaker, 2026-11-27: the link stops taking sends at 300 kept, and nothing could delete one).
  // Only a dated send under intake/ (never a nightly backup, never the old fixed name), only the owner, and it is logged.
  if (path === "/intake" && method === "DELETE") {
    if (!session.owner) { log("forbidden", { actor, path }); return json({ error: "Only the owner can remove the shop's answers." }, 403); }
    const body = await request.json().catch(() => ({})), key = typeof body.key === "string" ? body.key : "";
    if (!/^intake\/[\w.-]+\.json$/.test(key) || key === "intake/latest.json" || key.includes("..")) return json({ error: "No such send." }, 400);
    if (!(await env.BACKUPS.head(key))) return json({ error: "No such send." }, 404);
    await env.BACKUPS.delete(key);
    await audit("intake.delete", key, null, { key }).run();
    return json({ ok: true });
  }
  if (path === "/backup" && method === "GET") {
    const snap = await snapshot(db);
    return new Response(JSON.stringify(snap, null, 1), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="one-stop-shop-backup-${snap.taken_at.slice(0, 10)}.json"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  }
  return json({ error: "Not found" }, 404);
}

// Confirming a pickup request (2026-11-27): staff checked the shelf and mark it ready. One D1 batch (one transaction):
//  1 the order moves pending -> ready only if it is still an open pickup request AND every item it has not taken yet is covered
//    by the stock count now (an item an order placed before 2026-11-27 already took needs nothing more);
//  2 the log line, only if 1 moved it;
//  3 per item, the stock comes down and a 'sale' move is written, only while the order is ready, the count still covers it, and
//    this order has no sale of that item yet. Nothing else runs inside the transaction, so 1 covering every item means every 3
//    goes through; a second tap finds the order ready and the sale written, and changes nothing.
// If the count cannot cover it, nothing moves and staff are told which items are short, to call the customer.
export async function takeForReady(db, id, actor) {
  const items = (await db.prepare("SELECT i.sku, i.name, i.qty, EXISTS (SELECT 1 FROM stock_moves m WHERE m.ref = i.order_id AND m.sku = i.sku AND m.reason = 'sale') AS had FROM order_items i WHERE i.order_id = ? ORDER BY i.sku").bind(id).all()).results;
  const need = items.filter(i => !i.had);
  const short = `EXISTS (SELECT 1 FROM order_items i LEFT JOIN products p ON p.sku = i.sku WHERE i.order_id = ?1 AND COALESCE(p.stock, 0) < i.qty AND NOT EXISTS (SELECT 1 FROM stock_moves m WHERE m.ref = ?1 AND m.sku = i.sku AND m.reason = 'sale'))`;
  const res = await db.batch([
    db.prepare(`UPDATE orders SET status = 'ready', ready_at = ${NOW}, updated_at = ${NOW} WHERE id = ?1 AND status = 'pending' AND pay_status = 'pay_at_pickup' AND release_op IS NULL AND cancel_op IS NULL AND NOT ${short}`).bind(id),
    db.prepare("INSERT INTO audit_log (actor, action, target, before, after) SELECT ?, 'order.status', ?, ?, ? WHERE changes() = 1").bind(actor, id, JSON.stringify({ status: "pending" }), JSON.stringify({ status: "ready", stock_taken: need.map(i => ({ sku: i.sku, qty: i.qty })) })),
    ...need.flatMap(i => [
      db.prepare(`UPDATE products SET stock = stock - ?1, updated_at = ${NOW} WHERE sku = ?2 AND stock >= ?1 AND EXISTS (SELECT 1 FROM orders WHERE id = ?3 AND status = 'ready' AND release_op IS NULL AND cancel_op IS NULL) AND NOT EXISTS (SELECT 1 FROM stock_moves WHERE ref = ?3 AND sku = ?2 AND reason = 'sale')`).bind(i.qty, i.sku, id),
      db.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor) SELECT ?2, -?1, 'sale', ?3, ?4 WHERE changes() = 1").bind(i.qty, i.sku, id, actor),
    ]),
  ]);
  if (res[0].meta.changes) return { took: need.length > 0, skus: need.map(i => i.sku) };
  const now = await db.prepare("SELECT status, pay_status, release_op, cancel_op FROM orders WHERE id = ?").bind(id).first();
  if (!now || now.status !== "pending" || now.pay_status !== "pay_at_pickup" || now.release_op || now.cancel_op) return { error: json({ error: "Someone else just changed this order. Reload it." }, 409) };
  const shelf = (await db.prepare("SELECT i.sku, i.name, i.qty, COALESCE(p.stock, 0) AS stock FROM order_items i LEFT JOIN products p ON p.sku = i.sku WHERE i.order_id = ? ORDER BY i.sku").bind(id).all()).results;
  const gap = shelf.filter(i => need.some(n => n.sku === i.sku) && i.stock < i.qty);
  return { error: json({ error: `The stock count does not cover this order: ${gap.map(i => `${i.name} (needs ${i.qty}, ${i.stock} on the count)`).join("; ") || "an item changed meanwhile"}. Nothing was taken. Check the shelf: if it really is short, call the customer.`, shortfall: gap.map(i => ({ sku: i.sku, name: i.name, need: i.qty, stock: i.stock })) }, 409) };
}

// Uploaded product photo, public (it is shown on the storefront).
export async function photo(env, sku) {
  const r = await env.DB.prepare("SELECT type, bytes FROM product_photos WHERE sku = ?").bind(sku).first();
  if (!r) return new Response("Not found", { status: 404 });
  return new Response(r.bytes instanceof ArrayBuffer ? r.bytes : new Uint8Array(r.bytes), { headers: { "Content-Type": r.type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}
