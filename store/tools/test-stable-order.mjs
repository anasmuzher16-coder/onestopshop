// Prices going in never move anything on the storefront (owner, 2026-11-30: Jamal types the shop's prices in one by one through
// the item panel; "make sure the layout stays consistent so it's easy to keep track"). Run with the open edit switch on
// (tools/ci-suites.mjs test-stable-order+openitems), so the prices are saved the way he saves them (PUT /api/open-edit/<sku>).
//   - every section page: the same cards in the same order after the prices
//   - the home page: the same first-screen pieces, section tiles, picks and links, in the same order
//   - the five rows that tied on sort (cobra-sort-2026-11-30.sql) and the new cobra hookah sit where the file put them
// node store/tools/test-stable-order.mjs     (changes local data: reseed afterwards)
import { createRequire } from "node:module";
const B = (process.env.BASE || "http://127.0.0.1:4420").replace(/\/$/, "");
let n = 0, f = 0; const ok = (c, msg, extra = "") => { n++; if (!c) { f++; console.log("FAIL", msg, extra); } };
if ((process.env.EXPECT_OPEN || "") === "") { console.log("needs the open edit switch: run as test-stable-order+openitems"); process.exit(1); }
const catalog = async () => { const mod = await (await fetch(B + "/api/catalog-module")).text(); return import("data:text/javascript;base64," + Buffer.from(mod).toString("base64") + "#" + Math.random()); };
const save = async (sku, cents) => (await fetch(`${B}/api/open-edit/${sku}`, { method: "PUT", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1" }, body: JSON.stringify({ price_cents: cents }) })).json();

const pw = createRequire(process.env.PW_FROM || "C:/dev/puckempire-arena/package.json")("playwright"), { chromium } = pw;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
const pg = await ctx.newPage(), errs = []; pg.on("pageerror", e => errs.push(String(e)));
const before = await catalog(), cats = before.CATEGORIES.map(c => c.id);
const pageOrder = async path => {
  await pg.goto(B + path, { waitUntil: "networkidle" }); await pg.waitForSelector("#main a[href]");
  return pg.$$eval("#main a[href^='/p/'], #main a[href^='/shop/']", as => as.map(a => a.getAttribute("href")));
};
const PAGES = ["/", "/shop", ...cats.map(c => "/shop/" + c)];
const was = {}; for (const p of PAGES) was[p] = await pageOrder(p);
ok(was["/shop/hookahs"].length > 50 && was["/"].length > 10, "pages read", JSON.stringify({ hk: was["/shop/hookahs"].length, home: was["/"].length }));

// prices for pieces that matter most: the first screen's first hookah and every section's first card on the home page and on
// its own page (the pieces a priced-first rule would have moved), plus one deep in each section
const heroSkus = was["/"].filter(h => h.startsWith("/p/")).map(h => h.slice(3));
const tbd = new Set(before.PRODUCTS.filter(p => p.state === "tbd").map(p => p.sku));
const pick = new Set([...heroSkus.filter(s => tbd.has(s)).slice(0, 6)]);
for (const c of cats) { const l = was["/shop/" + c].filter(h => h.startsWith("/p/")).map(h => h.slice(3)).filter(s => tbd.has(s)); if (l.length) { pick.add(l[0]); pick.add(l[Math.floor(l.length / 2)]); pick.add(l.at(-1)); } }
let saved = 0;
for (const sku of pick) { const r = await save(sku, 1999); if (r.ok) saved++; else console.log("   (not editable here:", sku, r.error || "", ")"); }
ok(saved >= 10, "prices saved through the item panel's save", String(saved));
const after = await catalog();
ok([...pick].filter(s => after.PRODUCTS.find(p => p.sku === s)?.price === 19.99).length === saved, "the prices are in the shop");
for (const p of PAGES) { const now = await pageOrder(p); ok(JSON.stringify(now) === JSON.stringify(was[p]), `${p}: nothing moved after ${saved} prices went in`, now.findIndex((h, i) => h !== was[p][i]) + ": " + JSON.stringify(now.filter((h, i) => h !== was[p][i]).slice(0, 4))); }
// the section tiles stay in the shop's section order
await pg.goto(B + "/", { waitUntil: "networkidle" }); await pg.waitForSelector("#main .cats a.cat");
const tiles = await pg.$$eval("#main .cats a.cat", as => as.map(a => a.getAttribute("href").slice(6)));
ok(tiles.length > 3 && JSON.stringify(tiles) === JSON.stringify(cats.filter(id => tiles.includes(id))), "home: the section tiles in the shop's section order", JSON.stringify(tiles));
// the five rows that tied and the cobra: in the shop's own order, where cobra-sort put them
const hk = after.PRODUCTS.filter(p => p.cat === "hookahs").map(p => p.sku), at = s => hk.indexOf(s);
ok(at("OSS-140212") > at("OSS-140210") && at("OSS-140149") > at("OSS-140212") && at("OSS-140155") === at("OSS-140149") + 1, "the tied Deezer rows and the cobra sit in their own places", JSON.stringify([at("OSS-140210"), at("OSS-140212"), at("OSS-140149"), at("OSS-140155")]));
const cobra = after.PRODUCTS.find(p => p.sku === "OSS-140212");
ok(cobra && cobra.state === "tbd" && cobra.name === "Hookah, cobra stand with skull base" && /^hookah\/hookah-cobra-stand-with-skull-base/.test(cobra.img), "the cobra hookah is on the shop, Price TBD, with its photo", JSON.stringify(cobra && { s: cobra.state, img: cobra.img }));
ok(!errs.length, "no page errors", errs.join(" | ").slice(0, 300));
await b.close();

// ---------- save states in the item panel, WebKit at 390 (owner 2026-11-30: "save states are proper for items") ----------
const KEY = process.env.ADMIN_KEY || "int-local-only";
const login = await fetch(B + "/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1" }, body: JSON.stringify({ passcode: KEY }) });
const OWNER = (login.headers.get("set-cookie") || "").split(";")[0];
const rows = async () => (await (await fetch(B + "/api/admin/products", { headers: { Cookie: OWNER } })).json()).products;
const hist = async sku => ((await (await fetch(`${B}/api/admin/products/${sku}/history`, { headers: { Cookie: OWNER } })).json()).changes || []).filter(a => a.action === "product.info");
const shop = new Set((await catalog()).PRODUCTS.map(p => p.sku)), all = await rows();
// an item that needs only its price (the shop's most common case today), one whose weight is unknown but needs nothing else
const onlyPrice = all.filter(r => shop.has(r.sku) && JSON.stringify(r.needs) === '["price"]' && !pick.has(r.sku));
const needPrice = all.filter(r => shop.has(r.sku) && r.needs?.includes("price") && !pick.has(r.sku) && r.sku !== onlyPrice[0]?.sku);
const noWeight = all.find(r => shop.has(r.sku) && /^foil-/.test(r.family || "") && !(r.weight_known_g > 0));
ok(onlyPrice.length >= 1 && needPrice.length >= 1 && noWeight, "test items found", JSON.stringify({ n: onlyPrice.length, w: noWeight?.sku }));
ok(!all.some(r => r.needs?.includes("weight")), "no item counts its weight as missing (weights are not being added)");
const wk = await pw.webkit.launch();
try {
  const ctx2 = await wk.newContext({ ...pw.devices["iPhone 13"] }), p = await ctx2.newPage(), errs2 = []; p.on("pageerror", e => errs2.push(String(e)));
  const bar = () => p.locator("[data-oe-bar]");
  // a foil pack with no weight and nothing else missing reads as done
  if (noWeight && !noWeight.needs?.length) { await p.goto(`${B}/p/${noWeight.sku}`); await bar().waitFor(); await p.waitForFunction(() => /Everything is filled in|Needs/.test(document.querySelector("[data-oe-need]")?.textContent || ""));
    ok(/Everything is filled in/.test(await p.textContent("[data-oe-need]")), "webkit: an item missing only its weight reads as done", await p.textContent("[data-oe-need]")); }
  // 1. price an item that needs only its price: double tap on Save writes once, the page says so, the bar flips to done
  const a = onlyPrice[0].sku, h0 = (await hist(a)).length;
  await p.goto(`${B}/p/${a}`); await bar().waitFor(); await p.waitForFunction(() => /Needs/.test(document.querySelector("[data-oe-need]")?.textContent || ""));
  ok(/Needs price\./.test(await p.textContent("[data-oe-need]")), "webkit: the bar says it needs its price", await p.textContent("[data-oe-need]"));
  await p.click("[data-oe-open]"); await p.waitForSelector("dialog[data-oe-sheet][open]");
  await p.fill("#oe-price", "12.34");
  const save = p.locator('dialog[data-oe-sheet] button[data-then="stay"]');
  await Promise.all([p.waitForNavigation({ waitUntil: "load" }), save.dblclick()]);
  await bar().waitFor(); await p.waitForFunction(() => /Everything is filled in|Needs/.test(document.querySelector("[data-oe-need]")?.textContent || ""));
  ok(/Saved: \$12\.34\./.test(await p.textContent("[data-oe-said]")), "webkit: a clear saved message with the price", await p.textContent("[data-oe-said]"));
  ok(/Everything is filled in/.test(await p.textContent("[data-oe-need]")), "webkit: pricing it moves the bar to done", await p.textContent("[data-oe-need]"));
  ok(/12\.34/.test(await p.textContent("#main .pdp")), "webkit: the page shows the new price at once");
  const h1 = await hist(a);
  ok(h1.length === h0 + 1 && JSON.parse(h1[0].after).price_cents === 1234, "webkit: a double tap on Save wrote once", `${h0} -> ${h1.length}`);
  // 2. it stays after a reload, and on the section page and the home page (no stale copy anywhere)
  await p.reload(); await bar().waitFor(); await p.waitForFunction(() => /Everything is filled in|Needs/.test(document.querySelector("[data-oe-need]")?.textContent || ""));
  ok(/12\.34/.test(await p.textContent("#main .pdp")) && /Everything is filled in/.test(await p.textContent("[data-oe-need]")) && !(await p.textContent("[data-oe-said]")), "webkit: after a reload the price and the done state stay (and the saved line has gone)");
  await p.click("[data-oe-open]"); await p.waitForSelector("dialog[data-oe-sheet][open]");
  ok(await p.inputValue("#oe-price") === "12.34", "webkit: the panel reopens on the saved price");
  await p.keyboard.press("Escape");
  const cat = onlyPrice[0].category_id;
  await p.goto(`${B}/shop/${cat}`, { waitUntil: "networkidle" });
  const fam = (await catalog()).PRODUCTS.find(x => x.sku === a), card = p.locator(`#main [data-piece="${a}"]`);
  if (await card.count()) { await card.first().scrollIntoViewIfNeeded(); const tx = await card.first().textContent(); ok(/12\.34/.test(tx), "webkit: the section page shows the new price", tx.replace(/\s+/g, " ").slice(0, 160)); }
  else ok(!!fam && fam.price === 12.34, "webkit: the section's catalogue has the new price (the card shows another colour)");
  // 3. a failed save: the error shows, his typed value stays, nothing is written
  const c = needPrice[0].sku, hc = (await hist(c)).length;
  await p.goto(`${B}/p/${c}`); await bar().waitFor(); await p.click("[data-oe-open]"); await p.waitForSelector("dialog[data-oe-sheet][open]");
  await p.route(`**/api/open-edit/${c}`, r => r.request().method() === "PUT" ? r.abort("internetdisconnected") : r.continue());
  await p.fill("#oe-price", "45.67"); await save.click();
  await p.waitForSelector("dialog[data-oe-sheet] [data-oe-err]:not([hidden])");
  ok(/may not have saved/.test(await p.textContent("dialog[data-oe-sheet] [data-oe-err]")) && await p.inputValue("#oe-price") === "45.67" && await save.isEnabled(), "webkit: a failed save says so, keeps the typed price and lets him try again");
  ok((await hist(c)).length === hc && !((await rows()).find(r => r.sku === c).price_cents > 0), "webkit: nothing was written by the failed save");
  await p.unroute(`**/api/open-edit/${c}`);
  await Promise.all([p.waitForNavigation({ waitUntil: "load" }), save.click()]);
  await bar().waitFor(); await p.waitForFunction(() => (document.querySelector("[data-oe-said]")?.textContent || "").length > 0);
  ok(/Saved: \$45\.67\./.test(await p.textContent("[data-oe-said]")) && (await rows()).find(r => r.sku === c).price_cents === 4567, "webkit: trying again saves it");
  // 4. a refused save (the server says no): error shown, value kept
  await p.click("[data-oe-open]"); await p.waitForSelector("dialog[data-oe-sheet][open]");
  await p.route(`**/api/open-edit/${c}`, r => r.request().method() === "PUT" ? r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "Check: price." }) }) : r.continue());
  await p.fill("#oe-price", "50.00"); await save.click(); await p.waitForSelector("dialog[data-oe-sheet] [data-oe-err]:not([hidden])");
  ok(/Check: price\./.test(await p.textContent("dialog[data-oe-sheet] [data-oe-err]")) && await p.inputValue("#oe-price") === "50.00", "webkit: a refused save shows the reason and keeps the value");
  await p.unroute(`**/api/open-edit/${c}`);
  ok(!errs2.length, "webkit: no page errors", errs2.join(" | ").slice(0, 300));
  await ctx2.close();
} finally { await wk.close(); }
console.log(`${n - f}/${n} checks passed${f ? `, ${f} FAILED` : ""}`); process.exit(f ? 1 : 0);
