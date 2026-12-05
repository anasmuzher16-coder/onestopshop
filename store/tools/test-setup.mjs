// The owner's one-time sign-up (src/setup.js), through the API. Needs the store (BASE) and its --persist-to folder (PERSIST), as
// tools/ci-suites.mjs runs it, with PIN_PEPPER set (the runner sets it for this suite; "+nopepper" runs without).
//   test-setup            the whole flow: wrong, ended and used links, the rate limit, every check on the answers, one write
//   test-setup+live       LIVE=1 (theonestopshop.ca): every setup address is a 404, even with a good token stored
//   test-setup+openall    the preview's open edit at "all": it can neither read nor change the owner's settings, people or PINs
//   test-setup+openitems  the same, with the item-only open edit (the deployed preview)
//   test-setup+nopepper   without PIN_PEPPER: the page refuses (his PIN must work on the live Worker later), nothing is written
// Changes local data.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

const B = (process.env.BASE || "http://127.0.0.1:4420").replace(/\/$/, ""), PERSIST = process.env.PERSIST;
const KEY = process.env.ADMIN_KEY || readFileSync(new URL("../.dev.vars", import.meta.url), "utf8").match(/ADMIN_KEY=(.+)/)[1].trim();
const LIVE = process.env.EXPECT_LIVE === "1", OPEN = process.env.EXPECT_OPEN || "", PEPPER = process.env.EXPECT_PEPPER !== "0";
let n = 0, f = 0; const ok = (c, msg, extra = "") => { n++; if (!c) { f++; console.log("FAIL", msg, extra); } };
if (!PERSIST) { console.log("FAIL set PERSIST to the store's --persist-to folder"); process.exit(1); }
const WIN = process.platform === "win32", STORE = fileURLToPath(new URL("..", import.meta.url));
const WRANGLER = process.env.WRANGLER_JS || join(execFileSync(WIN ? "npm.cmd" : "npm", ["root", "-g"], { encoding: "utf8", shell: WIN }).trim(), "wrangler", "bin", "wrangler.js");
const sql = cmd => { const out = execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", "--local", "--persist-to", PERSIST, "--json", "--command", cmd], { cwd: STORE, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); return JSON.parse(out.slice(out.indexOf("["))).flatMap(r => r.results); };
const mint = (days = 7) => { try { return JSON.parse(execFileSync(process.execPath, [join(STORE, "tools", "setup-token.mjs"), "--persist-to", PERSIST, "--base", B, "--days", String(days)], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim().split(/\r?\n/).pop()); } catch (e) { return { failed: true, err: String(e.stderr || e.message) }; } };
let ip = 1; const nextIp = () => `10.91.${ip++}.7`;
async function req(path, { method = "GET", body, headers = {}, from = "10.90.0.1", raw = false } = {}) {
  const h = { "CF-Connecting-IP": from, ...headers }; if (body !== undefined && !raw) { h["Content-Type"] = "application/json"; h["X-OSS-Setup"] ??= "1"; }
  // a write from outside (the token script, wrangler d1 execute on the same local files) can drop the store's first connection after it:
  // that one request is sent again, once
  const send = () => fetch(B + path, { method, headers: h, body: body === undefined ? undefined : raw ? body : JSON.stringify(body), redirect: "manual", signal: AbortSignal.timeout(20000) });
  const r = await send().catch(async e => { if (e?.cause?.code !== "ECONNRESET") throw e; await new Promise(res => setTimeout(res, 1000)); return send(); });
  const t = await r.text(); let data = null; try { data = JSON.parse(t); } catch {}
  return { r, status: r.status, data, t };
}
const KEYS = ["owner_phone", "etransfer_email", "etransfer_autodeposit", "shop_email", "delivery_days", "delivery_window", "delivery_drivers", "cash_float_cents", "till_cash",
  "min_order_cents", "cap_bowls", "shisha_delivery", "orders_backup", "legal_name", "hst_number", "pickup_hours", "shop_phone"];
const GOOD = { name: "Anjel", phone: "519-555-0142", pin: "482915", pin2: "482915", etransfer_email: "pay@shop.test", etransfer_autodeposit: "yes", shop_email: "", delivery_days: "1,2,3,4,5,6", delivery_window: "4 to 8 pm",
  delivery_drivers: { 1: "me", 2: "me", 3: "me", 4: "me", 5: "Sam", 6: "Sam" }, cash_float_cents: "10000", till_cash: "driver_till", min_order_cents: "2500", cap_bowls: "3", shisha_delivery: "1", helper: "Sam",
  legal_name: "One Stop Shop Windsor Inc.", hst_number: "123456789 rt0001", pickup_hours: "Mon to Sat 10 am to 9 pm, Sun 11 am to 7 pm", shop_phone: "519-255-2222" };
// what each answer is stored as
const SAVED = { owner_phone: GOOD.phone, etransfer_email: GOOD.etransfer_email, etransfer_autodeposit: "yes", shop_email: "", delivery_days: GOOD.delivery_days, delivery_window: GOOD.delivery_window,
  delivery_drivers: '{"1":"me","2":"me","3":"me","4":"me","5":"Sam","6":"Sam"}', cash_float_cents: "10000", till_cash: "driver_till", min_order_cents: "2500", cap_bowls: "3", shisha_delivery: "1", orders_backup: "Sam",
  legal_name: "One Stop Shop Windsor Inc.", hst_number: "123456789 RT0001", pickup_hours: GOOD.pickup_hours, shop_phone: "519-255-2222" };
const rand = () => randomBytes(32).toString("base64url");
const staffN = () => sql("SELECT COUNT(*) AS n FROM staff")[0].n;

if (LIVE) {
  const t = mint(); ok(t.link, "a token can be stored for the live test", t.err);
  const tok = t.link.split("/setup/")[1];
  const p = await req("/setup/" + tok); ok(p.status === 404 && !/data-setup/.test(p.t), "live: the setup page is a 404 even with a good token", p.status);
  ok((await req("/api/setup/" + tok)).status === 404, "live: the setup data is a 404");
  ok((await req("/api/setup/" + tok, { method: "POST", body: GOOD })).status === 404 && staffN() === 0, "live: a setup send is a 404 and writes nothing");
  ok((await req("/setup.html")).status === 404, "live: the page file is not reachable");
  console.log(f ? `${f} of ${n} FAILED` : `ALL ${n} PASSED`); process.exit(f ? 1 : 0);
}
if (!PEPPER) {
  const t = mint(), tok = t.link.split("/setup/")[1];
  const p = await req("/setup/" + tok); ok(p.status === 503 && /Not ready yet/.test(p.t) && !/data-setup/.test(p.t), "no PIN_PEPPER: the page says not ready", p.status);
  const s = await req("/api/setup/" + tok, { method: "POST", body: GOOD }); ok(s.status === 503 && s.data.why === "pepper" && staffN() === 0, "no PIN_PEPPER: nothing is written", s.t.slice(0, 120));
  ok(sql("SELECT COUNT(*) AS n FROM settings WHERE key = 'setup_token_hash'")[0].n === 1, "no PIN_PEPPER: the link still waits");
  console.log(f ? `${f} of ${n} FAILED` : `ALL ${n} PASSED`); process.exit(f ? 1 : 0);
}

// ---- wrong links ----
{ const g = await req("/setup/not-a-token"); ok(g.status === 404 && /This link does not work/.test(g.t) && g.r.headers.get("cache-control") === "no-store", "a malformed link is a 404 that says so", g.status);
  ok((await req("/setup.html")).status === 404, "the page file is not reachable without a link");
  const w = await req("/api/setup/" + rand()); ok(w.status === 404 && w.data.why === "wrong", "no token stored: any link is wrong", w.t.slice(0, 120)); }
// the rate limit: 10 wrong links from one address in 15 minutes, then it waits (and only that address)
{ const from = nextIp(); for (let i = 0; i < 10; i++) await req("/setup/" + rand(), { from });
  const busy = await req("/setup/" + rand(), { from }); ok(busy.status === 429 && /Too many tries/.test(busy.t), "the 11th wrong link from one address waits", busy.status);
  ok((await req("/api/setup/" + rand(), { from })).status === 429, "the wait covers the data address too");
  ok((await req("/api/setup/" + rand(), { from: nextIp() })).status === 404, "another address is not held"); }
// an ended link
{ const old = mint(-1); ok(old.link, "an ended token is stored", old.err);
  const e = await req("/setup/" + old.link.split("/setup/")[1]); ok(e.status === 404 && /run out/.test(e.t), "an ended link says it ran out", e.status); }

// ---- a good link ----
const t = mint(); ok(t.link && t.link.startsWith(B + "/setup/") && /^[A-Za-z0-9_-]{43}$/.test(t.token), "the script prints one link with a 43-character token", JSON.stringify(t).slice(0, 160));
const TOK = t.token, PATH = "/api/setup/" + TOK;
{ const stored = sql("SELECT value FROM settings WHERE key = 'setup_token_hash'")[0].value;
  ok(!stored.includes(TOK) && /"h":"[0-9a-f]{64}"/.test(stored), "only the token's hash is stored", stored.slice(0, 40));
  const exp = Date.parse(JSON.parse(stored).exp); ok(exp > Date.now() + 6.9 * 86400e3 && exp < Date.now() + 7.1 * 86400e3, "the link ends in 7 days"); }
{ const p = await req("/setup/" + TOK), csp = p.r.headers.get("content-security-policy") || "";
  ok(p.status === 200 && /data-setup/.test(p.t) && p.r.headers.get("referrer-policy") === "no-referrer" && /noindex/.test(p.r.headers.get("x-robots-tag") || "") && p.r.headers.get("cache-control") === "no-store", "the page opens, private: no referrer, no index, no store", p.status);
  ok(/script-src 'self';/.test(csp) && /frame-ancestors 'none'/.test(csp) && !/script-src[^;]*unsafe/.test(csp), "the page has a strict content policy (no inline scripts)", csp);
  ok(!/pvbar|oss-open-edit/.test(p.t), "the page never carries the preview's open edit banner");
  const d = await req(PATH); ok(d.status === 200 && JSON.stringify(Object.keys(d.data.settings).sort()) === JSON.stringify([...KEYS].sort()) && d.data.settings.delivery_days === "1,2,3,4,5,6" && d.data.settings.delivery_window === "4 to 8 pm" && d.data.settings.min_order_cents === "2500" && d.data.settings.cap_bowls === "3"
    && d.data.settings.shisha_delivery === "0" && d.data.settings.pickup_hours === "Mon to Sat 10 am to 9 pm, Sun 11 am to 7 pm" && d.data.settings.shop_phone === "519-255-2222" && d.data.settings.legal_name === "", "the form starts on the plan's defaults and the footer's facts, and only the keys he sets", JSON.stringify(d.data)); }

// ---- every answer is checked on the server; a refused send writes nothing and keeps the link ----
const before = { settings: JSON.stringify(sql("SELECT key, value, updated_by, updated_at FROM settings ORDER BY key")), staff: staffN(), audit: sql("SELECT COALESCE(MAX(id),0) AS m FROM audit_log")[0].m };
const refuse = async (patch, field, msg, opts = {}) => { const r = await req(PATH, { method: "POST", body: { ...GOOD, ...patch }, ...opts }); ok(r.status === (opts.want || 400) && (!field || r.data?.field === field), msg, `${r.status} ${r.t.slice(0, 140)}`); ok(!r.t.includes(GOOD.pin) && !(patch.pin && r.t.includes(patch.pin)), msg + ": the PIN is never echoed"); };
await refuse({}, null, "a send without the page's marker is refused", { headers: { "X-OSS-Setup": "0" }, want: 415 });
await refuse({}, null, "a send from another site is refused", { headers: { Origin: "https://evil.example" }, want: 403 });
{ const r = await req(PATH, { method: "POST", body: "name=x", raw: true, headers: { "Content-Type": "application/x-www-form-urlencoded" } }); ok(r.status === 415, "a plain form post is refused", r.status); }
await refuse({ name: "<b>A</b>" }, "name", "a name with markup is refused");
await refuse({ phone: "555" }, "phone", "a short phone number is refused");
await refuse({ phone: "" }, "phone", "the phone number is needed");
await refuse({ pin: "123456", pin2: "123456" }, "pin", "an easy PIN is refused");
await refuse({ pin: "48291", pin2: "48291" }, "pin", "a 5-digit PIN is refused");
await refuse({ pin2: "482916" }, "pin2", "two different PINs are refused");
await refuse({ etransfer_email: "not an email" }, "etransfer_email", "a bad e-transfer email is refused");
await refuse({ shop_email: "a@b" }, "shop_email", "a bad shop email is refused");
await refuse({ delivery_days: "" }, "delivery_days", "no delivery days is refused");
await refuse({ delivery_days: "1,1" }, "delivery_days", "a day twice is refused");
await refuse({ delivery_window: "<script>" }, "delivery_window", "odd delivery hours are refused");
await refuse({ min_order_cents: "-5" }, "min_order_cents", "a negative smallest order is refused");
await refuse({ cap_bowls: "0" }, "cap_bowls", "a bowls cap of 0 is refused");
await refuse({ helper: "anjel" }, "helper", "the helper cannot be him");
await refuse({ helper: "R2-D2!" }, "helper", "a helper name with symbols is refused");
await refuse({ delivery_drivers: { 0: "me" } }, "delivery_drivers", "a driver on a day he does not deliver is refused");
await refuse({ delivery_drivers: { 1: "<b>" } }, "delivery_drivers", "a driver name with markup is refused");
await refuse({ cash_float_cents: "12.5" }, "cash_float_cents", "a change amount that is not cents is refused");
await refuse({ till_cash: "pocket" }, "till_cash", "an unknown till answer is refused");
await refuse({ shisha_delivery: "maybe" }, "shisha_delivery", "a shisha answer other than yes or pickup only is refused");
await refuse({ etransfer_autodeposit: "sure" }, "etransfer_autodeposit", "an Autodeposit answer other than yes or not yet is refused");
await refuse({ hst_number: "12345" }, "hst_number", "a short HST number is refused");
await refuse({ legal_name: "<script>" }, "legal_name", "a business name with markup is refused");
await refuse({ pickup_hours: "<i>" }, "pickup_hours", "pickup hours with markup are refused");
await refuse({ shop_phone: "12" }, "shop_phone", "a short shop phone is refused");
ok(JSON.stringify(sql("SELECT key, value, updated_by, updated_at FROM settings ORDER BY key")) === before.settings && staffN() === before.staff && sql("SELECT COALESCE(MAX(id),0) AS m FROM audit_log")[0].m === before.audit, "refused sends wrote nothing");
ok((await req("/setup/" + TOK)).status === 200, "the link still works after refused sends");

// ---- the open preview cannot reach the owner's settings, people or PINs ----
const owner = await req("/api/admin/login", { method: "POST", body: { passcode: KEY }, headers: { "X-OSS-Admin": "1" } });
const OC = (owner.r.headers.get("set-cookie") || "").split(/,(?=\s*oss_)/).map(c => c.split(";")[0].trim()).filter(c => c.startsWith("oss_admin=")).join("; ");
const A = (p, o = {}) => req("/api/admin" + p, { ...o, headers: { "X-OSS-Admin": "1", ...(o.headers || {}) } });
{ const s = await A("/settings", { headers: { Cookie: OC } }); ok(s.status === 200 && !("setup_token_hash" in s.data.settings) && "studio_share_basis" in s.data.settings, "the owner's settings list never shows the link's hash", JSON.stringify(Object.keys(s.data.settings || {}))); }
if (OPEN === "all") {
  { const h = await A("/app/home"); ok(h.status === 200 && !("driver" in h.data) && !("float_cents" in h.data), "open all: the owner app's home opens without his answers", JSON.stringify(h.data).slice(0, 160)); }
  const s = await A("/settings"); ok(s.status === 200 && Object.keys(s.data.settings).every(k => k.startsWith("studio_share_")), "open all: the settings list shows only the studio share", JSON.stringify(s.data));
  ok((await A("/app/settings")).status === 403, "open all: the app's settings do not open");
  ok((await A("/app/settings", { method: "PUT", body: { etransfer_email: "thief@evil.test" } })).status === 403, "open all: the app's settings cannot be changed");
  ok((await A("/settings", { method: "PUT", body: { studio_share_basis: "total" } })).status === 403, "open all: the office settings cannot be changed");
  ok((await A("/staff", { method: "POST", body: { name: "Evil", pin: "482915" } })).status === 403 && staffN() === before.staff, "open all: nobody can be added");
  ok((await A("/backup")).status === 403, "open all: the full backup (PIN hashes, settings) does not open");
}
if (OPEN === "items") {
  for (const p of ["/settings", "/app/settings", "/staff", "/backup"]) ok((await A(p)).status === 401, "open items: " + p + " needs sign-in");
  ok((await req("/api/open-edit/setup_token_hash", { method: "PUT", body: { price_cents: 1 }, headers: { "X-OSS-Admin": "1" } })).status === 404, "open items: the open edit reaches items only");
}

// a name already on the staff list is never taken over: its PIN is someone else's
{ const add = await A("/staff", { method: "POST", body: { name: "Mona", pin: "739204" }, headers: { Cookie: OC } }); ok(add.status === 201, "a staff member Mona exists", add.t.slice(0, 100));
  await refuse({ name: "mona", helper: "Sam" }, "name", "his name matching someone on the staff list is refused, not taken over", { want: 409 });
  ok((await req("/api/admin/login", { method: "POST", body: { name: "Mona", pin: "739204" }, headers: { "X-OSS-Admin": "1" }, from: nextIp() })).status === 200, "Mona's PIN still works"); }
// ---- "That's right": two phones at once, one write ----
const mark = sql("SELECT COALESCE(MAX(id),0) AS m FROM audit_log")[0].m;
const [r1, r2] = await Promise.all([req(PATH, { method: "POST", body: GOOD }), req(PATH, { method: "POST", body: GOOD })]);
const wins = [r1, r2].filter(r => r.status === 200 && r.data.ok), loses = [r1, r2].filter(r => r.status === 404 && r.data?.why === "used");
ok(wins.length === 1 && loses.length === 1, "two sends at once: one saves, the other hears the link was used", `${r1.status} ${r1.t.slice(0, 80)} | ${r2.status} ${r2.t.slice(0, 80)}`);
ok(!r1.t.includes(GOOD.pin) && !r2.t.includes(GOOD.pin), "the answer never carries the PIN");
await new Promise(r => setTimeout(r, 0));
{ const rows = Object.fromEntries(sql("SELECT key, value, updated_by, updated_at FROM settings").map(r => [r.key, r]));
  ok(KEYS.every(k => rows[k] && rows[k].updated_by === "setup" && rows[k].value === SAVED[k]), `his ${KEYS.length} answers are saved as given`, JSON.stringify(KEYS.filter(k => !rows[k] || rows[k].value !== SAVED[k]).map(k => [k, rows[k] && rows[k].value])));
  const was = Object.fromEntries(JSON.parse(before.settings).map(b => [b.key, b]));
  const changed = [...new Set([...Object.keys(was), ...Object.keys(rows)])].filter(k => { const b = was[k], r = rows[k]; return !b || !r || r.value !== b.value || r.updated_by !== b.updated_by || r.updated_at !== b.updated_at; }).sort();
  ok(JSON.stringify(changed) === JSON.stringify(["setup_token_hash", ...KEYS].sort()), "exactly those keys changed, and the link's hash is gone", JSON.stringify(changed));
  ok(rows.delivery_requests && rows.delivery_requests.value === "0", "deliveries stay off"); }
{ const st = sql("SELECT name, role, can_confirm, active, created_by, pin_hash FROM staff ORDER BY id");
  const me = st.find(s => s.name === "Anjel"), sam = st.find(s => s.name === "Sam");
  ok(st.length === before.staff + 3 && me && me.role === "owner" && me.can_confirm === 1 && me.active === 1 && me.created_by === "setup" && /^pbkdf2-sha256\$100000\$[0-9a-f]{32}\$[0-9a-f]{64}$/.test(me.pin_hash), "his owner row, its PIN hashed like every staff PIN", JSON.stringify(me && { ...me, pin_hash: me.pin_hash.slice(0, 20) }));
  ok(sam && sam.role === "staff" && sam.can_confirm === 1 && sam.pin_hash === "unset", "the other person may send orders, no PIN yet", JSON.stringify(sam)); }
{ const au = sql(`SELECT actor, action, target, before, after FROM audit_log WHERE id > ${mark} ORDER BY id`);
  ok(au.every(a => a.actor === "setup") && JSON.stringify(au.map(a => a.action).sort()) === JSON.stringify([...KEYS.map(k => "settings." + k), "staff.add", "staff.add", "setup.done"].sort()), "every write is audited as setup, once", JSON.stringify(au.map(a => a.action)));
  ok(!JSON.stringify(au).includes(GOOD.pin), "the PIN is in no audit row");
  ok(au.filter(a => a.action === "staff.add").every(a => /^staff #\d+$/.test(a.target)), "the staff rows are named in the audit", JSON.stringify(au.filter(a => a.action === "staff.add"))); }

// he signs in with his name and PIN; the other person cannot until he gives them a PIN
{ const me = await req("/api/admin/login", { method: "POST", body: { name: "Anjel", pin: GOOD.pin }, headers: { "X-OSS-Admin": "1" }, from: nextIp() });
  ok(me.status === 200 && me.data.owner === true, "he signs in as the owner with his PIN", me.t.slice(0, 120));
  const sam = await req("/api/admin/login", { method: "POST", body: { name: "Sam", pin: "482915" }, headers: { "X-OSS-Admin": "1" }, from: nextIp() });
  ok(sam.status === 401, "the other person cannot sign in before he sets their PIN", sam.status); }

// ---- after: every setup link is used, forever ----
{ const p = await req("/setup/" + TOK); ok(p.status === 404 && /This link has been used/.test(p.t) && !/data-setup/.test(p.t), "the link now says it has been used", p.status);
  ok(/This link has been used/.test((await req("/setup/" + rand(), { from: nextIp() })).t), "any other setup link says the same");
  const again = await req(PATH, { method: "POST", body: { ...GOOD, pin: "739204", pin2: "739204" } }); ok(again.status === 404 && again.data.why === "used", "a send after it is done is refused", again.t.slice(0, 120));
  ok((await req("/api/admin/login", { method: "POST", body: { name: "Anjel", pin: GOOD.pin }, headers: { "X-OSS-Admin": "1" }, from: nextIp() })).status === 200, "his PIN is unchanged by the late send");
  const m2 = mint(); ok(m2.failed && /already done/.test(m2.err), "the script refuses a new link once it is done", JSON.stringify(m2).slice(0, 160)); }

// ---- what the answers drive ----
const login2 = await req("/api/admin/login", { method: "POST", body: { passcode: KEY }, headers: { "X-OSS-Admin": "1" }, from: nextIp() });
const O2 = (login2.r.headers.get("set-cookie") || "").split(/,(?=\s*oss_)/).map(c => c.split(";")[0].trim()).filter(c => c.startsWith("oss_admin=")).join("; ");
const put = body => A("/app/settings", { method: "PUT", body, headers: { Cookie: O2 } });
// the shisha rule follows his answer: with yes a delivery order may carry shisha, with pickup only it is refused (and the rest can go)
// (the seeded shop has no shisha on sale yet: one is put on sale in this throwaway local database only; the checkout reads it fresh)
{ const pick = sql("SELECT sku FROM products WHERE category_id = 'shisha' ORDER BY sku LIMIT 1")[0];
  if (pick) sql(`UPDATE products SET price_cents = 2500, stock = 20, active = 1, listed = 1, photo_ok = 1 WHERE sku = '${pick.sku}'`);
  const sh = pick && { sku: pick.sku };
  ok(!!sh, "a shisha item on sale to test with");
  ok((await put({ delivery_requests: "1", min_order_cents: "0" })).status === 200, "deliveries switched on for the test (the sign-up never does)");
  let ipn = 40;
  const order = async () => { const body = { method: "ship", service: "local", pay: "cash", lines: [{ sku: sh.sku, qty: 1 }], name: "Lina Haddad", email: `lina-${ipn}@example.com`, phone: "519-555-0177", postal: "N9A 1A1", address: { line1: "7 LZ12500W13500 St", city: "Windsor" } };
    const h = { "CF-Connecting-IP": "10.88.0." + (++ipn) }; let r = await req("/api/orders", { method: "POST", body, headers: h });
    if (r.status === 409 && r.data.fee_cents !== undefined) r = await req("/api/orders", { method: "POST", body: { ...body, delivery_fee_cents: r.data.fee_cents }, headers: h }); return r; };
  if (sh) { const yes = await order(); ok(yes.status === 201 && yes.data.order.request === true, "shisha yes: a delivery order carries shisha", yes.t.slice(0, 200));
    ok((await put({ shisha_delivery: "0" })).status === 200, "shisha set back to pickup only");
    const no = await order(); ok(no.status === 409 && no.data.counter_only === true && no.data.sku === sh.sku, "shisha pickup only: the shisha line is refused for delivery, by name", no.t.slice(0, 200));
    await put({ shisha_delivery: "1" }); }
  await new Promise(r => setTimeout(r, 31000));   // the pages' switch is kept 30 s per Worker
  const home = (await req("/")).t;
  ok(/<meta name="oss-deliver" content="etransfer,cash;19;shisha">/.test(home), "the pages say shisha may go by delivery (and someone else sends orders: not solo)", (home.match(/<meta name="oss-deliver"[^>]*>/) || [""])[0]);
  ok(home.includes('<meta name="oss-legal" content="One Stop Shop Windsor Inc.|123456789 RT0001">'), "the terms page gets his business name and HST number", (home.match(/<meta name="oss-legal"[^>]*>/) || [""])[0]);
  await put({ orders_backup: "none", legal_name: "" }); await new Promise(r => setTimeout(r, 31000));
  const h2 = (await req("/")).t; ok(/content="etransfer,cash;19;shisha,solo"/.test(h2) && h2.includes('<meta name="oss-legal" content="|123456789 RT0001">'), "only him: the checkout says orders wait; a blank name stays blank for the TBD mark", (h2.match(/<meta name="oss-(deliver|legal)"[^>]*>/g) || []).join(" "));
  await put({ delivery_requests: "0" }); }
// the run card and the flags read the answers
{ const me = await req("/api/admin/login", { method: "POST", body: { name: "Anjel", pin: GOOD.pin }, headers: { "X-OSS-Admin": "1" }, from: nextIp() });
  const C = (me.r.headers.get("set-cookie") || "").split(/,(?=\s*oss_)/).map(c => c.split(";")[0].trim()).filter(c => c.startsWith("oss_admin=")).join("; ");
  const h = await A("/app/home", { headers: { Cookie: C } });
  const dow = new Date(h.data.today + "T12:00:00Z").getUTCDay(), want = { 1: "You", 2: "You", 3: "You", 4: "You", 5: "Sam", 6: "Sam" }[dow] ?? null;
  ok(h.status === 200 && h.data.driver === want && h.data.float_cents === 10000, "the run card knows who drives today and the change to take", JSON.stringify({ today: h.data.today, driver: h.data.driver, float: h.data.float_cents }));
  ok(JSON.stringify(h.data.flags) === '["legal"]', "with the business name blank, the app flags the terms page", JSON.stringify(h.data.flags)); }

console.log(f ? `${f} of ${n} FAILED` : `ALL ${n} PASSED`);
process.exit(f ? 1 : 0);
