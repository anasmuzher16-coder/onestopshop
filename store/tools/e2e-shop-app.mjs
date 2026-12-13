// The owner app in a real browser, phone size, Chrome and Safari's engine (WebKit, iPhone profile): a text's link opens the
// signed-in app (the SameSite=Strict cookie survives a link from another app), then an e-transfer delivery order goes
// Send it > It's in > Checked ID, handed over in exactly 3 owner taps. A second phone then sees "already done".
// Needs the store on 4420 (or BASE) with the stand-in map service and SAMPLES_TEST_ONLY=1, as tools/ci-suites.mjs runs it.
// node store/tools/e2e-shop-app.mjs [screenshotDir]   (screenshots are JPEGs, 390 wide at 2x)
import { samplesOn } from "./fixtures/samples-on.mjs";
import { createRequire } from "node:module"; import { readFileSync, mkdirSync } from "node:fs";
const pw = createRequire(process.env.PW_FROM || "C:/dev/puckempire-arena/package.json")("playwright");
const B = process.env.BASE || "http://127.0.0.1:4420", shots = process.argv[2], KEY = readFileSync(new URL("../.dev.vars", import.meta.url), "utf8").match(/ADMIN_KEY=(.+)/)[1].trim();
if (shots) mkdirSync(shots, { recursive: true });
let n = 0, f = 0; const t = (name, c, extra = "") => { n++; if (!c) { f++; console.log("FAIL", name, extra); } };
const J = (path, body, cookie, headers = {}) => fetch(B + path, { method: body ? "POST" : "GET", headers: { ...(body ? { "Content-Type": "application/json", "X-OSS-Admin": "1" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, data: await r.json().catch(() => null), r }));
await samplesOn(B, ["OSS-8004"]);
const ownerApi = (await fetch(B + "/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1" }, body: JSON.stringify({ passcode: KEY }) })).headers.get("set-cookie").split(";")[0];
await fetch(B + "/api/admin/app/settings", { method: "PUT", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: ownerApi }, body: JSON.stringify({ delivery_requests: "1", etransfer_email: "pay@shop.test" }) });
{ const p = (await J("/api/admin/products", null, ownerApi)).data.products.find(x => x.sku === "OSS-8004"); await J("/api/admin/products/OSS-8004/count", { counted: 40, seen: p.stock }, ownerApi); }
let ip = Date.now() % 200;
async function place(pay, name) {
  const body = { method: "ship", service: "local", pay, lines: [{ sku: "OSS-8004", qty: 1 }], name, email: `e2e-${ip}@example.com`, phone: "519-555-0144", postal: "N9A 1A1", address: { line1: "7 LZ4200W4200 St", city: "Windsor" } }, h = { "CF-Connecting-IP": `10.88.${++ip % 250}.1` };
  let r = await J("/api/orders", body, null, h); if (r.status === 409 && r.data.fee_cents !== undefined) r = await J("/api/orders", { ...body, delivery_fee_cents: r.data.fee_cents }, null, h);
  if (r.status !== 201) throw new Error("order not placed: " + JSON.stringify(r.data)); return r.data.order.id;
}
const shot = async (p, name) => { if (shots) await p.screenshot({ path: `${shots}/${name}.jpg`, type: "jpeg", quality: 82 }); };
for (const [engine, device] of [["chromium", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ["webkit", pw.devices["iPhone 13"]]]) {
  const b = await pw[engine].launch(), errs = [], tag = engine;
  try {
    const id = await place("etransfer", engine === "webkit" ? "Ahmed Khalil" : "Mira Haddad");
    const ctx = await b.newContext({ ...device });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    // sign in on the phone, kept
    await p.goto(B + "/admin", { waitUntil: "networkidle" });
    if (!(await p.locator("#passcode").count())) await p.click("[data-gate-swap]");
    await p.fill("#passcode", KEY); t(`${tag} the sign-in offers to keep the phone signed in, unticked until he ticks it`, await p.locator('input[name="keep"]').count() === 1 && !(await p.locator('input[name="keep"]').isChecked())); await p.check('input[name="keep"]');
    if (engine === "webkit") await shot(p, "00-sign-in");
    await p.click('button[type="submit"]'); await p.waitForSelector("[data-app]");
    // the text's link, opened from another app: a navigation from a page on another site (here about:blank, an opaque origin)
    const sms = await ctx.newPage(); await sms.setContent(`<a id="go" href="${B}/admin/o/${id}">${B}/admin/o/${id}</a>`);
    await Promise.all([sms.waitForURL(/\/admin\?o=/), sms.click("#go")]);
    await sms.waitForSelector(`[data-slip="${id}"]`, { timeout: 15000 }).catch(() => null);
    t(`${tag} a text's link opens the signed-in app on that order (SameSite=Strict holds)`, await sms.locator(`[data-slip="${id}"]`).count() === 1 && !(await sms.locator("[data-login]").count()), await sms.locator("#main").innerText().catch(() => ""));
    await sms.close();
    // the order card
    await p.goto(B + "/admin?o=" + id, { waitUntil: "networkidle" }); await p.waitForSelector(`[data-slip="${id}"]`);
    const card = await p.locator("[data-app]").innerText();
    t(`${tag} the card names the customer, the payment and the total`, /to send/.test(card) && /Paying by e-transfer/i.test(card) && /Total/.test(card) && /Checkered candle/.test(card), card.slice(0, 300));
    t(`${tag} the card has Send it, Ask the shop to look, Something's missing`, await p.locator('[data-a="send"]').count() === 1 && await p.locator('[data-a="ask"]').count() === 1 && await p.locator('[data-a="missing"]').count() === 1);
    t(`${tag} no sideways scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    { const h = await p.locator('[data-a="send"]').evaluate(e => e.getBoundingClientRect().height); t(`${tag} the yes is thumb-sized`, h >= 56, String(h)); }
    t(`${tag} the answers and Sold one sit fully on screen`, await p.evaluate(() => { const r = document.querySelector("[data-appbar]").getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top > innerHeight * 0.5; }), await p.evaluate(() => JSON.stringify([document.querySelector("[data-appbar]").getBoundingClientRect().bottom, innerHeight])));
    await shot(p, `${engine}-01-order`);
    if (engine === "webkit") { await p.click('[data-a="missing"]'); await p.waitForSelector("[data-pick]"); await p.locator("[data-pick]").first().evaluate(e => e.scrollIntoView({ block: "center" })); await p.click("[data-pick]", { timeout: 8000 }); await shot(p, "02-something-missing"); await p.goto(B + "/admin?o=" + id, { waitUntil: "networkidle" }); await p.waitForSelector(`[data-slip="${id}"]`); }
    // tap 1: Send it
    let taps = 0; const tap = async sel => { taps++; await p.locator(sel).first().click(); };
    await tap('[data-a="send"]'); await p.waitForSelector("[data-strip]:not([hidden])");
    t(`${tag} Send it shows an Undo strip`, /Sent\./.test(await p.locator("[data-strip]").innerText()) && await p.locator("[data-undo]").count() === 1);
    if (engine === "webkit") await shot(p, "03-sent-undo");
    // a second phone: the order is already sent
    { const two = await b.newContext({ ...device }), q = await two.newPage(); await q.goto(B + "/admin", { waitUntil: "networkidle" }); if (!(await q.locator("#passcode").count())) await q.click("[data-gate-swap]"); await q.fill("#passcode", KEY); await q.click('button[type="submit"]'); await q.waitForSelector("[data-app]");
      await q.goto(B + "/admin?o=" + id, { waitUntil: "networkidle" }); await q.waitForSelector("[data-app] .app__h");
      t(`${tag} a second phone sees who sent it`, /Owner sent|The owner sent/.test(await q.locator("[data-app]").innerText()) || /Is the money in/.test(await q.locator("[data-app]").innerText()), (await q.locator("[data-app]").innerText()).slice(0, 200)); await two.close(); }
    // tap 2: the money check
    await p.waitForSelector(`[data-a="money"][data-id="${id}"]`, { timeout: 15000 });
    if (engine === "webkit") await shot(p, "04-money-check");
    await tap(`[data-a="money"][data-id="${id}"]`);
    // the run, on its day (the test clock moves to the delivery day)
    const day = (await J(`/api/admin/orders/${id}`, null, ownerApi)).data.order.deliver_on;
    await ctx.setExtraHTTPHeaders({ "X-OSS-Test-Now": day + "T17:00:00Z" });
    await p.waitForTimeout(400); await p.goto(B + "/admin", { waitUntil: "networkidle" });
    await p.waitForSelector(`[data-a="handover"][data-id="${id}"]`, { timeout: 15000 });
    t(`${tag} the run says nothing to collect`, /Paid\. Nothing to collect/.test(await p.locator("[data-app]").innerText()));
    if (engine === "webkit") await shot(p, "05-run");
    await shot(p, `${engine}-05-run`);
    // tap 3: handed over
    await tap(`[data-a="handover"][data-id="${id}"]`); await p.waitForSelector("[data-strip]:not([hidden])");
    const o = (await J(`/api/admin/orders/${id}`, null, ownerApi)).data.order;
    t(`${tag} order > Send it > paid > delivered in ${taps} owner taps`, taps === 3 && o.status === "collected" && o.pay_status === "paid" && o.paid_by === "etransfer" && !!o.confirmed_at, JSON.stringify({ taps, s: o.status, p: o.pay_status }));
    await p.waitForTimeout(500); await p.goto(B + "/admin", { waitUntil: "networkidle" }); await p.waitForSelector("[data-app] .app__h");
    if (engine === "webkit") await shot(p, "06-after");
    // Sold one
    await p.click('[data-a="sold"]'); await p.waitForSelector("[data-tiles] .tile");
    if (engine === "webkit") await shot(p, "07-sold-one");
    await p.locator("[data-tiles] .tile").first().click(); await p.waitForSelector("[data-strip]:not([hidden])");
    t(`${tag} Sold one: one tap, then Undo`, /Sold 1:/.test(await p.locator("[data-strip]").innerText()));
    await p.click("[data-undo]"); await p.waitForTimeout(600); await p.keyboard.press("Escape");
    // More reaches the old back office
    await p.click(".more summary"); await p.click('[data-to="orders"]'); await p.waitForSelector("[data-tabs]:not([hidden])");
    t(`${tag} More opens the old orders list, nothing deleted`, await p.locator('[data-tab="orders"][aria-current="page"]').count() === 1);
    await ctx.setExtraHTTPHeaders({});
    // Today for the owner: the backup link, and "Sample numbers" because the seeded demo orders are in the figures (2026-12-13)
    await p.locator('[data-tab="home"]').click(); await p.waitForSelector(".hero__fig");
    t(`${tag} the owner's Today offers the backup and marks the demo's numbers as samples`, await p.locator('a[href="/api/admin/backup"]').count() === 1 && /Sample numbers/.test(await p.locator(".hero").textContent()));   // textContent: the label is set in capitals by CSS
    await ctx.close();
    // staff on the same phone (2026-12-13): the keep tick is on both sign-in forms because an owner-level person signs in by name
    // and PIN, but only the owner is kept, so a staff tick is answered out loud; Today's backup link is the owner's (staff get a 403)
    { const sname = engine === "webkit" ? "Rina" : "Rana";
      const made = await J("/api/admin/staff", { name: sname, pin: "583920" }, ownerApi); t(`${tag} the owner adds a staff member for the check`, made.status === 200 || made.status === 201, JSON.stringify(made.data));
      const sc = await b.newContext({ ...device }), sp = await sc.newPage(); sp.on("pageerror", e => errs.push(e.message));
      await sp.goto(B + "/admin", { waitUntil: "networkidle" }); if (await sp.locator("#passcode").count()) await sp.click("[data-gate-swap]");
      await sp.fill("#staffname", sname); await sp.fill("#pin", "583920");
      t(`${tag} the staff sign-in shows the keep tick too`, await sp.locator('input[name="keep"]').count() === 1); await sp.check('input[name="keep"]');
      await sp.click('button[type="submit"]'); await sp.waitForSelector("[data-app]");
      const said = await sp.waitForFunction(() => { const e = document.querySelector("[data-toast]"); return e && !e.hidden && /Only the owner stays signed in for 30 days\. You'll be signed out after 2 idle hours\./.test(e.textContent); }, null, { timeout: 8000 }).then(() => true, () => false);
      t(`${tag} staff who tick Keep me signed in are told only the owner is kept`, said, await sp.locator("[data-toast]").innerText().catch(() => ""));
      await sp.click(".more summary"); await sp.click('[data-to="home"]'); await sp.waitForSelector(".hero__fig");
      t(`${tag} staff see no Download a backup on Today`, await sp.locator('a[href="/api/admin/backup"]').count() === 0 && !/Download a backup/.test(await sp.locator("#main").innerText()));
      await sc.close();
    }
  } catch (e) { t(`${tag} finished the journey`, false, String(e.message).slice(0, 1500)); } finally { await b.close(); }
  t(`${tag} no page errors`, !errs.length, errs.slice(0, 3).join(" | "));
}
console.log(f ? `FAIL ${f}/${n}` : `PASS ${n}/${n}`); process.exit(f ? 1 : 0);
