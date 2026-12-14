// The staff portal in a real browser (src/portal.js; plan C:\dev\oss-work\launch\PORTAL-BUILD-PLAN-2026-12-13.md): a staff member signed in
// to the back office sees the bar at the top of the storefront, switches to Staff view, sees the items theonestopshop.ca leaves out with
// "Not on the public site: ..." (theonestopshop.ca's settings: e2e-portal+live), opens the editor with the price shown as the owner's,
// and switches back to exactly what customers see. Safari's engine (WebKit) at the common phone widths, Chrome at 390, 834 and 1440.
// Needs BASE and PERSIST, as tools/ci-suites.mjs runs it.   node store/tools/e2e-portal.mjs [screenshotDir]   (changes local data)
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const pw = createRequire(process.env.PW_FROM || "C:/dev/puckempire-arena/package.json")("playwright");
const B = (process.env.BASE || "http://127.0.0.1:4420").replace(/\/$/, ""), SHOTS = process.argv[2] || null, PERSIST = process.env.PERSIST, LIVE = process.env.EXPECT_LIVE === "1";
const KEY = process.env.ADMIN_KEY || readFileSync(new URL("../.dev.vars", import.meta.url), "utf8").match(/ADMIN_KEY=(.+)/)[1].trim();
const S = LIVE ? "live" : "preview";
let n = 0, f = 0; const t = (name, c, extra = "") => { n++; if (!c) { f++; console.log("FAIL", `${S}: ${name}`, String(extra).slice(0, 300)); } };
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
if (!PERSIST) { console.log("FAIL e2e-portal needs PERSIST"); process.exit(1); }
const WIN = process.platform === "win32", STORE = fileURLToPath(new URL("..", import.meta.url));
const WRANGLER = process.env.WRANGLER_JS || join(execFileSync(WIN ? "npm.cmd" : "npm", ["root", "-g"], { encoding: "utf8", shell: WIN }).trim(), "wrangler", "bin", "wrangler.js");
const settle = async () => { for (let i = 0; i < 30; i++) { try { const r = await fetch(B + "/", { headers: { Connection: "close" } }); await r.arrayBuffer(); if (r.status === 200) return; } catch {} await new Promise(r => setTimeout(r, 500)); } };
const sql = async cmd => { execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", "--local", "--persist-to", PERSIST, "--json", "--command", cmd], { cwd: STORE, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); await settle(); };
const J = async (path, { method = "GET", body, cookie, ip = "10.94.0.2" } = {}) => { const r = await fetch(B + path, { method, headers: { "CF-Connecting-IP": ip, Connection: "close", ...(body ? { "Content-Type": "application/json", "X-OSS-Admin": "1" } : {}), ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined }); const tx = await r.text(); let data = null; try { data = JSON.parse(tx); } catch {} return { r, status: r.status, data, tx }; };
const mod = async () => (await import("data:text/javascript;base64," + Buffer.from(await (await fetch(B + "/api/catalog-module", { headers: { Connection: "close" } })).text()).toString("base64"))).PRODUCTS;

// the people: Sam (staff) is who the captures show
const own = await J("/api/admin/login", { method: "POST", body: { passcode: KEY }, ip: "10.94.1.1" }), OC = (own.r.headers.get("set-cookie") || "").match(/oss_admin=[a-f0-9]{64}/)?.[0];
t("the owner signs in", own.status === 200 && OC, own.tx);
const PIN = "472913"; { const r = await J("/api/admin/staff", { method: "POST", body: { name: "Sam", pin: PIN }, cookie: OC, ip: "10.94.1.2" }); t("Sam is added", r.status === 201, r.tx); }
// an item with a price and stock whose photo is not approved: on sale on the preview, left out of theonestopshop.ca (hidden: photo)
const P0 = await mod(), pick = P0.find(p => p.state === "sale" && p.stock > 2 && !p.family && p.img);
t("an item on sale to take its photo approval away", !!pick);
await sql(`UPDATE products SET photo_ok = 0 WHERE sku = '${pick.sku}'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'photo', '${pick.sku}')`);
// a second one marked Remove the way the shop does it (its name is REMOVE): left out of theonestopshop.ca (hidden: removed)
const gone = P0.find(p => p.state === "sale" && !p.family && p.img && p.sku !== pick.sku && p.cat === pick.cat) || P0.find(p => p.state === "sale" && !p.family && p.img && p.sku !== pick.sku);
t("an item on sale to mark Remove", !!gone);
await sql(`UPDATE products SET name = 'REMOVE' WHERE sku = '${gone.sku}'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'remove', '${gone.sku}')`);
// an unpriced one, found in the staff view's catalogue (theonestopshop.ca's own leaves it out)
const sam = await J("/api/admin/login", { method: "POST", body: { name: "Sam", pin: PIN }, ip: "10.94.1.3" }), SAM = (sam.r.headers.get("set-cookie") || "").match(/oss_admin=[a-f0-9]{64}/)?.[0];
const PS = (await import("data:text/javascript;base64," + Buffer.from(await (await fetch(B + "/api/catalog-module", { headers: { Connection: "close", Cookie: `${SAM}; oss_view=staff` } })).text()).toString("base64"))).PRODUCTS;
const tbd = PS.find(p => p.state === "tbd" && !p.family && !p.hidden?.startsWith("rem") && p.cat === pick.cat) || PS.find(p => p.state === "tbd" && !p.family && p.hidden !== "removed");
t("an unpriced item to show", !!tbd);

const go = async (p, path) => { await p.goto(B + path, { waitUntil: "domcontentloaded" }); await p.waitForSelector("body[data-route]", { state: "attached" }); await p.waitForTimeout(600); };
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, name + ".png") }); };
const noSideScroll = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
// [engine, width, height, scale]: Safari's engine at every common phone width, Chrome at 390 and the two wide ones
const RUNS = [["webkit", 390, 844, 2], ["webkit", 375, 812, 2], ["webkit", 393, 852, 2], ["webkit", 402, 874, 2], ["webkit", 430, 932, 2], ["webkit", 440, 956, 2], ["chromium", 390, 844, 2], ["chromium", 834, 1112, 1], ["chromium", 1440, 900, 1]];
const browsers = {};
try {
  for (const [engine, w, h, scale] of RUNS) {
    const b = browsers[engine] ||= await pw[engine].launch();
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: "reduce" }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message)); const tag = `${engine} ${w}`, first = engine === "webkit" && w === 390;
    // signed in the way the shop does it, in the back office; the browser keeps the cookie (SameSite=Strict, HttpOnly)
    const li = await ctx.request.post(B + "/api/admin/login", { headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", "CF-Connecting-IP": `10.94.2.${w % 250}` }, data: { name: "Sam", pin: PIN } });
    t(`${tag}: Sam signs in`, li.status() === 200, await li.text());
    // customer view first (the default): the bar is at the very top, above the header, and the catalogue is the public one
    await go(p, "/");
    const bar = p.locator("[data-staff-bar]"), bb = await bar.boundingBox(), top = await p.locator(".top").boundingBox();
    t(`${tag}: the bar is at the very top, above the header`, bb && top && bb.y === 0 && bb.y + bb.height <= top.y + 0.5, JSON.stringify({ bb, top }));
    // on a phone the one-row bar shows the name alone; "Signed in as" stays in the text that is read out (design review, 2026-12-13)
    t(`${tag}: customer view by default, his name shown`, await bar.getAttribute("data-view") === "customer" && (w < 480 ? await bar.locator(".stbar__who b").isVisible() && (await bar.locator(".stbar__who b").innerText()).trim() === "Sam" && await bar.locator(".stbar__as").evaluate(e => e.getBoundingClientRect().width <= 1) && /Signed in as Sam/.test(await bar.locator(".stbar__who").textContent()) : /Signed in as Sam/.test(await bar.innerText())) && await p.locator('[data-staff-view="customer"][aria-pressed="true"]').count() === 1);
    const btns = await p.locator("[data-staff-view]").evaluateAll(l => l.map(e => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }));
    t(`${tag}: both switches are big enough to tap`, btns.length === 2 && btns.every(([bw, bh]) => bh >= 44 && bw >= 88), JSON.stringify(btns));
    t(`${tag}: nothing scrolls sideways`, await noSideScroll(p));
    t(`${tag}: the bar is one row, about 48px`, bb && bb.height <= 56, JSON.stringify(bb));
    const row = await p.evaluate(() => [".stbar__who", ".stbar__seg", ".stbar__admin"].map(q => { const r = document.querySelector(q).getBoundingClientRect(); return [Math.round(r.top + r.height / 2), Math.round(r.width), Math.round(r.height)]; }));
    t(`${tag}: name, switch and Back office share the one row`, Math.max(...row.map(r => r[0])) - Math.min(...row.map(r => r[0])) <= 4 && row[0][1] >= 60, JSON.stringify(row));
    t(`${tag}: Back office is a 44px target`, row[2][1] >= 44 && row[2][2] >= 44, JSON.stringify(row[2]));
    t(`${tag}: his name is not cut off`, await p.evaluate(() => { const e = document.querySelector(".stbar__who"); return e.scrollWidth <= e.clientWidth + 1; }), await bar.innerText());
    await shot(p, `bar-customer-${engine}-${w}`);
    // the switch
    await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }), p.locator('[data-staff-view="staff"]').click()]);
    await p.waitForSelector("body[data-route]", { state: "attached" }); await p.waitForTimeout(500);
    t(`${tag}: Staff view is on after the switch`, await p.locator('[data-staff-bar][data-view="staff"]').count() === 1 && await p.locator('[data-staff-view="staff"][aria-pressed="true"]').count() === 1);
    await shot(p, `bar-staff-${engine}-${w}`);
    if (LIVE) { const out = await p.evaluate(() => [...document.querySelectorAll(".hero .piece")].filter(e => e.offsetParent).map(e => { const t = e.querySelector(".sticker--hidden"); if (!t) return null; const a = t.getBoundingClientRect(), b = e.getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1 && a.left >= 0 && a.right <= innerWidth ? null : [Math.round(a.left), Math.round(a.right), Math.round(b.left), Math.round(b.right)]; }).filter(Boolean));
      t(`${tag}: every hidden tag in the hero sits whole inside its slab`, !out.length, JSON.stringify(out)); }
    // a shelf: the hidden item's card says why it is not on the public site
    await go(p, `/shop/${pick.cat}`);
    const card = p.locator(`.card:has(a[href="/p/${pick.sku}"])`);
    await card.first().waitFor({ state: "attached", timeout: 15000 }).catch(() => {}); await card.first().evaluate(e => e.scrollIntoView({ block: "center" })).catch(() => {}); await p.waitForTimeout(400);   // the whole card, its line included, in the capture
    if (LIVE) {
      const line = card.locator(".card__hidden");
      t(`${tag}: the card says "Not on the public site: photo not approved"`, await line.count() === 1 && (await line.innerText()).trim() === "Not on the public site: photo not approved", await card.innerText().catch(() => "no card"));
      t(`${tag}: and its tag says Hidden · and the price`, /^Hidden ·\s*\$\d/.test((await card.locator(".sticker").textContent().catch(() => "")).trim()), await card.locator(".sticker").textContent().catch(() => ""));
      const tag2 = await card.locator(".sticker").evaluate(e => { const s = getComputedStyle(e), k = getComputedStyle(e.querySelector(".sticker__k")); return { bg: s.backgroundColor, fs: parseFloat(k.fontSize) }; }).catch(() => null);
      t(`${tag}: the tag is solid and its words at least 12px`, tag2 && tag2.bg !== "rgba(0, 0, 0, 0)" && tag2.bg !== "transparent" && tag2.fs >= 12, JSON.stringify(tag2));
    } else t(`${tag}: the preview shows nothing hidden (everything is public there)`, await p.locator(".card__hidden").count() === 0);
    t(`${tag}: no sideways scroll on the shelf`, await noSideScroll(p));
    await shot(p, `labels-card-${engine}-${w}`);
    // the item page: its line, the editor bar, and the price shown as the owner's
    await go(p, `/p/${pick.sku}`);
    await p.locator("[data-oe-bar]").waitFor({ timeout: 10000 }).catch(() => {});
    if (LIVE) { const info = await p.locator(".pdp__info").innerText();
      t(`${tag}: the item page says why it is not public`, (await p.locator(".pdp__hidden").innerText().catch(() => "")).trim() === "Not on the public site: photo not approved" && await p.locator("[data-add]").count() === 0, info.slice(0, 300));
      t(`${tag}: in the staff view it never says "Coming soon", and the price row says why it is hidden`, !/Coming soon|coming soon/.test(info) && /\$[\d.]+ \(hidden: photo not approved\)/.test(info), info);
      await p.waitForFunction(() => /\S/.test(document.querySelector("[data-oe-need]")?.textContent || ""), null, { timeout: 8000 }).catch(() => {});
      const need = await p.locator("[data-oe-need]").textContent().catch(() => "");
      t(`${tag}: the editor bar says what it waits on, never "Everything is filled in"`, /Waiting on: photo approval \(owner\)\./.test(need) && !/Everything is filled in/.test(need), need); }
    else t(`${tag}: on the preview it is on sale as usual`, await p.locator("[data-add]").count() >= 1);
    t(`${tag}: the editor bar says Staff edit`, (await p.locator(".oe-bar__k").textContent().catch(() => "")) === "Staff edit");
    await shot(p, `pdp-staff-${engine}-${w}`);
    {
      await p.locator("[data-oe-open]").click(); const sheet = p.locator("dialog[data-oe-sheet][open]"); await sheet.waitFor({ timeout: 8000 });
      t(`${tag}: the price is the owner's: shown, not typed`, await p.getAttribute("#oe-price", "readonly") !== null && /Prices are set by the owner\./.test(await sheet.innerText()));
      t(`${tag}: the editor says who is signed in`, /Signed in as Sam/.test(await sheet.locator(".oe__meta").innerText().catch(() => "")));
      t(`${tag}: the whole name shows in its field`, await p.evaluate(() => { const e = document.querySelector("#oe-name"); return e.tagName === "TEXTAREA" && e.scrollHeight <= e.clientHeight + 2 && e.value.length > 0; }));
      await sheet.evaluate(e => e.scrollTo(0, 0)); await shot(p, `editor-staff-${engine}-${w}`);
      if (!(first || w === 1440)) { await sheet.locator("[data-oe-close]").click(); } else {
      // a count saves under his name and the page comes back in the staff view
      await p.fill("#oe-stock", String((+(await p.inputValue("#oe-stock")) || 0) + 1));   // a new number each run (they share one database)
      await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }), sheet.locator('button[data-then="stay"]').click()]);
      await p.waitForSelector("[data-oe-bar]", { timeout: 10000 }).catch(() => {});
      t(`${tag}: a count saves from the staff view`, /Saved/.test(await p.locator("[data-oe-said]").innerText().catch(() => "")) && await p.locator('[data-staff-bar][data-view="staff"]').count() === 1);
    } }
    // an unpriced item opens in the staff view (on theonestopshop.ca a customer gets a 404 for it)
    if (tbd) { await go(p, `/p/${tbd.sku}`); t(`${tag}: an unpriced item opens in the staff view`, await p.locator(".pdp__name").count() === 1 && (!LIVE || /no price yet/.test(await p.locator(".pdp__hidden").innerText().catch(() => ""))));
      if (LIVE) { t(`${tag}: its tag says Hidden · No price`, /^Hidden ·\s*No price$/.test((await p.locator(".pdp__tile .sticker").textContent().catch(() => "")).trim())); await shot(p, `pdp-noprice-${engine}-${w}`);
        await go(p, `/shop/${tbd.cat}`); const c = p.locator(`.card:has(a[href="/p/${tbd.sku}"])`); await c.first().waitFor({ state: "attached", timeout: 15000 }).catch(() => {}); await c.first().evaluate(e => e.scrollIntoView({ block: "center" })).catch(() => {}); await p.waitForTimeout(400);
        t(`${tag}: the unpriced card says Hidden · No price`, /^Hidden ·\s*No price$/.test((await c.locator(".sticker").textContent().catch(() => "")).trim()) && /no price yet/.test(await c.locator(".card__hidden").innerText().catch(() => "")));
        await shot(p, `labels-noprice-card-${engine}-${w}`); } }
    // the one marked Remove: its card and page say so
    if (LIVE) { await go(p, `/shop/${gone.cat}`); const c = p.locator(`.card:has(a[href="/p/${gone.sku}"])`); await c.first().waitFor({ state: "attached", timeout: 15000 }).catch(() => {}); await c.first().evaluate(e => e.scrollIntoView({ block: "center" })).catch(() => {}); await p.waitForTimeout(400);
      t(`${tag}: the Remove card says Hidden · Remove`, /^Hidden ·\s*Remove$/.test((await c.locator(".sticker").textContent().catch(() => "")).trim()) && /marked Remove/.test(await c.locator(".card__hidden").innerText().catch(() => "")), await c.innerText().catch(() => "no card"));
      await shot(p, `labels-remove-card-${engine}-${w}`);
      await go(p, `/p/${gone.sku}`); await p.locator("[data-oe-bar]").waitFor({ timeout: 10000 }).catch(() => {});
      await p.waitForFunction(() => /\S/.test(document.querySelector("[data-oe-need]")?.textContent || ""), null, { timeout: 8000 }).catch(() => {});
      const info = await p.locator(".pdp__info").innerText();
      t(`${tag}: the Remove page says so, and its price row says why it is hidden`, /Marked Remove, so it stays off the public site\./.test(info) && /\(hidden: marked Remove\)/.test(info) && !/Coming soon/.test(info), info.slice(0, 400));
      await shot(p, `pdp-remove-${engine}-${w}`); }
    // back to Customer view: exactly what customers see
    await go(p, "/");
    await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }), p.locator('[data-staff-view="customer"]').click()]);
    await p.waitForSelector("body[data-route]", { state: "attached" }); await p.waitForTimeout(400);
    t(`${tag}: Customer view is back`, await p.locator('[data-staff-bar][data-view="customer"]').count() === 1);
    if (LIVE) { const r = await p.goto(B + `/p/${pick.sku}`, { waitUntil: "domcontentloaded" }); t(`${tag}: in Customer view the hidden item is a 404, as for a customer`, r.status() === 404, r.status()); }
    else { await go(p, `/p/${pick.sku}`); t(`${tag}: in Customer view no editor bar`, await p.locator("[data-oe-bar]").count() === 0); }
    t(`${tag}: no page errors`, !errs.length, errs.join(" | "));
    await ctx.close();
  }
  // a customer (no session) never sees the bar or the editor, whatever the view cookie says
  { const b = browsers.webkit, ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addCookies([{ name: "oss_view", value: "staff", url: B }]);
    const p = await ctx.newPage(); await go(p, LIVE ? "/" : `/p/${pick.sku}`);
    t("a customer with oss_view=staff alone: no bar, no editor, no labels", await p.locator("[data-staff-bar], [data-oe-bar], .card__hidden, .pdp__hidden").count() === 0 && !(await p.evaluate(() => [...document.scripts].some(s => /open-edit/.test(s.src)))));
    await ctx.close(); }
  // the shipping copy under the weight ruling (owner, 2026-12-13: nobody weighs items; shipping across Canada comes at flat rates), as a
  // customer sees it: first with every order a pickup (no card, no delivery), then with local delivery requests on
  const OLD = /pack weight is being confirmed|packed weight is known|Weight TBD/;
  const copyShots = async mode => { for (const [engine, w, h, scale] of RUNS.filter(([e, w]) => !(e === "chromium" && w === 390))) {
    const ctx = await browsers[engine].newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: "reduce" }), p = await ctx.newPage();
    await go(p, "/shipping"); const txt = await p.locator("#main").innerText();
    t(`${engine} ${w} ${mode}: the page heading is Pickup & delivery`, (await p.locator(".shophead__h").first().textContent().catch(() => "")).trim() === "Pickup & delivery");
    t(`${engine} ${w} ${mode}: the shipping page promises no weight, says flat rates`, !OLD.test(txt) && /flat rates/.test(txt), txt.slice(0, 300));
    await shot(p, `copy-shipping-${mode}-${engine}-${w}`);
    // charcoal's band: "Pickup only." while every order is a pickup, "Pickup or local delivery only." once local delivery is on
    await go(p, "/shop/charcoal"); const band = (await p.locator(".shophead__n").first().innerText().catch(() => "")).replace(/\s+/g, " ");
    t(`${engine} ${w} ${mode}: the charcoal band says how it is bought in this mode`, mode === "delivery" ? /Pickup or local delivery only\./.test(band) : /Pickup only\./.test(band), band);
    await shot(p, `copy-charcoal-${mode}-${engine}-${w}`);
    if (mode === "delivery") { const P = await mod(), x = P.find(q => q.weightTbd && q.state === "sale" && !(q.details && q.details.charcoal));
      if (x) { await go(p, `/p/${x.sku}`); const line = p.locator(".dline__sub").first(); await line.scrollIntoViewIfNeeded().catch(() => {}); const lt = await p.locator(".pdp__info").innerText();
        t(`${engine} ${w}: an item with no weight says pickup or local for now, flat-rate shipping coming`, !OLD.test(lt) && /flat rates/.test(lt), lt.slice(0, 300));
        t(`${engine} ${w}: flat rates said once, as the delivery panel's second line, nothing above the price`, ((await p.evaluate(() => { const c = document.querySelector(".pdp__info").cloneNode(true); c.querySelectorAll(".spec").forEach(e => e.remove()); return c.textContent; })).match(/flat rates/g) || []).length === 1 && await p.locator(".pdp__info .dline--above").count() === 0 && /flat rates/.test(await p.locator("button.dline .dline__sub").first().textContent().catch(() => "")), lt.slice(0, 400));
        await p.locator(".pdp__price").scrollIntoViewIfNeeded().catch(() => {}); await shot(p, `copy-pdp-${engine}-${w}`); }
      else console.log(`note: no weightless item on sale in this scope (${S}) to capture`); }
    await ctx.close(); } };
  await copyShots("pickup");
  await J("/api/admin/app/settings", { method: "PUT", body: { delivery_requests: "1", etransfer_email: "pay@shop.test" }, cookie: OC });
  await copyShots("delivery");
} finally { for (const b of Object.values(browsers)) await b.close(); }
console.log(f ? `FAIL ${f} of ${n} checks` : `PASS ${n} checks`); process.exit(f ? 1 : 0);
