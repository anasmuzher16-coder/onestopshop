// The Dijji ledger (src/ledger.js, src/report.js statement; migration 0018) against a real SQLite database built from the store's own
// migrations, with every mail call caught here: nothing leaves this machine. Node only, no store or browser needed.
//   node --experimental-sqlite --no-warnings store/tools/test-ledger.mjs      (npm run test:ledger)
// Proves: the 5% on a known order (deals and points out, tax and delivery out); the statement's counts and flags; the customer's
// links work once and refuse reuse, the other link and forged keys; GET never answers; nobody can change or remove an answer (the
// database refuses it, and no back office or app file touches the tables); the back office and the backup never show a working
// link; mail off keeps the emails held; the DIJJI_KEY route (503 unset, 401 wrong, 200 right); the 1st-of-month send and the Monday
// digest happen once; the instant Dijji copies (order placed, red flags) send once per event; the funnel beacon and its limit.
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { timingSafeEqual as nodeSafeEqual } from "node:crypto";   // (createHash below, for keys forged with the owner's secrets)
import { statement, statementFor, statementCsv, DIJJI_CUT, share, funnelOf } from "../src/report.js";
import { askConfirms, confirmRoute, confirmLink, confirmToken, dijjiRoute, monthlySend, weeklySend, weekBefore, lastMonth, hideLinks, dijjiNote, orderPlacedNote, moneyNote, beaconRoute, BEACON_LIMITS, statementMail, canSend, KEY_OFF, linkSecret } from "../src/ledger.js";
import { adminPay } from "../src/pay.js";
import { appRoute } from "../src/shopapp.js";
import { createHash } from "node:crypto";
import { snapshot } from "../src/backup.js";

// Workers have crypto.subtle.timingSafeEqual (src/staff.js sameSecret); Node keeps it in node:crypto
if (!crypto.subtle.timingSafeEqual) crypto.subtle.timingSafeEqual = (a, b) => nodeSafeEqual(Buffer.from(a), Buffer.from(b));

let n = 0, f = 0; const ok = (c, msg, extra = "") => { n++; if (!c) { f++; console.log("FAIL", msg, extra); } };

// ---- a D1-shaped wrapper around node:sqlite (as test-alerts.mjs) ----
const sqlite = new DatabaseSync(":memory:");
const MIG = fileURLToPath(new URL("../migrations/", import.meta.url));
for (const m of readdirSync(MIG).filter(x => x.endsWith(".sql")).sort()) sqlite.exec(readFileSync(join(MIG, m), "utf8"));
const shape = (sql, params) => /\?\d/.test(sql) ? [sql.replace(/\?(\d+)/g, "$p$1"), [Object.fromEntries([...new Set(sql.match(/\?\d+/g))].map(k => ["p" + k.slice(1), params[+k.slice(1) - 1] ?? null]))]] : [sql, params];
const stmt = (sql0, params0 = []) => { const [sql, params] = shape(sql0, params0); const isRead = s => /^\s*(SELECT|WITH)/i.test(s) || /RETURNING/i.test(s); return {
  bind: (...p) => stmt(sql0, p),
  async all() { const s = sqlite.prepare(sql); if (isRead(sql)) return { results: s.all(...params), meta: { changes: 0 } }; const r = s.run(...params); return { results: [], meta: { changes: Number(r.changes) } }; },
  async run() { const r = sqlite.prepare(sql).run(...params); return { results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
  async first(col) { const row = sqlite.prepare(sql).get(...params); return row === undefined ? null : col ? row[col] ?? null : row; },
  sync() { const s = sqlite.prepare(sql); if (isRead(sql)) return { results: s.all(...params), meta: { changes: 0 } }; const r = s.run(...params); return { results: [], meta: { changes: Number(r.changes) } }; },
}; };
sqlite.exec("PRAGMA foreign_keys = ON");
const DB = { prepare: sql => stmt(sql), batch: async list => { sqlite.exec("BEGIN"); try { const out = list.map(s => s.sync()); sqlite.exec("COMMIT"); return out; } catch (e) { sqlite.exec("ROLLBACK"); throw e; } } };
const q = (sql, ...p) => sqlite.prepare(sql).all(...p), one = (sql, ...p) => sqlite.prepare(sql).get(...p);

// ---- every fetch is caught: the mail service answers 200 ----
const calls = []; globalThis.fetch = async (url, init = {}) => { calls.push({ url: String(url), body: init.body ? String(init.body) : "" }); return new Response(JSON.stringify({ id: "em_1" }), { status: 200 }); };
const MAIL = { RESEND_API_KEY: "re_test", EMAIL_FROM: "One Stop Shop <orders@shop.test>", OWNER_EMAIL: "counter@shop.test" };
const BASE = { DB, SITE_NAME: "One Stop Shop", SITE_URL: "https://theonestopshop.ca", ADMIN_KEY: "owner-passcode-test", PIN_PEPPER: "pepper-test", DIJJI_KEY: "dijji-key-test-0123456789abcdef", DIJJI_EMAIL: "hello@dijji.ca" };
const env = (extra = {}) => ({ ...BASE, ...extra });
// the live Worker with mail on: the only place the ledger claims and sends anything (src/ledger.js canSend)
const live = (extra = {}) => env({ ...MAIL, LIVE: "1", ...extra });
const tick = () => new Promise(r => setTimeout(r, 20));   // order emails send in the background (src/email.js later)

// ---- November 2026 (Windsor time): two sales, one cancel after ready, one card page never paid ----
// W1SALE1: delivery, items 50.00, a 5.00 deal, a 2.00 points reward, delivery 5.00, tax 13% of 48.00 = 6.24, total 54.24.
//          The basis is 50.00 - 5.00 - 2.00 = 43.00 (no tax, no delivery); Dijji's 5% is 2.15.
// W1SALE2: pickup, items 20.00, tax 2.60, total 22.60: basis 20.00, 5% is 1.00. Together 63.00, 5% = 3.15.
const ins = (o, items) => {
  sqlite.prepare(`INSERT INTO orders (id, status, method, email, name, phone, subtotal_cents, shipping_cents, tax_cents, total_cents, reward_cents, ship_service, pay_method, pay_status, pay_choice, paid_cents, paid_by, payment_ref,
    created_at, updated_at, delivered_at, delivered_by, ready_at, confirmed_at, cancelled_at, cancelled_by, cancel_reason) VALUES (:id, :status, :method, :email, :name, '519-555-0101', :sub, :ship, :tax, :total, :reward, :svc, :pm, :ps, :pc, :paid, :pby, :pref,
    :created, :updated, :delivered, :dby, :ready, :conf, :cancelled, :cby, :creason)`).run({ ship: 0, reward: 0, svc: null, pm: "at_pickup", pc: null, paid: 0, pby: null, pref: null, delivered: null, dby: null, ready: null, conf: null, cancelled: null, cby: null, creason: null, ...o });
  for (const i of items) sqlite.prepare("INSERT INTO order_items (order_id, sku, name, qty, unit_cents) VALUES (?, ?, ?, ?, ?)").run(o.id, i.sku, i.name, i.qty, i.unit);
};
sqlite.exec("INSERT INTO categories (id, name) VALUES ('bowls', 'Bowls'); INSERT INTO boxes (id, label, l_cm, w_cm, h_cm, tare_g) VALUES ('b1', 'Box', 10, 10, 10, 100);");
sqlite.exec("INSERT INTO products (sku, name, category_id, price_cents, weight_g, box_id) VALUES ('OSS-1001', 'Clay bowl', 'bowls', 2500, 100, 'b1'), ('OSS-1002', 'Hose', 'bowls', 2000, 100, 'b1')");
ins({ id: "W1SALE1", status: "collected", method: "ship", email: "amir@shop.test", name: "Amir Haddad", sub: 5000, ship: 500, tax: 624, total: 5424, reward: 200, svc: "Local delivery", ps: "paid", pc: "etransfer", paid: 5424, pby: "etransfer", pref: "etransfer",
  created: "2026-11-14T20:00:00Z", updated: "2026-11-15T23:00:00Z", delivered: "2026-11-15T23:00:00Z", dby: "Sam #2", ready: "2026-11-15T15:00:00Z", conf: "2026-11-15T15:00:00Z" }, [{ sku: "OSS-1001", name: "Clay bowl", qty: 2, unit: 2500 }]);
ins({ id: "W1SALE2", status: "collected", method: "pickup", email: "lina@shop.test", name: "Lina Odeh", sub: 2000, tax: 260, total: 2260, ps: "paid", paid: 2260, pref: "counter",
  created: "2026-11-18T16:00:00Z", updated: "2026-11-20T18:30:00Z", ready: "2026-11-19T15:00:00Z" }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 2000 }]);
ins({ id: "W1CANC3", status: "cancelled", method: "pickup", email: "omar@shop.test", name: "Omar Saleh", sub: 2500, tax: 325, total: 2825, ps: "pay_at_pickup",
  created: "2026-11-21T16:00:00Z", updated: "2026-11-25T16:00:00Z", ready: "2026-11-22T15:00:00Z", cancelled: "2026-11-25T16:00:00Z", cby: "owner", creason: "no_show" }, [{ sku: "OSS-1001", name: "Clay bowl", qty: 1, unit: 2500 }]);
