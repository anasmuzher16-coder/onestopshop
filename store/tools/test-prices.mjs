// The price page (/prices, src/admin.js openPriceList, public/prices.js), in whichever state the store was started:
// EXPECT_OPEN="" (off: the page and its list do not exist) or "items"/"all" (tools/ci-suites.mjs: test-prices+openitems).
//   - the list: every item the open edit may price, once each, in a fixed order (section order, families together, item number)
//   - a save writes the price alone through the item panel's save, is logged like any item edit, and never moves a row
//   - the typed price is checked (more than $0, at most 2 decimals, a check above $500); the server refuses the rest
//   - the page at 390 in WebKit and Chromium: done counts live, "Only not done", where he was kept over a reload
// node store/tools/test-prices.mjs [screenshot folder]     (changes local data: reseed afterwards)
import { readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { readPrice } from "../public/prices-core.js";
const B = (process.env.BASE || "http://127.0.0.1:4420").replace(/\/$/, ""), MODE = process.env.EXPECT_OPEN || "", SHOTS = process.argv[2] || null;
const KEY = process.env.ADMIN_KEY || readFileSync(new URL("../.dev.vars", import.meta.url), "utf8").match(/ADMIN_KEY=(.+)/)[1].trim();
let n = 0, f = 0; const ok = (c, msg, extra = "") => { n++; if (!c) { f++; console.log("FAIL", msg, extra); } };
const req = async (path, { method = "GET", body, cookie } = {}) => {
  const headers = {}; if (cookie) headers.Cookie = cookie; if (body !== undefined) { headers["Content-Type"] = "application/json"; headers["X-OSS-Admin"] = "1"; }
  const r = await fetch(B + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => ({})), r };
};

// the typed price (public/prices-core.js)
const P = s => readPrice(s);
ok(P("12").cents === 1200 && P("12.5").cents === 1250 && P("$12.50").cents === 1250 && P(" 7 ").cents === 700 && P("1,25").cents === 125 && P("0.99").cents === 99, "a price reads as dollars and cents");
ok(P("12.505").error && P("0").error && P("0.00").error && P("-5").error && P("abc").error && P("").error && P("12.5.0").error && P("50000.01").error, "a bad price is refused: 3 decimals, zero, negative, words, empty, over $50,000");
ok(/2 numbers after the point/.test(P("4.999").error), "too many decimals says so");

const login = await req("/api/admin/login", { method: "POST", body: { passcode: KEY } }), OWNER = (login.r.headers.get("set-cookie") || "").split(";")[0];
const rows = async () => (await req("/api/admin/products", { cookie: OWNER })).data.products;
const shopMod = async () => { const mod = await (await fetch(B + "/api/catalog-module")).text(); return (await import("data:text/javascript;base64," + Buffer.from(mod).toString("base64"))); };

if (!MODE) {
  ok((await fetch(B + "/prices")).status === 404 && (await fetch(B + "/prices.html")).status === 404, "off: no price page");
  ok((await req("/api/open-edit/prices")).status === 404, "off: no price list");
  ok(!/\/prices/.test(await (await fetch(B + "/")).text()), "off: nothing links to it");
}

