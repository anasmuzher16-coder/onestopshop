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
// an item whose stored name has a double space and a no-break space (as pasted from a supplier): the editor must not send it back
const nm = P0.find(p => p.state === "sale" && !p.family && p.img && ![pick.sku, gone.sku].includes(p.sku) && p.cat !== pick.cat) || P0.find(p => p.state === "sale" && !p.family && ![pick.sku, gone.sku].includes(p.sku));
await sql(`UPDATE products SET name = 'Spaced  Name' || char(160) || 'Test 27 mm' WHERE sku = '${nm.sku}'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'name', '${nm.sku}')`);
// a long staff name, for the phone bar
const LONG = "Mohammed Al-Hassan", LPIN = "583014"; { const r = await J("/api/admin/staff", { method: "POST", body: { name: LONG, pin: LPIN }, cookie: OC, ip: "10.94.1.4" }); t("a staff member with a long name is added", r.status === 201, r.tx); }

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
    // design review, 2026-12-14: "Sam" is never "Sa…"; the switch sits centred in the row; no "· Customer" beside the name at any width (the switch says it)
    const cz = await p.evaluate(() => { const b = document.querySelector(".stbar__who b"), seg = document.querySelector(".stbar__seg").getBoundingClientRect(), bar = document.querySelector("[data-staff-bar]").getBoundingClientRect(), mo = document.querySelector(".stbar__mode");
      return { nameWhole: b.scrollWidth <= b.clientWidth + 1, off: Math.round(Math.abs((seg.top + seg.bottom) / 2 - (bar.top + bar.bottom) / 2) * 10) / 10, mode: !!mo && getComputedStyle(mo).display !== "none" }; });
    t(`${tag}: the name is whole, the switch centred in the bar, no view word beside the name`, cz.nameWhole && cz.off <= 1 && !cz.mode && await bar.locator(".stbar__say").evaluate(e => e.getBoundingClientRect().width <= 1), JSON.stringify(cz));
    await shot(p, `bar-customer-${engine}-${w}`);
    // the switch
    await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }), p.locator('[data-staff-view="staff"]').click()]);
    await p.waitForSelector("body[data-route]", { state: "attached" }); await p.waitForTimeout(500);
    t(`${tag}: Staff view is on after the switch`, await p.locator('[data-staff-bar][data-view="staff"]').count() === 1 && await p.locator('[data-staff-view="staff"][aria-pressed="true"]').count() === 1);
    await shot(p, `bar-staff-${engine}-${w}`);
    if (LIVE) { const out = await p.evaluate(() => [...document.querySelectorAll(".hero .piece")].filter(e => e.offsetParent).map(e => { const t = e.querySelector(".sticker--hidden"); if (!t) return null; const a = t.getBoundingClientRect(), b = e.getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1 && a.left >= 0 && a.right <= innerWidth ? null : [Math.round(a.left), Math.round(a.right), Math.round(b.left), Math.round(b.right)]; }).filter(Boolean));
      t(`${tag}: every hidden tag in the hero sits whole inside its slab`, !out.length, JSON.stringify(out));
      // pinned to the top right of its tile at every width (design review, 2026-12-14)
      const pin = await p.evaluate(() => [...document.querySelectorAll(".hero .piece")].filter(e => e.offsetParent && e.querySelector(".sticker--hidden")).map(e => { const a = e.querySelector(".sticker--hidden").getBoundingClientRect(), b = e.getBoundingClientRect(); return [Math.round(a.top - b.top), Math.round(b.right - a.right)]; }));
      t(`${tag}: hero hidden tags are pinned top right of their tiles`, pin.length > 0 && pin.every(([dt, dr]) => dt >= 0 && dt <= 48 && dr >= -1 && dr <= 48), JSON.stringify(pin));
      // no orphan wraps: each part of a tag is one line; narrow, the two lines are "Hidden" and the rest, with no dot
      const parts = await p.evaluate(() => [...document.querySelectorAll(".hero .piece .sticker--hidden")].filter(e => e.offsetParent).map(e => { const k = e.querySelector(".sticker__k"), v = e.querySelector(".sticker__v"), lh = x => parseFloat(getComputedStyle(x).fontSize) * 1.7, d = e.querySelector(".sticker__dot");
        return { k: k.getBoundingClientRect().height <= lh(k), v: !v || v.getBoundingClientRect().height <= lh(v), word: e.textContent.trim() === "Hidden", stacked: getComputedStyle(e).flexDirection === "column", dot: !!d && getComputedStyle(d).display !== "none", t: e.textContent }; }));
      t(`${tag}: hero tags never wrap mid-part; stacked ones drop the dot`, parts.length > 0 && parts.every(x => x.k && x.v && x.word && (!x.stacked || !x.dot)), JSON.stringify(parts));
      if (w >= 960) { const clash = await p.evaluate(() => { const wd = document.querySelector(".hero__word:not(.hero__word--comma)").getBoundingClientRect(); return [...document.querySelectorAll(".hero .piece .sticker--hidden")].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()).filter(r => r.bottom > wd.top + 2).map(r => Math.round(r.bottom)); });
        t(`${tag}: wide, the hero's hidden tags sit clear of the headline letters`, !clash.length, JSON.stringify(clash)); } }
    // a shelf: the hidden item's card says why it is not on the public site
    await go(p, `/shop/${pick.cat}`);
    const card = p.locator(`.card:has(a[href="/p/${pick.sku}"])`);
    await card.first().waitFor({ state: "attached", timeout: 15000 }).catch(() => {}); await card.first().evaluate(e => e.scrollIntoView({ block: "center" })).catch(() => {}); await p.waitForTimeout(400);   // the whole card, its line included, in the capture
    if (LIVE) {
      const line = card.locator(".card__hidden");
      t(`${tag}: the card's one short reason line says "Photo not approved"`, await line.count() === 1 && (await line.innerText()).trim() === "Photo not approved", await card.innerText().catch(() => "no card"));
      t(`${tag}: no per-card pickup line, no square bullets on the shelf`, await p.locator(".grid .card__pick").count() === 0 && await p.evaluate(() => [...document.querySelectorAll(".grid .card *")].every(e => { const b = getComputedStyle(e, "::before"); return !(b.content !== "none" && b.content !== "normal" && b.backgroundColor !== "rgba(0, 0, 0, 0)" && parseFloat(b.width) > 0 && parseFloat(b.width) < 12); })));
      t(`${tag}: and its tag says Hidden, nothing more (the reason line says why)`, /^Hidden$/.test((await card.locator(".sticker").textContent().catch(() => "")).trim()), await card.locator(".sticker").textContent().catch(() => ""));
      const tag2 = await card.locator(".sticker").evaluate(e => { const s = getComputedStyle(e), k = getComputedStyle(e.querySelector(".sticker__k")); return { bg: s.backgroundColor, fs: parseFloat(k.fontSize) }; }).catch(() => null);
      t(`${tag}: the tag is solid and its words at least 12px`, tag2 && tag2.bg !== "rgba(0, 0, 0, 0)" && tag2.bg !== "transparent" && tag2.fs >= 12, JSON.stringify(tag2));
    } else t(`${tag}: the preview shows nothing hidden (everything is public there)`, await p.locator(".card__hidden").count() === 0);
    t(`${tag}: no sideways scroll on the shelf`, await noSideScroll(p));
    await shot(p, `labels-card-${engine}-${w}`);
    // the item page: its line, the editor bar, and the price shown as the owner's
    await go(p, `/p/${pick.sku}`);
    await p.locator("[data-oe-bar]").waitFor({ timeout: 10000 }).catch(() => {});
    if (LIVE) { const info = await p.locator(".pdp__info").innerText();
      t(`${tag}: the item page is marked hidden (photo) and cannot be bought`, await p.locator('.pdp[data-hidden="photo"]').count() === 1 && await p.locator("[data-add]").count() === 0, info.slice(0, 300));
      t(`${tag}: each fact once: no reason line under the name, no "Coming soon", the price row is the price alone`, await p.locator(".pdp__hidden").count() === 0 && !/Coming soon|coming soon|hidden:|Not on the public site/i.test(info) && /Price\s+\$[\d.]+\s*\n/.test(info + "\n"), info);
      await p.waitForFunction(() => /\S/.test(document.querySelector("[data-oe-need]")?.textContent || ""), null, { timeout: 8000 }).catch(() => {});
      const need = await p.locator("[data-oe-need]").textContent().catch(() => "");
      t(`${tag}: the editor bar says what it waits on, never "Everything is filled in"`, /Waiting on: photo approval \(owner\)$/.test(need.trim()) && !/Everything is filled in|Info complete/.test(need), need);
      if (w < 960) t(`${tag}: on a phone the bottom bar's main button edits the item`, (await p.locator(".dock .dock__buy").textContent().catch(() => "")).trim() === "Edit this item" && await p.locator(".dock [data-oe-open]").count() === 1);
      // one Edit button on the page at every width (design review, 2026-12-14): the bottom bar's on a phone, the box's on a wide screen
      t(`${tag}: one Edit button in view`, await p.locator("[data-oe-open]:visible").count() === 1, await p.locator("[data-oe-open]:visible").count());
      if (w < 960) { const nx = await p.evaluate(() => { const a = document.querySelector("[data-oe-next]:not([hidden])"), d = document.querySelector(".dock"); if (!a || !d) return null; a.scrollIntoView({ block: "end" }); return Math.round(d.getBoundingClientRect().top - a.getBoundingClientRect().bottom); });
        t(`${tag}: "Next item that needs info" scrolled to clears the bottom bar`, nx === null || nx >= 0, nx);
        const nl = await p.evaluate(() => { const a = document.querySelector("[data-oe-next]:not([hidden])"), box = document.querySelector("[data-oe-bar]"); if (!a) return null; const r = document.createRange(); r.selectNodeContents(a); const t = r.getClientRects()[0], b = a.getBoundingClientRect(), x = box.getBoundingClientRect();
          return { h: Math.round(b.height), indent: Math.round(t.left - x.left), boxEnd: Math.round(document.querySelector(".dock").getBoundingClientRect().top - (box.getBoundingClientRect().bottom - scrollY + scrollY)) }; });
        t(`${tag}: "Next item that needs info" sits at the left of its box, a 44px target`, nl === null || (nl.h >= 44 && nl.indent <= 40), JSON.stringify(nl)); } }
    else t(`${tag}: on the preview it is on sale as usual`, await p.locator("[data-add]").count() >= 1);
    t(`${tag}: the editor bar says Staff edit`, (await p.locator(".oe-bar__k").textContent().catch(() => "")) === "Staff edit");
    await shot(p, `pdp-staff-${engine}-${w}`);
    {
      await p.locator("[data-oe-open]:visible").first().click(); const sheet = p.locator("dialog[data-oe-sheet][open]"); await sheet.waitFor({ timeout: 8000 });
      t(`${tag}: the price is the owner's: shown, not typed`, await p.getAttribute("#oe-price", "readonly") !== null && /Prices are set by the owner\./.test(await sheet.innerText()));
      // the kicker is the item number alone, whole; the bar above says who is signed in; the sheet opens on Name, not Close
      t(`${tag}: the editor's kicker is the item number alone, never split`, (await sheet.locator(".oe__meta").textContent().catch(() => "")).trim() === pick.sku && await sheet.locator(".oe__meta .nowrap").count() === 1);
      t(`${tag}: the editor opens with Name focused`, await p.evaluate(() => document.activeElement?.id) === "oe-name", await p.evaluate(() => document.activeElement?.className));
      t(`${tag}: the whole name shows in its field`, await p.evaluate(() => { const e = document.querySelector("#oe-name"); return e.tagName === "TEXTAREA" && e.scrollHeight <= e.clientHeight + 2 && e.value.length > 0; }));
      await sheet.evaluate(e => e.scrollTo(0, 0)); await shot(p, `editor-staff-${engine}-${w}`);
      // its states, captured: a field error, a save that fails, and (below) just saved
      const stock0 = await p.inputValue("#oe-stock"); await p.fill("#oe-stock", "abc"); await sheet.locator('button[data-then="stay"]').click(); await p.waitForTimeout(200);
      t(`${tag}: a wrong count says so under Stock, in place of its helper line`, /Stock is a whole number/.test(await sheet.locator("#oe-stock-say").textContent().catch(() => "")) && await sheet.locator("[data-oe-err]").isHidden() && await p.evaluate(() => { const i = document.querySelector("#oe-stock").getBoundingClientRect(), e = document.querySelector("#oe-stock-say").getBoundingClientRect(); return e.top >= i.bottom - 1 && e.top - i.bottom < 24; }) && await p.getAttribute("#oe-stock", "aria-invalid") === "true");
      await sheet.locator("#oe-stock-say").scrollIntoViewIfNeeded().catch(() => {}); await shot(p, `editor-fielderror-${engine}-${w}`);
      await p.route("**/api/item-edit/**", r => r.request().method() === "PUT" ? r.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : r.continue());
      const tried = stock0 === "7" ? "8" : "7"; await p.fill("#oe-stock", tried); await sheet.locator('button[data-then="stay"]').click(); await p.waitForTimeout(400);
      t(`${tag}: a save that fails says so and keeps what was typed`, /That did not save\. Try again\./.test(await sheet.locator("[data-oe-err]").textContent().catch(() => "")) && await p.inputValue("#oe-stock") === tried);
      await sheet.locator("[data-oe-err]").scrollIntoViewIfNeeded().catch(() => {}); await shot(p, `editor-saveerror-${engine}-${w}`);
      await p.unroute("**/api/item-edit/**"); await p.fill("#oe-stock", stock0); await p.evaluate(() => { const e = document.querySelector("[data-oe-err]"); e.hidden = true; e.textContent = ""; document.querySelector("#oe-stock").removeAttribute("aria-invalid"); });
      if (!(first || w === 1440)) { await sheet.locator("[data-oe-close]").click(); } else {
      // a count saves under his name and the page comes back in the staff view
      await p.fill("#oe-stock", String((+(await p.inputValue("#oe-stock")) || 0) + 1));   // a new number each run (they share one database)
      await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }), sheet.locator('button[data-then="stay"]').click()]);
      await p.waitForSelector("[data-oe-bar]", { timeout: 10000 }).catch(() => {});
      t(`${tag}: a count saves from the staff view`, /Saved/.test(await p.locator("[data-oe-said]").innerText().catch(() => "")) && await p.locator('[data-staff-bar][data-view="staff"]').count() === 1);
      await p.locator("[data-oe-said]").scrollIntoViewIfNeeded().catch(() => {}); await shot(p, `editor-saved-${engine}-${w}`);
    } }
    // an unpriced item opens in the staff view (on theonestopshop.ca a customer gets a 404 for it)
    if (tbd) { await go(p, `/p/${tbd.sku}`); t(`${tag}: an unpriced item opens in the staff view`, await p.locator(".pdp__name").count() === 1 && (!LIVE || await p.locator('.pdp[data-hidden="price"]').count() === 1));
      if (LIVE) { await p.waitForFunction(() => /\S/.test(document.querySelector("[data-oe-need]")?.textContent || ""), null, { timeout: 8000 }).catch(() => {});
        const need = (await p.locator("[data-oe-need]").textContent().catch(() => "")).trim();
        t(`${tag}: the unpriced item's box says "Waiting on: a price (owner)" once`, /Waiting on: a price \(owner\)$/.test(need) && (need.match(/price/g) || []).length === 1, need); }
      if (LIVE) { t(`${tag}: its tag says Hidden`, /^Hidden$/.test((await p.locator(".pdp__tile .sticker").textContent().catch(() => "")).trim())); await shot(p, `pdp-noprice-${engine}-${w}`);
        await go(p, `/shop/${tbd.cat}`); const c = p.locator(`.card:has(a[href="/p/${tbd.sku}"])`); await c.first().waitFor({ state: "attached", timeout: 15000 }).catch(() => {}); await c.first().evaluate(e => e.scrollIntoView({ block: "center" })).catch(() => {}); await p.waitForTimeout(400);
        t(`${tag}: the unpriced card says Hidden, and its line No price yet`, /^Hidden$/.test((await c.locator(".sticker").textContent().catch(() => "")).trim()) && (await c.locator(".card__hidden").innerText().catch(() => "")).trim() === "No price yet");
        await shot(p, `labels-noprice-card-${engine}-${w}`); } }
    // the one marked Remove: its card and page say so
    if (LIVE) { await go(p, `/shop/${gone.cat}`); const c = p.locator(`.card:has(a[href="/p/${gone.sku}"])`); await c.first().waitFor({ state: "attached", timeout: 15000 }).catch(() => {}); await c.first().evaluate(e => e.scrollIntoView({ block: "center" })).catch(() => {}); await p.waitForTimeout(400);
      t(`${tag}: the Remove card says Hidden, and its line Marked for removal`, /^Hidden$/.test((await c.locator(".sticker").textContent().catch(() => "")).trim()) && (await c.locator(".card__hidden").innerText().catch(() => "")).trim() === "Marked for removal" && (await c.locator(".card__name").innerText().catch(() => "")).trim() === `Unnamed item ${gone.sku}` && (await c.locator(".card__name .nowrap").textContent().catch(() => "")) === gone.sku, await c.innerText().catch(() => "no card"));
      await shot(p, `labels-remove-card-${engine}-${w}`);
      await go(p, `/p/${gone.sku}`); await p.locator("[data-oe-bar]").waitFor({ timeout: 10000 }).catch(() => {});
      await p.waitForFunction(() => /\S/.test(document.querySelector("[data-oe-need]")?.textContent || ""), null, { timeout: 8000 }).catch(() => {});
      const info = await p.locator(".pdp__info").innerText();
      const need = (await p.locator("[data-oe-need]").textContent().catch(() => "")).trim();
      t(`${tag}: the Remove page: a real title, never REMOVE, and one line "Waiting on: owner to confirm removal"`, (await p.locator(".pdp__name").innerText()).trim() === `Unnamed item ${gone.sku}` && !/\bREMOVE\b/.test(info) && /Waiting on: owner to confirm removal$/.test(need) && await p.locator(".pdp__name .nowrap").count() === 1 && !/Coming soon|hidden:/.test(info), need + " | " + info.slice(0, 300));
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
  // the editor: an untouched name is never sent (read the way the server reads it), and Enter in the name goes to the next field
  { const ctx = await browsers.webkit.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce" }), p = await ctx.newPage();
    await ctx.request.post(B + "/api/admin/login", { headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", "CF-Connecting-IP": "10.94.3.1" }, data: { name: "Sam", pin: PIN } });
    await ctx.addCookies([{ name: "oss_view", value: "staff", url: B }]);
    await go(p, `/p/${nm.sku}`); await p.locator("[data-oe-bar] [data-oe-open]").click(); await p.locator("dialog[data-oe-sheet][open]").waitFor({ timeout: 8000 });
    const shown = await p.inputValue("#oe-name");
    t("the editor shows the name with a no-break space between number and unit", /27\u00a0mm/.test(shown), JSON.stringify(shown));
    await p.focus("#oe-name"); await p.keyboard.press("End"); await p.keyboard.press("Enter");
    t("Enter in the name moves to the next field and adds no line break", await p.evaluate(() => document.activeElement?.id !== "oe-name" && /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || "")) && !/\n/.test(await p.inputValue("#oe-name")), await p.evaluate(() => document.activeElement?.id));
    let sent = null; p.on("request", r => { if (/\/api\/(item|open)-edit\//.test(r.url()) && r.method() !== "GET") sent = r.postData(); });
    await p.fill("#oe-stock", String((+(await p.inputValue("#oe-stock")) || 0) + 1));
    await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }), p.locator('dialog[data-oe-sheet] button[data-then="stay"]').click()]);
    t("a count saved from an item with a double-spaced, no-break-spaced name does not send the name", !!sent && !/"name"/.test(sent), sent);
    await ctx.close(); }
  // the bar with a long name: the name has the row's room and is cut gracefully only if it must; no view word beside it at any width
  // (round 5, design review 2026-12-14: the switch says the view)
  for (const [engine, w, h] of [["webkit", 375, 812], ["webkit", 540, 900], ["chromium", 834, 1112]]) { const ctx = await browsers[engine].newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, reducedMotion: "reduce" }), p = await ctx.newPage();
    await ctx.request.post(B + "/api/admin/login", { headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", "CF-Connecting-IP": "10.94.3." + w % 250 }, data: { name: LONG, pin: LPIN } });
    await go(p, "/");
    const m = await p.evaluate(() => { const r = q => document.querySelector(q)?.getBoundingClientRect(), b = r(".stbar__who b"), mo = r(".stbar__mode") || { width: 0, right: 0 }, seg = r(".stbar__seg"), ad = r(".stbar__admin"), bar = r("[data-staff-bar]"), me = document.querySelector(".stbar__mode"); return { name: Math.round(b.width), mode: me?.textContent.trim(), modeShown: !!me && getComputedStyle(me).display !== "none", modeW: Math.round(mo.width), modeR: Math.round(mo.right), whoR: Math.round(r(".stbar__who").right), modeCut: false, segL: Math.round(seg.left), adH: Math.round(ad.height), barH: Math.round(bar.height) }; });
    t(`long name at ${w}: the name gets the room (cut only if it must, never under ${w < 480 ? 80 : 140}px), no view word beside it, one row, Back office 44px`, m.name >= (w < 480 ? 80 : 140) && !m.modeShown && m.adH >= 44 && m.barH <= 56, JSON.stringify(m));
    await shot(p, `bar-longname-${engine}-${w}`);
    await ctx.close(); }
  // a customer (no session) never sees the bar or the editor, whatever the view cookie says
  { const b = browsers.webkit, ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addCookies([{ name: "oss_view", value: "staff", url: B }]);
    const p = await ctx.newPage(); await go(p, LIVE ? "/" : `/p/${pick.sku}`);
    t("a customer with oss_view=staff alone: no bar, no editor, no labels", await p.locator("[data-staff-bar], [data-oe-bar], .card__hidden, .pdp__hidden").count() === 0 && !(await p.evaluate(() => [...document.scripts].some(s => /open-edit/.test(s.src)))));
    await ctx.close(); }
  // the shipping copy under the weight ruling (owner, 2026-12-13: nobody weighs items; shipping across Canada comes at flat rates), as a
  // customer sees it: first with every order a pickup (no card, no delivery), then with local delivery requests on
  const OLD = /pack weight is being confirmed|packed weight|Weight TBD/i;
  // every mode the shipping page has (orders off, pickup only, local delivery, card on): no "packed weight" in any of its words. Card
  // on needs the Stripe keys this suite does not get, so its words are read from the page's source; the other three are seen below.
  { const src = readFileSync(new URL("../public/app.js", import.meta.url), "utf8"), page = src.slice(src.indexOf("function viewShipping"), src.indexOf("// ---------- chrome, sheet, router"));
    t("the shipping page's words, in every mode, never price shipping by packed weight or box size", page.length > 2000 && !/packed weight|box size|flat.rate/i.test(page), page.length); }
  const copyShots = async mode => { for (const [engine, w, h, scale] of RUNS.filter(([e, w]) => !(e === "chromium" && w === 390))) {
    const ctx = await browsers[engine].newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: "reduce" }), p = await ctx.newPage();
    await go(p, "/shipping"); const txt = await p.locator("#main").innerText();
    t(`${engine} ${w} ${mode}: the page heading is Pickup & delivery, its section heading Pickup`, (await p.locator(".shophead__h").first().textContent().catch(() => "")).trim() === "Pickup & delivery" && (await p.locator(".reading h2").allTextContents()).includes("Pickup"));
    if (mode === "pickup") t(`${engine} ${w}: pickup only, the page never says local delivery is open now`, !/Local delivery from \$10|Charcoal[^.]*: it stays pickup or local delivery/.test(txt), txt.slice(0, 600));
    t(`${engine} ${w} ${mode}: the shipping page promises no weight and never says how shipping will be priced`, !OLD.test(txt) && !/flat.rate/i.test(txt) && /shipping across Canada is coming/i.test(txt), txt.slice(0, 300));
    await p.waitForSelector('.shophead[data-fx="shipping"] .fx-obj', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300);
    const gap = await p.evaluate(() => { const o = document.querySelector('.shophead[data-fx="shipping"] .fx-obj'), h = document.querySelector(".shophead__h"); if (!o) return null; const r = document.createRange(); r.selectNodeContents(h); const B = o.getBoundingClientRect();
      const g = [...r.getClientRects()].filter(L => L.width > 4 && B.top < L.bottom - 4 && B.bottom > L.top + 4).map(L => B.left - L.right); return g.length ? Math.round(Math.min(...g)) : 999; });
    t(`${engine} ${w} ${mode}: the box keeps clear of the title`, gap === null || gap >= 24, gap);
    await shot(p, `copy-shipping-${mode}-${engine}-${w}`);
    // charcoal's band: "Pickup only." while every order is a pickup, "Pickup or local delivery only." once local delivery is on
    await go(p, "/shop/charcoal"); const band = (await p.locator(".shophead__n").first().innerText().catch(() => "")).replace(/\s+/g, " ");
    t(`${engine} ${w} ${mode}: the charcoal band says how it is bought in this mode`, mode === "delivery" ? /Pickup or local delivery only\./.test(band) : /Pickup only, at our Windsor counter for now\./.test(band), band);
    // the heading says it, so no bar and no card says it again there (design review, 2026-12-14); its line clears the coal pile
    t(`${engine} ${w} ${mode}: charcoal: no delivery bar, no per-card pickup line under a heading that says it`, await p.locator("[data-delivery-strip]").isHidden() && await p.locator(".grid .card__pick").count() === 0);
    const clear = await p.evaluate(() => { const o = document.querySelector('.shophead[data-cat="charcoal"] .fx-obj'), n = document.querySelector(".shophead__n"); if (!o || !n) return null; const r = document.createRange(); r.selectNodeContents(n); const B = o.getBoundingClientRect();
      return [...r.getClientRects()].filter(L => L.width > 4 && B.top < L.bottom - 2 && B.bottom > L.top + 2 && B.left < L.right && B.right > L.left).length; });
    t(`${engine} ${w} ${mode}: the charcoal line never runs under the coal`, clear === null || clear === 0, clear);
    await shot(p, `copy-charcoal-${mode}-${engine}-${w}`);
    // Everything, a mixed grid whose heading says nothing about it: a pickup-or-local item's card says so (breaker, 2026-12-14)
    if (mode === "delivery") { await go(p, "/shop"); await p.locator(".grid .card").first().waitFor({ timeout: 10000 }).catch(() => {});
      const picks = await p.locator(".grid .card__pick").count();
      const said = (await p.locator(".grid .card__pick").allTextContents()).map(x => x.trim());
      t(`${engine} ${w}: Everything, a mixed grid: pickup-or-local cards say so in the band's words`, picks > 0 && said.every(x => x === "Pickup or local delivery, for now" || x === "Pickup or local delivery only"), JSON.stringify([...new Set(said)])); }
    if (mode === "delivery") { const P = await mod(), x = P.find(q => q.weightTbd && q.state === "sale" && !(q.details && q.details.charcoal));
      if (x) { await go(p, `/p/${x.sku}`); const line = p.locator(".dline__sub").first(); await line.scrollIntoViewIfNeeded().catch(() => {}); const lt = await p.locator(".pdp__info").innerText();
        t(`${engine} ${w}: an item with no weight says pickup or local for now, shipping coming, never how it is priced`, !OLD.test(lt) && !/flat.rate/i.test(lt) && /Shipping across Canada is coming/.test(lt), lt.slice(0, 300));
        t(`${engine} ${w}: "Shipping across Canada is coming" said once, as the delivery panel's second line, nothing above the price`, ((await p.evaluate(() => { const c = document.querySelector(".pdp__info").cloneNode(true); c.querySelectorAll(".spec").forEach(e => e.remove()); return c.textContent; })).match(/Shipping across Canada is coming/g) || []).length === 1 && await p.locator(".pdp__info .dline--above").count() === 0 && /Shipping across Canada is coming/.test(await p.locator("button.dline .dline__sub").first().textContent().catch(() => "")), lt.slice(0, 400));
        // the panel asks in its own words, one line wide (design review, 2026-12-14)
        if (w >= 960) t(`${engine} ${w}: the delivery panel's action is one line, never the site bar's words`, await p.evaluate(() => { const a = document.querySelector("button.dline .dline__act"); if (!a) return true; const r = document.createRange(); r.selectNodeContents(a); return r.getClientRects().length === 1 && a.textContent.trim() !== "Check your postal code"; }));
        await p.locator(".pdp__price").scrollIntoViewIfNeeded().catch(() => {}); await shot(p, `copy-pdp-${engine}-${w}`); }
      else console.log(`note: no weightless item on sale in this scope (${S}) to capture`); }
    await ctx.close(); } };
  // what the server writes about an item (its description, the page text and its offer data), in the mode the shop is in
  // one item the shop has weighed, seeded here (nobody weighs items yet, so the seeded shop may have none): the server's words about a
  // shippable item are checked every run, never skipped (breaker, 2026-12-14)
  { const c = (await mod()).find(q => q.state === "sale" && !q.family && q.cat !== "shisha" && q.cat !== "charcoal" && !(q.details && (q.details.charcoal || q.details.tobacco)) && ![pick.sku, gone.sku, nm.sku].includes(q.sku));
    t("an item on sale to weigh, for the server's words", !!c);
    if (c) await sql(`UPDATE products SET weight_g = 400, ship_class = 'standard', details = json_set(CASE WHEN json_valid(details) THEN details ELSE '{}' END, '$.weighed', json('true')) WHERE sku = '${c.sku}'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'weigh', '${c.sku}')`); }
  const P1 = await mod(), shipper = P1.find(q => q.state === "sale" && !q.weightTbd && q.ship !== "pickup_only" && !(q.details && (q.details.charcoal || q.details.tobacco)) && q.cat !== "shisha");
  t("a shippable item on sale for the server's words", !!shipper);
  const served = async sku => { const h = await (await fetch(B + `/p/${sku}`, { headers: { Connection: "close" } })).text(); return { desc: (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "", ld: (h.match(/"availableDeliveryMethod":(\[[^\]]*\]|"[^"]*")/) || [])[1] || "", body: h }; };
  if (shipper) { const a = await served(shipper.sku);
    t("pickup only: the server says pickup, paid in the shop, and the offer is pickup only", /Pickup in Windsor, paid in the shop/.test(a.desc) && /OnSitePickup/.test(a.ld) && !/ParcelService/.test(a.ld), a.desc + " | " + a.ld); }
  await copyShots("pickup");
  // online orders off (the live site today): no page invites an online order, promises a pickup, a delivery run or how shipping will be
  // priced; each says orders are paused and to come to the counter (breaker, 2026-12-14). Home, Everything, an item and Pickup & delivery,
  // in pickup and in delivery mode, at 390 and 1440.
  const BAN = /order online|flat.rate|Next delivery|Free pickup|Your order is a request|We deliver |Local delivery from/i;
  const ordersOff = async mode => {
    await sql(`INSERT OR REPLACE INTO settings (key, value) VALUES ('orders_online', '0')`);
    const item = (await mod()).find(q => q.state === "sale" && q.stock > 0 && !q.family && q.cat !== "shisha");
    for (const [engine, w, h, scale] of [["webkit", 390, 844, 2], ["chromium", 1440, 900, 1]]) {
      const ctx = await browsers[engine].newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: "reduce" }), p = await ctx.newPage();
      for (const [path, name] of [["/", "home"], ["/shop", "shop"], [`/p/${item.sku}`, "pdp"], ["/shipping", "shipping"]]) {
        await go(p, path); const txt = await p.locator("#main").innerText() + "\n" + await p.locator("footer").innerText().catch(() => "");
        const md = await p.locator('meta[name="description"]').getAttribute("content").catch(() => "");
        t(`orders off ${mode} ${engine} ${w} ${path}: the page knows orders are off`, await p.locator('meta[name="oss-orders"][content="off"]').count() === 1);
        t(`orders off ${mode} ${engine} ${w} ${path}: no online order, pickup, delivery or shipping-price promise in the page or its description`, !BAN.test(txt) && !BAN.test(md) && !OLD.test(txt) && await p.locator("[data-delivery-strip]").isHidden(), (txt.match(new RegExp(".{0,60}(" + BAN.source + ").{0,40}", "i")) || [""])[0] + " | " + md);
        if (path !== "/shop") t(`orders off ${mode} ${engine} ${w} ${path}: it says orders are paused`, /Online orders are paused/.test(txt), txt.slice(0, 300));
        if (path === "/shipping") t(`orders off ${mode} ${engine} ${w}: the shipping page says to come to the counter, returns stand`, /760 Wyandotte/.test(txt) && /All sales are final/.test(txt) && /Online orders are paused/.test(md), md);
        await shot(p, `ordersoff-${mode}-${name}-${engine}-${w}`);
        if (path === "/shipping" && engine === "webkit") await shot(p, "copy-shipping-ordersoff-webkit-390");
      }
      await ctx.close(); }
    await sql(`DELETE FROM settings WHERE key = 'orders_online'`); };
  await ordersOff("pickup");
  await J("/api/admin/app/settings", { method: "PUT", body: { delivery_requests: "1", etransfer_email: "pay@shop.test" }, cookie: OC });
  if (shipper) {   // the settings change clears deliveryWays' 30 s memory (src/shopapp.js)
    const a = await served(shipper.sku);
    t("delivery on: the description, the page text and the offer say pickup or local delivery, never shipped, never pickup only", /Pickup in Windsor or local delivery near Windsor\./.test(a.desc) && !/Shipped across Canada|paid in the shop/.test(a.desc) && a.ld === "" && !/Shipped across Canada/.test(a.body.replace(/<script[\s\S]*?<\/script>/g, "")), a.desc + " | " + a.ld); }
  await copyShots("delivery");
  await ordersOff("delivery");
  // shisha with local delivery on and the owner's yes (shisha_delivery = 1): the server says it can be delivered, as the page does
  // (breaker, 2026-12-14: it said "paid in the shop" and OnSitePickup). One shisha is put on sale in this throwaway database.
  await sql(`UPDATE products SET price_cents = 1500, stock = 30, active = 1, listed = 1, photo_ok = 1 WHERE sku = (SELECT sku FROM products WHERE category_id = 'shisha' ORDER BY sku LIMIT 1); INSERT INTO audit_log (actor, action, target) VALUES ('test', 'shisha', 'on sale')`);
  { const sh = (await mod()).find(q => q.cat === "shisha" && q.state === "sale"); t("a shisha on sale", !!sh);
    if (sh) { const cat = async () => ((await (await fetch(B + "/shop/shisha", { headers: { Connection: "close" } })).text()).match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
      const held = await served(sh.sku), heldCat = await cat();
      t("shisha, delivery on, owner's no: pickup, paid in the shop", /Pickup in Windsor, paid in the shop/.test(held.desc) && /OnSitePickup/.test(held.ld) && /paid in the shop/.test(held.body.replace(/<script[\s\S]*?<\/script>/g, "")), held.desc + " | " + held.ld);
      t("shisha section, owner's no: paid in the shop", /paid in the shop/.test(heldCat), heldCat);
      t("shisha may go by local delivery", (await J("/api/admin/app/settings", { method: "PUT", body: { shisha_delivery: "1" }, cookie: OC })).status === 200);
      const a = await served(sh.sku), c = await cat(), body = a.body.replace(/<script[\s\S]*?<\/script>/g, "");
      t("shisha, delivery on, owner's yes: the description, the page text and the offer say pickup or local delivery, never paid in the shop or pickup only", /Pickup in Windsor or local delivery near Windsor/.test(a.desc) && !/paid in the shop/.test(a.desc) && a.ld === "" && !/paid in the shop/.test(body) && /local delivery near Windsor/.test(body), a.desc + " | " + a.ld);
      t("shisha section, owner's yes: never paid in the shop", !/paid in the shop/.test(c) && /local delivery/i.test(c), c);
      t("shisha back to pickup only", (await J("/api/admin/app/settings", { method: "PUT", body: { shisha_delivery: "0" }, cookie: OC })).status === 200);
      // the section's heading says how shisha is bought, as its cards do (band.js localOnly follows app.js; breaker, 2026-12-14)
      t("shisha may go by local delivery (for the band)", (await J("/api/admin/app/settings", { method: "PUT", body: { shisha_delivery: "1" }, cookie: OC })).status === 200);
      { const ctx = await browsers.webkit.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce" }), p = await ctx.newPage(); await go(p, "/shop/shisha");
        const band = (await p.locator(".shophead__n").first().innerText().catch(() => "")).replace(/\s+/g, " "), html = await (await fetch(B + "/shop/shisha", { headers: { Connection: "close" } })).text();
        t("shisha section, owner's yes: the band says pickup or local delivery, on the page and as served", /Pickup or local delivery, for now\./.test(band) && /Pickup or local delivery, for now\./.test(html), band); await shot(p, "copy-shisha-delivery-webkit-390"); await ctx.close(); }
      t("shisha back to pickup only, again", (await J("/api/admin/app/settings", { method: "PUT", body: { shisha_delivery: "0" }, cookie: OC })).status === 200); } }
  // the seeded shisha sale is undone, so nothing after this sees it
  await sql(`UPDATE products SET price_cents = 0, active = 0 WHERE sku = (SELECT sku FROM products WHERE category_id = 'shisha' ORDER BY sku LIMIT 1); INSERT INTO audit_log (actor, action, target) VALUES ('test', 'shisha', 'off sale')`);

} finally { for (const b of Object.values(browsers)) await b.close(); }
console.log(f ? `FAIL ${f} of ${n} checks` : `PASS ${n} checks`); process.exit(f ? 1 : 0);