ins({ id: "W1CARD4", status: "pending", method: "pickup", email: "x@shop.test", name: "X Y", sub: 2000, tax: 260, total: 2260, pm: "card", ps: "awaiting", created: "2026-11-26T16:00:00Z", updated: "2026-11-26T16:00:00Z" }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 2000 }]);
const audit = (actor, action, target, before, after, at) => sqlite.prepare("INSERT INTO audit_log (actor, action, target, before, after, at) VALUES (?, ?, ?, ?, ?, ?)").run(actor, action, target, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null, at);
audit("owner", "order.etransfer_in", "W1SALE1", { paid_cents: 0, pay_status: "pay_at_pickup" }, { amount_cents: 5000, op: "op-money-1" }, "2026-11-15T16:00:00Z");   // 4.24 short, by the owner
audit("Sam #2", "order.delivered", "W1SALE1", { paid_cents: 5000 }, { got_cents: 424, op: "op-hand-1" }, "2026-11-15T23:00:00Z");
audit("Nadia #3", "order.paid_at_counter", "W1SALE2", { pay_status: "pay_at_pickup", status: "ready" }, { pay_status: "paid", paid_cents: 2260 }, "2026-11-20T18:29:00Z");
audit("Nadia #3", "order.status", "W1SALE2", { status: "ready" }, { status: "collected" }, "2026-11-20T18:30:00Z");
audit("owner", "order.cancel", "W1CANC3", { status: "ready" }, { status: "cancelled", reason: "no_show" }, "2026-11-25T16:00:00Z");
sqlite.exec("INSERT INTO funnel_days (day, event, n) VALUES ('2026-11-16', 'cart', 40), ('2026-11-16', 'checkout', 10), ('2026-11-17', 'order', 4), ('2026-11-23', 'checkout', 5), ('2026-11-23', 'order', 1), ('2026-11-24', 'call', 3), ('2026-12-01', 'cart', 99)");

// 1. the statement: the 5% on known orders, counts, cancels and flags
{ const s = await statement(DB, "2026-11");
  ok(DIJJI_CUT.bp === 500, "the cut is 5% (DIJJI_CUT.bp 500)");
  const o1 = s.orders.find(o => o.id === "W1SALE1");
  ok(o1 && o1.basis_cents === 4300 && o1.deals_cents === 500 && o1.points_cents === 200 && o1.dijji_cents === 215, "W1SALE1: 50.00 less a 5.00 deal and 2.00 points is 43.00, tax and delivery left out, 5% is 2.15", JSON.stringify(o1));
  ok(s.sales_cents === 6300 && s.dijji_cents === 315 && s.dijji_cents === share(6300, 500), "sales 63.00 and Dijji's 5% 3.15 (rounded once)", JSON.stringify({ sales: s.sales_cents, d: s.dijji_cents }));
  ok(s.orders_placed === 4 && s.delivered_or_collected === 2, "4 placed, 2 delivered or collected (the unpaid card page and the cancel are not sales)", JSON.stringify({ p: s.orders_placed, d: s.delivered_or_collected }));
  ok(s.cancelled.count === 1 && s.cancelled.reasons["not picked up"] === 1 && s.cancelled.orders[0].was_ready, "the cancel is counted with its reason, and as ready before it was cancelled", JSON.stringify(s.cancelled));
  ok(s.flags.cancelled_after_ready.map(x => x.id).join() === "W1CANC3", "flag: cancelled after it was ready");
  ok(s.flags.paid_by_owner.map(x => x.id).join() === "W1SALE1" && /e-transfer/.test(s.flags.paid_by_owner[0].how), "flag: money ticked in by the owner, not by staff at the counter or the driver", JSON.stringify(s.flags.paid_by_owner));
  ok(s.flags.paid_short.length === 1 && s.flags.paid_short[0].short_cents === 424, "flag: e-transfer ticked in 4.24 short of the total", JSON.stringify(s.flags.paid_short));
  ok(s.funnel.cart === 40 && s.funnel.checkout === 15 && s.funnel.order === 5 && s.funnel.call === 3 && s.funnel.orders_per_checkout === 0.333, "the month's funnel totals and orders per checkout started (December's day left out)", JSON.stringify(s.funnel));
  ok(s.funnel.weeks.length === 2 && s.funnel.weeks[0].week === "2026-11-16" && s.funnel.weeks[0].orders_per_checkout === 0.4, "the funnel's weekly totals, from each Monday", JSON.stringify(s.funnel.weeks));
  ok(s.confirmations.handed.no_email === 2 && s.confirmations.handed.asked === 0, "before any email, both sales count as not asked");
  const csv = statementCsv(s); ok(/"Dijji's 5%","3\.15"/.test(csv) && /"Money ticked in short","W1SALE1"/.test(csv) && /"Orders per checkout"/.test(csv), "the CSV carries the 5%, the flags and the funnel", csv.slice(0, 400));
  ok(funnelOf([]).orders_per_checkout === null, "no checkouts: the ratio is empty, never a division by zero"); }