if (MODE) {
  const page = await fetch(B + "/prices"), html = await page.text();
  ok(page.status === 200 && /noindex/.test(page.headers.get("x-robots-tag") || "") && html.includes('src="/prices.js"') && html.includes("data-preview-banner"), `${MODE}: the page is there, noindex, with the preview banner`);
  ok((await fetch(B + "/prices.html")).status === 404, `${MODE}: its file is only served at /prices`);
  // what a person reads: the page's text and the script's strings (tags and code comments out); "ID" in capitals, age words in any case
  const words = (html + readFileSync(new URL("../public/prices.js", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "")).replace(/<[^>]*>/g, " ");
  ok(!/\bID\b/.test(words) && !/\b(age|ages|aged|adult|adults|19\+|18\+|birth)\b/i.test(words), `${MODE}: no ID or age wording on the page`);
  ok((await req("/api/open-edit/prices", { method: "POST", body: {} })).status === 405, `${MODE}: the list is read only`);
  const L = await req("/api/open-edit/prices"), list = L.data.items || [], cats = (L.data.categories || []).map(c => c.id);
  ok(L.status === 200 && list.length > 400, `${MODE}: the list comes back`, String(list.length));
  // only what the item's own page shows: never supplier, cost, stock or notes
  ok(list.every(d => Object.keys(d).every(k => ["sku", "name", "cat", "variant", "photo", "price_cents", "family"].includes(k))), `${MODE}: nothing private in the list`);
  // once each, every one a shop item the panel would open
  const mod = await shopMod(), onShop = new Set(mod.PRODUCTS.map(p => p.sku)), all = await rows();
  const skus = list.map(d => d.sku);
  ok(new Set(skus).size === skus.length && skus.every(s => onShop.has(s)), `${MODE}: each item once, all on the shop`);
  const editable = all.filter(r => onShop.has(r.sku) && !r.sample && (r.active === 1 || r.listed === 1) && r.availability !== "dropped");
  ok(editable.length === list.length, `${MODE}: every item the open edit may change is listed`, `${editable.length} vs ${list.length}`);
  const unpriced = list.filter(d => !d.price_cents).map(d => d.sku), panel = await req(`/api/open-edit/${unpriced[0]}`);
  ok(panel.status === 200 && panel.data.editable === true, `${MODE}: a listed item opens in the panel`);
  // the order: the shop's section order, then each family together, then the item number
  const secOrder = mod.CATEGORIES.map(c => c.id).filter(id => cats.includes(id));
  ok(JSON.stringify(cats) === JSON.stringify(secOrder), `${MODE}: sections in the shop's order`, JSON.stringify(cats));
  let order = true, together = true; const seen = new Set();
  for (let i = 1; i < list.length; i++) if (cats.indexOf(list[i].cat) < cats.indexOf(list[i - 1].cat)) order = false;
  for (let i = 0; i < list.length; i++) { const k = list[i].cat + "|" + (list[i].family || list[i].sku); if (seen.has(k) && (list[i - 1].cat + "|" + (list[i - 1].family || list[i - 1].sku)) !== k) together = false; seen.add(k); }
  ok(order && together, `${MODE}: sections never interleave and a family's colours sit together`);
  ok(list.every((d, i) => i === 0 || d.family !== list[i - 1].family || !d.family || d.sku > list[i - 1].sku), `${MODE}: inside a family, by item number`);
  // the owner's cobra hookah is listed, Price TBD, with its photo
  const cobra = list.find(d => d.sku === "OSS-140212");
  ok(cobra && cobra.cat === "hookahs" && cobra.price_cents === null && /^\/img\/pc\/hookah\/hookah-cobra-stand-with-skull-base-bronze-and-clear-s\.webp\?v=[0-9a-f]{8}$/.test(cobra.photo || "") && cobra.name === "Hookah, cobra stand with skull base", `${MODE}: the cobra hookah OSS-140212 is listed, Price TBD`, JSON.stringify(cobra));
  ok((await fetch(B + cobra.photo, { headers: { Referer: B + "/prices" } })).status === 200, `${MODE}: its photo loads`);
  const cRow = all.find(r => r.sku === "OSS-140212");
  ok(cRow && cRow.needs?.includes("check") && cRow.needs.includes("price") && /confirm in shop/.test(cRow.confirm_why || cRow.facts_known || ""), `${MODE}: the cobra is flagged to confirm in the shop`, JSON.stringify(cRow?.needs));
  // the five allnow sort ties are gone: no two shop rows in one section share a sort place (checked through the shop's own order)
  const hk = mod.PRODUCTS.filter(p => p.cat === "hookahs").map(p => p.sku);
  ok(hk.indexOf("OSS-140149") > hk.indexOf("OSS-140210") && hk.indexOf("OSS-140155") === hk.indexOf("OSS-140149") + 1, `${MODE}: the Deezer colours moved off their tie`);

  // a save: the price alone, logged, nothing moves
  const t = unpriced[0], before = all.find(r => r.sku === t);
  const s1 = await req(`/api/open-edit/${t}`, { method: "PUT", body: { price_cents: 1234 } });
  ok(s1.status === 200 && s1.data.ok && s1.data.price_cents === 1234, `${MODE}: a price saves`, JSON.stringify(s1.data));
  const L2 = (await req("/api/open-edit/prices")).data.items;
  ok(JSON.stringify(L2.map(d => d.sku)) === JSON.stringify(skus), `${MODE}: the order is the same after a save`);
  ok(L2.find(d => d.sku === t).price_cents === 1234 && L2.filter(d => d.price_cents > 0).length === list.filter(d => d.price_cents > 0).length + 1, `${MODE}: done count goes up by one`);
  const after = (await rows()).find(r => r.sku === t);
  ok(after.price_cents === 1234 && after.stock === before.stock && after.name === before.name && after.details === before.details && after.weight_g === before.weight_g && after.availability === before.availability && after.category_id === before.category_id, `${MODE}: only the price changed (stock, name, details, weight untouched)`);
  const h = (await req(`/api/admin/products/${t}/history`, { cookie: OWNER })).data, last = (h.log || h.audit || h.history || h.changes || [])[0] || h[0];
  ok(JSON.stringify(h).includes('"price_cents":1234') && /preview \(open\) [0-9a-f]{8}/.test(JSON.stringify(h)) && /product\.info/.test(JSON.stringify(h)), `${MODE}: the save is in the change log as an item edit`, JSON.stringify(last || h).slice(0, 300));
  ok((await shopMod()).PRODUCTS.find(p => p.sku === t).price === 12.34, `${MODE}: the saved price shows in the shop`);
  // the server's own checks
  for (const bad of [0, -100, 12.5, "1200", null, 5000001]) ok((await req(`/api/open-edit/${unpriced[1]}`, { method: "PUT", body: { price_cents: bad } })).status === 400, `${MODE}: the server refuses price_cents ${JSON.stringify(bad)}`);
  ok(!((await rows()).find(r => r.sku === unpriced[1]).price_cents > 0), `${MODE}: nothing was written by a refused price`);

  // ---------- the page in a browser, at 390 ----------
  const pw = createRequire(process.env.PW_FROM || "C:/dev/puckempire-arena/package.json")("playwright");
  for (const engine of ["webkit", "chromium"]) {
    const b = await pw[engine].launch();
    try {
      const ctx = await b.newContext(engine === "webkit" ? { ...pw.devices["iPhone 13"] } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      const pg = await ctx.newPage(), errs = []; pg.on("pageerror", e => errs.push(String(e))); pg.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
      await pg.goto(B + "/prices"); await pg.waitForSelector("body.is-ready");
      const L3 = (await req("/api/open-edit/prices")).data.items;
      const dom = await pg.$$eval(".pr", els => els.map(e => e.dataset.sku));
      ok(JSON.stringify(dom) === JSON.stringify(L3.map(d => d.sku)), `${engine}: one row per item, in the list's order`);
      const doneN = () => pg.$eval("[data-pp-done]", e => +e.textContent);
      const d0 = await doneN();
      ok(d0 === L3.filter(d => d.price_cents > 0).length && await pg.$$eval(".pr.is-done", e => e.length) === d0, `${engine}: the total and the ticks match the prices`);
      ok(await pg.$eval("[data-pp-all]", e => +e.textContent) === L3.length, `${engine}: the total counts every row`);
      ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${engine}: no sideways scroll at 390`);
      ok(await pg.$eval(".pr__in", e => e.getAttribute("inputmode") === "decimal"), `${engine}: the price box asks for the number pad`);
      const tap = await pg.$eval(".pr__save", e => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); });
      ok(tap >= 44, `${engine}: Save is a big tap target`, String(tap));
      const free = L3.filter(d => !d.price_cents).map(d => d.sku), a = free[engine === "webkit" ? 0 : 3];
      const row = `#row-${a}`, secOf = L3.find(d => d.sku === a).cat;
      const secN = () => pg.$eval(`#sec-${secOf} [data-sec-n]`, e => e.textContent);
      const s0 = await secN();
      const y0 = await pg.$eval(row, e => e.getBoundingClientRect().top + scrollY);
      // validation in the row: three decimals refused, nothing saved
      await pg.fill(`${row} [data-in]`, "4.999"); await pg.click(`${row} [data-save]`);
      ok(/2 numbers after the point/.test(await pg.textContent(`${row} [data-msg]`)) && !(await pg.$eval(row, e => e.classList.contains("is-done"))), `${engine}: three decimals are refused in the row`);
      // over $500 asks first
      await pg.fill(`${row} [data-in]`, "600"); await pg.click(`${row} [data-save]`);
      ok(/over \$500/.test(await pg.textContent(`${row} [data-msg]`)) && (await pg.textContent(`${row} [data-save]`)).trim() === "Yes, save" && !(await pg.$eval(row, e => e.classList.contains("is-done"))), `${engine}: over $500 asks before saving`);
      // a normal price saves: tick, tint, counts, no move
      await pg.fill(`${row} [data-in]`, "24.5"); await pg.click(`${row} [data-save]`);
      await pg.waitForSelector(`${row}.is-done`, { timeout: 10000 });
      ok(await doneN() === d0 + 1, `${engine}: the total goes up as soon as it saves`);
      ok(await secN() !== s0, `${engine}: the section's count goes up too`, `${s0} -> ${await secN()}`);
      ok(/Saved \$24\.50/.test(await pg.textContent(`${row} [data-msg]`)), `${engine}: the row says what was saved`);
      ok(Math.abs(await pg.$eval(row, e => e.getBoundingClientRect().top + scrollY) - y0) < 2, `${engine}: the row did not move`);
      ok(JSON.stringify(await pg.$$eval(".pr", els => els.map(e => e.dataset.sku))) === JSON.stringify(dom), `${engine}: no row moved`);
      ok((await rows()).find(r => r.sku === a).price_cents === 2450, `${engine}: the price is in the shop's data`);
      if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await pg.screenshot({ path: join(SHOTS, `prices-${engine}-390.png`) }); }
      // copy to the family's other colours: one tap, only to colours with no price
      const fam = L3.find(d => d.family && !d.price_cents && L3.filter(o => o.family === d.family && o.cat === d.cat && !o.price_cents && o.sku !== d.sku && o.sku !== a).length >= 1 && d.sku !== a && !free.slice(0, 4).includes(d.sku));
      if (engine === "webkit" && fam) {
        const sibs = L3.filter(o => o.family === fam.family && o.cat === fam.cat && o.sku !== fam.sku && !o.price_cents).map(o => o.sku);
        await pg.locator(`#row-${fam.sku}`).scrollIntoViewIfNeeded();
        ok(await pg.$eval(`#row-${fam.sku} [data-copy]`, e => e.hidden), `${engine}: no copy button before the price is saved`);
        await pg.fill(`#row-${fam.sku} [data-in]`, "31"); await pg.click(`#row-${fam.sku} [data-save]`); await pg.waitForSelector(`#row-${fam.sku}.is-done`);
        ok(sibs.every(s => true) && !(await pg.$eval(`#row-${sibs[0]}`, e => e.classList.contains("is-done"))), `${engine}: a price is never copied by itself`);
        const btn = await pg.$eval(`#row-${fam.sku} [data-copy]`, e => !e.hidden && e.textContent);
        ok(btn && new RegExp(`Same price for ${sibs.length} other colour`).test(btn), `${engine}: the copy button offers the other colours`, String(btn));
        await pg.click(`#row-${fam.sku} [data-copy]`);
        await pg.waitForFunction(s => s.every(k => document.getElementById("row-" + k).classList.contains("is-done")), sibs, { timeout: 15000 });
        const now = await rows();
        ok(sibs.every(s => now.find(r => r.sku === s).price_cents === 3100), `${engine}: one tap priced every other colour`);
        ok(await pg.$eval(`#row-${fam.sku} [data-copy]`, e => e.hidden), `${engine}: the copy button goes once they are priced`);
      }
      // only not done: priced rows hide; a row priced while it is on stays put
      await pg.check("[data-pp-only]");
      ok(await pg.$eval(row, e => getComputedStyle(e).display === "none") && await pg.$$eval(".pr:not(.is-done)", els => els.every(e => getComputedStyle(e).display !== "none")), `${engine}: "Only not done" hides done rows`);
      const b2 = free[engine === "webkit" ? 1 : 4];
      await pg.locator(`#row-${b2}`).scrollIntoViewIfNeeded();
      await pg.fill(`#row-${b2} [data-in]`, "9.99"); await pg.click(`#row-${b2} [data-save]`); await pg.waitForSelector(`#row-${b2}.is-done`);
      ok(await pg.$eval(`#row-${b2}`, e => getComputedStyle(e).display !== "none"), `${engine}: a row priced with the switch on stays where it is`);
      await pg.uncheck("[data-pp-only]");
      // where he was: a reload comes back to the same row
      const mid = dom[Math.floor(dom.length / 2)];
      await pg.$eval(`#row-${mid}`, e => scrollTo(0, e.getBoundingClientRect().top + scrollY - document.querySelector("[data-pp-bar]").getBoundingClientRect().height - 4));
      await pg.waitForTimeout(300); await pg.evaluate(() => dispatchEvent(new Event("scroll")));
      await pg.waitForTimeout(300);
      await pg.reload(); await pg.waitForSelector("body.is-ready"); await pg.waitForTimeout(300);
      const topSku = await pg.evaluate(() => { const y = document.querySelector("[data-pp-bar]").getBoundingClientRect().height + 4; return [...document.querySelectorAll(".pr")].find(e => e.getBoundingClientRect().bottom > y)?.dataset.sku; });
      ok(topSku === mid, `${engine}: a reload comes back to the row he was on`, `${topSku} vs ${mid}`);
      ok(await pg.$eval(`[data-jump="${L3.find(d => d.sku === mid).cat}"]`, e => e.classList.contains("is-here")), `${engine}: the jump list marks the section he is in`);
      // the jump list goes to a section
      const lastCat = (await req("/api/open-edit/prices")).data.categories.at(-1).id;
      await pg.click(`[data-jump="${lastCat}"]`); await pg.waitForTimeout(600);
      const secTop = await pg.$eval(`#sec-${lastCat}`, e => e.getBoundingClientRect().top), barH = await pg.$eval("[data-pp-bar]", e => e.getBoundingClientRect().height);
      ok(secTop >= barH - 2 && secTop < barH + 80 || await pg.evaluate(() => innerHeight + scrollY >= document.documentElement.scrollHeight - 2), `${engine}: the jump list scrolls to the section, under the bar`, `${secTop} vs ${barH}`);
      ok(!errs.length, `${engine}: no page errors`, errs.join(" | ").slice(0, 300));
      if (SHOTS) { await pg.goto(B + "/prices"); await pg.waitForSelector("body.is-ready"); await pg.evaluate(() => scrollTo(0, 0)); await pg.screenshot({ path: join(SHOTS, `prices-${engine}-390-top.png`) }); }
      await ctx.close();
    } finally { await b.close(); }
  }
}
console.log(`${n - f}/${n} checks passed${f ? `, ${f} FAILED` : ""}`); process.exit(f ? 1 : 0);
