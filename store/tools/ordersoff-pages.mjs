// Online orders off (settings orders_online = "0", the live site today; breaker, round 6): every page a shopper can reach says orders
// are paused, in the first screen, and nothing invites an online order, promises a pickup or a delivery run, or says how shipping will
// be priced. No cart button anywhere, the item and set pages call the counter instead, and every description says "paused".
// Shared by tools/e2e-portal.mjs (pickup and delivery modes) and tools/e2e-delivery.mjs (card mode), so all three modes run the same checks.
// Home, Everything, a section, an item, the set, a cart with something in it and the shipping page, at every common width, captured.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const WIN = process.platform === "win32", STORE = fileURLToPath(new URL("..", import.meta.url));
const BAN = /order online|flat.rate|Next delivery|Free pickup|Your order is a request|We deliver |Local delivery from|Add to cart|Add the set|picked up and paid|Pickup only, at our Windsor|Request pickup|same or next day|ready the same|packed weight|Weight TBD|pack weight is being confirmed|online order(?!s are paused)|pickup request|Buy again/i;
// the small print (terms, privacy) still sets out the rules for when orders open again; it only may not say orders are taken now
const BAN_DOCS = /order online|for now we sell for pickup|online orders are picked up|Add to cart|Buy again|local delivery and shipping|shipping within Canada|We deliver|every order is picked up|send a pickup request|Before you send/i;
export const WIDTHS = [["webkit", 375, 812, 2], ["webkit", 390, 844, 2], ["webkit", 393, 852, 2], ["webkit", 402, 874, 2], ["webkit", 430, 932, 2], ["webkit", 440, 956, 2], ["chromium", 834, 1112, 1], ["chromium", 1440, 900, 1]];