// 2. the customers are asked by email, only by the live Worker with mail on; anywhere else nothing is claimed or written
{ for (const [e, why] of [[env(), "mail off, not live"], [env(MAIL), "the preview, even with mail keys"], [env({ LIVE: "1" }), "live with mail off"]]) {
    const r0 = await askConfirms(e);
    ok(r0.asked === 0 && r0.skipped && !q("SELECT 1 FROM order_confirms").length && !q("SELECT 1 FROM settings WHERE key = 'confirm_since'").length && !q("SELECT 1 FROM emails").length && calls.length === 0, `${why}: the sweep claims nothing, writes nothing, sends nothing`, JSON.stringify(r0)); }
  let r = await askConfirms(live());
  ok(r.started && !q("SELECT 1 FROM order_confirms").length, "the first sweep only marks the time: orders from before go unasked");
  sqlite.exec("UPDATE settings SET value = '2026-11-01T00:00:00Z' WHERE key = 'confirm_since'");
  r = await askConfirms(live()); await tick();
  const asks = q("SELECT order_id, ask, email_id FROM order_confirms ORDER BY order_id");
  ok(r.asked === 3 && asks.map(a => `${a.order_id}:${a.ask}`).join() === "W1CANC3:cancelled,W1SALE1:handed,W1SALE2:handed", "after a handover, a collection and a cancel of a ready order, each customer is asked once", JSON.stringify(asks));
  const mails = q("SELECT * FROM emails WHERE kind = 'order_shipped' ORDER BY id");
  ok(mails.length === 3 && mails.every(m => m.status === "sent"), "live with mail on: the three emails are written and sent", JSON.stringify(mails.map(m => [m.status, m.next_try_at])));
  ok(asks.every(a => a.email_id && mails.find(m => m.id === a.email_id && m.order_id === a.order_id && m.html.includes(`/confirm/${a.order_id}?a=${a.ask}`))), "each question points at its own email row, the one carrying its links");
  const m1 = mails.find(m => m.order_id === "W1SALE1");
  ok(/2 &times; Clay bowl/.test(m1.html) && /\$54\.24/.test(m1.html) && /e-transfer/.test(m1.html) && /Yes, that(&#39;|')s right/.test(m1.html) && /Something(&#39;|')s wrong/.test(m1.html), "the email says what they got, the amount, how they paid, and the two answers", m1.html.slice(0, 300));
  const m3 = mails.find(m => m.order_id === "W1CANC3");
  ok(/was cancelled/.test(m3.subject) && /I got it/.test(m3.html) && /That(&#39;|')s right, I didn(&#39;|')t/.test(m3.html), "a cancelled order's email asks whether they got it anyway");
  ok(calls.length === 4, "the three questions and the cancel's copy reached the mail service", calls.length);
  ok(one("SELECT COUNT(*) AS c FROM dijji_notes WHERE op = 'cancel:W1CANC3' AND email_id IS NOT NULL").c === 1, "the cancel after ready is copied to Dijji by the sweep");
  r = await askConfirms(live()); ok(r.asked === 0 && q("SELECT 1 FROM emails WHERE kind = 'order_shipped'").length === 3, "a second sweep asks nobody again"); }

// 3. the links: single use, GET never answers, the other link and forged keys refused
const call = async (link, method = "GET", note) => { const u = new URL(link); const init = { method };
  if (method === "POST") { const fd = new URLSearchParams(); if (note !== undefined) fd.set("note", note); init.body = fd.toString(); init.headers = { "Content-Type": "application/x-www-form-urlencoded" }; }
  return confirmRoute(new Request(u, init), live(), u); };
{ const right1 = await confirmLink(env(), "W1SALE1", "handed", "right"), wrong1 = await confirmLink(env(), "W1SALE1", "handed", "wrong");
  ok(right1.startsWith("https://theonestopshop.ca/confirm/W1SALE1?a=handed&c=right&k="), "the link is on the shop's own address", right1);
  let r = await call(right1); const body = await r.text();
  ok(r.status === 200 && /<form method="post"/.test(body) && !one("SELECT answer FROM order_confirms WHERE order_id = 'W1SALE1'").answer, "opening the link shows one button and records nothing (mail scanners open links)", r.status);
  ok(r.headers.get("Referrer-Policy") === "no-referrer" && /noindex/.test(r.headers.get("X-Robots-Tag")), "the page sends no referrer and is never indexed");
  const forged = right1.replace(/k=[a-f0-9]{32}/, "k=" + "0".repeat(32)); r = await call(forged, "POST"); ok(r.status === 404, "a forged key is refused", r.status);
  const other = right1.replace("W1SALE1", "W1SALE2"); r = await call(other, "POST"); ok(r.status === 404, "another order's key is refused", r.status);
  const owners = `https://theonestopshop.ca/confirm/W1SALE1?a=handed&c=right&k=${await confirmToken({ ADMIN_KEY: BASE.ADMIN_KEY }, "W1SALE1", "handed", "right")}`;
  r = await call(owners, "POST"); ok(r.status === 404, "a key made with the owner's passcode is refused while DIJJI_KEY is set", r.status);
  r = await call(right1.replace("c=right", "c=got_it"), "POST"); ok(r.status === 404, "an answer the question does not take is refused");
  ok(!one("SELECT answer FROM order_confirms WHERE order_id = 'W1SALE1'").answer, "none of those wrote an answer");
  r = await call(right1, "POST"); ok(r.status === 200 && /Thank you/.test(await r.text()), "the yes link records the answer and thanks them");
  const a1 = one("SELECT answer, answered_at FROM order_confirms WHERE order_id = 'W1SALE1' AND ask = 'handed'");
  ok(a1.answer === "right" && /^2\d{3}-/.test(a1.answered_at), "the answer is kept with its time", JSON.stringify(a1));
  r = await call(right1, "POST"); ok(r.status === 409, "the same link a second time is refused", r.status);
  r = await call(wrong1, "POST", "never came"); ok(r.status === 409 && one("SELECT answer, note FROM order_confirms WHERE order_id = 'W1SALE1'").answer === "right", "the other link cannot change the answer once given");
  r = await call(wrong1); ok(r.status === 409, "opening a used link says it is already answered");
  ok(one("SELECT COUNT(*) AS c FROM audit_log WHERE target = 'W1SALE1' AND action = 'order.customer_answer'").c === 1, "the answer is in the change log once");
  // something's wrong, with a note: kept, and Dijji hears it at once
  const wrong2 = await confirmLink(env(), "W1SALE2", "handed", "wrong"); r = await call(wrong2); ok(/<textarea/.test(await r.text()), "the wrong link offers a short optional note");
  r = await call(wrong2, "POST", "  Only got half\u0007 the order  "); const a2 = one("SELECT answer, note FROM order_confirms WHERE order_id = 'W1SALE2'");
  ok(r.status === 200 && a2.answer === "wrong" && a2.note === "Only got half the order", "something's wrong is kept with its note, cleaned", JSON.stringify(a2));
  ok(one("SELECT COUNT(*) AS c FROM dijji_notes WHERE op = 'answer:W1SALE2:handed'").c === 1, "a something's wrong answer is copied to Dijji at once");
  const got3 = await confirmLink(env(), "W1CANC3", "cancelled", "got_it"); r = await call(got3, "POST", "");
  ok(r.status === 200 && one("SELECT answer FROM order_confirms WHERE order_id = 'W1CANC3'").answer === "got_it", "I got it, on a cancelled order, is recorded");
  ok(one("SELECT COUNT(*) AS c FROM dijji_notes WHERE op = 'answer:W1CANC3:cancelled'").c === 1, "an I got it on a cancelled order is copied to Dijji at once");
  const s = await statement(DB, "2026-11");
  ok(s.flags.got_it_on_cancelled.map(x => x.id).join() === "W1CANC3" && Object.keys(s.flags)[0] === "got_it_on_cancelled", "I got it on a cancelled order is the statement's first flag", JSON.stringify(s.flags.got_it_on_cancelled));
  ok(s.flags.something_wrong.map(x => x.id + ":" + x.note).join() === "W1SALE2:Only got half the order", "flag: something's wrong, with the note");
  ok(s.confirmations.handed.right === 1 && s.confirmations.handed.wrong === 1 && s.confirmations.handed.no_answer === 0 && s.confirmations.cancelled.got_it === 1, "the confirmations are counted", JSON.stringify(s.confirmations));
  ok(s.sales_cents === 6300, "what is owed comes from the ledger alone: answers never change the sales"); }

// 4. nobody can change or clear an answer: the database refuses it, and no back office or app file touches the table
{ let threw = 0;
  for (const sql of ["UPDATE order_confirms SET answer = 'right', note = NULL WHERE order_id = 'W1SALE2'", "UPDATE order_confirms SET answered_at = NULL WHERE order_id = 'W1CANC3'", "DELETE FROM order_confirms WHERE order_id = 'W1SALE2'", "DELETE FROM order_confirms"]) {
    try { sqlite.exec(sql); } catch (e) { if (/final|never deleted/.test(e.message)) threw++; } }
  ok(threw === 4 && one("SELECT answer FROM order_confirms WHERE order_id = 'W1SALE2'").answer === "wrong", "an answer cannot be changed or deleted, even by SQL (migration 0018 triggers)", threw);
  const SRC = fileURLToPath(new URL("../src/", import.meta.url)), files = ["admin.js", "shopapp.js", "portal.js", "team.js", "loyalty.js", "account.js", "preview.js", "alerts.js"];
  const touches = files.filter(fl => /order_confirms|dijji_statements|dijji_notes|funnel_days/.test(readFileSync(join(SRC, fl), "utf8")));
  ok(touches.length === 0, "no back office, app or portal file reads or writes the ledger tables", touches.join());
  const html = one("SELECT html FROM emails WHERE order_id = 'W1SALE1' AND kind = 'order_shipped'").html;
  ok(/k=[a-f0-9]{32}/.test(html) && !/k=[a-f0-9]{32}/.test(hideLinks(html)) && /k=hidden/.test(hideLinks(html)), "the back office's email view hides the link keys (hideLinks)");
  ok(/hideLinks\(e\.html\)/.test(readFileSync(join(SRC, "admin.js"), "utf8")), "admin.js serves an email's html through hideLinks");
  const snap = await snapshot(DB); ok(snap.tables.emails.length > 0 && snap.tables.emails.every(e => !/k=[a-f0-9]{32}/.test(e.html + e.body)), "the backup never carries a working link");
  threw = 0; try { sqlite.exec("DELETE FROM dijji_notes"); } catch { threw++; } ok(threw === 1, "Dijji's copies cannot be deleted"); }

// 5. Dijji's own route: 503 unset, 401 wrong, 200 right
{ const ask = (e, key, month = "2026-11") => { const u = new URL(`https://theonestopshop.ca/api/dijji/statement?month=${month}`); return dijjiRoute(new Request(u, { headers: key === undefined ? {} : { "X-Dijji-Key": key } }), e, u); };
  let r = await ask(env({ DIJJI_KEY: undefined }), "anything"); ok(r.status === 503, "no DIJJI_KEY: 503", r.status);
  r = await ask(env(), "wrong-key"); ok(r.status === 401, "a wrong key: 401", r.status);
  r = await ask(env()); ok(r.status === 401, "no key: 401", r.status);
  r = await ask(env(), BASE.ADMIN_KEY); ok(r.status === 401, "the owner's passcode is not Dijji's key: 401", r.status);
  r = await ask(env(), BASE.DIJJI_KEY); const j = await r.json(); ok(r.status === 200 && j.sales_cents === 6300 && j.dijji_cents === 315 && j.month === "2026-11", "the right key: 200 and the statement", JSON.stringify({ s: r.status, sales: j.sales_cents }));
  r = await ask(env(), BASE.DIJJI_KEY, "2026-13"); ok(r.status === 400, "a month that is not one: 400"); }

// 6. the 1st of the month: last month's statement to the shop inbox and DIJJI_EMAIL, once
{ const dec1 = Date.parse("2026-12-01T08:00:00Z");   // the daily cron, 3 am in Windsor
  ok(lastMonth(dec1) === "2026-11" && lastMonth(Date.parse("2027-01-01T08:00:00Z")) === "2026-12", "the 1st's statement is for the month before (December's for January)");
  let r = await monthlySend(env(), dec1); ok(r.skipped && !q("SELECT 1 FROM dijji_statements").length, "mail off: nothing is claimed, so the statement still goes once mail is on");
  r = await monthlySend(env({ LIVE: "1" }), dec1); ok(r.skipped === "mail is off" && !q("SELECT 1 FROM dijji_statements").length, "live with mail off: nothing is claimed");
  calls.length = 0;
  r = await monthlySend(env(MAIL), dec1); ok(r.skipped === "not the live Worker" && !q("SELECT 1 FROM dijji_statements").length && calls.length === 0, "the preview, even with mail keys, claims no statement", JSON.stringify(r));
  r = await monthlySend(live(), dec1); await tick();
  const st = q("SELECT * FROM emails WHERE subject LIKE '%online sales statement for November 2026%' ORDER BY id");
  ok(r.sent === 2 && st.length === 2 && st.map(e => e.recipient).sort().join() === "counter@shop.test,hello@dijji.ca", "sent to the shop inbox and to DIJJI_EMAIL", JSON.stringify({ r, to: st.map(e => e.recipient) }));
  ok(/Dijji \$3\.15/.test(st[0].subject) && /<table/.test(st[0].html) && /One Stop Shop online sales statement for Dijji/.test(st[0].body), "the email is a table with the CSV in it", st[0].subject);
  r = await monthlySend(live(), dec1); const r2 = await monthlySend(live(), dec1 + 3600e3); await tick();
  ok(r.skipped === "already sent" && r2.skipped === "already sent" && q("SELECT * FROM emails WHERE subject LIKE '%online sales statement%'").length === 2, "a second run (or the other Worker) sends nothing more");
  const kept = one("SELECT * FROM dijji_statements WHERE period = '2026-11'"); ok(kept.sales_cents === 6300 && kept.dijji_cents === 315 && JSON.parse(kept.snapshot).month === "2026-11", "the figures sent are kept");
  let threw = 0; try { sqlite.exec("UPDATE dijji_statements SET dijji_cents = 0"); } catch { threw++; } try { sqlite.exec("DELETE FROM dijji_statements"); } catch { threw++; }
  ok(threw === 2, "a sent statement cannot be changed or deleted"); }

// 7. Monday: the last seven days to DIJJI_EMAIL only, once a week
{ const mon = Date.parse("2026-11-23T08:00:00Z");
  ok(weekBefore(mon) === "2026-11-16" && weekBefore(Date.parse("2026-11-25T08:00:00Z")) === "2026-11-16", "Monday's digest covers the Monday to Sunday before");
  let r = await weeklySend(env(MAIL), mon); ok(r.skipped === "not the live Worker" && !q("SELECT 1 FROM dijji_statements WHERE period LIKE 'week:%'").length, "the preview claims no weekly digest");
  r = await weeklySend(live(), mon); await tick();
  const wk = q("SELECT * FROM emails WHERE subject LIKE '%weekly digest%'");
  ok(r.sent === 1 && wk.length === 1 && wk[0].recipient === "hello@dijji.ca", "the digest goes to Dijji only", JSON.stringify(r));
  const snap = JSON.parse(one("SELECT snapshot FROM dijji_statements WHERE period = 'week:2026-11-16'").snapshot);
  // W1SALE1 was handed over on Sunday the 15th in Windsor (23:00 UTC), the week before; W1SALE2 on Friday the 20th
  ok(snap.sales_cents === 2000 && snap.dijji_cents === 100 && snap.funnel.checkout === 10 && snap.flags.paid_short.length === 0 && snap.flags.something_wrong.map(x => x.id).join() === "W1SALE2", "the week has its own orders, sales, 5%, flags and funnel (Windsor days)", JSON.stringify({ s: snap.sales_cents, f: snap.funnel.checkout }));
  r = await weeklySend(live(), mon + 86400e3); ok(r.skipped === "already sent" && q("SELECT * FROM emails WHERE subject LIKE '%weekly digest%'").length === 1, "never twice for one week"); }

// 8. instant copies to Dijji: each order as it is placed, each red flag as it happens, once per event
{ const before = q("SELECT 1 FROM emails WHERE subject LIKE 'Dijji copy:%'").length;
  const o = one("SELECT * FROM orders WHERE id = 'W1CARD4'");
  ok(await orderPlacedNote(live(), o, 1) === true && await orderPlacedNote(live(), o, 1) === false, "the order copy is written once however often it is called");
  const copy = q("SELECT * FROM emails WHERE subject LIKE 'Dijji copy:%W1CARD4%'");
  ok(copy.length === 1 && copy[0].recipient === "hello@dijji.ca" && copy[0].order_id === null && /\$20\.00/.test(copy[0].html) && /card/.test(copy[0].html), "it carries the order, the items subtotal and how they pay, to Dijji", JSON.stringify(copy.map(c => c.subject)));
  ok(await moneyNote(live(), { id: "W1SALE2", key: "k1", by: "Nadia #3", owner: false, amount_cents: 2260, total_cents: 2260, how: "e-transfer ticked in" }) === false, "money in full from staff is no flag");
  ok(await moneyNote(live(), { id: "W1SALE2", key: "k2", by: "owner", owner: true, amount_cents: 2260, total_cents: 2260, how: "e-transfer ticked in" }) === true, "money ticked in by the owner is copied to Dijji");
  ok(await moneyNote(live(), { id: "W1SALE2", key: "k3", by: "Nadia #3", owner: false, amount_cents: 1000, total_cents: 2260, how: "e-transfer ticked in" }) === true, "money short of the total is copied to Dijji");
  ok(await moneyNote(live(), { id: "W1SALE2", key: "k3", by: "Nadia #3", owner: false, amount_cents: 1000, total_cents: 2260, how: "e-transfer ticked in" }) === false, "the same tap again is not copied twice");
  ok(await dijjiNote(live({ DIJJI_EMAIL: "" }), "placed:W1NOPE9", null, "x") === false, "no DIJJI_EMAIL: no copy");
  ok(q("SELECT 1 FROM emails WHERE subject LIKE 'Dijji copy:%'").length === before + 3, "three copies in all here");
  const SRC = fileURLToPath(new URL("../src/", import.meta.url));
  ok(/orderPlacedNote\(env, row/.test(readFileSync(join(SRC, "checkout.js"), "utf8")) && /moneyNote\(env/.test(readFileSync(join(SRC, "shopapp.js"), "utf8")) && /moneyNote\(env/.test(readFileSync(join(SRC, "pay.js"), "utf8"))
    && /dijjiNote\(env, `cancel:/.test(readFileSync(join(SRC, "admin.js"), "utf8")) && /dijjiNote\(env, `takeback:/.test(readFileSync(join(SRC, "shopapp.js"), "utf8")), "checkout, the app, the counter, the cancel and the take-back each call their copy"); }

// 9. the funnel beacon: same-origin JSON only, a count per day, nothing about who, and a daily limit per address
{ sqlite.exec("DELETE FROM funnel_days");
  const post = (body, h = {}) => beaconRoute(new Request("https://theonestopshop.ca/api/beacon", { method: "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.7", "Sec-Fetch-Site": "same-origin", ...h }, body: JSON.stringify(body) }), env());
  let r = await post({ e: "cart" }); ok(r.status === 204 && one("SELECT SUM(n) AS n FROM funnel_days WHERE event = 'cart'").n === 1, "a cart view is counted", r.status);
  r = await post({ e: "cart" }, { "Sec-Fetch-Site": "cross-site" }); ok(r.status === 403, "another site cannot count");
  r = await post({ e: "order" }); ok(r.status === 400, "the page cannot count orders (the server does)");
  r = await beaconRoute(new Request("https://theonestopshop.ca/api/beacon", { method: "GET" }), env()); ok(r.status === 405, "only POST");
  for (let i = 0; i < BEACON_LIMITS.perPlace + 5; i++) await post({ e: "call" });
  ok(one("SELECT SUM(n) AS n FROM funnel_days WHERE event = 'call'").n === BEACON_LIMITS.perPlace - 1, "one address counts at most 60 a day in all", one("SELECT SUM(n) AS n FROM funnel_days WHERE event = 'call'").n);
  await post({ e: "checkout" }, { "CF-Connecting-IP": "198.51.100.9" }); ok(one("SELECT SUM(n) AS n FROM funnel_days WHERE event = 'checkout'").n === 1, "another address still counts");
  ok(!q("SELECT who FROM login_attempts").some(x => /203\.0\.113|198\.51/.test(x.who)), "no address is stored, only keyed hashes");
  ok(q("PRAGMA table_info(funnel_days)").map(c => c.name).join() === "day,event,n", "the funnel keeps only the day, the event and a number"); }


// 10. the review fixes (2026-12-16): who may send, DIJJI_KEY only, till refunds, counter payments, shisha put back
const ago = h => new Date(Date.now() - h * 3600e3).toISOString().slice(0, 19) + "Z";
const SPAN = [ago(72), new Date(Date.now() + 864e5).toISOString().slice(0, 19) + "Z"];
const forge = (secret, id, ask, choice) => createHash("sha256").update(`confirm|${secret}|${id}|${ask}|${choice}`).digest("hex").slice(0, 32);
const answerAt = (e, id, ask, choice, k, note) => { const u = new URL(`https://theonestopshop.ca/confirm/${id}?a=${ask}&c=${choice}&k=${k}`); const fd = new URLSearchParams(); if (note) fd.set("note", note);
  return confirmRoute(new Request(u, { method: "POST", body: fd.toString(), headers: { "Content-Type": "application/x-www-form-urlencoded" } }), e, u); };
ok(canSend(live()) && !canSend(env(MAIL)) && !canSend(env({ LIVE: "1" })) && !canSend(live({ EMAIL_FROM: "" })) && !canSend(live({ RESEND_API_KEY: "" })), "only the live Worker with EMAIL_FROM and the mail key may send (canSend)");

// 10a. the preview never claims a question, a note or a statement; the live Worker sends them later
{ ins({ id: "W1PREV5", status: "collected", method: "pickup", email: "rana@shop.test", name: "Rana Khalil", sub: 1000, tax: 130, total: 1130, ps: "paid", paid: 1130, pref: "counter", created: ago(5), updated: ago(1), ready: ago(4) }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 1000 }]);
  audit("Nadia #3", "order.status", "W1PREV5", { status: "ready" }, { status: "collected" }, ago(1));
  calls.length = 0; const pre = env(MAIL), mailsBefore = q("SELECT 1 FROM emails").length;
  let r = await askConfirms(pre);
  ok(r.skipped === "not the live Worker" && !one("SELECT 1 AS y FROM order_confirms WHERE order_id = 'W1PREV5'"), "preview sweep: the handed-over order is not claimed", JSON.stringify(r));
  r = await dijjiNote(pre, "cancel:W1PREV5", "W1PREV5", "order W1PREV5 test flag", [["Order", "W1PREV5"]]); await dijjiNote(pre, "cancel:W1PREV5", "W1PREV5", "order W1PREV5 test flag", [["Order", "W1PREV5"]]);
  const kept = q("SELECT * FROM emails WHERE detail = 'dijji op: cancel:W1PREV5'");
  ok(r === false && !one("SELECT 1 AS y FROM dijji_notes WHERE op = 'cancel:W1PREV5'") && kept.length === 1 && kept[0].status === "held" && kept[0].recipient === "hello@dijji.ca", "preview note: no dijji_notes claim, kept once as a held email carrying its op", JSON.stringify(kept.map(k => [k.status, k.detail])));
  r = await monthlySend(pre, Date.parse("2027-01-01T08:00:00Z")); const r2 = await weeklySend(pre, Date.parse("2026-12-14T08:00:00Z"));
  ok(r.skipped && r2.skipped && !q("SELECT 1 FROM dijji_statements WHERE period IN ('2026-12', 'week:2026-12-07')").length, "preview: no statement or digest claimed");
  ok(calls.length === 0 && q("SELECT 1 FROM emails").length === mailsBefore + 1, "preview: nothing reached the mail service, only the kept note was written");
  r = await askConfirms(live()); await tick();
  const c = one("SELECT email_id FROM order_confirms WHERE order_id = 'W1PREV5' AND ask = 'handed'"), m = c && one("SELECT * FROM emails WHERE id = ?", c.email_id);
  ok(m && m.status === "sent" && m.html.includes("/confirm/W1PREV5?a=handed"), "the live sweep asks the customer the preview left alone", JSON.stringify(c));
  const note = one("SELECT n.email_id, e.status, e.subject FROM dijji_notes n JOIN emails e ON e.id = n.email_id WHERE n.op = 'cancel:W1PREV5'");
  ok(r.released >= 1 && note && note.status === "sent" && /test flag/.test(note.subject), "the live sweep claims and sends the note the preview kept", JSON.stringify({ r, note }));
  ok(/handed to the live Worker/.test(one("SELECT detail FROM emails WHERE id = ?", kept[0].id).detail) && one("SELECT status FROM emails WHERE id = ?", kept[0].id).status === "failed", "the kept copy is closed, so it never sends twice");
  r = await askConfirms(live()); ok(!r.released && q("SELECT 1 FROM dijji_notes WHERE op = 'cancel:W1PREV5'").length === 1, "a second live sweep sends nothing more"); }

// 10b. a claimed question or note whose email ended up held (or was never written) is sent again, never stuck
{ ins({ id: "W1HELD6", status: "collected", method: "pickup", email: "hana@shop.test", name: "Hana Aziz", sub: 1000, tax: 130, total: 1130, ps: "paid", paid: 1130, pref: "counter", created: ago(6), updated: ago(3), delivered: ago(3), ready: ago(5) }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 1000 }]);
  const held = (order, to, subject) => Number(sqlite.prepare("INSERT INTO emails (order_id, kind, recipient, subject, html, body, status) VALUES (?, ?, ?, ?, 'old', 'old', 'held')").run(order, order ? "order_shipped" : "new_order", to, subject).lastInsertRowid);
  const h1 = held("W1HELD6", "hana@shop.test", "old question"), h2 = held(null, "hello@dijji.ca", "Dijji copy: old note");
  sqlite.prepare("INSERT INTO order_confirms (order_id, ask, email_id, asked_at) VALUES ('W1HELD6', 'handed', ?, ?)").run(h1, ago(2));
  sqlite.prepare("INSERT INTO dijji_notes (op, order_id, email_id, at) VALUES ('takeback:W1HELD6:x', 'W1HELD6', ?, ?), ('shisha-back:W1HELD6', 'W1HELD6', NULL, ?)").run(h2, ago(2), ago(2));
  const r = await askConfirms(live()); await tick();
  const c = one("SELECT email_id FROM order_confirms WHERE order_id = 'W1HELD6'"), m = one("SELECT * FROM emails WHERE id = ?", c.email_id);
  ok(r.again === 1 && c.email_id !== h1 && m.status === "sent" && m.html.includes("/confirm/W1HELD6?a=handed"), "a question whose email was held is asked again, and points at the new email", JSON.stringify({ r, c }));
  ok(/replaced by email #/.test(one("SELECT detail FROM emails WHERE id = ?", h1).detail), "the held email says what replaced it");
  const n1 = one("SELECT e.* FROM dijji_notes n JOIN emails e ON e.id = n.email_id WHERE n.op = 'takeback:W1HELD6:x'"), n2 = one("SELECT e.* FROM dijji_notes n JOIN emails e ON e.id = n.email_id WHERE n.op = 'shisha-back:W1HELD6'");
  ok(n1 && n1.id !== h2 && n1.status === "sent" && n1.subject === "Dijji copy: old note", "a note whose email was held is sent again, same words", JSON.stringify(n1 && [n1.id, n1.status]));
  ok(n2 && n2.status === "sent" && /sent late/.test(n2.subject), "a note whose email was never written is still sent", JSON.stringify(n2 && n2.subject));
  const count = q("SELECT 1 FROM emails").length; await askConfirms(live()); await tick(); ok(q("SELECT 1 FROM emails").length === count, "once sent, nothing is sent again"); }

// 10c. (minor) a confirmation email that could not be written leaves the question empty, never pointing at an earlier email
{ ins({ id: "W1MAXA7", status: "collected", method: "ship", email: "sami@shop.test", name: "Sami Nasser", sub: 1000, ship: 500, tax: 195, total: 1695, svc: "Local delivery", ps: "paid", paid: 1695, pby: "cash", created: ago(6), updated: ago(1), delivered: ago(1), ready: ago(5), conf: ago(5) }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 1000 }]);
  const early = Number(sqlite.prepare("INSERT INTO emails (order_id, kind, recipient, subject, html, body, status) VALUES ('W1MAXA7', 'order_shipped', 'sami@shop.test', 'On its way', 'x', 'x', 'sent')").run().lastInsertRowid);
  let fail = true; const flaky = { prepare: sql => fail && /^\s*INSERT INTO emails/.test(sql) ? { bind: () => ({ first: async () => { throw new Error("D1 busy"); }, run: async () => { throw new Error("D1 busy"); } }) } : DB.prepare(sql), batch: DB.batch };
  const quiet = console.error; console.error = () => {}; await askConfirms(live({ DB: flaky })); console.error = quiet; fail = false;
  const c = one("SELECT email_id FROM order_confirms WHERE order_id = 'W1MAXA7' AND ask = 'handed'");
  ok(c && c.email_id === null && c.email_id !== early, "the question is not linked to the earlier shipping email (no MAX(id) lookup)", JSON.stringify({ c, early }));
  sqlite.prepare("UPDATE order_confirms SET asked_at = ? WHERE order_id = 'W1MAXA7'").run(ago(1)); await askConfirms(live()); await tick();
  const c2 = one("SELECT email_id FROM order_confirms WHERE order_id = 'W1MAXA7'"), m = c2.email_id && one("SELECT * FROM emails WHERE id = ?", c2.email_id);
  ok(m && m.id !== early && m.html.includes("/confirm/W1MAXA7?a=handed") && m.status === "sent", "the next live sweep writes it and links its own row", JSON.stringify(c2)); }

// 10d. no signing key (neither DIJJI_KEY nor PIN_PEPPER; ADMIN_KEY alone never signs): no links, no questions, one console error,
// a flag on the statement; never the owner's passcode
{ ins({ id: "W1NOKY8", status: "collected", method: "pickup", email: "dana@shop.test", name: "Dana Yousef", sub: 1000, tax: 130, total: 1130, ps: "paid", paid: 1130, pref: "counter", created: ago(6), updated: ago(1), delivered: ago(1), ready: ago(5) }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 1000 }]);
  const nokey = live({ DIJJI_KEY: undefined, PIN_PEPPER: undefined }), errs = [], quiet = console.error; console.error = (...a) => errs.push(a.join(" "));
  const r = await askConfirms(nokey); console.error = quiet;
  ok(r.off === KEY_OFF && r.asked === 0 && !one("SELECT 1 AS y FROM order_confirms WHERE order_id = 'W1NOKY8'") && !one("SELECT 1 AS y FROM emails WHERE order_id = 'W1NOKY8'"), "no signing key (ADMIN_KEY alone): nobody is asked and no email with links is written", JSON.stringify(r));
  ok(errs.filter(e => /no signing key/.test(e)).length === 1 && errs.length === 1, "no signing key: one console error", JSON.stringify(errs));
  let threw = false; try { await confirmLink(nokey, "W1NOKY8", "handed", "right"); } catch { threw = true; }
  ok(await confirmToken(nokey, "W1NOKY8", "handed", "right") === null && await confirmToken({ ADMIN_KEY: "a" }, "W1NOKY8", "handed", "right") === null && threw, "ADMIN_KEY alone: no key and no link");
  ok(await confirmToken({ DIJJI_KEY: "   ", PIN_PEPPER: " \t\n", ADMIN_KEY: "a" }, "W1NOKY8", "handed", "right") === null, "a DIJJI_KEY or PIN_PEPPER of only spaces counts as unset");
  // W1PREV5's question is open: links keyed with the passcode are refused whatever is set; with DIJJI_KEY set a PIN_PEPPER link is
  // refused too (DIJJI_KEY signs), and with no signing key every link is
  let refused = 0;
  for (const e of [live(), nokey]) for (const secret of [BASE.PIN_PEPPER, BASE.ADMIN_KEY, ""]) refused += +((await answerAt(e, "W1PREV5", "handed", "right", forge(secret, "W1PREV5", "handed", "right"))).status === 404);
  refused += +((await answerAt(nokey, "W1PREV5", "handed", "right", forge(BASE.DIJJI_KEY, "W1PREV5", "handed", "right"))).status === 404);
  ok(refused === 7 && !one("SELECT answer FROM order_confirms WHERE order_id = 'W1PREV5'").answer, "links keyed with ADMIN_KEY or nothing are refused, PIN_PEPPER ones while DIJJI_KEY signs, and every link without a signing key", refused);
  const s = await statement(DB, "2026-11", { keyMissing: true });
  ok(s.flags.confirmations_off.length === 1 && s.flags.confirmations_off[0].why === "confirmations off: no signing key" && KEY_OFF === "confirmations off: no signing key" && /confirmations off: no signing key/.test(statementCsv(s)) && /confirmations off: no signing key/.test(statementMail(live(), s).html), "the statement, its CSV and its email say confirmations are off");
  ok((await statement(DB, "2026-11")).flags.confirmations_off.length === 0, "with the key set, no such flag");
  const sent = await monthlySend(nokey, Date.parse("2027-01-01T08:00:00Z"));
  ok(sent.sent && JSON.parse(one("SELECT snapshot FROM dijji_statements WHERE period = '2026-12'").snapshot).flags.confirmations_off.length === 1, "the statement sent without DIJJI_KEY carries the flag");
  await askConfirms(live()); await tick(); ok(one("SELECT email_id FROM order_confirms WHERE order_id = 'W1NOKY8'")?.email_id, "once DIJJI_KEY is set, the customer is asked (nothing was claimed)"); }

