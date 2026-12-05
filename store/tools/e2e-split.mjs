// Shisha in a delivery cart (roadmap 1.5), in a real browser and through the API. While the owner has not said shisha may go by our
// local delivery (settings shisha_delivery "0"), a delivery order can still carry shisha: those lines are pickup lines, held at the
// counter and paid there, and only the rest goes with the driver. Checks, on Chrome 390, Safari's engine (iPhone 13) and Chrome 1440:
//   cart      the shisha sits in its own "Picked up at the counter" group with the note; delivery and its fee follow the rest only
//   checkout  the same note and group; the total is the delivered lines, the counter's figure is shown apart with its tax
//   order     the server records which lines are pickup (order_items.pickup), prices the delivered lines alone (minimum, fee, tax,
//             total) and keeps the counter's figure (orders.counter_cents); a shisha-only delivery is refused; yes = no split
//   shop app  the order card lists the shisha under "Stays at the counter", the send text says what to pay there, and the run card
//             tells the driver to leave it at the shop (its item count leaves the shisha out)
// Needs the store (BASE) with the stand-in map service and its --persist-to folder (PERSIST), as tools/ci-suites.mjs runs it.
// Changes local data. node store/tools/e2e-split.mjs [screenshotDir]
import { samplesOn } from "./fixtures/samples-on.mjs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module"; import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url"; import { join } from "node:path";
import { orderTotals } from "../public/rates-core.js";
const pw = createRequire(process.env.PW_FROM || "C:/dev/puckempire-arena/package.json")("playwright");
const B = (process.env.BASE || "http://127.0.0.1:4420").replace(/\/$/, ""), shots = process.argv[2], PERSIST = process.env.PERSIST;
const KEY = process.env.ADMIN_KEY || readFileSync(new URL("../.dev.vars", import.meta.url), "utf8").match(/ADMIN_KEY=(.+)/)[1].trim();
if (shots) mkdirSync(shots, { recursive: true });
let n = 0, f = 0; const t = (name, c, extra = "") => { n++; if (!c) { f++; console.log("FAIL", name, String(extra).slice(0, 300)); } };
if (!PERSIST) { console.log("FAIL set PERSIST to the store's --persist-to folder"); process.exit(1); }
const WIN = process.platform === "win32", STORE = fileURLToPath(new URL("..", import.meta.url));
const WRANGLER = process.env.WRANGLER_JS || join(execFileSync(WIN ? "npm.cmd" : "npm", ["root", "-g"], { encoding: "utf8", shell: WIN }).trim(), "wrangler", "bin", "wrangler.js");
const sql = cmd => { const out = execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", "--local", "--persist-to", PERSIST, "--json", "--command", cmd], { cwd: STORE, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); return JSON.parse(out.slice(out.indexOf("["))).flatMap(r => r.results || []); };
const NOTE = "Shisha is pickup only. We'll hold it at the counter; pay when you pick it up.";
// each request on a fresh connection: the wrangler d1 calls between requests take seconds, and a kept-alive socket the store has
// closed meanwhile comes back as ECONNRESET (seen once on 2026-12-05); a network error is tried once more, never a refusal
const J = (path, body, cookie, headers = {}, method) => { const go = () => fetch(B + path, { method: method || (body ? "POST" : "GET"), headers: { Connection: "close", ...(body ? { "Content-Type": "application/json", "X-OSS-Admin": "1" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  return go().catch(() => go()).then(async r => { const text = await r.text(); let data = {}; try { data = JSON.parse(text); } catch {} return { status: r.status, data, text }; }); };

// a shisha on sale in this throwaway database only (the seeded shop may have none), priced so the cart is $200 or more with it and
// under $200 without it: the delivery fee then proves which lines it was worked out on
const SH = sql("SELECT sku, name FROM products WHERE category_id = 'shisha' ORDER BY sku LIMIT 1")[0];
t("a shisha row to test with", !!SH); if (!SH) process.exit(1);
sql(`UPDATE products SET price_cents = 15000, stock = 30, active = 1, listed = 1, photo_ok = 1 WHERE sku = '${SH.sku}'`);
await samplesOn(B, ["OSS-8004"]);
const owner = (await fetch(B + "/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1" }, body: JSON.stringify({ passcode: KEY }) })).headers.get("set-cookie").split(";")[0];
const settings = body => J("/api/admin/app/settings", body, owner, {}, "PUT");
{ const p = (await J("/api/admin/products", null, owner)).data.products.find(x => x.sku === "OSS-8004"); await J("/api/admin/products/OSS-8004/count", { counted: 60, seen: p.stock }, owner); }
t("deliveries on, shisha pickup only, no minimum", (await settings({ delivery_requests: "1", etransfer_email: "pay@shop.test", shisha_delivery: "0", min_order_cents: "0" })).status === 200);
const P = (await (await fetch(B + "/api/catalog-module")).text()).match(/"sku":"OSS-8004"[^}]*"price":([\d.]+)/), price = P ? Math.round(+P[1] * 100) : 5400;
const SENT = price * 2, HELD = 15000, COUNTER = orderTotals(HELD, 0, "ON").total;

// ---------- the API ----------
let ip = Date.now() % 200;
const place = async (lines, extra = {}) => {
  const body = { method: "ship", service: "local", pay: "cash", lines, name: "Rana Saleh", email: `split-${++ip}@example.com`, phone: "519-555-0144", postal: "N9A 1A1", address: { line1: "7 LZ4200W4200 St", city: "Windsor" }, ...extra }, h = { "CF-Connecting-IP": `10.77.${ip % 250}.1` };
  let r = await J("/api/orders", body, null, h); if (r.status === 409 && r.data.fee_cents !== undefined) r = await J("/api/orders", { ...body, delivery_fee_cents: r.data.fee_cents }, null, h); return r; };
const mixed = [{ sku: "OSS-8004", qty: 2 }, { sku: SH.sku, qty: 1 }];
{ // the minimum counts the delivered lines only
  await settings({ min_order_cents: String(SENT + 100) });
  const r = await place(mixed);
  t("the minimum is worked out on the delivered lines, not the shisha", r.status === 409 && r.data.min_cents === SENT + 100 && /not counting the shisha/.test(r.data.error || ""), r.text);
  await settings({ min_order_cents: "0" });
}
const whole = [];   // orders sent without a counter line (their own send, so the app's cards below are the split ones)
const r1 = await place(mixed);
t("a delivery order with shisha in it goes through", r1.status === 201 && r1.data.order?.request === true, r1.text);
const o1 = r1.data.order || {};
{ const items = o1.items || [], sh = items.find(i => i.sku === SH.sku), other = items.find(i => i.sku === "OSS-8004");
  t("the order says which line is pickup", sh?.pickup === true && !other?.pickup, JSON.stringify(items));
  t("the delivery fee is charged on the delivered lines (under $200 without the shisha)", o1.shipping_cents > 0, String(o1.shipping_cents));
  const want = orderTotals(SENT, o1.shipping_cents, "ON");
  t("subtotal, tax and total cover the delivered lines only", o1.subtotal_cents === SENT && o1.tax_cents === want.tax && o1.total_cents === want.total, JSON.stringify([o1.subtotal_cents, o1.tax_cents, o1.total_cents, want]));
  t("the counter's figure is the shisha with its tax", o1.counter?.subtotal_cents === HELD && o1.counter?.total_cents === COUNTER && o1.counter?.tax_cents === COUNTER - HELD, JSON.stringify(o1.counter)); }
{ const r = await place([{ sku: SH.sku, qty: 1 }]);
  t("a delivery order of shisha only is refused, naming the shisha", r.status === 409 && r.data.counter_only === true && r.data.sku === SH.sku && /Choose pickup/.test(r.data.error || ""), r.text); }
{ const r = await J("/api/admin/orders/" + o1.id, null, owner), its = r.data.items || r.data.order?.items || [];
  t("the back office record keeps the pickup line and the counter's figure", r.status === 200 && its.some(i => i.sku === SH.sku && i.pickup === 1) && its.some(i => i.sku === "OSS-8004" && i.pickup === 0) && (r.data.order || r.data).counter_cents === COUNTER, r.text.slice(0, 400)); }
{ const st = await J(o1.status_url.replace("/order/", "/api/order-status?id=").replace("?k=", "&k="));
  t("the customer's status link shows the pickup line and the counter's figure", st.status === 200 && st.data.order.items.some(i => i.sku === SH.sku && i.pickup === true) && st.data.order.counter_cents === COUNTER, st.text.slice(0, 300)); }
{ const h = await J("/api/admin/app/home", null, owner), o = (h.data.orders || []).find(x => x.id === o1.id);
  t("the shop app's order card data marks the shisha line pickup", !!o && o.lines.some(l => l.sku === SH.sku && l.pickup === true) && o.lines.some(l => l.sku === "OSS-8004" && !l.pickup) && o.counter_cents === COUNTER, JSON.stringify(o).slice(0, 400)); }
{ // the owner says yes: shisha goes by local delivery like everything else, and nothing is split
  await settings({ shisha_delivery: "1" });
  const r = await place(mixed), o = r.data.order || {};
  t("shisha yes: the same cart is delivered whole, no pickup line", r.status === 201 && !(o.items || []).some(i => i.pickup) && !o.counter && o.subtotal_cents === SENT + HELD, r.text.slice(0, 300));
  if (o.id) whole.push(o.id);
  await settings({ shisha_delivery: "0" });
}

// ---------- the browser ----------
await new Promise(r => setTimeout(r, 31000));   // the pages' delivery switch is kept 30 s per Worker (src/shopapp.js)
const placed = [o1.id];
const money = c => "$" + (c / 100).toFixed(2);
for (const [engine, tag, device] of [["chromium", "chromium-390", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ["webkit", "webkit-390", pw.devices["iPhone 13"]], ["chromium", "chromium-1440", { viewport: { width: 1440, height: 900 } }]]) {
  const b = await pw[engine].launch(), errs = [];
  try {
    const ctx = await b.newContext({ ...device, extraHTTPHeaders: { "CF-Connecting-IP": `10.78.${++ip % 250}.1` } }), p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${new URL(p.url()).pathname}: ${e.message}`));
    const snap = async name => { if (shots) await p.screenshot({ path: `${shots}/${tag}-${name}.png`, fullPage: true }); };
    await p.goto(B + "/", { waitUntil: "domcontentloaded" });
    await p.evaluate(([sku]) => { localStorage.clear(); localStorage.setItem("oss:strip-off", "true"); localStorage.setItem("oss:postal", JSON.stringify("N9A 1A1")); localStorage.setItem("oss:cart", JSON.stringify([{ sku: "OSS-8004", qty: 2 }, { sku, qty: 1 }])); }, [SH.sku]);
    await p.goto(B + "/cart", { waitUntil: "networkidle" }); await p.waitForSelector('input[name="ship"][value="local"]', { timeout: 15000 });
    await p.waitForFunction(() => /\$\d/.test(document.querySelector('input[name="ship"][value="local"]')?.closest(".opt")?.textContent || ""), null, { timeout: 12000 }).catch(() => {});
    const held = p.locator("[data-held]"), heldText = await held.innerText().catch(() => "");
    t(`${tag} cart: local delivery stays open with shisha in the cart`, await p.locator('input[name="ship"][value="local"]').isChecked());
    t(`${tag} cart: the shisha sits in its own counter group with the note`, await held.isVisible() && /Picked up at the counter/i.test(heldText) && heldText.includes(NOTE) && heldText.includes(SH.name.split(" ")[0]), heldText);
    t(`${tag} cart: the delivered list does not hold the shisha`, !(await p.locator(".cart > .lines").innerText()).includes(SH.sku));
    { const tot = await p.locator(".totals").innerText();
      t(`${tag} cart: items, delivery and total follow the delivered lines; the counter's shisha is shown apart`, tot.includes(money(SENT)) && /Delivery\s*\$10\.00/.test(tot) && /Shisha at the counter, before tax\s*\$150\.00/.test(tot) && !/Delivery\s*Free/.test(tot), tot); }
    t(`${tag} cart: no sideways scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await snap("cart");
    await p.goto(B + "/checkout", { waitUntil: "networkidle" }); await p.waitForSelector("[data-checkout]");
    { const note = await p.locator(".co__sum [data-held]").innerText().catch(() => ""), sum = await p.locator(".co__sum").innerText();
      t(`${tag} checkout: the counter pile names the shisha and says it is paid at the counter, once`, note.includes(NOTE) && note.includes(SH.name.split(" ")[0]) && (await p.locator("[data-checkout]").innerText()).split(NOTE).length === 2, note);
      t(`${tag} checkout: the summary lists the shisha under its own heading`, /Picked up at the counter/i.test(sum) && await p.locator(".co__sum .pile").count() === 1, sum.slice(0, 300));
      const total = +(await p.locator(".totals[data-total]").getAttribute("data-total")), want = orderTotals(SENT, 1000, "ON").total;
      t(`${tag} checkout: the total to pay is the delivered lines; the counter's figure is apart, tax included`, total === want && sum.includes(money(want)) && new RegExp(`Shisha at the counter, tax included\\s*\\${money(COUNTER)}`).test(sum), `${total} vs ${want}; ${sum.slice(-300)}`);
      t(`${tag} checkout: cash or e-transfer offered, the order can be sent`, await p.locator('input[name="pay"][value="cash"]').count() === 1 && await p.locator('[data-checkout] button[type="submit"]').isEnabled()); }
    t(`${tag} checkout: no sideways scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await snap("checkout");
    await p.fill("#co-name", "Rana Saleh"); await p.fill("#co-email", `split-b${ip}@example.com`); await p.fill("#co-phone", "519-555-0144"); await p.fill("#co-line1", "7 LZ4200W4200 St"); await p.fill("#co-city", "Windsor");
    await p.locator('input[name="pay"][value="cash"]').check({ force: true });
    const go = p.locator('[data-checkout] button[type="submit"]');
    for (let i = 0; i < 3 && !/\/order\/W/.test(p.url()); i++) { await go.click(); await p.waitForURL(/\/order\/W[A-Z0-9]{6}$/, { timeout: 6000 }).catch(() => {}); }
    t(`${tag} the order goes through`, /\/order\/W[A-Z0-9]{6}$/.test(p.url()), await p.locator("[data-co-err]").innerText().catch(() => p.url()));
    if (/\/order\/W/.test(p.url())) {
      const oid = new URL(p.url()).pathname.split("/").pop(); placed.push(oid); await p.waitForTimeout(500);
      const main = await p.locator("#main").innerText();
      t(`${tag} confirmation: the shisha under its own heading, the counter's figure apart, the note in the lead`, /Picked up at the counter/i.test(main) && main.includes(money(COUNTER)) && main.includes(NOTE), main.slice(0, 500));
      await snap("confirmation");
      const rec = await J("/api/admin/orders/" + oid, null, owner), its = rec.data.items || [];
      t(`${tag} the record of the browser's order: shisha pickup, the rest delivered, counter figure kept`, its.some(i => i.sku === SH.sku && i.pickup === 1) && its.some(i => i.sku === "OSS-8004" && i.pickup === 0) && (rec.data.order || {}).counter_cents === COUNTER && (rec.data.order || {}).subtotal_cents === SENT, rec.text.slice(0, 300));
    }
    // pickup chosen: the whole order is a pickup again, no group, paid at the counter
    await p.evaluate(([sku]) => { localStorage.setItem("oss:cart", JSON.stringify([{ sku: "OSS-8004", qty: 2 }, { sku, qty: 1 }])); localStorage.setItem("oss:ship", JSON.stringify("pickup")); }, [SH.sku]);
    await p.goto(B + "/cart", { waitUntil: "networkidle" }); await p.waitForSelector('input[name="ship"][value="pickup"]');
    t(`${tag} cart with pickup chosen: one list, no counter group, items at their full sum`, await p.locator("[data-held]").count() === 0 && (await p.locator(".totals").innerText()).includes(money(SENT + HELD)));
    t(`${tag} no page errors`, errs.length === 0, errs.join(" | "));
  } finally { await b.close(); }
}

// ---------- the shop app: order card, send text, run card ----------
{ const b = await pw.webkit.launch(), errs = [];
  try {
    const ctx = await b.newContext({ ...pw.devices["iPhone 13"] }), p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto(B + "/admin", { waitUntil: "networkidle" });
    if (!(await p.locator("#passcode").count())) await p.click("[data-gate-swap]");
    await p.fill("#passcode", KEY); await p.click('button[type="submit"]'); await p.waitForSelector("[data-app]");
    await p.goto(B + "/admin?o=" + o1.id, { waitUntil: "networkidle" }); await p.waitForSelector(`[data-slip="${o1.id}"]`);
    const card = await p.locator(`[data-slip="${o1.id}"]`).innerText(), stay = await p.locator(`[data-slip="${o1.id}"] [data-stay]`).innerText().catch(() => "");
    const stayList = await p.locator(`[data-slip="${o1.id}"] .slip__lines--stay`).innerText().catch(() => ""), goList = await p.locator(`[data-slip="${o1.id}"] .slip__lines`).first().innerText();
    t("shop app order card: the shisha is listed apart, under Stays at the counter", /Stays at the counter/.test(stay) && stayList.includes(SH.name.slice(0, 12)) && !goList.includes(SH.name.slice(0, 12)), card);
    t("shop app order card: delivery total and the counter's figure shown apart", /Delivery total/.test(card) && card.includes(money(o1.total_cents)) && /Shisha at the counter, paid at pickup/.test(card) && card.includes(money(COUNTER)), card);
    t("shop app: no sideways scroll", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (shots) await p.screenshot({ path: `${shots}/webkit-390-shopapp-order.png`, fullPage: true });
    // send every split order; the text says what is paid at the counter
    let text = "";
    for (const id of whole) await J(`/api/admin/app/orders/${id}/send`, { op: "whole-" + id + "-" + Date.now() }, owner);
    for (const id of placed) { const r = await J(`/api/admin/app/orders/${id}/send`, { op: "split-" + id + "-" + Date.now() }, owner); t(`send ${id} goes through`, r.status === 200, r.text.slice(0, 200)); if (id === o1.id) text = r.data.text || r.text; }
    t("the send text tells the customer the shisha waits at the counter, with what to pay there", text.includes(`Your shisha waits at the counter: pay ${money(COUNTER)} when you pick it up.`), text);
    const today = (await J("/api/admin/app/home", null, owner)).data.today;
    sql(`UPDATE orders SET deliver_on = '${today}' WHERE id IN (${placed.map(x => `'${x}'`).join(",")})`);
    const h = await J("/api/admin/app/home", null, owner), stop = (h.data.run || []).find(s => s.id === o1.id);
    t("run card data: the shisha is named to stay, and the item count leaves it out", !!stop && stop.units === 2 && stop.stays?.length === 1 && stop.stays[0].qty === 1, JSON.stringify(stop));
    await p.goto(B + "/admin", { waitUntil: "networkidle" }); await p.waitForSelector("[data-stop]", { timeout: 15000 }).catch(() => {});
    const runCard = await p.locator("[data-stop]").first().innerText().catch(() => "");
    t("run card: the shisha stays at the shop, the driver's count is the delivered items", /Stays at the counter\s*1 × /.test(runCard) && /\b2 items\b/i.test(runCard), runCard);
    if (shots) await p.screenshot({ path: `${shots}/webkit-390-shopapp-run.png`, fullPage: true });
    // the counter part's own end: the shop app lists it as waiting until it is picked up and paid, or put back on the shelf
    { const h2 = await J("/api/admin/app/home", null, owner), w = (h2.data.counter || []).find(x => x.id === o1.id);
      t("the shop app lists the shisha waiting at the counter after the send", !!w && w.counter_cents === COUNTER && w.items.length === 1, JSON.stringify(h2.data.counter).slice(0, 300));
      await p.goto(B + "/admin", { waitUntil: "networkidle" }); await p.waitForSelector("[data-counter-list]", { timeout: 15000 }).catch(() => {});
      t("the waiting list shows on the app with its Picked up button", /Stays at the counter/i.test(await p.locator("[data-counter-list]").innerText().catch(() => "")) && await p.locator(`[data-counter="${o1.id}"] [data-outcome="paid"]`).count() === 1);
      if (shots) await p.screenshot({ path: `${shots}/webkit-390-shopapp-counter.png`, fullPage: true });
      const before = sql(`SELECT stock FROM products WHERE sku = '${SH.sku}'`)[0].stock, op1 = "cp-" + Date.now();
      const paid = await J(`/api/admin/app/orders/${o1.id}/counter`, { outcome: "paid", op: op1 }, owner);
      t("picked up and paid at the counter is recorded once", paid.status === 200 && paid.data.cents === COUNTER && (await J(`/api/admin/app/orders/${o1.id}/counter`, { outcome: "paid", op: "cp2-" + Date.now() }, owner)).status === 409, paid.text);
      t("a lost answer tapped again with the same op is a replay, not an error", (await J(`/api/admin/app/orders/${o1.id}/counter`, { outcome: "paid", op: op1 }, owner)).data.replayed === true);
      t("picked up and paid leaves the stock count alone", sql(`SELECT stock FROM products WHERE sku = '${SH.sku}'`)[0].stock === before);
      t("once the counter part is ticked, the send cannot be undone", (await J(`/api/admin/app/orders/${o1.id}/unsend`, { op: "unsend-" + Date.now() }, owner)).status === 409);
      const cx = await J(`/api/admin/orders/${o1.id}/cancel`, { reason: "other", note: "Test cancel after counter", op: "cx-" + Date.now() }, owner);
      t("cancelling the delivered rest after the counter sale never puts the shisha back", cx.status === 200 && sql(`SELECT stock FROM products WHERE sku = '${SH.sku}'`)[0].stock === before, `${cx.status} ${cx.text.slice(0, 160)}`);
      const other = placed.find(x => x !== o1.id), s0 = sql(`SELECT stock FROM products WHERE sku = '${SH.sku}'`)[0].stock;
      t("a second split order to put back", !!other);
      if (other) { const back = await J(`/api/admin/app/orders/${other}/counter`, { outcome: "back", op: "cb-" + Date.now() }, owner), s1 = sql(`SELECT stock FROM products WHERE sku = '${SH.sku}'`)[0].stock;
        t("a shisha never collected goes back on the shelf, once", back.status === 200 && s1 === s0 + 1, `${back.text} ${s0} -> ${s1}`); }
      const h3 = await J("/api/admin/app/home", null, owner);
      t("finished counter pickups leave the waiting list", !(h3.data.counter || []).some(x => x.id === o1.id || x.id === other)); }
    t("shop app: no page errors", errs.length === 0, errs.join(" | "));
  } finally { await b.close(); }
}
console.log(f ? `FAIL ${f} of ${n} checks` : `PASS ${n} checks`); process.exit(f ? 1 : 0);
