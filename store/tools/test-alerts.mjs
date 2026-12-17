// The alert outbox (src/alerts.js, roadmap 1.3; adversary.md risk 1) against a real SQLite database built from the store's own
// migrations, with every provider call caught here: nothing leaves this machine. Node only, no store or browser needed.
//   node --experimental-sqlite --no-warnings store/tools/test-alerts.mjs      (npm run test:alerts)
// Proves: rows a Worker cannot send stay 'waiting' (never 'dry_run'); Pushover gets the owner's new order as an emergency push;
// a failed push is tried again with a cap, then falls back to the shop email; a dead Worker's claim is taken over; two flushes
// never send one row twice; SMS stays behind SMS_PROVIDER; customer texts carry the CASL opt-out; the sms: links.
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { queueAlert, flushAlerts, MAX_TRIES, OPT_OUT, optOut, testPush } from "../src/alerts.js";
import { smsHref } from "../src/shopapp.js";
import { newPickupAlert, cancelAlert, bulkCancelAlert, pickupNudges, lowStockWatch, countReminder, countSections, sectionFor, teamSweep, LOW_KEY } from "../src/team.js";
import { expirePickups } from "../src/pay.js";

let n = 0, f = 0; const ok = (c, msg, extra = "") => { n++; if (!c) { f++; console.log("FAIL", msg, extra); } };

// ---- a D1-shaped wrapper around node:sqlite (prepare/bind/all/run/first, batch) ----
const sqlite = new DatabaseSync(":memory:");
const MIG = fileURLToPath(new URL("../migrations/", import.meta.url));
for (const m of readdirSync(MIG).filter(x => x.endsWith(".sql")).sort()) sqlite.exec(readFileSync(join(MIG, m), "utf8"));
// D1 takes numbered ?1..?N with any of them unused (queueAlert skips ?7 unless it waits for a set time); node:sqlite does not, so
// numbered placeholders become named ones and only the numbers the statement uses are passed.
const shape = (sql, params) => /\?\d/.test(sql) ? [sql.replace(/\?(\d+)/g, "$p$1"), [Object.fromEntries([...new Set(sql.match(/\?\d+/g))].map(k => ["p" + k.slice(1), params[+k.slice(1) - 1] ?? null]))]] : [sql, params];
const stmt = (sql0, params0 = []) => { const [sql, params] = shape(sql0, params0); return {
  bind: (...p) => stmt(sql0, p),
  async all() { const s = sqlite.prepare(sql); if (/^\s*(SELECT|WITH)/i.test(sql) || /RETURNING/i.test(sql)) return { results: s.all(...params), meta: { changes: 0 } }; const r = s.run(...params); return { results: [], meta: { changes: Number(r.changes) } }; },
  async run() { const r = sqlite.prepare(sql).run(...params); return { results: [], meta: { changes: Number(r.changes) } }; },
  async first(col) { const row = sqlite.prepare(sql).get(...params); return row === undefined ? null : col ? row[col] ?? null : row; },
  sync() { const s = sqlite.prepare(sql); if (/^\s*(SELECT|WITH)/i.test(sql) || /RETURNING/i.test(sql)) return { results: s.all(...params), meta: { changes: 0 } }; const r = s.run(...params); return { results: [], meta: { changes: Number(r.changes) } }; },
}; };
sqlite.exec("PRAGMA foreign_keys = ON");   // as D1 enforces them: an email row must point at a real order
sqlite.prepare("INSERT INTO orders (id, method, email, name, phone, subtotal_cents, total_cents, ship_service) VALUES ('W1AAAAA', 'ship', 'ahmed@shop.test', 'Ahmed K', '519-555-0199', 4800, 5420, 'Local delivery')").run();
// a batch is one transaction with nothing else running in between, as D1 runs it (so changes() in a batch sees only its own statements)
const DB = { prepare: sql => stmt(sql), batch: async list => { sqlite.exec("BEGIN"); try { const out = list.map(s => s.sync()); sqlite.exec("COMMIT"); return out; } catch (e) { sqlite.exec("ROLLBACK"); throw e; } } };
const row = id => sqlite.prepare("SELECT * FROM alerts WHERE id = ?").get(id);
const all = () => sqlite.prepare("SELECT * FROM alerts ORDER BY id").all();
const past = (id, min = 1) => sqlite.prepare(`UPDATE alerts SET send_after = strftime('%Y-%m-%dT%H:%M:%SZ','now','-${min} minutes') WHERE id = ?`).run(id);
const reset = () => { sqlite.exec("DELETE FROM alerts; DELETE FROM emails;"); calls.length = 0; };

// ---- every fetch is caught: Pushover, Twilio and the mail service answer what the test says ----
const calls = []; let answer = () => new Response(JSON.stringify({ status: 1 }), { status: 200 });
globalThis.fetch = async (url, init = {}) => { calls.push({ url: String(url), body: init.body ? String(init.body) : "" }); return answer(String(url)); };
const pushes = () => calls.filter(c => c.url.startsWith("https://api.pushover.net/"));
const PUSH = { PUSHOVER_TOKEN: "tok_test", PUSHOVER_USER: "usr_test" }, MAIL = { RESEND_API_KEY: "re_test", EMAIL_FROM: "One Stop Shop <orders@shop.test>", OWNER_EMAIL: "counter@shop.test" };
const TWILIO = { TWILIO_ACCOUNT_SID: "AC_test", TWILIO_AUTH_TOKEN: "t", TWILIO_FROM: "+15195550100", ALERTS_LIVE: "1" };
const env = extra => ({ DB, SITE_NAME: "One Stop Shop", ...extra });
const queue = async o => { await queueAlert(DB, o).run(); return sqlite.prepare("SELECT MAX(id) AS id FROM alerts").get().id; };
const order = async () => ({
  owner: await queue({ audience: "owner", recipient: "519-555-0144", kind: "new_order", order_id: "W1AAAAA", body: "New order: Ahmed, Windsor N9A, $54.20, cash at the door. https://theonestopshop.ca/admin/o/W1AAAAA" }),
  customer: await queue({ audience: "customer", recipient: "519-555-0199", kind: "order_placed", order_id: "W1AAAAA", body: "One Stop Shop: order W1AAAAA is in. We check the shelf, then text you to confirm. Nothing is paid yet." }),
  shop: await queue({ audience: "shop", recipient: "shop device", kind: "look", order_id: "W1AAAAA", body: "Look for order W1AAAAA" }),
});