// 10d2. PIN_PEPPER alone signs (Dijji set it; the owner never sees it): its links work, passcode links are refused, a blank DIJJI_KEY
// falls back to it, and the Dijji statement route still wants DIJJI_KEY itself
{ const pep = live({ DIJJI_KEY: undefined }), blank = live({ DIJJI_KEY: "  " });
  ok(await confirmToken(pep, "W1PEPP9", "handed", "right") === forge(BASE.PIN_PEPPER, "W1PEPP9", "handed", "right") && await confirmToken(blank, "W1PEPP9", "handed", "right") === forge(BASE.PIN_PEPPER, "W1PEPP9", "handed", "right"), "without DIJJI_KEY (or with a blank one) PIN_PEPPER signs the links");
  ok(/\/confirm\/W1PEPP9\?a=handed&c=right&k=[a-f0-9]{32}$/.test(await confirmLink(pep, "W1PEPP9", "handed", "right")), "PIN_PEPPER alone writes a link");
  sqlite.prepare("INSERT INTO order_confirms (order_id, ask, asked_at) VALUES ('W1PEPP9', 'handed', ?)").run(ago(1));
  ok((await answerAt(pep, "W1PEPP9", "handed", "right", forge(BASE.ADMIN_KEY, "W1PEPP9", "handed", "right"))).status === 404 && !one("SELECT answer FROM order_confirms WHERE order_id = 'W1PEPP9'").answer, "a link signed with ADMIN_KEY is refused while PIN_PEPPER signs");
  const r = await answerAt(pep, "W1PEPP9", "handed", "right", forge(BASE.PIN_PEPPER, "W1PEPP9", "handed", "right"));
  ok(r.status === 200 && one("SELECT answer FROM order_confirms WHERE order_id = 'W1PEPP9'").answer === "right", "a link signed with PIN_PEPPER records the customer's answer", r.status);
  ok((await statement(DB, "2026-11", { keyMissing: !linkSecret(pep) })).flags.confirmations_off.length === 0, "PIN_PEPPER alone: no confirmations off flag");
  ok((await dijjiRoute(new Request("https://theonestopshop.ca/api/dijji/statement", { headers: { "X-Dijji-Key": "  " } }), blank, new URL("https://theonestopshop.ca/api/dijji/statement"))).status === 503, "the Dijji route still needs a real DIJJI_KEY: blank is 503"); }

