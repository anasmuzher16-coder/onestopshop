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
const sql0 = cmd => JSON.parse(execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", "--local", "--persist-to", process.env.PERSIST, "--json", "--command", cmd], { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8" }))[0].results;
// writing the local database from another process makes the local store drop its open connections once (ECONNRESET on the next
// request); every write is followed by a wait until the store answers again
const settle = async () => { for (let i = 0; i < 30; i++) { try { const r = await fetch(B + "/", { headers: { Connection: "close" } }); await r.arrayBuffer(); if (r.status === 200) return; } catch {} await new Promise(r => setTimeout(r, 500)); } };
const sql = cmd => sql0(cmd);   // a read: callers await settle() before the next request (every wrangler d1 run can drop the connections)
const write = async cmd => { const r = sql0(cmd); await settle(); return r; };
// a fresh connection each time: the sql() calls take seconds, long enough for the local store to drop a kept-alive one (ECONNRESET)
const mod = async () => import("data:text/javascript;base64," + Buffer.from(await (await fetch(B + "/api/catalog-module", { headers: { Connection: "close" } })).text()).toString("base64"));
const status = async p => { const r = await fetch(B + p, { redirect: "manual" }); await r.arrayBuffer(); return r.status; };
const order = async sku => { const r = await fetch(B + "/api/orders", { method: "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": "10.9.8." + ((Math.random() * 250) | 0) },
  body: JSON.stringify({ name: "Scope Test", email: `scope-${Date.now()}-${(Math.random() * 1e6) | 0}@example.com`, phone: "519-555-0100", pay: "at_pickup", method: "pickup", lines: [{ sku, qty: 1 }] }) }); await r.arrayBuffer(); return r.status; };

const P = (await mod()).PRODUCTS, feed = (await (await fetch(B + "/api/catalog")).json()).products;
ok(P.length > 0, "the catalogue module has products");
if (PRICED) {
  // Coming soon (owner, 2026-12-07): an unpriced item is on production as Price TBD only once its photo is approved; never for sale
  const okd = new Set(sql("SELECT sku FROM products WHERE photo_ok = 1").map(r => r.sku)); await settle();
  ok(P.every(p => p.price > 0 || (p.state === "tbd" && okd.has(p.sku))), "priced scope: every unpriced product in the module is Price TBD with an approved photo: " + P.filter(p => !(p.price > 0) && !(p.state === "tbd" && okd.has(p.sku))).map(p => p.sku).slice(0, 5));
  ok(feed.every(p => p.price_cents > 0 || !p.for_sale), "priced scope: no unpriced item is for sale in the public feed");
} else ok(P.some(p => p.state === "tbd"), "full scope (preview): Price TBD items are still shown");

// the shelves (Option A, 2026-12-03): a sub-shelf chip is offered only when this site holds something on it, so production, which
// shows priced items only, never offers an empty chip; a shelf with nothing on this site is left out of the menu (app.js SHELVES)
{ const M = await mod(), F = await import("../public/find-core.js"), empty = [];
  for (const c of M.CATEGORIES) { const l = M.PRODUCTS.filter(p => p.cat === c.id);
    for (const g of F.groupsFor(c.id, l)) if (g.key === "sub") for (const [v] of F.optionsOf(g, l)) if (!l.some(p => p.sub === v)) empty.push(c.id + "/" + v); }
  ok(!empty.length, `${PRICED ? "priced" : "full"} scope: no sub-shelf chip without an item on it: ` + empty.join(","));
  const app = (await import("node:fs")).readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  ok(/const SHELVES = CATEGORIES\.filter\(c => SHELF\.some\(p => p\.cat === c\.id\)\)/.test(app), "the menu lists only shelves with something on this site");
  if (!PRICED) ok(M.PRODUCTS.some(p => p.cat === "home" && p.sub), "preview: Home and hosting is on its sub-shelves"); }
