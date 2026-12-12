// The owner's online-orders switch (settings orders_online, src/checkout.js ordersOff; owner 2026-12-12 "make sure orders are
// offline"): off, every page carries the oss-orders meta and the server places no order of any kind; on or unset, orders work.
// Needs the store (BASE) and its --persist-to folder (PERSIST), as tools/ci-suites.mjs runs it. Changes local data.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url"; import { join } from "node:path";
const B = (process.env.BASE || "http://127.0.0.1:4420").replace(/\/$/, ""), PERSIST = process.env.PERSIST;
let n = 0, f = 0; const t = (name, c, extra = "") => { n++; if (!c) { f++; console.log("FAIL", name, String(extra).slice(0, 300)); } };
if (!PERSIST) { console.log("FAIL set PERSIST to the store's --persist-to folder"); process.exit(1); }
const WIN = process.platform === "win32", STORE = fileURLToPath(new URL("..", import.meta.url));
const WRANGLER = process.env.WRANGLER_JS || join(execFileSync(WIN ? "npm.cmd" : "npm", ["root", "-g"], { encoding: "utf8", shell: WIN }).trim(), "wrangler", "bin", "wrangler.js");
const sql = cmd => JSON.parse(execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", "--local", "--persist-to", PERSIST, "--json", "--command", cmd], { cwd: STORE, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].results;
const get = path => fetch(B + path, { headers: { Connection: "close" } }).then(r => r.text());
const order = body => fetch(B + "/api/orders", { method: "POST", headers: { Connection: "close", "Content-Type": "application/json", Origin: B }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, data: await r.json().catch(() => ({})) }));
const set = v => sql(v === null ? "DELETE FROM settings WHERE key = 'orders_online'" : `INSERT INTO settings (key, value, updated_by, updated_at) VALUES ('orders_online', '${v}', 'test', strftime('%Y-%m-%dT%H:%M:%SZ','now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value`);
const count = () => sql("SELECT COUNT(*) AS n FROM orders")[0].n;
const sku = sql("SELECT sku FROM products WHERE active = 1 AND listed = 1 AND stock > 0 AND price_cents > 0 AND price_cents <> 999900 LIMIT 1")[0]?.sku;
const body = { name: "Sam Test", email: "sam@example.com", phone: "519-555-0144", method: "pickup", pay: "at_pickup", lines: [{ sku, qty: 1 }], order_key: "off-" + Date.now() };

set("0");
const before = count();
for (const path of ["/", "/cart", "/checkout", "/account", "/no-such-page"]) t(`off: ${path} carries the oss-orders meta`, (await get(path)).includes('<meta name="oss-orders" content="off">'));
for (const [what, b] of [["a pickup", body], ["a delivery request", { ...body, method: "ship", service: "local", pay: "cash" }], ["a card order", { ...body, pay: "card" }], ["an empty body", {}]]) {
  const r = await order(b); t(`off: ${what} is refused with the paused words`, r.status === 503 && r.data.orders_off === true && /paused/.test(r.data.error || ""), JSON.stringify(r));
}
t("off: no order row was written", count() === before, `${before} -> ${count()}`);

set("1");
t("on: no oss-orders meta", !(await get("/cart")).includes("oss-orders"));
{ const r = await order({ ...body, name: "" }); t("on: the order is read again (a missing name is the answer, not the pause)", r.status === 400 && !r.data.orders_off, JSON.stringify(r)); }
set(null);
t("unset: reads as on", !(await get("/")).includes("oss-orders"));

console.log(f ? `FAIL ${f} of ${n} checks` : `PASS ${n} checks (orders switch)`);
process.exit(f ? 1 : 0);
