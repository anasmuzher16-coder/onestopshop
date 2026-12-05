// The owner's one-time sign-up (owner, 2026-12-04: "a sign up page for anjel like a temporary page on the workers.dev site and once
// he completes it the page gets fully deleted and all of his stuff is migrated to the real site including the app").
// One private link, /setup/<token>, on the preview Worker only (LIVE=1 never answers it). The token is made by
// tools/setup-token.mjs, which stores only its SHA-256 (settings key setup_token_hash, with a 7-day end) and prints the link once.
// He answers six short screens; the last one sends everything in ONE guarded batch: his owner staff row and PIN (hashed the way
// every staff PIN is, src/staff.js), the app's settings he gave, an audit row per change (actor 'setup'), and the token's
// removal. Preview and theonestopshop.ca share one database, so what he types here is already on the real site: that is the
// migration. Afterwards every /setup link answers 404 "This link has been used" (the audit row setup.done), and the
// fleet/setup-remove branch deletes this file, its page and its tests.
// Delivery requests are never switched on here (delivery_requests stays as it is); we switch them on with him.
import { sameSecret, hashPin, pinProblem, cleanName } from "./staff.js";
import { APP_DEFAULTS, VALID, phoneish } from "./shopapp.js";
import { sourceOf, keyedHash } from "./guard.js";
import { SHOP_HOURS } from "../public/rates-core.js";

const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ','now')";
// exactly what he sets (src/shopapp.js APP_DEFAULTS says what each one drives); delivery_requests is never among them
export const KEYS = ["owner_phone", "etransfer_email", "etransfer_autodeposit", "shop_email", "delivery_days", "delivery_window", "delivery_drivers", "cash_float_cents", "till_cash",
  "min_order_cents", "cap_bowls", "shisha_delivery", "orders_backup", "legal_name", "hst_number", "pickup_hours", "shop_phone"];