// 10e. a full till refund on a collected order: the sale stays, the refund is a flag, Dijji hears at once, the customer is asked
{ ins({ id: "W1TILL9", status: "collected", method: "pickup", email: "yara@shop.test", name: "Yara Mansour", sub: 2000, tax: 260, total: 2260, ps: "paid", paid: 2260, pref: "counter", created: ago(6), updated: ago(2), ready: ago(5) }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 2000 }]);
  audit("Nadia #3", "order.status", "W1TILL9", { status: "ready" }, { status: "collected" }, ago(2));
  const before = await statementFor(DB, ...SPAN, "test");
  const req = new Request("https://theonestopshop.ca/api/admin/orders/W1TILL9/counter-refund", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "op-till-refund-0001", reason: "returned" }) });
  const res = await adminPay(req, live(), "W1TILL9", "counter-refund", "owner", true); await tick();
  ok(res.status === 200 && one("SELECT status FROM orders WHERE id = 'W1TILL9'").status === "refunded", "the till refund goes through (the order is refunded)", res.status);
  const note = one("SELECT e.* FROM dijji_notes n JOIN emails e ON e.id = n.email_id WHERE n.op = 'refund:W1TILL9:op-till-refund-0001'");
  ok(note && note.recipient === "hello@dijji.ca" && /\$22\.60/.test(note.html) && /whole order/.test(note.subject), "Dijji hears the refund at once, with the amount", note && note.subject);
  let st = await statementFor(DB, ...SPAN, "test");
  const sale = st.orders.find(o => o.id === "W1TILL9");
  ok(sale && sale.refunded && sale.basis_cents === 2000 && st.sales_cents === before.sales_cents + 2000 - (before.orders.find(o => o.id === "W1TILL9")?.basis_cents || 0), "the sale stays in the statement's sales", JSON.stringify({ sale, s: st.sales_cents, b: before.sales_cents }));
  ok(st.flags.refunded_after_handover.some(x => x.id === "W1TILL9" && x.amount_cents === 2260 && x.how === "at the till"), "the refund is a flag with its amount", JSON.stringify(st.flags.refunded_after_handover));
  ok(/W1TILL9 \$22\.60/.test(statementMail(live(), st).html), "the statement email lists the refund with its amount");
  sqlite.exec(`UPDATE refunds SET updated_at = '${ago(0.5)}' WHERE order_id = 'W1TILL9'`);
  await askConfirms(live()); await tick();
  const c = one("SELECT * FROM order_confirms WHERE order_id = 'W1TILL9' AND ask = 'refunded'"), m = c && one("SELECT * FROM emails WHERE id = ?", c.email_id);
  ok(m && /was refunded/.test(m.subject) && /Yes, refunded/.test(m.html) && /No, I paid and kept nothing/.test(m.html) && /\$22\.60/.test(m.html) && /did you get the money back/i.test(m.html), "the customer gets the refund email: Yes, refunded / No, I paid and kept nothing", m && m.subject);
  const yes = await confirmLink(live(), "W1TILL9", "refunded", "refunded"), no = await confirmLink(live(), "W1TILL9", "refunded", "not_refunded");
  ok(m.html.includes(no.replace(/&/g, "&amp;")) || m.html.includes(no), "with the same signed links");
  let r = await answerAt(live(), "W1TILL9", "refunded", "not_refunded", new URL(no).searchParams.get("k"), "Never got a cent");
  ok(r.status === 200 && one("SELECT answer, note FROM order_confirms WHERE order_id = 'W1TILL9'").answer === "not_refunded", "No, I paid and kept nothing is recorded", r.status);
  r = await answerAt(live(), "W1TILL9", "refunded", "refunded", new URL(yes).searchParams.get("k")); ok(r.status === 409, "and cannot be changed");
  ok(one("SELECT COUNT(*) AS c FROM dijji_notes WHERE op = 'answer:W1TILL9:refunded'").c === 1, "a No reaches Dijji at once");
  st = await statementFor(DB, ...SPAN, "test");
  ok(Object.keys(st.flags).slice(0, 2).join() === "got_it_on_cancelled,not_refunded" && st.flags.not_refunded.map(x => x.id + ":" + x.note).join() === "W1TILL9:Never got a cent" && st.confirmations.refunded.not_refunded === 1, "a No is a top flag on the statement", JSON.stringify(st.flags.not_refunded));
  ok(/"Customer says they paid and got no refund","W1TILL9"/.test(statementCsv(st)), "and in its CSV"); }

