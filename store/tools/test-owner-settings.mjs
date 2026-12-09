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
{ const s = await A("/settings", { headers: { Cookie: OC } });
  ok(s.status === 200 && "studio_share_basis" in s.data.settings && !Object.keys(s.data.settings).some(k => k.startsWith("setup_")), "the owner's settings list carries no sign-up leftovers", JSON.stringify(Object.keys(s.data?.settings || {}))); }

// ---- the open preview cannot reach the owner's settings, people or PINs ----
if (OPEN === "all") {
  const before = staffN();
  { const h = await A("/app/home"); ok(h.status === 200 && !("driver" in h.data) && !("float_cents" in h.data), "open all: the owner app's home opens without his answers", JSON.stringify(h.data).slice(0, 160)); }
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
  ok((await req("/api/open-edit/legal_name", { method: "PUT", body: { price_cents: 1 }, headers: { "X-OSS-Admin": "1" } })).status === 404, "open items: the open edit reaches items only");
  console.log(f ? `${f} of ${n} FAILED` : `ALL ${n} PASSED`); process.exit(f ? 1 : 0);
}

// ---- what his answers drive (set here through the shop app, as he does now that the sign-up page is gone) ----
const put = body => A("/app/settings", { method: "PUT", body, headers: { Cookie: OC } });
{ const r = await put({ delivery_days: "0,1,2,3,4,5,6", delivery_drivers: '{"0":"Sam","1":"Sam","2":"Sam","3":"Sam","4":"Sam","5":"Sam","6":"Sam"}', cash_float_cents: "10000",
    legal_name: "One Stop Shop Windsor Inc.", hst_number: "123456789 RT0001", shisha_delivery: "1", orders_backup: "none" });
  ok(r.status === 200, "the owner saves his answers in the shop app", r.t.slice(0, 200)); }
ok((await put({ legal_name: "<script>" })).status === 400, "a business name with markup is refused");
ok((await put({ shisha_delivery: "maybe" })).status === 400, "a shisha answer other than yes or pickup only is refused");
// the shisha rule follows his answer: with yes a delivery order may carry shisha, with pickup only it is refused (and the rest can go)
// (the seeded shop has no shisha on sale yet: one is put on sale in this throwaway local database only; the checkout reads it fresh)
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
  ok(/<meta name="oss-deliver" content="[^"]*;shisha,solo">/.test(home), "the pages say shisha may go by delivery, and that orders wait for him (no backup)", (home.match(/<meta name="oss-deliver"[^>]*>/) || [""])[0]);
  ok(home.includes('<meta name="oss-legal" content="One Stop Shop Windsor Inc.|123456789 RT0001">'), "the terms page gets his business name and HST number", (home.match(/<meta name="oss-legal"[^>]*>/) || [""])[0]);
  await put({ legal_name: "", shisha_delivery: "0" }); await new Promise(r => setTimeout(r, 31000));
  const h2 = (await req("/")).t;
  ok(!/<meta name="oss-deliver" content="[^"]*shisha/.test(h2) && h2.includes('<meta name="oss-legal" content="|123456789 RT0001">'), "pickup only drops the shisha tag; a blank name stays blank for the TBD mark", (h2.match(/<meta name="oss-(deliver|legal)"[^>]*>/g) || []).join(" "));
  await put({ delivery_requests: "0" }); }
// the run card and the flags read the answers
{ const h = await A("/app/home", { headers: { Cookie: OC } });
  ok(h.status === 200 && h.data.driver === "Sam" && h.data.float_cents === 10000, "the run card knows who drives today and the change to take", JSON.stringify({ today: h.data?.today, driver: h.data?.driver, float: h.data?.float_cents }));
  ok(Array.isArray(h.data.flags) && h.data.flags.includes("legal"), "with the business name blank, the app flags the terms page", JSON.stringify(h.data?.flags)); }

console.log(f ? `${f} of ${n} FAILED` : `ALL ${n} PASSED`);
process.exit(f ? 1 : 0);