const TOKEN = /^[A-Za-z0-9_-]{43}$/, WRONG_CAP = 10;   // wrong links from one address in 15 minutes before it waits
const HEAD = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow", "X-Frame-Options": "DENY", "Strict-Transport-Security": "max-age=31536000" };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...HEAD, "Content-Type": "application/json; charset=utf-8" } });
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
export const tokenHash = async t => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
const SAY = {
  used: ["This link has been used.", "Your shop app is set up. Sign in with your name and PIN."],
  expired: ["This link has run out.", "Ask us for a new one. Nothing you typed was saved."],
  wrong: ["This link does not work.", "Check that the whole link was copied, or ask us for a new one."],
  busy: ["Too many tries.", "Wait 15 minutes and open the link again."],
  pepper: ["Not ready yet.", "We are finishing one thing on our side. We will send you the link again."],
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const notePage = (why, status) => new Response(`<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#140c08"><link rel="icon" href="data:,"><title>One Stop Shop</title><link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/setup.css"></head><body class="su su--note"><main class="su__main"><p class="su__mark">ONE STOP <b>SHOP</b></p><h1 class="su__h">${esc(SAY[why][0])}</h1><p class="su__sub">${esc(SAY[why][1])}</p></main></body></html>`,
  { status, headers: { ...HEAD, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; script-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'" } });

// where the link stands: used (forever, once setup.done is written), wrong, expired, or ok
async function state(env, token) {
  const db = env.DB;
  const [done, row] = await db.batch([db.prepare("SELECT 1 AS x FROM audit_log WHERE action = 'setup.done' LIMIT 1"), db.prepare("SELECT value FROM settings WHERE key = 'setup_token_hash'")]);
  if (done.results.length) return { why: "used" };
  let v = null; try { v = JSON.parse(row.results[0]?.value || "null"); } catch {}
  const h = await tokenHash(token);
  if (!v || typeof v.h !== "string" || !(await sameSecret(v.h, h))) return { why: "wrong" };
  if (!(Date.parse(v.exp) > Date.now())) return { why: "expired" };
  return { ok: true, h };
}
const whoKey = async (env, request) => "t:" + await keyedHash(env, "setup", sourceOf(request));
const wrongCount = async (env, who) => await env.DB.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE who = ? AND ok = 0 AND at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-15 minutes')").bind(who).first("n");

// the footer's hours in words, from the one list the site prints (public/rates-core.js SHOP_HOURS): "Mon to Sat 10 am to 9 pm, Sun 11 am to 7 pm"
const hoursWords = () => { const D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], t = h => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`, groups = [];
  for (const d of [1, 2, 3, 4, 5, 6, 0]) { const [o, c] = SHOP_HOURS[d], g = groups[groups.length - 1]; if (g && g.o === o && g.c === c) g.days.push(d); else groups.push({ o, c, days: [d] }); }
  return groups.map(g => `${D[g.days[0]]}${g.days.length > 1 ? " to " + D[g.days[g.days.length - 1]] : ""} ${t(g.o)} to ${t(g.c)}`).join(", "); };

// null when this is not a setup address or the Worker is the live one (the caller then answers its usual 404)
export async function setupRoute(request, env, url) {
  if (env.LIVE === "1") return null;
  const page = url.pathname.match(/^\/setup\/([^/]+)\/?$/), api = url.pathname.match(/^\/api\/setup\/([^/]+)$/);
  if (!page && !api) return null;
  const token = (page || api)[1], method = request.method;
  if (page && method !== "GET" && method !== "HEAD") return new Response("Method not allowed", { status: 405, headers: HEAD });
  if (api && method !== "GET" && method !== "POST") return json({ error: "Method not allowed" }, 405);
  const who = await whoKey(env, request);
  if (await wrongCount(env, who) >= WRONG_CAP) return page ? notePage("busy", 429) : json({ error: SAY.busy.join(" ") }, 429);
  const st = TOKEN.test(token) ? await state(env, token) : { why: (await env.DB.prepare("SELECT 1 AS x FROM audit_log WHERE action = 'setup.done' LIMIT 1").first("x")) ? "used" : "wrong" };
  if (st.why === "wrong") await env.DB.prepare("INSERT INTO login_attempts (who, ok) VALUES (?, 0)").bind(who).run();
  if (!st.ok) return page ? notePage(st.why, 404) : json({ error: SAY[st.why].join(" "), why: st.why }, 404);
  // his PIN must work on theonestopshop.ca later: it is hashed with PIN_PEPPER, which must be the same secret on both Workers
  if (!env.PIN_PEPPER) return page ? notePage("pepper", 503) : json({ error: SAY.pepper.join(" "), why: "pepper" }, 503);

  if (page) {
    const shell = await env.ASSETS.fetch(new URL("/setup.html", url)), headers = new Headers(shell.headers);
    for (const [k, v] of Object.entries(HEAD)) headers.set(k, v);
    headers.set("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    return new Response(method === "HEAD" ? null : shell.body, { status: 200, headers });
  }
  const db = env.DB;
  const current = async () => { const rows = (await db.prepare(`SELECT key, value FROM settings WHERE key IN (${KEYS.map(() => "?").join(",")})`).bind(...KEYS).all()).results;
    return { ...Object.fromEntries(KEYS.map(k => [k, APP_DEFAULTS[k]])), ...Object.fromEntries(rows.map(r => [r.key, r.value])) }; };
  // the form starts on what the site says today: the footer's hours and the counter's number, when he has not given his own
  if (method === "GET") { const c = await current(); return json({ settings: { ...c, pickup_hours: c.pickup_hours || hoursWords(), shop_phone: c.shop_phone || "519-255-2222" } }); }

  // ---- the last screen's "That's right" ----
  const site = request.headers.get("Sec-Fetch-Site"), origin = request.headers.get("Origin");
  if ((site && site !== "same-origin") || (origin && origin !== url.origin)) return json({ error: "Wrong origin." }, 403);
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json") || request.headers.get("X-OSS-Setup") !== "1") return json({ error: "Send JSON." }, 415);
  if (+(request.headers.get("content-length") || 0) > 8000) return json({ error: "That is too long." }, 413);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "That did not arrive whole." }, 400);
  const s = v => typeof v === "string" ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : null;
  const name = cleanName(body.name), phone = s(body.phone);
  if (!name) return json({ error: "Type your first name, letters only.", field: "name" }, 400);
  if (!phone || !phoneish(phone)) return json({ error: "Type your mobile number with the area code.", field: "phone" }, 400);
  const pinBad = pinProblem(body.pin); if (pinBad) return json({ error: pinBad, field: "pin" }, 400);
  if (body.pin2 !== body.pin) return json({ error: "The two PINs are not the same. Type it again.", field: "pin2" }, 400);
  let helper = null;
  if (body.helper !== null && body.helper !== undefined && body.helper !== "") {
    helper = cleanName(typeof body.helper === "object" ? body.helper.name : body.helper);
    if (!helper) return json({ error: "Type their first name, letters only.", field: "helper" }, 400);
    if (helper.toLowerCase() === name.toLowerCase()) return json({ error: "That is your own name. Type theirs, or skip.", field: "helper" }, 400);
  }
  // who drives: {"1":"me","6":"Sam"}, only on his delivery days; "me" is him
  let drivers = null; const days = s(body.delivery_days);
  if (body.delivery_drivers && typeof body.delivery_drivers === "object" && !Array.isArray(body.delivery_drivers)) {
    const out = {}; let bad = false;
    for (const [d, n] of Object.entries(body.delivery_drivers)) { const who = n === "me" ? "me" : cleanName(n); if (!/^[0-6]$/.test(d) || !who || !(days || "").split(",").includes(d)) bad = true; else out[d] = who; }
    drivers = bad ? null : JSON.stringify(out);
  } else if (body.delivery_drivers === "" || body.delivery_drivers === undefined) drivers = "";
  const hst = s(body.hst_number), want = { owner_phone: phone, etransfer_email: s(body.etransfer_email) ?? "", shop_email: s(body.shop_email) ?? "", delivery_days: days, delivery_window: s(body.delivery_window),
    min_order_cents: s(body.min_order_cents), cap_bowls: s(body.cap_bowls), delivery_drivers: drivers, cash_float_cents: s(body.cash_float_cents) ?? "", till_cash: s(body.till_cash) ?? "",
    shisha_delivery: s(body.shisha_delivery) ?? "0", orders_backup: helper || "none", legal_name: (s(body.legal_name) ?? "").replace(/\s+/g, " "), hst_number: hst === null ? "" : hst.toUpperCase().replace(/\s+/g, " "),
    pickup_hours: s(body.pickup_hours) ?? "", shop_phone: s(body.shop_phone) ?? "" };
  // Autodeposit only means something for an e-transfer email; without one it is not asked
  want.etransfer_autodeposit = want.etransfer_email ? s(body.etransfer_autodeposit) ?? "" : "";
  const SAYK = { etransfer_email: "Check the e-transfer email.", shop_email: "Check the shop email.", delivery_days: "Pick at least one delivery day.", delivery_window: "Pick the delivery hours.", min_order_cents: "Check the smallest order.", cap_bowls: "Check the bowls number.",
    delivery_drivers: "Check who drives: a first name, or I do.", cash_float_cents: "Check the change amount, like 100.", till_cash: "Pick how cash gets to the till.", shisha_delivery: "Pick yes or pickup only.", etransfer_autodeposit: "Pick yes or not yet.",
    legal_name: "Check the business name: letters, numbers and . , ' & ( ) - only.", hst_number: "An HST number is 9 numbers, then RT and 4 numbers if you have them.", pickup_hours: "Check the pickup hours.", shop_phone: "Check the shop phone, with the area code." };
  for (const k of KEYS) if (want[k] === null || !VALID[k](want[k])) return json({ error: SAYK[k] || "Check " + k.replace(/_/g, " ") + ".", field: k }, 400);

  const before = await current(), hash = await hashPin(env, body.pin), COND = `EXISTS (SELECT 1 FROM settings WHERE key = 'setup_token_hash' AND json_extract(value, '$.h') = ?1 AND json_extract(value, '$.exp') > ${NOW})`;
  const audit = (action, target, b, a) => db.prepare(`INSERT INTO audit_log (actor, action, target, before, after) SELECT 'setup', ?2, ?3, ?4, ?5 WHERE ${COND}`).bind(st.h, action, target, b == null ? null : JSON.stringify(b), a == null ? null : JSON.stringify(a));
  const [mine, theirs] = await db.batch([db.prepare("SELECT id, role, can_confirm FROM staff WHERE lower(name) = lower(?) AND active = 1").bind(name), db.prepare("SELECT id, role, can_confirm FROM staff WHERE lower(name) = lower(?) AND active = 1").bind(helper || "")]);
  const me = mine.results[0], them = helper ? theirs.results[0] : null;
  // a name already on the staff list is never taken over (its PIN and sign-ins are someone else's); only an earlier owner row of his is
  if (me && me.role !== "owner") return json({ error: `Someone on the staff list is already called ${name}. Add your last initial, like ${name} K.`, field: "name" }, 409);
  const steps = [];
  for (const k of KEYS) steps.push(
    db.prepare(`INSERT INTO settings (key, value, updated_by, updated_at) SELECT ?2, ?3, 'setup', ${NOW} WHERE ${COND} ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = 'setup', updated_at = excluded.updated_at`).bind(st.h, k, want[k]),
    audit("settings." + k, "settings", { value: before[k] }, { value: want[k] }));
  // his own row: role owner, may send orders; a row already under his name gets his new PIN and the owner's rights (its sign-ins end)
  if (me) steps.push(db.prepare(`UPDATE staff SET pin_hash = ?2, role = 'owner', can_confirm = 1 WHERE id = ?3 AND active = 1 AND ${COND}`).bind(st.h, hash, me.id), db.prepare(`DELETE FROM sessions WHERE staff_id = ?2 AND ${COND}`).bind(st.h, me.id),
    audit("staff.pin", `staff #${me.id}`, null, { name }), audit("staff.rights", `staff #${me.id}`, { role: me.role, can_confirm: me.can_confirm }, { role: "owner", can_confirm: 1 }));
  else steps.push(db.prepare(`INSERT INTO staff (name, pin_hash, created_by, role, can_confirm) SELECT ?2, ?3, 'setup', 'owner', 1 WHERE ${COND} AND NOT EXISTS (SELECT 1 FROM staff WHERE lower(name) = lower(?2) AND active = 1)`).bind(st.h, name, hash),
    db.prepare(`INSERT INTO audit_log (actor, action, target, after) SELECT 'setup', 'staff.add', (SELECT 'staff #' || id FROM staff WHERE lower(name) = lower(?3) AND active = 1), ?2 WHERE ${COND}`).bind(st.h, JSON.stringify({ name, role: "owner", can_confirm: 1 }), name));
  // the one other person who may send orders while he is away: no PIN yet (he sets theirs in the back office, Office, New PIN),
  // so the row cannot sign in until he does ('unset' is not a hash, src/staff.js checkPin)
  if (helper && them) steps.push(db.prepare(`UPDATE staff SET can_confirm = 1 WHERE id = ?2 AND active = 1 AND ${COND}`).bind(st.h, them.id), db.prepare(`DELETE FROM sessions WHERE staff_id = ?2 AND ${COND}`).bind(st.h, them.id),
    audit("staff.rights", `staff #${them.id}`, { role: them.role, can_confirm: them.can_confirm }, { role: them.role, can_confirm: 1 }));
  else if (helper) steps.push(db.prepare(`INSERT INTO staff (name, pin_hash, created_by, role, can_confirm) SELECT ?2, 'unset', 'setup', 'staff', 1 WHERE ${COND} AND NOT EXISTS (SELECT 1 FROM staff WHERE lower(name) = lower(?2) AND active = 1)`).bind(st.h, helper),
    db.prepare(`INSERT INTO audit_log (actor, action, target, after) SELECT 'setup', 'staff.add', (SELECT 'staff #' || id FROM staff WHERE lower(name) = lower(?3) AND active = 1), ?2 WHERE ${COND}`).bind(st.h, JSON.stringify({ name: helper, role: "staff", can_confirm: 1, pin: "set later" }), helper));
  steps.push(audit("setup.done", "setup", null, { owner: name, helper: helper || null, keys: KEYS }),
    db.prepare(`DELETE FROM settings WHERE key = 'setup_token_hash' AND json_extract(value, '$.h') = ?1 AND json_extract(value, '$.exp') > ${NOW}`).bind(st.h));   // last, under the same guard as every write: it counts only if they did
  const out = await db.batch(steps);
  if (out[out.length - 1].meta.changes !== 1) { const why = (await state(env, token)).why || "used"; return json({ error: SAY[why].join(" "), why }, 404); }   // a second tap, another phone: the first one won (or the link ran out meanwhile)
  return json({ ok: true, name, helper });
}