// 10f. counter "paid" on a ready pickup: Dijji hears every one, staff included; not collected a day later is a flag
{ ins({ id: "W1CNTRA", status: "ready", method: "pickup", email: "lama@shop.test", name: "Lama Haddad", sub: 2000, tax: 260, total: 2260, ps: "pay_at_pickup", created: ago(30), updated: ago(30), ready: ago(29) }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 2000 }]);
  ins({ id: "W1CNTRB", status: "ready", method: "pickup", email: "rami@shop.test", name: "Rami Haddad", sub: 2000, tax: 260, total: 2260, ps: "paid", paid: 2260, pref: "counter", created: ago(3), updated: ago(1), ready: ago(2) }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 2000 }]);
  sqlite.exec(`UPDATE orders SET paid_at = '${ago(1)}' WHERE id = 'W1CNTRB'`);
  const res = await adminPay(new Request("https://theonestopshop.ca/api/admin/orders/W1CNTRA/paid", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }), live(), "W1CNTRA", "paid", "Nadia #3", false); await tick();
  const note = one("SELECT e.* FROM dijji_notes n JOIN emails e ON e.id = n.email_id WHERE n.op = 'money:W1CNTRA:counter'");
  ok(res.status === 200 && note && /Nadia #3/.test(note.html) && /not yet marked collected/.test(note.subject) && !/by the owner/.test(note.subject), "a counter payment by staff reaches Dijji at once", note && note.subject);
  sqlite.exec(`UPDATE orders SET paid_at = '${ago(25)}' WHERE id = 'W1CNTRA'`);
  const st = await statementFor(DB, ...SPAN, "test");
  ok(st.flags.paid_not_collected.map(x => x.id).join() === "W1CNTRA" && st.flags.paid_not_collected[0].by === "Nadia #3", "paid and not collected after 24 hours is flagged (an hour is not)", JSON.stringify(st.flags.paid_not_collected));
  ok(/"Paid, not marked collected after 24 hours","W1CNTRA"/.test(statementCsv(st)) && /W1CNTRA/.test(statementMail(live(), st).html), "in the CSV and the email"); }

// 10g. shisha held at the counter, marked put back: Dijji hears at once, a flag when money was recorded for it, the customer sees it
{ sqlite.exec("INSERT INTO products (sku, name, category_id, price_cents, weight_g, box_id, stock) VALUES ('OSS-1003', 'Khalil Mamoon shisha', 'bowls', 4000, 100, 'b1', 2)");
  ins({ id: "W1SHSHA", status: "collected", method: "ship", email: "nour@shop.test", name: "Nour Saad", sub: 2500, ship: 500, tax: 390, total: 3390, svc: "Local delivery", ps: "paid", paid: 3390, pc: "etransfer", pby: "etransfer", pref: "etransfer",
    created: ago(6), updated: ago(1), delivered: ago(1), dby: "Sam #2", ready: ago(5), conf: ago(5) }, [{ sku: "OSS-1001", name: "Clay bowl", qty: 1, unit: 2500 }]);
  sqlite.exec("INSERT INTO order_items (order_id, sku, name, qty, unit_cents, pickup) VALUES ('W1SHSHA', 'OSS-1003', 'Khalil Mamoon shisha', 1, 4000, 1); UPDATE orders SET counter_cents = 4520 WHERE id = 'W1SHSHA'");
  const url = new URL("https://theonestopshop.ca/app/orders/W1SHSHA/counter");
  const res = await appRoute({ request: new Request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "op-shisha-back-0001", outcome: "back" }) }), env: live(), url, db: DB,
    session: { actor: "Nadia #3", can_confirm: true }, json: (b, status = 200) => new Response(JSON.stringify(b), { status }), path: "/app/orders/W1SHSHA/counter" }); await tick();
  const note = one("SELECT e.* FROM dijji_notes n JOIN emails e ON e.id = n.email_id WHERE n.op = 'shisha-back:W1SHSHA'");
  ok(res.status === 200 && one("SELECT counter_outcome FROM orders WHERE id = 'W1SHSHA'").counter_outcome === "back" && note && /\$45\.20/.test(note.html) && /put back on the shelf/.test(note.subject), "shisha put back reaches Dijji at once", JSON.stringify({ s: res.status, n: note && note.subject }));
  let st = await statementFor(DB, ...SPAN, "test");
  ok(st.flags.shisha_back_paid.length === 0, "no money recorded beyond the delivered lines: no flag (the note still went)");
  audit("Sam #2", "order.etransfer_in", "W1SHSHA", { paid_cents: 0 }, { amount_cents: 3390 + 4520, op: "op-shisha-money-1" }, ago(4));
  st = await statementFor(DB, ...SPAN, "test");
  ok(st.flags.shisha_back_paid.map(x => `${x.id}:${x.counter_cents}:${x.recorded_cents}`).join() === "W1SHSHA:4520:7910" && /"Shisha put back after money was recorded","W1SHSHA"/.test(statementCsv(st)), "money recorded for the shisha, then put back: a statement flag", JSON.stringify(st.flags.shisha_back_paid));
  await askConfirms(live()); await tick();
  const c = one("SELECT email_id FROM order_confirms WHERE order_id = 'W1SHSHA' AND ask = 'handed'"), m = c && one("SELECT * FROM emails WHERE id = ?", c.email_id);
  ok(m && /Khalil Mamoon shisha, held at the counter/.test(m.html) && /\$40\.00/.test(m.html) && /put back on the shelf/.test(m.html) && /If you paid for it, tap Something/.test(m.html), "the customer's handed-over email lists the counter shisha and its outcome", m && m.html.slice(0, 200)); }

