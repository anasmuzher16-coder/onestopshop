// What the owner's settings drive, and who may reach them. These checks lived in test-setup until the one-time sign-up page went
// (merge f69ef818, 2026-12-08); the code they cover is still running, so they stay in the ship gate under this name.
// Needs the store (BASE) and its --persist-to folder (PERSIST), as tools/ci-suites.mjs runs it.
//   test-owner-settings            the owner sets his answers in the shop app; the shisha rule, the pages' tags and the run card follow them
//   test-owner-settings+openall    the preview's open edit at "all": it can neither read nor change the owner's settings, people or PINs
//   test-owner-settings+openitems  the same, with the item-only open edit (the deployed preview)
// Changes local data.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const B = (process.env.BASE || "http://127.0.0.1:4420").replace(/\/$/, ""), PERSIST = process.env.PERSIST;
const KEY = process.env.ADMIN_KEY || readFileSync(new URL("../.dev.vars", import.meta.url), "utf8").match(/ADMIN_KEY=(.+)/)[1].trim();
const OPEN = process.env.EXPECT_OPEN || "";
let n = 0, f = 0; const ok = (c, msg, extra = "") => { n++; if (!c) { f++; console.log("FAIL", msg, extra); } };
if (!PERSIST) { console.log("FAIL set PERSIST to the store's --persist-to folder"); process.exit(1); }
const WIN = process.platform === "win32", STORE = fileURLToPath(new URL("..", import.meta.url));
const WRANGLER = process.env.WRANGLER_JS || join(execFileSync(WIN ? "npm.cmd" : "npm", ["root", "-g"], { encoding: "utf8", shell: WIN }).trim(), "wrangler", "bin", "wrangler.js");
const sql = cmd => { const out = execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", "--local", "--persist-to", PERSIST, "--json", "--command", cmd], { cwd: STORE, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); return JSON.parse(out)[0].results; };
let ip = 1; const nextIp = () => `10.92.${ip++}.7`;
async function req(path, { method = "GET", body, headers = {}, from = "10.90.0.2" } = {}) {
  const h = { "CF-Connecting-IP": from, ...headers }; if (body !== undefined) h["Content-Type"] = "application/json";
  // a write from outside (wrangler d1 execute on the same local files) can drop the store's first connection after it: sent again, once
  const send = () => fetch(B + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual", signal: AbortSignal.timeout(20000) });
  const r = await send().catch(async e => { if (e?.cause?.code !== "ECONNRESET") throw e; await new Promise(res => setTimeout(res, 1000)); return send(); });
  const t = await r.text(); let data = null; try { data = JSON.parse(t); } catch {}
  return { r, status: r.status, data, t };
}
const A = (p, o = {}) => req("/api/admin" + p, { ...o, headers: { "X-OSS-Admin": "1", ...(o.headers || {}) } });
const cookie = r => (r.r.headers.get("set-cookie") || "").split(/,(?=\s*oss_)/).map(c => c.split(";")[0].trim()).filter(c => c.startsWith("oss_admin=")).join("; ");
const staffN = () => sql("SELECT COUNT(*) AS n FROM staff")[0].n;

const owner = await A("/login", { method: "POST", body: { passcode: KEY }, from: nextIp() });
const OC = cookie(owner); ok(owner.status === 200 && OC, "the owner signs in", owner.t.slice(0, 120));
// a sign-up leftover (setup_*) never shows in the owner's settings list (the page is gone; a row may linger; the owner-only backup keeps every row)
sql("INSERT OR REPLACE INTO settings (key, value, updated_by, updated_at) VALUES ('setup_token_hash', '{\"h\":\"00\"}', 'test', datetime('now'))");
{ const s = await A("/settings", { headers: { Cookie: OC } });
  ok(s.status === 200 && "studio_share_basis" in s.data.settings && !Object.keys(s.data.settings).some(k => k.startsWith("setup_")), "the owner's settings list hides a sign-up leftover row", JSON.stringify(Object.keys(s.data?.settings || {}))); }
sql("DELETE FROM settings WHERE key = 'setup_token_hash'");

// ---- the open preview cannot reach the owner's settings, people or PINs ----
if (OPEN === "all") {
  const before = staffN();
  { const h = await A("/app/home"); ok(h.status === 200 && !("driver" in h.data) && !("float_cents" in h.data) && !("flags" in h.data), "open all: the owner app's home opens without his answers", JSON.stringify(h.data).slice(0, 160)); }
  const s = await A("/settings"); ok(s.status === 200 && Object.keys(s.data.settings).every(k => k.startsWith("studio_share_")), "open all: the settings list shows only the studio share", JSON.stringify(s.data));
  ok((await A("/app/settings")).status === 403, "open all: the app's settings do not open");
  ok((await A("/app/settings", { method: "PUT", body: { etransfer_email: "thief@evil.test" } })).status === 403, "open all: the app's settings cannot be changed");
  ok((await A("/settings", { method: "PUT", body: { studio_share_basis: "total" } })).status === 403, "open all: the office settings cannot be changed");
  ok((await A("/staff", { method: "POST", body: { name: "Evil", pin: "482915" } })).status === 403 && staffN() === before, "open all: nobody can be added");
  ok((await A("/backup")).status === 403, "open all: the full backup (PIN hashes, settings) does not open");
  console.log(f ? `${f} of ${n} FAILED` : `ALL ${n} PASSED`); process.exit(f ? 1 : 0);
}
if (OPEN === "items") {
  for (const p of ["/settings", "/app/settings", "/staff", "/backup"]) ok((await A(p)).status === 401, "open items: " + p + " needs sign-in");
  ok((await req("/api/open-edit/legal_name", { method: "PUT", body: { price_cents: 1 }, headers: { "X-OSS-Admin": "1" } })).status === 404, "open items: the open edit takes item codes only");
  { const was = JSON.stringify(sql("SELECT key, value FROM settings ORDER BY key"));
    const e = await req("/api/open-edit/OSS-100024", { method: "PUT", body: { legal_name: "Evil Inc", hst_number: "999999999", etransfer_email: "thief@evil.test", shisha_delivery: "1" }, headers: { "X-OSS-Admin": "1" } });
    ok(e.status === 200 && e.data?.changed === false && JSON.stringify(sql("SELECT key, value FROM settings ORDER BY key")) === was, "open items: an item save (reaching the save) carrying setting names changes no setting", e.status + " " + e.t.slice(0, 120)); }
  console.log(f ? `${f} of ${n} FAILED` : `ALL ${n} PASSED`); process.exit(f ? 1 : 0);
}

// ---- what his answers drive (set here through the shop app, as he does now that the sign-up page is gone) ----
// Sam is on the team first: who drives and who else can send orders are picked from the people on the team (roadmap 1.18)
sql("INSERT INTO staff (name, pin_hash, active, created_by, role, can_confirm) VALUES ('Sam', 'unset', 1, 'test', 'staff', 0)");
const put = body => A("/app/settings", { method: "PUT", body, headers: { Cookie: OC } }), SAM = sql("SELECT id FROM staff WHERE name = 'Sam' AND active = 1")[0].id;
const GOOD = { owner_phone: "519-555-0142", etransfer_email: "pay@shop.test", etransfer_autodeposit: "yes", shop_email: "", delivery_days: "1,2,3,4,5,6", delivery_window: "4 to 8 pm",
  delivery_drivers: JSON.stringify({ 1: "me", 2: "me", 3: "me", 4: "me", 5: SAM, 6: SAM }), cash_float_cents: "10000", till_cash: "driver_till", min_order_cents: "2500", cap_bowls: "3", shisha_delivery: "1", orders_backup: "Sam",
  legal_name: "One Stop Shop Windsor Inc.", hst_number: "123456789 RT0001", pickup_hours: "Mon to Sat 10 am to 9 pm, Sun 11 am to 7 pm", shop_phone: "519-255-2222" };
{ const r = await put(GOOD); ok(r.status === 200, "the owner saves his answers in the shop app", r.t.slice(0, 200)); }
// every answer is checked on the server (shopapp.js VALID); a refused save writes nothing
{ const was = JSON.stringify(sql("SELECT key, value, updated_at FROM settings ORDER BY key"));
  const BAD = [["owner_phone", "555"], ["etransfer_email", "not an email"], ["shop_email", "a@b"], ["delivery_days", ""], ["delivery_days", "1,1"], ["delivery_window", "<script>"],
    ["min_order_cents", "-5"], ["cap_bowls", "0"], ["delivery_drivers", '{"1":"<b>"}'], ["delivery_drivers", '{"7":"Sam"}'], ["cash_float_cents", "12.5"], ["till_cash", "pocket"],
    ["shisha_delivery", "maybe"], ["etransfer_autodeposit", "sure"], ["hst_number", "12345"], ["legal_name", "<script>"], ["pickup_hours", "<i>"], ["shop_phone", "12"], ["orders_backup", "R2-D2!"],
    ["delivery_requests", "2"], ["alerts_on", "yes"], ["text_cutoff_hour", "99"], ["text_cutoff_hour", "11"]];
  for (const [k, v] of BAD) { const r = await put({ [k]: v }); ok(r.status === 400 && (r.data?.fields || []).includes(k), `a bad ${k} (${v}) is refused`, r.status + " " + r.t.slice(0, 120)); }
  ok(JSON.stringify(sql("SELECT key, value, updated_at FROM settings ORDER BY key")) === was, "refused saves wrote nothing"); }
// the shisha rule follows his answer: with yes a delivery order may carry shisha, with pickup only it is refused (and the rest can go)
// (the seeded shop has no shisha on sale yet: one is put on sale in this throwaway local database only; the checkout reads it fresh)
const deliverMeta = t => (t.match(/<meta name="oss-deliver" content="([^"]*)">/) || [, null])[1];
{ const pick = sql("SELECT sku FROM products WHERE category_id = 'shisha' ORDER BY sku LIMIT 1")[0];
  if (pick) sql(`UPDATE products SET price_cents = 2500, stock = 20, active = 1, listed = 1, photo_ok = 1 WHERE sku = '${pick.sku}'`);
  ok(!!pick, "a shisha item on sale to test with");
  ok((await put({ delivery_requests: "1", min_order_cents: "0" })).status === 200, "deliveries switched on for the test");
  let ipn = 40;
  const order = async () => { const body = { method: "ship", service: "local", pay: "cash", lines: [{ sku: pick.sku, qty: 1 }], name: "Lina Haddad", email: `lina-${ipn}@example.com`, phone: "519-555-0177", postal: "N9A 1A1", address: { line1: "7 LZ12500W13500 St", city: "Windsor" } };   // the geocoder stand-in reads its point from the street name
    const h = { "CF-Connecting-IP": "10.87.0." + (++ipn) }; let r = await req("/api/orders", { method: "POST", body, headers: h });
    if (r.status === 409 && r.data.fee_cents !== undefined) r = await req("/api/orders", { method: "POST", body: { ...body, delivery_fee_cents: r.data.fee_cents }, headers: h }); return r; };
  if (pick) { const yes = await order(); ok(yes.status === 201 && yes.data.order.request === true, "shisha yes: a delivery order carries shisha", yes.t.slice(0, 200));
    ok((await put({ shisha_delivery: "0" })).status === 200, "shisha set back to pickup only");
    const no = await order(); ok(no.status === 409 && no.data.counter_only === true && no.data.sku === pick.sku, "shisha pickup only: the shisha line is refused for delivery, by name", no.t.slice(0, 200));
    await put({ shisha_delivery: "1" }); }
  await new Promise(r => setTimeout(r, 31000));   // the pages' switch is kept 30 s per Worker
  const home = (await req("/")).t;
  ok(deliverMeta(home) === "etransfer,cash;19;shisha", "the pages say shisha may go by delivery, and someone else sends orders (not solo)", deliverMeta(home));
  ok(home.includes('<meta name="oss-legal" content="One Stop Shop Windsor Inc.|123456789 RT0001">'), "the terms page gets his business name and HST number", (home.match(/<meta name="oss-legal"[^>]*>/) || [""])[0]);
  await put({ orders_backup: "none", legal_name: "" }); await new Promise(r => setTimeout(r, 31000));
  const h2 = (await req("/")).t;
  ok(deliverMeta(h2) === "etransfer,cash;19;shisha,solo" && h2.includes('<meta name="oss-legal" content="|123456789 RT0001">'), "only him: the checkout says orders wait; a blank name stays blank for the TBD mark", deliverMeta(h2));
  await put({ shisha_delivery: "0" }); await new Promise(r => setTimeout(r, 31000));
  const h3 = (await req("/")).t;
  ok(deliverMeta(h3) === "etransfer,cash;19;solo", "pickup only drops the shisha tag while deliveries stay on", deliverMeta(h3));
  await put({ delivery_requests: "0", shisha_delivery: "1", orders_backup: "Sam" }); }
// Anjel signs in the way he does on the shop phone: his name and PIN on a staff row with role owner (the sign-up made it).
// PINs are hashed with production's pepper (PIN_PEPPER, set by ci-suites for this suite); a row whose PIN was never set cannot sign in.
const { hashPin } = await import(new URL("../src/staff.js", import.meta.url));
const PIN = "482917", PEP = process.env.PIN_PEPPER || "";
ok(!!PEP, "the store runs with a PIN pepper, as production does");
sql(`INSERT INTO staff (name, pin_hash, active, created_by, role, can_confirm) VALUES ('Anjel', '${await hashPin({ PIN_PEPPER: PEP }, PIN)}', 1, 'test', 'owner', 1), ('Lee', '${await hashPin({ ADMIN_KEY: KEY }, PIN)}', 1, 'test', 'staff', 0)`);
const pinIn = (name, pin, extra = {}) => A("/login", { method: "POST", body: { name, pin, ...extra }, from: nextIp() });
const me = await pinIn("Anjel", PIN, { keep: true }), MC = cookie(me);
ok(me.status === 200 && me.data.owner === true && me.data.long === true && /Max-Age=2592000/.test(me.r.headers.get("set-cookie") || ""), "his PIN signs him in as the owner, kept 30 days on his phone", me.t.slice(0, 160));
ok((await pinIn("Sam", "482915")).status === 401, "a person whose PIN was never set cannot sign in");
ok((await pinIn("Lee", PIN)).status === 401, "a PIN hashed without the pepper does not match (the pepper is used)");
{ const lee2 = sql("SELECT id FROM staff WHERE name = 'Lee'")[0].id; sql(`UPDATE staff SET pin_hash = '${await hashPin({ PIN_PEPPER: PEP }, PIN)}' WHERE id = ${lee2}`);
  const lee = await pinIn("Lee", PIN, { keep: true }); ok(lee.status === 200 && lee.data.owner === false && lee.data.long === false, "a staff PIN is not the owner and is never kept 30 days", lee.t.slice(0, 160));
  const LC = cookie(lee); ok((await A("/app/settings", { headers: { Cookie: LC } })).status === 403 && (await A("/backup", { headers: { Cookie: LC } })).status === 403, "a staff session cannot open the owner's settings or the backup");
  ok(sql(`SELECT long FROM sessions WHERE staff_id = ${lee2} ORDER BY rowid DESC LIMIT 1`)[0]?.long === 0, "the staff session is stored short"); }
// the run card and the flags read the answers: "me" is the owner, each weekday its own driver, Sunday nobody (the day pinned with X-OSS-Test-Now)
for (const [day, want, who] of [["2026-12-07", "You", MC], ["2026-12-11", "Sam", MC], ["2026-12-13", null, MC], ["2026-12-08", "You", OC]]) {
  const h = await A("/app/home", { headers: { Cookie: who, "X-OSS-Test-Now": day + "T15:00:00-05:00" } });
  ok(h.status === 200 && h.data.today === day && h.data.driver === want && h.data.float_cents === 10000, `the run card on ${day} knows who drives (${want}) and the change to take`, JSON.stringify({ today: h.data?.today, driver: h.data?.driver, float: h.data?.float_cents }));
  if (who === MC && day === "2026-12-07") ok(h.data.me?.owner === true && h.data.me?.long === true, "his PIN session is the owner's and is stored kept (30 days)", JSON.stringify(h.data?.me));
  if (day === "2026-12-07") ok(JSON.stringify(h.data.flags) === '["legal"]', "with the business name blank, the app flags the terms page (and nothing else)", JSON.stringify(h.data?.flags)); }
// every weekday's driver, read through the same lookup the run card uses (so a broken day lookup fails on any day the suite runs)
{ const { driverOn } = await import(new URL("../src/shopapp.js", import.meta.url));
  const S = { delivery_drivers: GOOD.delivery_drivers }, days = ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"];   // Sun..Sat
  const team = [{ id: SAM, name: "Sam" }];
  ok(JSON.stringify(days.map(d => driverOn(S, d, { owner: true }, team))) === JSON.stringify([null, "You", "You", "You", "You", "Sam", "Sam"]), "each weekday gets its own driver; Sunday nobody", JSON.stringify(days.map(d => driverOn(S, d, { owner: true }, team))));
  ok(driverOn(S, "2026-12-07", { owner: false }, team) === "The owner", "on someone else's phone his day reads The owner");
  ok(driverOn(S, "2026-12-11", { owner: false, staff_id: SAM }, team) === "You" && driverOn(S, "2026-12-11", { owner: true }, []) === null, "Sam's own phone reads You on his day; with Sam gone from the team the day is not set"); }

console.log(f ? `${f} of ${n} FAILED` : `ALL ${n} PASSED`);
process.exit(f ? 1 : 0);