// 1. no keys at all: nothing is sent, nothing is filed as a dry run; the shop's own row is closed as shown in the app
{ reset(); const id = await order(); await flushAlerts(env({}));
  ok(row(id.owner).status === "waiting" && row(id.customer).status === "waiting", "without keys the owner and customer rows stay waiting", JSON.stringify(all().map(a => a.status)));
  ok(!all().some(a => a.status === "dry_run"), "no row is ever filed as dry_run");
  ok(row(id.shop).status === "sent" && /shop's screen/.test(row(id.shop).detail), "the shop-screen row is closed as shown in the app", JSON.stringify(row(id.shop)));
  ok(calls.length === 0, "no provider was called without keys", JSON.stringify(calls));
  // a keyless Worker (the preview) running again changes nothing: the rows wait for a Worker that has the keys
  await flushAlerts(env({})); ok(row(id.owner).status === "waiting" && row(id.owner).detail === null, "a second keyless run leaves the owner row untouched"); }

// 2. Pushover keys: the new order goes as an emergency push that repeats until opened; the customer row still waits for a person
{ reset(); const id = await order(); const r = await flushAlerts(env(PUSH));
  const p = pushes(), body = new URLSearchParams(p[0] ? p[0].body : "");
  ok(p.length === 1 && row(id.owner).status === "sent" && /try 1: sent by Pushover/.test(row(id.owner).detail), "the owner's new order goes by Pushover, once", JSON.stringify({ r, owner: row(id.owner), calls: calls.length }));
  ok(body.get("priority") === "2" && body.get("retry") === "60" && body.get("expire") === "3600", "a new order is an emergency push (priority 2, retry 60 s, expire 1 h)", p[0] && p[0].body);
  ok(body.get("token") === "tok_test" && body.get("user") === "usr_test", "the push uses PUSHOVER_TOKEN and PUSHOVER_USER from env");
  ok(body.get("url") === "https://theonestopshop.ca/admin/o/W1AAAAA" && !/https?:/.test(body.get("message")), "the order link rides as the push's link, not in the words", p[0] && p[0].body);
  ok(row(id.customer).status === "waiting", "the customer's text still waits for the shop phone (no SMS service)"); }

// 3. a failing push is tried again, MAX_TRIES times, then falls back to the shop email by the order emails' path
{ reset(); const id = (await order()).owner; sqlite.prepare("INSERT INTO settings (key, value) VALUES ('shop_email', 'shop@shop.test') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  answer = url => url.startsWith("https://api.pushover.net/") ? new Response(JSON.stringify({ status: 0, errors: ["busy"] }), { status: 500 }) : new Response(JSON.stringify({ id: "em_1" }), { status: 200 });
  await flushAlerts(env({ ...PUSH, ...MAIL }));
  const r1 = row(id); ok(r1.status === "waiting" && /^try 1: Pushover answered 500/.test(r1.detail) && Date.parse(r1.send_after) > Date.now(), "a failed push waits and is tried again later", JSON.stringify(r1));
  await flushAlerts(env({ ...PUSH, ...MAIL })); ok(pushes().length === 1, "the retry is not tried before its time");
  for (let t = 2; t <= MAX_TRIES; t++) { past(id, 20); await flushAlerts(env({ ...PUSH, ...MAIL })); }
  const r4 = row(id), mails = sqlite.prepare("SELECT * FROM emails").all();
  ok(pushes().length === MAX_TRIES, `the push is tried exactly ${MAX_TRIES} times`, String(pushes().length));
  ok(r4.status === "failed" && new RegExp(`^gave up after ${MAX_TRIES} tries: Pushover answered 500.*emailed the shop at shop@shop.test`).test(r4.detail), "after the cap the row says it gave up and emailed the shop", JSON.stringify(r4));
  ok(mails.length === 1 && mails[0].recipient === "shop@shop.test" && mails[0].kind === "new_order" && /New order: Ahmed/.test(mails[0].body) && /theonestopshop\.ca\/admin\/o\/W1AAAAA/.test(mails[0].body), "the fallback email reaches the shop inbox with the order and its link", JSON.stringify(mails.map(m => [m.recipient, m.kind, m.status])));
  ok(calls.some(c => /\/emails$/.test(c.url) && /shop@shop.test/.test(c.body)), "the fallback went to the mail service");
  past(id, 30); const before = calls.length; await flushAlerts(env({ ...PUSH, ...MAIL })); ok(calls.length === before, "a row that gave up is never tried again"); }

// 4. Pushover refusing the keys (4xx) is final at once: no pointless retries, straight to the email
{ reset(); const id = (await order()).owner; answer = url => url.startsWith("https://api.pushover.net/") ? new Response(JSON.stringify({ status: 0, errors: ["application token is invalid"] }), { status: 400 }) : new Response("{}", { status: 200 });
  await flushAlerts(env({ ...PUSH, ...MAIL }));
  ok(row(id).status === "failed" && /^gave up after 1 try: Pushover answered 400: application token is invalid; emailed the shop/.test(row(id).detail), "bad keys give up after one try and email the shop", row(id).detail); }

// 5. no push keys but mail on: the owner row waits 15 minutes for a Worker with push keys, then goes by email
{ reset(); answer = () => new Response("{}", { status: 200 }); const id = (await order()).owner;
  await flushAlerts(env(MAIL)); ok(row(id).status === "waiting", "with mail only, a fresh owner row still waits for a push Worker");
  past(id, 16); await flushAlerts(env(MAIL));
  ok(row(id).status === "sent" && /^emailed the shop at shop@shop.test/.test(row(id).detail), "after 15 minutes it goes to the shop by email", JSON.stringify(row(id)));
  ok(pushes().length === 0, "no push was tried without keys"); }

// 6. two Workers flushing at the same moment send a row once
{ reset(); const id = (await order()).owner; await Promise.all([flushAlerts(env(PUSH)), flushAlerts(env(PUSH)), flushAlerts(env(PUSH))]);
  ok(pushes().length === 1 && row(id).status === "sent", "three flushes at once send the push once", String(pushes().length)); }

// 7. a Worker that stopped mid-send: its lease runs out and the next run takes it as the next try
{ reset(); const id = (await order()).owner;
  sqlite.prepare("UPDATE alerts SET status = 'failed', detail = 'try 1: sending', send_after = strftime('%Y-%m-%dT%H:%M:%SZ','now','+5 minutes') WHERE id = ?").run(id);
  await flushAlerts(env(PUSH)); ok(pushes().length === 0, "a claim still inside its lease is left alone");
  past(id, 1); await flushAlerts(env(PUSH));
  ok(pushes().length === 1 && row(id).status === "sent" && /^try 2: sent/.test(row(id).detail), "an expired claim is taken over as try 2", JSON.stringify(row(id))); }

// 8. SMS by a provider only behind SMS_PROVIDER=twilio
{ reset(); const id = await order(); await flushAlerts(env(TWILIO));
  ok(!calls.some(c => c.url.includes("twilio.com")) && row(id.customer).status === "waiting", "Twilio keys alone send nothing: SMS stays behind SMS_PROVIDER", JSON.stringify(calls.map(c => c.url)));
  await flushAlerts(env({ ...TWILIO, SMS_PROVIDER: "twilio" }));
  ok(calls.filter(c => c.url.includes("twilio.com")).length === 2 && row(id.customer).status === "sent", "with SMS_PROVIDER=twilio the customer and owner texts go by Twilio", JSON.stringify(calls.map(c => c.url))); }

// 9. CASL: every customer text says how to stop them; owner and shop rows do not; a long text keeps the line
{ reset(); const id = await order();
  ok(row(id.customer).body.endsWith(" " + OPT_OUT), "the customer text ends with the opt-out line", row(id.customer).body);
  ok(!/Reply STOP/.test(row(id.owner).body) && !/Reply STOP/.test(row(id.shop).body), "owner and shop rows carry no opt-out line");
  const long = optOut("x".repeat(900)); ok(long.length <= 640 && long.endsWith(OPT_OUT), "a long text is cut before the opt-out line, never through it", String(long.length));
  ok(optOut("Hi. Reply STOP to opt out.") === "Hi. Reply STOP to opt out.", "the line is never added twice"); }

// 10. the "Text them" link: opens Messages to the customer with the words filled in
{ ok(smsHref("519-555-0144", "Hi & bye. Reply STOP to opt out.") === "sms:+15195550144?&body=Hi%20%26%20bye.%20Reply%20STOP%20to%20opt%20out.", "a local number gets +1 and the words are encoded", smsHref("519-555-0144", "Hi & bye. Reply STOP to opt out."));
  ok(smsHref("+1 (519) 555-0144", "x") === "sms:+15195550144?&body=x" && smsHref("15195550144", "x") === "sms:+15195550144?&body=x", "formatted and 11-digit numbers come out the same");
  ok(smsHref("", "x") === null && smsHref("call me", "x") === null && smsHref("555-0144", "x") === null, "no link for a missing or short number"); }

// 11. breaker 2026-12-04: old alerts never flood the phone when the keys arrive; the cap holds for claims that never report back;
// a row with nowhere to go waits an hour instead of filling every run
{ reset(); answer = () => new Response(JSON.stringify({ status: 1 }), { status: 200 });
  const old = (await order()).owner; sqlite.prepare("UPDATE alerts SET at = strftime('%Y-%m-%dT%H:%M:%SZ','now','-25 hours') WHERE id = ?").run(old); await flushAlerts(env(PUSH));
  ok(pushes().length === 0 && row(old).status === "failed" && /too old to ring the phone/.test(row(old).detail), "an owner alert written 25 hours ago is closed, never pushed (even though it is due now)", JSON.stringify(row(old)));
  reset(); const quiet = (await order()).owner; sqlite.prepare("UPDATE alerts SET at = strftime('%Y-%m-%dT%H:%M:%SZ','now','-14 hours') WHERE id = ?").run(quiet); await flushAlerts(env(PUSH));
  ok(pushes().length === 1 && row(quiet).status === "sent", "a 7 pm order held for quiet hours (14 hours) still rings at 9 am", JSON.stringify(row(quiet)));
  reset(); const twice = (await order()).owner; sqlite.prepare("INSERT INTO settings (key, value) VALUES ('shop_email', 'shop@shop.test') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  sqlite.prepare(`UPDATE alerts SET status = 'failed', detail = 'try ${MAX_TRIES}: sending', send_after = strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 minutes') WHERE id = ?`).run(twice);
  await Promise.all([flushAlerts(env({ ...PUSH, ...MAIL })), flushAlerts(env({ ...PUSH, ...MAIL }))]);
  ok(sqlite.prepare("SELECT COUNT(*) AS n FROM emails").get().n === 1 && /emailed the shop/.test(row(twice).detail), "two runs at a dead claim past the cap write one fallback email", JSON.stringify([row(twice), sqlite.prepare("SELECT COUNT(*) AS n FROM emails").get()]));
  reset(); const dead = (await order()).owner;
  sqlite.prepare(`UPDATE alerts SET status = 'failed', detail = 'try ${MAX_TRIES}: sending', send_after = strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 minutes') WHERE id = ?`).run(dead);
  await flushAlerts(env(PUSH));
  ok(pushes().length === 0 && row(dead).status === "failed" && /^gave up after 4 tries that never reported back/.test(row(dead).detail), "a claim past the cap gives up without another push", JSON.stringify(row(dead)));
  reset(); sqlite.prepare("DELETE FROM settings WHERE key = 'shop_email'").run(); const lost = (await order()).owner; past(lost, 16);
  await flushAlerts(env({ RESEND_API_KEY: "re_test", EMAIL_FROM: "x <o@shop.test>" }));
  const lr = row(lost); ok(lr.status === "waiting" && lr.detail === "no shop email to send to" && Date.parse(lr.send_after.replace(/Z?$/, "Z")) > Date.now() + 50 * 60e3, "with no shop email the row waits an hour, not every run", JSON.stringify(lr));
  const r2 = await flushAlerts(env({ RESEND_API_KEY: "re_test", EMAIL_FROM: "x <o@shop.test>" })); ok(r2.due === 0, "the next run does not pick it up again", JSON.stringify(r2)); }

// 12. owner 2026-12-13: the push names its store (one Pushover account per store); a second store's own keys are used when set
{ reset(); answer = () => new Response(JSON.stringify({ status: 1 }), { status: 200 }); await order(); await flushAlerts(env(PUSH));
  let b = new URLSearchParams(pushes()[0] ? pushes()[0].body : "");
  ok(b.get("title") === "One Stop Shop Wyandotte", "the push title names the store: One Stop Shop Wyandotte (default store_location)", b.get("title"));
  sqlite.prepare("INSERT INTO settings (key, value) VALUES ('store_location', 'Lauzon')").run();
  reset(); await order(); await flushAlerts(env({ ...PUSH, PUSHOVER_TOKEN_LAUZON: "tok_lz", PUSHOVER_USER_LAUZON: "usr_lz" }));
  b = new URLSearchParams(pushes()[0] ? pushes()[0].body : "");
  ok(b.get("title") === "One Stop Shop Lauzon" && b.get("token") === "tok_lz" && b.get("user") === "usr_lz", "store_location Lauzon with its own keys: its title and its own Pushover account", pushes()[0] && pushes()[0].body);
  reset(); await order(); await flushAlerts(env(PUSH)); b = new URLSearchParams(pushes()[0] ? pushes()[0].body : "");
  ok(b.get("title") === "One Stop Shop Lauzon" && b.get("user") === "usr_test", "a location without its own keys uses the shared pair", pushes()[0] && pushes()[0].body);
  sqlite.prepare("DELETE FROM settings WHERE key = 'store_location'").run(); }

// ---- team pushes (src/team.js): fixtures. Times are pinned: DAY is 9:05 am in Toronto on a Monday (EST, UTC-5) ----
const DAY = new Date("2026-12-14T14:05:00Z"), ORIGIN = "https://theonestopshop.ca", TEAM = { ...PUSH, SITE_ORIGIN: ORIGIN };
const H = 3600e3, D = 864e5, isoAt = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
sqlite.exec("INSERT OR IGNORE INTO boxes (id, label, l_cm, w_cm, h_cm, tare_g) VALUES ('S', 'Small', 20, 15, 10, 100)");
for (const [id, name, sort] of [["t-coal", "Charcoal", 1], ["t-bowl", "Bowls", 2], ["t-hose", "Hoses", 3], ["t-empty", "Empty shelf", 4]]) sqlite.prepare("INSERT OR IGNORE INTO categories (id, name, sort) VALUES (?, ?, ?)").run(id, name, sort);
const product = (sku, name, cat, stock, warn, active = 1) => sqlite.prepare("INSERT OR REPLACE INTO products (sku, name, category_id, price_cents, weight_g, box_id, stock, low_stock_at, active, photo_ok) VALUES (?, ?, ?, 1000, 100, 'S', ?, ?, ?, 1)").run(sku, name, cat, stock, warn, active);
// a stock move the way the routes write one: the count changes and a move row says so
const move = (sku, to, reason = "sale") => { const p = sqlite.prepare("SELECT stock FROM products WHERE sku = ?").get(sku); sqlite.prepare("UPDATE products SET stock = ? WHERE sku = ?").run(to, sku); if (to !== p.stock) sqlite.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor) VALUES (?, ?, ?, 'floor', 'test')").run(sku, to - p.stock, reason); };
const owner = kind => all().filter(a => a.audience === "owner" && a.kind === kind);
const pushOf = i => new URLSearchParams(pushes()[i] ? pushes()[i].body : "");
const pickupOrder = (id, extra = {}) => { const o = { status: "pending", pay_status: "pay_at_pickup", pay_method: "at_pickup", method: "pickup", ship_service: null, paid_cents: 0, pay_expires_at: isoAt(DAY.getTime() + 72 * H), ready_at: null, name: "Sara Haddad", phone: "519-555-0123", total_cents: 4520, ...extra };
  sqlite.prepare("INSERT OR REPLACE INTO orders (id, method, email, name, phone, subtotal_cents, total_cents, status, pay_status, pay_method, ship_service, paid_cents, pay_expires_at, ready_at) VALUES (?, ?, 's@shop.test', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(id, o.method, o.name, o.phone, o.total_cents, o.total_cents, o.status, o.pay_status, o.pay_method, o.ship_service, o.paid_cents, o.pay_expires_at, o.ready_at); };

// 13. a new pickup request: one normal-priority push with who, how many items, the total and the order's link; written once
{ reset(); pickupOrder("W2PICK1");
  ok(await newPickupAlert(env(TEAM), { id: "W2PICK1", name: "Sara Haddad", total_cents: 4520, units: 3 }, "", DAY) === true, "a pickup request writes an owner push");
  ok(await newPickupAlert(env(TEAM), { id: "W2PICK1", name: "Sara Haddad", total_cents: 4520, units: 3 }, "", DAY) === false && owner("new_pickup").length === 1, "the same request twice writes one push (op new:<id>)", JSON.stringify(owner("new_pickup")));
  await flushAlerts(env(TEAM)); const b = pushOf(0);
  ok(pushes().length === 1 && b.get("priority") === "0" && !b.get("retry"), "a pickup request is a normal push, never an emergency", pushes()[0] && pushes()[0].body);
  ok(b.get("message") === "New pickup order: 3 items, $45.20. Set it aside and mark it ready." && b.get("url") === ORIGIN + "/admin/o/W2PICK1" && b.get("url_title") === "Open the order", "the push says who, 3 items, $45.20, and links to /admin/o/<id>", pushes()[0] && pushes()[0].body);
  reset(); const night = new Date("2026-12-14T04:30:00Z");   // 11:30 pm in Toronto
  await newPickupAlert(env(TEAM), { id: "W2PICK1", name: "Sara", total_cents: 100, units: 1 }, "", night);
  ok(owner("new_pickup")[0] && owner("new_pickup")[0].send_after === "2026-12-14T14:00:00Z", "a request placed at 11:30 pm waits for 9 am (quiet hours)", JSON.stringify(owner("new_pickup")));
  reset(); sqlite.prepare("INSERT INTO settings (key, value) VALUES ('alerts_on', '0') ON CONFLICT(key) DO UPDATE SET value = '0'").run();
  ok(await newPickupAlert(env(TEAM), { id: "W2PICK1", name: "Sara", total_cents: 100, units: 1 }, "", DAY) === false && owner("new_pickup").length === 0, "alerts_on 0 writes no team push");
  sqlite.prepare("UPDATE settings SET value = '1' WHERE key = 'alerts_on'").run(); }

// 14. cancelled: by staff (who and why), by the expiry sweep (not confirmed in time; ready and never collected); once per order
{ reset(); pickupOrder("W2CAN01");
  await cancelAlert(env(TEAM), { id: "W2CAN01", by: "Anjel #3", reason: "other", note: "Customer called, wrong flavour" }, "", DAY);
  ok(await cancelAlert(env(TEAM), { id: "W2CAN01", by: "owner", reason: "no_show" }, "", DAY) === false && owner("cancelled_order").length === 1, "an order's cancel push is written once (op cancel:<id>)", JSON.stringify(owner("cancelled_order")));
  ok(owner("cancelled_order")[0].body === `Order W2CAN01 cancelled. Nothing to do. ${ORIGIN}/admin/o/W2CAN01`, "a staff cancel of a request that took no stock says there is nothing to do (breaker 2026-12-17)", owner("cancelled_order")[0].body);
  pickupOrder("W2CAN02"); await cancelAlert(env(TEAM), { id: "W2CAN02", by: "owner", reason: "no_show" }, "", DAY);
  ok(/^Order W2CAN02 cancelled\. Nothing to do\./.test(owner("cancelled_order")[1].body), "a no-show cancel by the owner says so", owner("cancelled_order")[1].body);
  await bulkCancelAlert(env(TEAM), { ids: ["W2CAN03", "W2CAN04"], by: "Anjel #3", note: "Cleared as junk", op: "op-bulk-1" }, "", DAY);
  await bulkCancelAlert(env(TEAM), { ids: ["W2CAN03", "W2CAN04"], by: "Anjel #3", note: "Cleared as junk", op: "op-bulk-1" }, "", DAY);
  ok(owner("cancelled_order").filter(a => /^2 junk pickup requests cleared: W2CAN03, W2CAN04\. Nothing to do\./.test(a.body)).length === 1, "clearing junk in one tap is one push, once", JSON.stringify(owner("cancelled_order").map(a => a.body)));
  // the sweep itself (src/pay.js expirePickups): a request past its 72 hours, and a ready order past its 14 days
  reset(); pickupOrder("W2EXP01", { pay_expires_at: isoAt(Date.now() - H) });
  pickupOrder("W2EXP02", { status: "ready", ready_at: isoAt(Date.now() - 15 * D), pay_expires_at: isoAt(Date.now() - 12 * D) });
  pickupOrder("W2EXP03", { pay_expires_at: isoAt(Date.now() + H) });
  // the earlier blocks' orders expire 72 hours after the fixed DAY; once the real clock passes that (from 2026-12-17) they would lapse too, so keep them open here
  sqlite.prepare("UPDATE orders SET pay_expires_at = ? WHERE id NOT LIKE 'W2EXP%'").run(isoAt(Date.now() + 30 * D));
  const released = await expirePickups(env(TEAM), DAY); await expirePickups(env(TEAM), DAY);   // review 7: the real clock after 19:00 is quiet hours, so the pushes would wait
  const cans = owner("cancelled_order"), b1 = (cans.find(a => a.order_id === "W2EXP01") || {}).body || "", b2 = (cans.find(a => a.order_id === "W2EXP02") || {}).body || "";
  ok(released === 2 && cans.length === 2, "the sweep cancels the 2 lapsed orders and writes one push each, even run twice", JSON.stringify({ released, cans: cans.map(a => a.order_id) }));
  ok(/^Order W2EXP01 cancelled: nobody confirmed it in time\. If you set it aside, put it back on the shelf\./.test(b1), "a request nobody confirmed says so", b1);
  ok(/^Order W2EXP02 cancelled: nobody picked it up\. Put its items back on the shelf\./.test(b2), "a ready order nobody picked up says so", b2);
  await flushAlerts(env(TEAM)); ok(pushes().length === 2 && [0, 1].every(i => pushOf(i).get("priority") === "0"), "cancel pushes are normal priority", String(pushes().length)); }

// 15. not picked up yet: 3 days after ready, and 2 days before the 14-day hold ends; once each
{ reset(); const t = DAY.getTime(), S = { alerts_on: "1", text_cutoff_hour: "19", owner_phone: "" };
  // the first run after deploy: an order already past its 3 days then is not reminded (no burst of old orders), a later one is
  sqlite.prepare("DELETE FROM settings WHERE key = 'team_nudge_since'").run(); pickupOrder("W2OLD01", { status: "ready", ready_at: isoAt(t - 5 * D) });
  ok(await pickupNudges(env(TEAM), S, DAY) === 0 && owner("not_collected").length === 0, "the first run after deploy rings nothing for orders already overdue", JSON.stringify(owner("not_collected")));
  sqlite.prepare("DELETE FROM orders WHERE id = 'W2OLD01'").run();
  sqlite.prepare("UPDATE settings SET value = ? WHERE key = 'team_nudge_since'").run(isoAt(t - 30 * D));   // as if the feature had run for a month
  pickupOrder("W2RDY01", { status: "ready", ready_at: isoAt(t - 3 * D - H) });                       // 3 days ready: the first reminder
  pickupOrder("W2RDY02", { status: "ready", ready_at: isoAt(t - 2 * D) });                           // 2 days: nothing yet
  pickupOrder("W2RDY03", { status: "ready", ready_at: isoAt(t - 12 * D - H) });                      // first seen in its last 2 days: the hold warning only
  pickupOrder("W2RDY04", { status: "ready", ready_at: isoAt(t - 12 * D - H), pay_status: "paid", paid_cents: 4520, pay_expires_at: null });   // paid: never let go, so a reminder, no hold warning
  pickupOrder("W2RDY05", { status: "ready", ready_at: isoAt(t - 5 * D), ship_service: "Local delivery", pay_expires_at: null });            // delivery: not a pickup
  ok(await pickupNudges(env(TEAM), S, DAY) === 3, "three orders are due a reminder now");
  ok(await pickupNudges(env(TEAM), S, new Date(t + 10 * 60e3)) === 0, "the next run writes nothing again (deduped)", JSON.stringify(owner("not_collected").map(a => a.op)));
  const nc = id => owner("not_collected").filter(a => a.order_id === id);
  ok(nc("W2RDY01").length === 1 && /^Order W2RDY01 still not picked up\. Call Sara at 519-555-0123\./.test(nc("W2RDY01")[0].body), "3 days after ready: one reminder with who, their number and the total", JSON.stringify(nc("W2RDY01")));
  ok(nc("W2RDY02").length === 0 && nc("W2RDY05").length === 0, "nothing for an order ready 2 days, nor for a delivery order");
  ok(nc("W2RDY03").length === 1 && /^Order W2RDY03: last day to pick it up is Tuesday, Dec\.? 15\. Call /.test(nc("W2RDY03")[0].body) && /^hold2:/.test(nc("W2RDY03")[0].op), "first seen in the last 2 days: only the hold warning, naming the day it is let go", JSON.stringify(nc("W2RDY03")));
  ok(nc("W2RDY04").length === 1 && /^ready3:/.test(nc("W2RDY04")[0].op), "a paid ready order gets the reminder but never a hold warning", JSON.stringify(nc("W2RDY04")));
  const later = new Date(t + 9 * D);   // W2RDY01 now 12 days ready: the hold warning, once
  await pickupNudges(env(TEAM), S, later); await pickupNudges(env(TEAM), S, later);
  ok(nc("W2RDY01").length === 2 && /^hold2:/.test(nc("W2RDY01")[1].op), "12 days after ready the same order gets its hold warning, once", JSON.stringify(nc("W2RDY01").map(a => a.op)));
  const night = new Date(t + 9 * D + 12 * H); pickupOrder("W2RDY06", { status: "ready", ready_at: isoAt(night.getTime() - 3 * D - H) });
  await pickupNudges(env(TEAM), S, night); ok(nc("W2RDY06")[0] && /T14:00:00Z$/.test(nc("W2RDY06")[0].send_after), "a reminder found at 9 pm waits for 9 am", JSON.stringify(nc("W2RDY06")));
  sqlite.prepare("UPDATE orders SET ready_at = ? WHERE id = 'W2RDY01'").run(isoAt(t + 9 * D - 3 * D - H));   // taken back and made ready again: reminded again
  await pickupNudges(env(TEAM), S, later); ok(nc("W2RDY01").length === 3, "made ready again, the order is reminded again", JSON.stringify(nc("W2RDY01").map(a => a.op))); }

// 16. out of stock only (owner 2026-12-17: "only be notified when stock is out ... told to add as many as they can"):
// one push per item running out, items out together in one push; low counts never push
{ reset(); sqlite.prepare(`DELETE FROM settings WHERE key = '${LOW_KEY}'`).run();
  product("OSS-90001", "Mint shisha 250g", "t-coal", 5, 2); product("OSS-90002", "Coconut coals 1kg", "t-coal", 3, 2); product("OSS-90003", "Clay bowl", "t-bowl", 0, 1);
  product("OSS-90004", "Silicone hose", "t-hose", 4, 1); product("OSS-90005", "Old hose (off)", "t-hose", 0, 1, 0);
  const watch = () => lowStockWatch(env(TEAM), "", DAY);
  ok(await watch() === 0 && owner("low_stock").length === 0, "the first run only notes what is already out (the clay bowl at 0): no flood on the day it ships");
  move("OSS-90001", 2); ok(await watch() === 0 && owner("low_stock").length === 0, "a sale down to the old warn level (5 -> 2, warn 2) pushes nothing: low is not a push any more");
  move("OSS-90001", 1); ok(await watch() === 0 && owner("low_stock").length === 0, "still not out: nothing");
  move("OSS-90001", 0); ok(await watch() === 1, "reaching 0 is the push");
  ok(owner("low_stock").length === 1 && owner("low_stock")[0].body === `Out of stock: Mint shisha 250g. Add as many as you can: Stock, then Receive. ${ORIGIN}/admin`, "the push names it, says what to do, and links to the back office (no counts to read)", JSON.stringify(owner("low_stock")));
  ok(await watch() === 0 && owner("low_stock").length === 1, "running again writes nothing (one push per item running out)");
  move("OSS-90002", 0); move("OSS-90004", 0); await watch();
  ok(owner("low_stock").length === 2 && owner("low_stock")[1].body.startsWith("Out of stock: Coconut coals 1kg; Silicone hose. Add as many as you can: Stock, then Receive."), "two items out in one go: one push naming both", JSON.stringify(owner("low_stock").map(a => a.body)));
  move("OSS-90001", 4, "received"); await watch(); ok(owner("low_stock").length === 2, "a restock pushes nothing");
  move("OSS-90001", 0); await watch(); ok(owner("low_stock").length === 3 && /^Out of stock: Mint shisha 250g\./.test(owner("low_stock")[2].body), "restocked and out again: a new push", JSON.stringify(owner("low_stock").map(a => a.body)));
  move("OSS-90001", 3, "received"); await watch(); move("OSS-90001", 0, "count"); await watch(); ok(owner("low_stock").length === 3, "a count or Gone to 0 is staff reporting it missing: no push (breaker 2026-12-17)");
  move("OSS-90001", 3, "received"); await watch(); sqlite.prepare("UPDATE products SET photo_ok = 0 WHERE sku = 'OSS-90001'").run(); move("OSS-90001", 0); await watch(); ok(owner("low_stock").length === 3, "an item hidden on the site (no approved photo) pushes nothing");
  sqlite.prepare("UPDATE products SET photo_ok = 1 WHERE sku = 'OSS-90001'").run();
  sqlite.prepare("UPDATE products SET active = 1 WHERE sku = 'OSS-90005'").run(); await watch(); ok(owner("low_stock").length === 3, "an item switched on while at 0 is noted, not pushed");
  move("OSS-90004", 5, "received"); await watch(); move("OSS-90004", 0); await Promise.all([watch(), watch(), watch()]);
  ok(owner("low_stock").length === 4, "three looks at once after one item runs out push once", JSON.stringify(owner("low_stock").map(a => a.body)));
  for (let i = 0; i < 30; i++) product(`OSS-9${String(100 + i)}`, `Long named flavour number ${i} with a long name`, "t-bowl", 3, 1);
  await watch(); for (let i = 0; i < 30; i++) move(`OSS-9${String(100 + i)}`, 0); await watch(); const big = owner("low_stock").at(-1).body;
  ok(big.length <= 640 && /and \d+ more\. Add as many as you can: Stock, then Receive\. https:\/\/theonestopshop\.ca\/admin$/.test(big), "thirty items out at once: one push that fits, ends 'and N more' and keeps its instruction and link", big);
  reset(); move("OSS-90004", 5, "received"); await watch(); move("OSS-90004", 0); await watch(); await flushAlerts(env(TEAM));
  ok(pushes().length === 1 && pushOf(0).get("priority") === "0" && pushOf(0).get("url") === ORIGIN + "/admin" && pushOf(0).get("url_title") === "Open the back office", "a stock push is normal priority and opens the back office", pushes()[0] && pushes()[0].body); }

// 17. the morning count: one section a day from 9 am, once a day, every section in turn; count_reminders 0 stops it
{ reset(); const S = { alerts_on: "1", count_reminders: "1", owner_phone: "" };
  sqlite.prepare("UPDATE products SET active = 0 WHERE category_id NOT LIKE 't-%'").run();
  const secs = await countSections(DB);
  ok(secs.length === 3 && !secs.some(x => x.id === "t-empty"), "sections are the ones with items on sale (an empty one is skipped)", JSON.stringify(secs));
  ok(await countReminder(env(TEAM), S, new Date("2026-12-14T13:55:00Z")) === false, "nothing before 9 am (8:55)");
  ok(await countReminder(env(TEAM), S, DAY) === true, "at 9:05 one push is written");
  ok(await countReminder(env(TEAM), S, new Date("2026-12-14T15:15:00Z")) === false && owner("count_reminder").length === 1, "a later run the same morning writes nothing (op count:<date>)");
  const want = sectionFor(secs, "2026-12-14");
  ok(owner("count_reminder")[0].body === `Today's count: ${want.name}, ${want.n} ${want.n === 1 ? "item" : "items"}. Count that section in the back office (Count mode). ${ORIGIN}/admin`, "the push names one section, how many items, and links to /admin", owner("count_reminder")[0].body);
  const seen = new Set(); for (let d = 0; d < 3; d++) { const date = new Date(DAY.getTime() + d * D); await countReminder(env(TEAM), S, date); seen.add(owner("count_reminder").at(-1).body.split(",")[0]); }
  ok(owner("count_reminder").length === 3 && seen.size === 3, "three days in a row name three different sections: the whole shop comes round", JSON.stringify([...seen]));
  ok(await countReminder(env(TEAM), S, new Date("2026-12-17T18:00:00Z")) === false, "a first run after noon does not push in the afternoon");
  ok(await countReminder(env(TEAM), { ...S, count_reminders: "0" }, new Date("2026-12-18T14:05:00Z")) === false, "count_reminders 0: no morning count");
  // the cron's part runs all three and honours the setting from the database
  reset(); { const r0 = await teamSweep(env(TEAM), new Date("2026-12-19T14:05:00Z")); ok(r0.count === false && owner("count_reminder").length === 0, "owner 2026-12-17: the morning count is off unless switched on (no setting stored)", JSON.stringify(r0)); }
  reset(); sqlite.prepare("INSERT INTO settings (key, value) VALUES ('count_reminders', '0') ON CONFLICT(key) DO UPDATE SET value = '0'").run();
  let r = await teamSweep(env(TEAM), new Date("2026-12-19T14:05:00Z")); ok(r.count === false && owner("count_reminder").length === 0, "teamSweep skips the count when count_reminders is 0", JSON.stringify(r));
  sqlite.prepare("UPDATE settings SET value = '1' WHERE key = 'count_reminders'").run();
  r = await teamSweep(env(TEAM), new Date("2026-12-19T14:05:00Z")); ok(r.count === true && owner("count_reminder").length === 1, "teamSweep writes the count when it is on", JSON.stringify(r));
  await flushAlerts(env(TEAM)); const cp = pushes().map(c => new URLSearchParams(c.body)).find(q => /^Today's count/.test(q.get("message")));
  ok(cp && cp.get("priority") === "0" && cp.get("url_title") === "Open the back office", "the count push is normal priority and opens the back office", JSON.stringify(pushes().map(c => c.body))); }

// 18. the owner's "Send a test push": straight through Pushover, normal priority, one a minute, the answer in plain words
{ reset(); sqlite.prepare("DELETE FROM settings WHERE key = 'team_test_push_at'").run(); answer = () => new Response(JSON.stringify({ status: 1 }), { status: 200 });
  let r = await testPush(env({}), "owner");
  ok(!r.ok && r.message === "Pushover keys not set." && pushes().length === 0, "no keys: 'Pushover keys not set.', nothing sent", JSON.stringify(r));
  r = await testPush(env(PUSH), "owner"); const b = pushOf(0);
  ok(r.ok && r.message === "Sent. Check the phone." && pushes().length === 1, "with keys it is sent at once", JSON.stringify(r));
  ok(b.get("message") === "One Stop Shop Wyandotte: test, alerts are working" && b.get("title") === "One Stop Shop Wyandotte" && b.get("priority") === "0" && !b.get("retry"), "the test push says alerts are working, normal priority", pushes()[0] && pushes()[0].body);
  ok(all().length === 0, "the test push never goes through the outbox (not delayed, not retried)");
  r = await testPush(env(PUSH), "owner"); ok(!r.ok && r.code === "wait" && pushes().length === 1, "a second test inside a minute is refused, nothing sent", JSON.stringify(r));
  sqlite.prepare("UPDATE settings SET value = strftime('%Y-%m-%dT%H:%M:%SZ','now','-61 seconds') WHERE key = 'team_test_push_at'").run();
  answer = url => url.startsWith("https://api.pushover.net/") ? new Response(JSON.stringify({ status: 0, errors: ["user identifier is not a valid user, group, or subscribed user key"] }), { status: 400 }) : new Response("{}", { status: 200 });
  r = await testPush(env(PUSH), "owner");
  ok(!r.ok && r.code === "pushover" && r.message === "Pushover answered 400: user identifier is not a valid user, group, or subscribed user key", "a minute later it may go again; Pushover's own error is shown", JSON.stringify(r));
  answer = () => new Response(JSON.stringify({ status: 1 }), { status: 200 }); }

// 19. breaker 2026-12-13: a flood of junk requests rings at most HOURLY_CAP pickup pushes an hour; a cancel takes back a waiting pickup push
{ reset(); for (let i = 0; i < 20; i++) { pickupOrder(`W3FL${String(i).padStart(3, "0")}`); await newPickupAlert(env(TEAM), { id: `W3FL${String(i).padStart(3, "0")}`, name: "Junk", total_cents: 100, units: 1 }, "", DAY); }
  ok(owner("new_pickup").length === 12, "20 requests in an hour write 12 pickup pushes, no more", String(owner("new_pickup").length));
  reset(); pickupOrder("W3NIGHT"); await newPickupAlert(env(TEAM), { id: "W3NIGHT", name: "Late", total_cents: 100, units: 1 }, "", new Date("2026-12-14T04:30:00Z"));
  await cancelAlert(env(TEAM), { id: "W3NIGHT", by: "owner", reason: "customer" }, "", DAY);
  ok(owner("new_pickup")[0].status === "undone" && owner("cancelled_order").length === 1, "a pickup push still waiting for 9 am is taken back when the order is cancelled", JSON.stringify(all().map(a => [a.kind, a.status]))); }

console.log(f ? `FAILED ${f} of ${n}` : `PASS ${n}/${n}`); process.exit(f ? 1 : 0);