// 10h. review minors (2026-12-16): tick, Undo, tick counts once; askAgain leaves a pending retry alone and reuses the send key of
// one that gave up; a losing handover double tap undoes its own texts
{ // (b) W1SHSHA's 79.10 ticked in above: an Undo of it and the same tick again still record 79.10, not 158.20
  audit("Sam #2", "order.etransfer_undo", "W1SHSHA", null, { amount_cents: 3390 + 4520, op: "op-shisha-money-1" }, ago(4));
  audit("Sam #2", "order.etransfer_in", "W1SHSHA", { paid_cents: 0 }, { amount_cents: 3390 + 4520, op: "op-shisha-money-2" }, ago(4));
  const st = await statementFor(DB, ...SPAN, "test");
  ok(st.flags.shisha_back_paid.map(x => `${x.id}:${x.recorded_cents}`).join() === "W1SHSHA:7910", "tick, Undo, tick again counts the e-transfer once", JSON.stringify(st.flags.shisha_back_paid)); }
{ // (c) one ask whose email is still being retried, one whose email gave up
  for (const [id, email] of [["W1RTRY1", "ruba@shop.test"], ["W1GAVE2", "gada@shop.test"]]) ins({ id, status: "collected", method: "pickup", email, name: "Ruba Saad", sub: 1000, tax: 130, total: 1130, ps: "paid", paid: 1130, pref: "counter", created: ago(30), updated: ago(29), delivered: ago(29), ready: ago(30) }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 1000 }]);
  const row = (order, to, status, next) => Number(sqlite.prepare("INSERT INTO emails (order_id, kind, recipient, subject, html, body, status, send_key, tries, next_try_at) VALUES (?, 'order_shipped', ?, 'Did you get it?', 'old', 'old', ?, ?, 2, ?)").run(order, to, status, (order === "W1RTRY1" ? "a" : "b").repeat(32), next).lastInsertRowid);
  const pending = row("W1RTRY1", "ruba@shop.test", "held", new Date(Date.now() + 600e3).toISOString().slice(0, 19) + "Z"), gaveUp = row("W1GAVE2", "gada@shop.test", "failed", null);
  sqlite.prepare("INSERT INTO order_confirms (order_id, ask, email_id, asked_at) VALUES ('W1RTRY1', 'handed', ?, ?), ('W1GAVE2', 'handed', ?, ?)").run(pending, ago(2), gaveUp, ago(2));
  await askConfirms(live()); await tick();
  ok(q("SELECT 1 FROM emails WHERE order_id = 'W1RTRY1'").length === 1 && one("SELECT email_id FROM order_confirms WHERE order_id = 'W1RTRY1'").email_id === pending, "an ask whose email still has a retry booked is not written again beside it");
  const c = one("SELECT email_id FROM order_confirms WHERE order_id = 'W1GAVE2'"), m = one("SELECT * FROM emails WHERE id = ?", c.email_id);
  ok(c.email_id !== gaveUp && m.status === "sent" && m.send_key === "b".repeat(32) && m.html.includes("/confirm/W1GAVE2?a=handed"), "an ask whose email gave up is written again, with the same send key", JSON.stringify({ id: c.email_id, key: m && m.send_key }));
  ok(/replaced by email #/.test(one("SELECT detail FROM emails WHERE id = ?", gaveUp).detail), "the email that gave up says what replaced it"); }
{ // (d) two handover taps by the same driver: the second read the order before the first landed, so its batch took nothing
  ins({ id: "W1RACE1", status: "ready", method: "ship", email: "rasha@shop.test", name: "Rasha Odeh", sub: 2000, tax: 260, total: 2260, svc: "Local delivery", ps: "pay_at_pickup", pc: "cash", created: ago(3), updated: ago(1), ready: ago(1), conf: ago(1) }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 2000 }]);
  const stale = one("SELECT * FROM orders WHERE id = 'W1RACE1'"), url = new URL("https://theonestopshop.ca/app/orders/W1RACE1/handover");
  const tap = (db, op) => appRoute({ request: new Request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, got_cents: 2260 }) }), env: live(), url, db,
    session: { actor: "Sam #2", can_confirm: false }, json: (b, status = 200) => new Response(JSON.stringify(b), { status }), path: "/app/orders/W1RACE1/handover" });
  const staleDB = { prepare: sql => sql === "SELECT * FROM orders WHERE id = ?" ? { bind: () => ({ first: async () => ({ ...stale }) }) } : DB.prepare(sql), batch: DB.batch };
  // a retry of the winning tap itself (same op) that also read before the winner's log line landed
  const staleRetry = { prepare: sql => /^SELECT 1 AS y FROM audit_log WHERE target = \? AND json_extract\(after, '\$\.op'\) = \?/.test(sql) ? { bind: () => ({ first: async () => null }) } : staleDB.prepare(sql), batch: DB.batch };
  const a = await tap(DB, "op-race-handover-a1"), b = await tap(staleDB, "op-race-handover-b1"), b2 = await tap(staleRetry, "op-race-handover-a1");
  const al = q("SELECT op, kind, status FROM alerts WHERE order_id = 'W1RACE1' AND kind IN ('delivered','handed_over') ORDER BY id");
  const mine = (op, st) => al.filter(x => x.op === op && x.status === st).map(x => x.kind).sort().join();
  ok(a.status === 200 && b.status !== 200 && b2.status !== 200 && one("SELECT status FROM orders WHERE id = 'W1RACE1'").status === "collected", "the first tap hands it over, the late ones take nothing", JSON.stringify([a.status, b.status, b2.status]));
  ok(mine("op-race-handover-b1", "waiting") === "" && mine("op-race-handover-b1", "undone") === "delivered,handed_over", "the losing tap's delivered and handed-over texts are undone", JSON.stringify(al));
  ok(al.filter(x => x.op === "op-race-handover-a1" && x.status === "waiting").map(x => x.kind).sort().join() === "delivered,handed_over" && al.filter(x => x.op === "op-race-handover-a1").length === 4, "a late retry with the winner's own op undoes only its copies; the winner's texts still go", JSON.stringify(al)); }

