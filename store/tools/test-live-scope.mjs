// The two-site split (2026-12-03): theonestopshop.ca (wrangler env live, CATALOG_SCOPE "priced") shows only items with the shop's
// price and never a listing renamed "Remove"; the workers.dev preview shows everything. Run by ci-suites as test-live-scope (the
// preview's settings) and test-live-scope+priced or +live (production's). Needs PERSIST (the suite's local database).
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const B = (process.env.BASE || "http://127.0.0.1:4420").replace(/\/$/, ""), PRICED = process.env.EXPECT_SCOPE === "priced";
let n = 0, f = 0; const ok = (c, msg) => { n++; if (!c) { f++; console.log("FAIL", msg); } };
if (!process.env.PERSIST) { console.log("FAIL test-live-scope needs PERSIST"); process.exit(1); }
const WRANGLER = process.env.WRANGLER_JS || join(execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", ["root", "-g"], { encoding: "utf8", shell: process.platform === "win32" }).trim(), "wrangler", "bin", "wrangler.js");
const sql = cmd => JSON.parse(execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", "--local", "--persist-to", process.env.PERSIST, "--json", "--command", cmd], { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8" }))[0].results;
const mod = async () => import("data:text/javascript;base64," + Buffer.from(await (await fetch(B + "/api/catalog-module")).text()).toString("base64"));
const status = async p => { const r = await fetch(B + p, { redirect: "manual" }); await r.arrayBuffer(); return r.status; };
const order = async sku => { const r = await fetch(B + "/api/orders", { method: "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": "10.9.8." + ((Math.random() * 250) | 0) },
  body: JSON.stringify({ name: "Scope Test", email: `scope-${Date.now()}-${(Math.random() * 1e6) | 0}@example.com`, phone: "519-555-0100", pay: "at_pickup", method: "pickup", lines: [{ sku, qty: 1 }] }) }); await r.arrayBuffer(); return r.status; };

const P = (await mod()).PRODUCTS, feed = (await (await fetch(B + "/api/catalog")).json()).products;
ok(P.length > 0, "the catalogue module has products");
if (PRICED) {
  ok(P.every(p => p.price > 0), "priced scope: every product in the module has a price: " + P.filter(p => !(p.price > 0)).map(p => p.sku).slice(0, 5));
  ok(feed.every(p => !(p.state === "tbd")), "priced scope: no Price TBD item in the public feed");
} else ok(P.some(p => p.state === "tbd"), "full scope (preview): Price TBD items are still shown");

// an unpriced item: its page answers 404 on production (301 to its section for an old unticked catalogue page), 200 on the preview
const tbd = sql("SELECT p.sku FROM products p JOIN categories c ON c.id = p.category_id WHERE p.price_cents = 0 AND p.listed = 1 AND c.active = 1 ORDER BY p.sku").map(r => r.sku);
const shownTbd = tbd.filter(s => P.some(p => p.sku === s));
if (PRICED) { ok(shownTbd.length === 0, "priced scope: no unpriced row reaches the module"); const s = tbd[0]; if (s) { const c = await status("/p/" + s); ok(c === 404 || c === 301, `priced scope: unpriced /p/${s} gave ${c}, wanted 404`); } }
else if (shownTbd[0]) ok(await status("/p/" + shownTbd[0]) === 200, "preview: an unpriced item's page still opens");

// a listing the shop renamed "Remove" (OSS-100187, OSS-140041 on the real database): gone from production, still on the preview
const sale = P.find(p => p.state === "sale" && p.stock > 2 && !p.family);
ok(!!sale, "an item on sale to rename");
if (sale) {
  sql(`UPDATE products SET name = ' Remove ' WHERE sku = '${sale.sku}'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'rename', '${sale.sku}')`);
  const P2 = (await mod()).PRODUCTS, there = P2.some(p => p.sku === sale.sku), page = await status("/p/" + sale.sku), buy = await order(sale.sku);
  if (PRICED) { ok(!there, "priced scope: a listing named Remove leaves the module"); ok(page === 404, "priced scope: a Remove listing's page is 404: " + page); ok(buy === 409, "priced scope: a Remove listing cannot be ordered: " + buy); }
  else { ok(there, "preview: a listing named Remove is still shown there"); ok(page === 200, "preview: its page still opens: " + page); }
}
// an unpriced item can never be ordered on either site
if (tbd[0]) ok(await order(tbd[0]) === 409, "an unpriced item cannot be ordered");
// the preview's canonical never points at production; production on any address but its own stays noindex
const home = await (await fetch(B + "/")).text();
ok(/<meta name="robots" content="noindex, nofollow">/.test(home) || /noindex/.test(home), "this local copy says noindex (not on the shop's own address)");
const canon = (home.match(/<link rel="canonical" href="([^"]+)"/) || [])[1] || "";
if (!PRICED) ok(!canon.includes("theonestopshop.ca"), "preview canonical does not point at production: " + canon);
console.log(`test-live-scope (${PRICED ? "priced" : "all"}): ${n - f}/${n} passed`);
process.exit(f ? 1 : 0);
