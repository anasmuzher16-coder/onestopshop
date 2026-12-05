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
import { queueAlert, flushAlerts, MAX_TRIES, OPT_OUT, optOut } from "../src/alerts.js";
import { smsHref } from "../src/shopapp.js";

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
}; };
sqlite.exec("PRAGMA foreign_keys = ON");   // as D1 enforces them: an email row must point at a real order
sqlite.prepare("INSERT INTO orders (id, method, email, name, phone, subtotal_cents, total_cents, ship_service) VALUES ('W1AAAAA', 'ship', 'ahmed@shop.test', 'Ahmed K', '519-555-0199', 4800, 5420, 'Local delivery')").run();
const DB = { prepare: sql => stmt(sql), batch: async list => { const out = []; for (const s of list) out.push(await s.all()); return out; } };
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

console.log(f ? `FAILED ${f} of ${n}` : `PASS ${n}/${n}`); process.exit(f ? 1 : 0);