// an unpriced item: its page answers 404 on production (301 to its section for an old unticked catalogue page), 200 on the preview
const tbd = sql("SELECT p.sku FROM products p JOIN categories c ON c.id = p.category_id WHERE p.price_cents = 0 AND p.listed = 1 AND p.photo_ok = 0 AND c.active = 1 AND p.availability != 'dropped' AND NOT (COALESCE(p.supplier_id, '') IN ('ace', 'ace-acc') AND COALESCE(json_extract(p.facts_known, '$.stamp'), '') = 'none') ORDER BY p.sku").map(r => r.sku); await settle();
const shownTbd = tbd.filter(s => P.some(p => p.sku === s));
if (PRICED) { ok(shownTbd.length === 0, "priced scope: no unpriced row without an approved photo reaches the module"); const s = tbd[0]; if (s) { const c = await status("/p/" + s); ok(c === 404 || c === 301, `priced scope: unpriced /p/${s} (photo not approved) gave ${c}, wanted 404`); }
  // the same row once its photo is approved: on production as Price TBD, its page opens, and it still cannot be ordered
  if (s) { await write(`UPDATE products SET photo_ok = 1 WHERE sku = '${s}'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'photo', '${s}')`);
    const q = (await mod()).PRODUCTS.find(p => p.sku === s);
    ok(!!q && q.state === "tbd" && !(q.price > 0), `priced scope: unpriced ${s} with an approved photo is shown as Price TBD: ${q && q.state}`);
    ok(await status("/p/" + s) === 200, `priced scope: its page opens`); ok(await order(s) === 409, "priced scope: a Price TBD item cannot be ordered");
    await write(`UPDATE products SET photo_ok = 0 WHERE sku = '${s}'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'photo', '${s}')`);
    ok(!(await mod()).PRODUCTS.some(p => p.sku === s), `priced scope: and it leaves production when the approval is taken back`); }
  // a row marked out of stock with the 9999 price (owner rule 2026-12-03) never shows, approved photo or not
  const nine = sql("SELECT sku FROM products WHERE price_cents = 999900 LIMIT 1").map(r => r.sku)[0]; await settle();
  if (nine) ok(!P.some(p => p.sku === nine), "priced scope: a 9999 out-of-stock marker never reaches the module"); }
else if (shownTbd[0]) ok(await status("/p/" + shownTbd[0]) === 200, "preview: an unpriced item's page still opens");
// a duplicate merged into another listing (catalog/live/dupes-2026-12-04.sql): never in either module; its old address goes to the
// keeper only where the keeper is shown (the preview), and is a plain 404 on production while the keeper is not live there
{ const gone = ["OSS-160065", "OSS-160062", "OSS-160083"], S = PRICED ? "priced" : "full";
  ok(!P.some(p => gone.includes(p.sku)), `${S} scope: no merged duplicate reaches the module`);
  if (!PRICED) ok(P.some(p => p.sku === "OSS-160022"), "preview: OSS-160022 (a question for the owner, not merged) is still shown");
  const loc = async p => { const r = await fetch(B + p, { redirect: "manual" }); await r.arrayBuffer(); return [r.status, r.headers.get("location") || "", r.headers.get("cache-control") || ""]; };
  // a keeper that is not shown on this site: a plain 404, never a redirect to a page that is not there
  const kShown = P.some(p => p.sku === "OSS-160061"), [c] = await loc("/p/OSS-160062");
  ok(kShown ? c === 302 : c === 404, `${S} scope: merged /p/OSS-160062 gave ${c} (keeper ${kShown ? "shown: wanted 302" : "not shown: wanted 404"})`);
  if (!PRICED) ok(kShown, "preview: the keeper OSS-160061 is shown");
  // a keeper that is shown on this site (priced and photo-approved, as OSS-160060 is on the real database): a 302 to its page
  await write("UPDATE products SET price_cents = 2999, photo_ok = 1 WHERE sku = 'OSS-160060'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'price', 'OSS-160060')");
  const [c2, to2, cc2] = await loc("/p/OSS-160065");
  ok(c2 === 302 && to2.endsWith("/p/OSS-160060"), `${S} scope: merged /p/OSS-160065 goes to its shown keeper: ${c2} ${to2}`);
  ok(cc2 === "no-store", `${S} scope: the merged redirect is never cached: ${cc2}`);
  // and back to a plain 404 on production the moment that keeper leaves it (the redirect is never cached)
  await write("UPDATE products SET photo_ok = 0 WHERE sku = 'OSS-160060'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'photo', 'OSS-160060')");
  const [c3] = await loc("/p/OSS-160065");
  ok(PRICED ? c3 === 404 : c3 === 302, `${S} scope: with its keeper off production, merged /p/OSS-160065 gave ${c3}`); }