// 11. launch review 2 (2026-12-16). The shop app's own routes, called as admin.js calls them (owner session unless said).
const app = (method, path, body, session = { actor: "owner", staff_id: null, owner: true }, extra = {}) => { const url = new URL("https://theonestopshop.ca/api/admin" + path);
  return appRoute({ request: new Request(url, { method, headers: { "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) }), env: live(), url, db: DB, session,
    json: (b, status = 200) => new Response(JSON.stringify(b), { status }), path, ...extra }).then(async r => ({ status: r.status, data: await r.json() })); };
const addStaff = (name, role = "staff", can = 0) => Number(sqlite.prepare("INSERT INTO staff (name, pin_hash, created_by, role, can_confirm) VALUES (?, 'unset', 'test', ?, ?)").run(name, role, can).lastInsertRowid);
// (a) who drives is an active staff id, never a name: the name is looked up when shown, only among active staff
{ const { driverOn, driverMap } = await import("../src/shopapp.js");
  const sam = addStaff("Sam"), lee = addStaff("Lee"), me = addStaff("Me");
  const team = () => q("SELECT id, name FROM staff WHERE active = 1");
  let r = await app("PUT", "/app/settings", { delivery_drivers: JSON.stringify({ 1: "me", 2: sam, 3: String(lee), 4: me }) });
  ok(r.status === 200 && r.data.settings.delivery_drivers === JSON.stringify({ 1: "me", 2: sam, 3: lee, 4: me }), "who drives saves staff ids (and a staff member named Me is pickable by id)", JSON.stringify(r));
  for (const bad of [{ 2: "Sam" }, { 2: 999999 }, { 2: 0 }, { 2: 1.5 }]) { r = await app("PUT", "/app/settings", { delivery_drivers: JSON.stringify(bad) });
    ok(r.status === 400 && r.data.fields.includes("delivery_drivers"), "a name, an unknown id or a non-id is refused: " + JSON.stringify(bad), JSON.stringify(r)); }
  const S = { delivery_drivers: one("SELECT value FROM settings WHERE key = 'delivery_drivers'").value };
  ok(driverOn(S, "2026-12-08", { owner: false, staff_id: lee }, team()) === "Sam" && driverOn(S, "2026-12-08", { owner: false, staff_id: sam }, team()) === "You" && driverOn(S, "2026-12-07", { owner: true }, team()) === "You" && driverOn(S, "2026-12-10", { owner: true }, team()) === "Me",
    "the run card names the driver from the team, You on their own phone");
  // Sam is removed (DELETE /staff/:id sets active = 0); a new Sam joins: Tuesday is not set, and the new Sam does not inherit it
  sqlite.prepare("UPDATE staff SET active = 0, removed_at = 'x' WHERE id = ?").run(sam); const sam2 = addStaff("Sam");
  ok(driverOn(S, "2026-12-08", { owner: true }, team()) === null && driverOn(S, "2026-12-08", { owner: false, staff_id: sam2 }, team()) === null, "a removed driver's day reads as not set, and a new Sam never inherits it");
  r = await app("GET", "/app/settings");
  ok(r.status === 200 && r.data.settings.delivery_drivers === JSON.stringify({ 1: "me", 3: lee, 4: me }), "settings hand back only active drivers, so the form shows the removed one's day as not set", r.data.settings && r.data.settings.delivery_drivers);
  // a form opened before Sam was removed still carries his old id for Tuesday: that day is left not set and the rest saves; a stale id
  // that was never that day's pick is still refused
  sqlite.prepare("UPDATE settings SET value = ? WHERE key = 'delivery_drivers'").run(JSON.stringify({ 1: "me", 2: sam, 3: lee }));
  r = await app("PUT", "/app/settings", { delivery_drivers: JSON.stringify({ 1: "me", 2: sam, 3: lee }), delivery_window: "4 to 8 pm" });
  ok(r.status === 200 && r.data.settings.delivery_drivers === JSON.stringify({ 1: "me", 3: lee }), "a removed driver's old pick from an open form drops to not set; the save goes through", JSON.stringify(r).slice(0, 200));
  r = await app("PUT", "/app/settings", { delivery_drivers: JSON.stringify({ 5: sam }) });
  ok(r.status === 400, "a removed person's id is refused for a day it was never the pick of");
  // saves from before ids held names: a name maps to the one active person with it who was on the team when it was saved
  const T = q("SELECT id, name, created_at FROM staff WHERE active = 1"), legacy = JSON.stringify({ 1: "Me", 2: "Lee", 3: "Ghost", 4: "lee", 5: 12345 });
  ok(JSON.stringify(driverMap(legacy, T, "2999-01-01T00:00:00Z")) === JSON.stringify({ 1: "me", 2: lee }), "an old name maps to the one active person with it; an unknown, a wrong-case or a gone one drops", JSON.stringify(driverMap(legacy, T, "2999-01-01T00:00:00Z")));
  ok(JSON.stringify(driverMap(legacy, T, null)) === JSON.stringify({ 1: "me" }), "with no save time known, an old name maps to nobody");
  sqlite.prepare("UPDATE staff SET created_at = '2026-01-01T00:00:00Z' WHERE id = ?").run(lee);
  sqlite.prepare("UPDATE settings SET value = ?, updated_at = '2026-06-01T00:00:00Z' WHERE key = 'delivery_drivers'").run(JSON.stringify({ 2: "Sam", 3: "Lee" }));
  r = await app("GET", "/app/settings");
  ok(r.data.settings.delivery_drivers === JSON.stringify({ 3: lee }), "an old saved name reads as the id of the person on the team then; the new Sam, added after, inherits nothing", r.data.settings.delivery_drivers);
  ok(driverOn({ delivery_drivers: JSON.stringify({ 2: "Sam" }) }, "2026-12-08", { owner: false, staff_id: sam2 }, T, "2026-06-01T00:00:00Z") === null, "the run card agrees: the new Sam is not Tuesday's driver");
  sqlite.prepare("UPDATE settings SET value = '' WHERE key = 'delivery_drivers'").run(); }

// (b) "who else can send orders" (orders_backup) is cleared when that person is made an owner or removed, so a new person added
// later under the same name never inherits it
{ const { backupDropped } = await import("../src/shopapp.js"), backup = () => one("SELECT value FROM settings WHERE key = 'orders_backup'")?.value;
  const kim = addStaff("Kim"), ray = addStaff("Ray");
  let r = await app("PUT", "/app/settings", { orders_backup: "kim" });
  ok(r.status === 200 && backup() === "Kim" && one("SELECT can_confirm FROM staff WHERE id = ?", kim).can_confirm === 1, "Kim is picked as who else can send orders", JSON.stringify(r));
  r = await app("PUT", `/app/staff/${kim}`, { role: "owner" });
  ok(r.status === 200 && one("SELECT role FROM staff WHERE id = ?", kim).role === "owner" && backup() === "", "making Kim an owner clears who else can send orders", JSON.stringify([r, backup()]));
  ok(one("SELECT 1 AS y FROM audit_log WHERE action = 'settings.orders_backup' AND json_extract(before, '$.value') = 'Kim' AND json_extract(after, '$.value') = ''"), "and the clearing is in the log");
  await app("PUT", "/app/settings", { orders_backup: "Ray" }); ok(backup() === "Ray", "Ray is picked next");
  // DELETE /staff/:id (src/admin.js) runs this batch: the row goes inactive, its sign-ins end, and the pick is cleared with it
  const st = one("SELECT id, name, role FROM staff WHERE id = ?", ray);
  await DB.batch([DB.prepare("UPDATE staff SET active = 0, removed_at = 'x' WHERE id = ?").bind(ray), DB.prepare("DELETE FROM sessions WHERE staff_id = ?").bind(ray), ...backupDropped(DB, st, false, "owner")]);
  const ray2 = addStaff("Ray");
  ok(backup() === "" && one("SELECT can_confirm FROM staff WHERE id = ?", ray2).can_confirm === 0, "removing Ray clears the pick, and a new Ray does not inherit it", backup());
  { const src = readFileSync(new URL("../src/admin.js", import.meta.url), "utf8").replace(/\r\n/g, "\n"), at = src.indexOf("&& method === \"DELETE\") {\n    const st = await db.prepare(\"SELECT id, name, role FROM staff");
    ok(at > 0 && src.slice(at, at + 900).includes("...backupDropped(db, st, false, actor)"), "the admin Remove route clears the pick in its own batch"); }
  await app("PUT", "/app/settings", { orders_backup: "Ray" }); ok(backup() === "Ray", "the new Ray picked");
  ok(backupDropped(DB, { name: "Ray" }, true, "owner").length === 0, "while the person still qualifies nothing is cleared");
  r = await app("PUT", `/app/staff/${ray2}`, { can_confirm: false });
  ok(r.status === 200 && backup() === "", "turning sending off still clears the pick", backup());
  await app("PUT", "/app/settings", { orders_backup: "" }); }

// (c) releaseNotes: a held Dijji note with a retry booked is left to retryEmails; one that will never be tried again is sent once more
// with the old row's send key, so the mail service sees one request
{ const { releaseNotes } = await import("../src/ledger.js");
  const row = (key, next) => Number(sqlite.prepare("INSERT INTO emails (order_id, kind, recipient, subject, html, body, status, send_key, tries, next_try_at) VALUES (NULL, 'new_order', 'hello@dijji.ca', 'Dijji copy: test', 'h', 'b', 'held', ?, 1, ?)").run(key, next).lastInsertRowid);
  const booked = row("c".repeat(32), new Date(Date.now() + 600e3).toISOString().slice(0, 19) + "Z"), never = row("d".repeat(32), null);
  sqlite.prepare("INSERT INTO dijji_notes (op, order_id, email_id, at) VALUES ('rn:booked', NULL, ?, ?), ('rn:never', NULL, ?, ?)").run(booked, ago(1), never, ago(1));
  calls.length = 0; await releaseNotes(live()); await tick();
  const b = one("SELECT email_id FROM dijji_notes WHERE op = 'rn:booked'").email_id, nv = one("SELECT email_id FROM dijji_notes WHERE op = 'rn:never'").email_id, m = one("SELECT * FROM emails WHERE id = ?", nv);
  ok(b === booked && q("SELECT 1 FROM emails WHERE subject = 'Dijji copy: test' AND send_key = ?", "c".repeat(32)).length === 1, "a held note with a retry booked is not written again beside it");
  ok(nv !== never && m.status === "sent" && m.send_key === "d".repeat(32) && /replaced by email #/.test(one("SELECT detail FROM emails WHERE id = ?", never).detail), "a held note never to be tried again is sent once more, with the same send key", JSON.stringify({ nv, key: m && m.send_key }));
  const before = q("SELECT id FROM emails").length; await releaseNotes(live()); await tick();
  ok(q("SELECT id FROM emails").length === before, "a second sweep writes nothing more"); }

// (d) two send taps: the losing tap's customer text and team push are undone; a late retry carrying the winner's own op undoes only
// its copies (the same gap handover closed in 3eef8b92). The late taps read the order before the first landed, and got past the stock
// step (a stand-in for takeForReady), so their batch ran and took nothing.
{ const { takeForReady } = await import("../src/admin.js");
  ins({ id: "W1RACE2", status: "pending", method: "ship", email: "sana@shop.test", name: "Sana Odeh", sub: 2000, tax: 260, total: 2260, svc: "Local delivery", ps: "pay_at_pickup", pc: "cash", created: ago(3), updated: ago(1) }, [{ sku: "OSS-1002", name: "Hose", qty: 1, unit: 2000 }]);
  const stale = one("SELECT * FROM orders WHERE id = 'W1RACE2'"), path = "/app/orders/W1RACE2/send";
  const staleDB = { prepare: sql => sql === "SELECT * FROM orders WHERE id = ?" ? { bind: () => ({ first: async () => ({ ...stale }) }) } : DB.prepare(sql), batch: DB.batch };
  const tap = (db, op, take) => app("POST", path, { op }, { actor: "owner", staff_id: null, owner: true }, { db, takeForReady: take });
  const a = await tap(DB, "op-race-send-tap-a1", takeForReady), b = await tap(staleDB, "op-race-send-tap-b1", async () => ({})), b2 = await tap(staleDB, "op-race-send-tap-a1", async () => ({}));
  const al = q("SELECT op, kind, status FROM alerts WHERE order_id = 'W1RACE2' AND kind IN ('order_confirmed','out_for_delivery') ORDER BY id");
  const mine = (op, st) => al.filter(x => x.op === op && x.status === st).map(x => x.kind).sort().join();
  ok(a.status === 200 && b.status === 409 && b2.status === 409 && one("SELECT confirmed_by FROM orders WHERE id = 'W1RACE2'").confirmed_by === "owner", "the first send goes, the late ones take nothing", JSON.stringify([a.status, b.status, b2.status]));
  ok(mine("op-race-send-tap-b1", "waiting") === "" && mine("op-race-send-tap-b1", "undone") === "order_confirmed,out_for_delivery", "the losing tap's customer text and team push are undone", JSON.stringify(al));
  ok(mine("op-race-send-tap-a1", "waiting") === "order_confirmed,out_for_delivery" && mine("op-race-send-tap-a1", "undone") === "order_confirmed,out_for_delivery", "a late retry with the winner's own op undoes only its copies; the winner's text and push still go", JSON.stringify(al));
  // an Undo that comes too late (money already in) puts back only what it took, never the double tap's copy
  sqlite.prepare("UPDATE orders SET paid_cents = 100 WHERE id = 'W1RACE2'").run();
  const un = await app("POST", "/app/orders/W1RACE2/unsend", { op: "op-race-send-tap-a1" });
  const after = q("SELECT op, kind, status, detail FROM alerts WHERE order_id = 'W1RACE2' AND op = 'op-race-send-tap-a1' AND kind = 'order_confirmed' ORDER BY id");
  ok(un.status === 409 && after.map(x => x.status).join() === "waiting,undone" && after[1].detail === "double tap", "a refused Undo leaves the double tap's copy undone: one text goes", JSON.stringify([un.status, after])); }

console.log(`${n - f}/${n} ledger checks passed`);
if (f) process.exit(1);
