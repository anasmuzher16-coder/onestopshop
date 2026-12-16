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
import { timingSafeEqual as nodeSafeEqual } from "node:crypto";
import { statement, statementCsv, DIJJI_CUT, share, funnelOf } from "../src/report.js";
import { askConfirms, confirmRoute, confirmLink, confirmToken, dijjiRoute, monthlySend, weeklySend, weekBefore, lastMonth, hideLinks, dijjiNote, orderPlacedNote, moneyNote, beaconRoute, BEACON_LIMITS } from "../src/ledger.js";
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

// 2. the customers are asked by email; with mail off the emails are kept, held, as every order email is
{ let r = await askConfirms(env());
  ok(r.started && !q("SELECT 1 FROM order_confirms").length, "the first sweep only marks the time: orders from before go unasked");
  sqlite.exec("UPDATE settings SET value = '2026-11-01T00:00:00Z' WHERE key = 'confirm_since'");
  r = await askConfirms(env());
  const asks = q("SELECT order_id, ask, email_id FROM order_confirms ORDER BY order_id");
  ok(r.asked === 3 && asks.map(a => `${a.order_id}:${a.ask}`).join() === "W1CANC3:cancelled,W1SALE1:handed,W1SALE2:handed", "after a handover, a collection and a cancel of a ready order, each customer is asked once", JSON.stringify(asks));
  const mails = q("SELECT * FROM emails WHERE kind = 'order_shipped' ORDER BY id");
  ok(mails.length === 3 && mails.every(m => m.status === "held" && m.next_try_at === null), "mail off: the three emails are written and held, not sent", JSON.stringify(mails.map(m => [m.status, m.next_try_at])));
  ok(asks.every(a => a.email_id), "each question points at its email");
  const m1 = mails.find(m => m.order_id === "W1SALE1");
  ok(/2 &times; Clay bowl/.test(m1.html) && /\$54\.24/.test(m1.html) && /e-transfer/.test(m1.html) && /Yes, that(&#39;|')s right/.test(m1.html) && /Something(&#39;|')s wrong/.test(m1.html), "the email says what they got, the amount, how they paid, and the two answers", m1.html.slice(0, 300));
  const m3 = mails.find(m => m.order_id === "W1CANC3");
  ok(/was cancelled/.test(m3.subject) && /I got it/.test(m3.html) && /That(&#39;|')s right, I didn(&#39;|')t/.test(m3.html), "a cancelled order's email asks whether they got it anyway");
  ok(calls.length === 0, "nothing reached the mail service with mail off");
  ok(one("SELECT COUNT(*) AS c FROM dijji_notes WHERE op = 'cancel:W1CANC3'").c === 1, "the cancel after ready is copied to Dijji by the sweep");
  r = await askConfirms(env()); ok(r.asked === 0 && q("SELECT 1 FROM emails WHERE kind = 'order_shipped'").length === 3, "a second sweep asks nobody again"); }

// 3. the links: single use, GET never answers, the other link and forged keys refused
const call = async (link, method = "GET", note) => { const u = new URL(link); const init = { method };
  if (method === "POST") { const fd = new URLSearchParams(); if (note !== undefined) fd.set("note", note); init.body = fd.toString(); init.headers = { "Content-Type": "application/x-www-form-urlencoded" }; }
  return confirmRoute(new Request(u, init), env(), u); };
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
  let r = await monthlySend(env(), dec1); ok(r.skipped === "mail is off" && !q("SELECT 1 FROM dijji_statements").length, "mail off: nothing is claimed, so the statement still goes once mail is on");
  calls.length = 0;
  r = await monthlySend(env(MAIL), dec1); await tick();
  const st = q("SELECT * FROM emails WHERE subject LIKE '%online sales statement for November 2026%' ORDER BY id");
  ok(r.sent === 2 && st.length === 2 && st.map(e => e.recipient).sort().join() === "counter@shop.test,hello@dijji.ca", "sent to the shop inbox and to DIJJI_EMAIL", JSON.stringify({ r, to: st.map(e => e.recipient) }));
  ok(/Dijji \$3\.15/.test(st[0].subject) && /<table/.test(st[0].html) && /One Stop Shop online sales statement for Dijji/.test(st[0].body), "the email is a table with the CSV in it", st[0].subject);
  r = await monthlySend(env(MAIL), dec1); const r2 = await monthlySend(env(MAIL), dec1 + 3600e3); await tick();
  ok(r.skipped === "already sent" && r2.skipped === "already sent" && q("SELECT * FROM emails WHERE subject LIKE '%online sales statement%'").length === 2, "a second run (or the other Worker) sends nothing more");
  const kept = one("SELECT * FROM dijji_statements WHERE period = '2026-11'"); ok(kept.sales_cents === 6300 && kept.dijji_cents === 315 && JSON.parse(kept.snapshot).month === "2026-11", "the figures sent are kept");
  let threw = 0; try { sqlite.exec("UPDATE dijji_statements SET dijji_cents = 0"); } catch { threw++; } try { sqlite.exec("DELETE FROM dijji_statements"); } catch { threw++; }
  ok(threw === 2, "a sent statement cannot be changed or deleted"); }

// 7. Monday: the last seven days to DIJJI_EMAIL only, once a week
{ const mon = Date.parse("2026-11-23T08:00:00Z");
  ok(weekBefore(mon) === "2026-11-16" && weekBefore(Date.parse("2026-11-25T08:00:00Z")) === "2026-11-16", "Monday's digest covers the Monday to Sunday before");
  let r = await weeklySend(env(MAIL), mon); await tick();
  const wk = q("SELECT * FROM emails WHERE subject LIKE '%weekly digest%'");
  ok(r.sent === 1 && wk.length === 1 && wk[0].recipient === "hello@dijji.ca", "the digest goes to Dijji only", JSON.stringify(r));
  const snap = JSON.parse(one("SELECT snapshot FROM dijji_statements WHERE period = 'week:2026-11-16'").snapshot);
  // W1SALE1 was handed over on Sunday the 15th in Windsor (23:00 UTC), the week before; W1SALE2 on Friday the 20th
  ok(snap.sales_cents === 2000 && snap.dijji_cents === 100 && snap.funnel.checkout === 10 && snap.flags.paid_short.length === 0 && snap.flags.something_wrong.map(x => x.id).join() === "W1SALE2", "the week has its own orders, sales, 5%, flags and funnel (Windsor days)", JSON.stringify({ s: snap.sales_cents, f: snap.funnel.checkout }));
  r = await weeklySend(env(MAIL), mon + 86400e3); ok(r.skipped === "already sent" && q("SELECT * FROM emails WHERE subject LIKE '%weekly digest%'").length === 1, "never twice for one week"); }

// 8. instant copies to Dijji: each order as it is placed, each red flag as it happens, once per event
{ const before = q("SELECT 1 FROM emails WHERE subject LIKE 'Dijji copy:%'").length;
  const o = one("SELECT * FROM orders WHERE id = 'W1CARD4'");
  ok(await orderPlacedNote(env(), o, 1) === true && await orderPlacedNote(env(), o, 1) === false, "the order copy is written once however often it is called");
  const copy = q("SELECT * FROM emails WHERE subject LIKE 'Dijji copy:%W1CARD4%'");
  ok(copy.length === 1 && copy[0].recipient === "hello@dijji.ca" && copy[0].order_id === null && /\$20\.00/.test(copy[0].html) && /card/.test(copy[0].html), "it carries the order, the items subtotal and how they pay, to Dijji", JSON.stringify(copy.map(c => c.subject)));
  ok(await moneyNote(env(), { id: "W1SALE2", key: "k1", by: "Nadia #3", owner: false, amount_cents: 2260, total_cents: 2260, how: "e-transfer ticked in" }) === false, "money in full from staff is no flag");
  ok(await moneyNote(env(), { id: "W1SALE2", key: "k2", by: "owner", owner: true, amount_cents: 2260, total_cents: 2260, how: "e-transfer ticked in" }) === true, "money ticked in by the owner is copied to Dijji");
  ok(await moneyNote(env(), { id: "W1SALE2", key: "k3", by: "Nadia #3", owner: false, amount_cents: 1000, total_cents: 2260, how: "e-transfer ticked in" }) === true, "money short of the total is copied to Dijji");
  ok(await moneyNote(env(), { id: "W1SALE2", key: "k3", by: "Nadia #3", owner: false, amount_cents: 1000, total_cents: 2260, how: "e-transfer ticked in" }) === false, "the same tap again is not copied twice");
  ok(await dijjiNote(env({ DIJJI_EMAIL: "" }), "placed:W1NOPE9", null, "x") === false, "no DIJJI_EMAIL: no copy");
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

console.log(`${n - f}/${n} ledger checks passed`);
if (f) process.exit(1);