// a listing the shop renamed "Remove" (OSS-100187, OSS-140041 on the real database): gone from production, still on the preview
const sale = P.find(p => p.state === "sale" && p.stock > 2 && !p.family);
ok(!!sale, "an item on sale to rename");
if (sale) {
  await write(`UPDATE products SET name = ' Remove ' WHERE sku = '${sale.sku}'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'rename', '${sale.sku}')`);
  const P2 = (await mod()).PRODUCTS, there = P2.some(p => p.sku === sale.sku), page = await status("/p/" + sale.sku), buy = await order(sale.sku);
  if (PRICED) { ok(!there, "priced scope: a listing named Remove leaves the module"); ok(page === 404, "priced scope: a Remove listing's page is 404: " + page); ok(buy === 409, "priced scope: a Remove listing cannot be ordered: " + buy); }
  else { ok(there, "preview: a listing named Remove is still shown there"); ok(page === 200, "preview: its page still opens: " + page); }
}
// photo approval (owner 2026-12-03, migration 0014): a priced item whose photo is not approved (photo_ok = 0) is not on production at
// all: not in the module (so not in search or on a shelf), its page 404, not in the feed or the sitemap, its own upload 404, and it
// cannot be ordered there. The preview still shows it, page and photo. Approval is only ever set by SQL, never by the open edit.
{ const keep = P.filter(p => p.state === "sale" && p.stock > 2 && !p.family && p.sku !== sale?.sku), x = keep[0];
  ok(!!x, "an approved item on sale to un-approve");
  const appr = sql("SELECT COUNT(*) AS n FROM products WHERE price_cents > 0 AND photo_ok = 1")[0].n; await settle();
  ok(appr > 0, "the baseline approval file has run (photo_ok = 1 on priced rows)");
  if (x) {
    await write(`UPDATE products SET photo_ok = 0 WHERE sku = '${x.sku}'`);
    await write(`INSERT OR REPLACE INTO product_photos (sku, type, bytes) VALUES ('${x.sku}', 'image/png', X'89504E47')`);
    await write(`UPDATE products SET photo_ver = 7 WHERE sku = '${x.sku}'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'photo_ok', '${x.sku}')`);
    const M = await mod(), inMod = M.PRODUCTS.some(p => p.sku === x.sku), f2 = (await (await fetch(B + "/api/catalog")).json()).products.some(p => p.sku === x.sku);
    const page = await status("/p/" + x.sku), ph = await fetch(B + "/api/photo/" + x.sku, { headers: { Referer: B + "/" } }); await ph.arrayBuffer();
    const sm = await fetch(B + "/sitemap.xml"), smt = await sm.text();
    if (PRICED) {
      ok(!inMod, "priced scope: a priced item without photo approval leaves the module (shelves, chips, search)");
      ok(!f2, "priced scope: ... and the public feed"); ok(page === 404, "priced scope: ... its page is 404: " + page);
      ok(ph.status === 404, "priced scope: ... its own photo is 404: " + ph.status);
      ok(sm.status !== 200 || !smt.includes("/p/" + x.sku), "priced scope: ... and it is not in the sitemap");
      ok(await order(x.sku) === 409, "priced scope: ... and it cannot be ordered");
    } else {
      ok(inMod && f2 && page === 200, "preview: an item without photo approval is still shown, its page opens");
      ok(ph.status === 200, "preview: its own photo is served: " + ph.status);
    }
    const oe = await fetch(B + "/api/open-edit/" + x.sku, { method: "PUT", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1" }, body: JSON.stringify({ photo_ok: 1 }) }); await oe.arrayBuffer();
    const still = sql(`SELECT photo_ok FROM products WHERE sku = '${x.sku}'`)[0].photo_ok; await settle();
    ok(still === 0, "nothing in the open edit sets photo approval");
  } }
// an unpriced item can never be ordered on either site
if (tbd[0]) ok(await order(tbd[0]) === 409, "an unpriced item cannot be ordered");
// the preview's canonical never points at production; production on any address but its own stays noindex
const home = await (await fetch(B + "/")).text();
ok(/<meta name="robots" content="noindex, nofollow">/.test(home) || /noindex/.test(home), "this local copy says noindex (not on the shop's own address)");
const canon = (home.match(/<link rel="canonical" href="([^"]+)"/) || [])[1] || "";
if (!PRICED) ok(!canon.includes("theonestopshop.ca"), "preview canonical does not point at production: " + canon);
console.log(`test-live-scope (${PRICED ? "priced" : "all"}): ${n - f}/${n} passed`);
process.exit(f ? 1 : 0);