// sets the switch straight in the local database the store runs on (PERSIST, as tools/ci-suites.mjs passes it)
export function sqlFor(B, PERSIST) {
  const WRANGLER = process.env.WRANGLER_JS || join(execFileSync(WIN ? "npm.cmd" : "npm", ["root", "-g"], { encoding: "utf8", shell: WIN }).trim(), "wrangler", "bin", "wrangler.js");
  const settle = async () => { for (let i = 0; i < 30; i++) { try { const r = await fetch(B + "/", { headers: { Connection: "close" } }); await r.arrayBuffer(); if (r.status === 200) return; } catch {} await new Promise(r => setTimeout(r, 500)); } };
  return async cmd => { execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", "--local", "--persist-to", PERSIST, "--json", "--command", cmd], { cwd: STORE, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); await settle(); };
}

export async function ordersOffPages({ pw, B, mode, sql, t, shots, launch, needEmpty = false }) {   // needEmpty: the live-scope run, whose data has empty sections (the preview scope shows every section's items)
  await sql(`INSERT OR REPLACE INTO settings (key, value) VALUES ('orders_online', '0')`);
  const M = await import("data:text/javascript;base64," + Buffer.from(await (await fetch(B + "/api/catalog-module", { headers: { Connection: "close" } })).text()).toString("base64")), P = M.PRODUCTS;
  const emptyCat = (M.CATEGORIES || []).find(c => !P.some(q => q.cat === c.id));   // a section with nothing on the site yet, if the shop has one
  const item = P.find(q => q.state === "sale" && q.stock > 0 && !q.family && q.cat !== "shisha") || P.find(q => q.state === "sale" && q.stock > 0);
  t(`orders off ${mode}: an item on sale to look at`, !!item);
  if (needEmpty || emptyCat) t(`orders off ${mode}: a section with nothing on the site, to check its band (seed one if this data has none)`, !!emptyCat, (M.CATEGORIES || []).map(c => c.id).join(","));
  if (!item) { await sql(`DELETE FROM settings WHERE key = 'orders_online'`); return; }
  const pages = [["/", "home"], ["/shop", "shop"], [`/shop/${item.cat}`, "section"], ...(emptyCat ? [[`/shop/${emptyCat.id}`, "empty"]] : []), [`/p/${item.sku}`, "pdp"], ["/set", "set"], ["/cart", "cart"], ["/checkout", "checkout"], ["/account", "account"], ["/shipping", "shipping"], ["/terms", "terms"], ["/privacy", "privacy"]];
  // signed in, with a Kept item and a past order (round 7): the account page's own answers, stood in for so no email code is needed
  const ME = { signed_in: true, customer: { email: "kept@example.test", name: "Kept Tester", phone: "", address: {} }, favourites: [item.sku], alerts: [], loyalty: { on: false }, reminder: { days: null } };
  const ORDERS = { orders: [{ id: "WTEST01", created_at: new Date(Date.now() - 864e5 * 9).toISOString(), status: "collected", method: "pickup", total_cents: Math.round(item.price * 100), counter_cents: 0, items: [{ sku: item.sku, qty: 1, name: item.name }] }] };
  try {
    for (const [engine, w, h, scale] of WIDTHS) {
      const b = await launch(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: "reduce" }), p = await ctx.newPage(), tag = `orders off ${mode} ${engine} ${w}`;
      await ctx.addInitScript(sku => { try { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("oss:cart", JSON.stringify([{ sku, qty: 1 }])); sessionStorage.setItem("seeded", "1"); } } catch {} }, item.sku);   // a cart saved from before the pause
      for (const [path, name] of pages) {
        if (name === "account") { await p.route("**/api/account/me", r => r.fulfill({ contentType: "application/json", body: JSON.stringify(ME) })); await p.route("**/api/account/orders", r => r.fulfill({ contentType: "application/json", body: JSON.stringify(ORDERS) })); }
        await p.goto(B + path, { waitUntil: "domcontentloaded" }); await p.waitForSelector("body[data-route]", { state: "attached" }); await p.waitForTimeout(600);
        if (name === "account") t(`orders off ${mode} ${w}px: the account drew its Kept list before its text is read`, await p.waitForSelector(".saved__i", { timeout: 8000 }).then(() => true, () => false));   // the account draws after its answers come in; fail loudly if it never does
        const txt = await p.locator("#main").innerText() + "\n" + await p.locator(".dock").innerText().catch(() => "") + "\n" + await p.locator("footer").innerText().catch(() => "");
        const md = await p.locator('meta[name="description"]').getAttribute("content").catch(() => "") || "";
        const docs = name === "terms" || name === "privacy", ban = docs ? BAN_DOCS : BAN;
        t(`${tag} ${path}: the page knows orders are off`, await p.locator('meta[name="oss-orders"][content="off"]').count() === 1);
        t(`${tag} ${path}: no cart button, no pickup, delivery or shipping-price promise in the page or its description`, !ban.test(txt) && !ban.test(md) && await p.locator("[data-delivery-strip]").isHidden(), (txt.match(new RegExp(".{0,60}(" + ban.source + ").{0,40}", "i")) || [""])[0] + " | " + md.slice(0, 200));
        t(`${tag} ${path}: nothing on the page can add to the cart or change it`, await p.locator("[data-add], [data-add-set], [data-add-one], [data-again], [data-qty]").count() === 0 && await p.locator('a[href="/checkout"]').count() === 0, await p.locator("[data-add], [data-add-set]").count());
        if (!docs && name !== "checkout" && name !== "account") t(`${tag} ${path}: its description says orders are paused`, /paused/i.test(md), md);
        if (docs) t(`${tag} ${path}: the small print says online orders are paused`, /Online orders are paused/.test(txt), txt.slice(0, 300));
        if (name === "account") t(`${tag}: the account shows the Kept item and the past order, each with the counter's number instead of a cart button`, await p.locator(".saved__i").count() >= 1 && await p.locator(".ord").count() >= 1 && await p.locator('.saved__i a[href^="tel:"]').count() >= 1 && await p.locator('.ord a[href^="tel:"]').count() >= 1, txt.slice(0, 300));
        if (name === "cart") t(`${tag}: the paused cart shows each quantity, with no steppers and a Remove on each line`, await p.locator(".qty--fixed").count() >= 1 && await p.locator(".qty--fixed [data-remove]").count() >= 1 && /pieces? in your cart/.test(txt), txt.slice(0, 200));
        // the paused line is in the first screen, above the bottom bar on a phone
        const fold = await p.evaluate(() => { const dock = document.querySelector(".dock"), dr = dock && dock.offsetParent !== null ? dock.getBoundingClientRect() : null, limit = dr && dr.top < innerHeight ? dr.top : innerHeight;
          const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!/Online orders are paused/.test(n.textContent)) continue; const el = n.parentElement; if (!el || el.closest("footer") || !el.offsetParent) continue; const r = el.getBoundingClientRect(); if (r.top >= 0 && r.bottom <= limit) return { ok: true }; }
          return { ok: false, limit: Math.round(limit) }; });
        if (!docs && name !== "account" && name !== "checkout") t(`${tag} ${path}: "Online orders are paused" is in the first screen`, fold.ok, JSON.stringify(fold));
        if (name === "home") t(`${tag}: home's paused line calls the counter on one unbroken number`, await p.locator('.hero__p a[href^="tel:"].nowrap').count() === 1);
        if (name === "pdp" || name === "cart" || (name === "set" && await p.locator("[data-set-summary]").count())) t(`${tag} ${path}: a Call the counter button and a come-in line stand in for the cart button`, await p.locator('#main a.btn[href^="tel:"]').count() >= 1 && /Call the counter/.test(txt) && /come in/i.test(txt), txt.slice(0, 300));
        if (name === "pdp" && w < 960) t(`${tag}: the bottom bar calls the counter`, (await p.locator(".dock .dock__buy").first().textContent().catch(() => "")).trim() === "Call the counter");
        if (name === "cart") t(`${tag}: the cart offers no way of getting it, only the counter`, await p.locator(".pickline, .opts, .boxes, [data-pickup-choice]").count() === 0 && !/\bFree\b/.test(await p.locator("#main").innerText()), (await p.locator("#main").innerText()).slice(0, 300));
        if (name === "shipping") { const head = (await p.locator(".shophead__h").first().textContent().catch(() => "")).trim();
          t(`${tag}: the shipping page's heading promises no pickup or delivery`, head === "Buying from us" && /760 Wyandotte/.test(txt) && /All sales are final/.test(txt) && /Shipping across Canada is coming/.test(txt) && (txt.match(/Windsor counter/g) || []).length <= 1, head + " | " + txt.slice(0, 300)); }
        if (name === "account") { await p.unroute("**/api/account/me"); await p.unroute("**/api/account/orders"); }
        // a .btn is a flex box: a space before a child element is dropped ("Call519-255-2222"; breaker, round 7)
        { const bt = await p.locator(".btn").allInnerTexts(); t(`${tag} ${path}: no button runs its words into a number`, bt.every(x => !/[A-Za-z,]\d{3}-\d{3}-\d{4}/.test(x)), bt.join(" | ").slice(0, 200)); }
        if (shots) await p.screenshot({ path: join(shots, `ordersoff-${mode}-${name}-${engine}-${w}.png`) });
        if (shots && name === "shipping" && engine === "webkit" && w === 390 && mode === "pickup") await p.screenshot({ path: join(shots, "copy-shipping-ordersoff-webkit-390.png") });
      }
      await ctx.close();
    }
  } finally { await sql(`DELETE FROM settings WHERE key = 'orders_online'`); }
}
