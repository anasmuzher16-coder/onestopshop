// The owner's one-time sign-up (src/setup.js, public/setup.*) on an iPhone (WebKit, iPhone 13 at 390), screen by screen, with a
// JPG of every screen into the folder named as the first argument (tools/ci-suites.mjs gives one). Needs the store (BASE), its
// --persist-to folder (PERSIST) and PIN_PEPPER, as ci-suites runs it. Changes local data.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const pw = createRequire(process.env.PW_FROM || "C:/dev/puckempire-arena/package.json")("playwright");
const B = (process.env.BASE || "http://127.0.0.1:4420").replace(/\/$/, ""), PERSIST = process.env.PERSIST, SHOTS = process.argv[2] || null;
let n = 0, f = 0; const ok = (c, msg, extra = "") => { n++; if (!c) { f++; console.log("FAIL", msg, extra); } };
if (!PERSIST) { console.log("FAIL set PERSIST"); process.exit(1); }
const WIN = process.platform === "win32", STORE = fileURLToPath(new URL("..", import.meta.url));
const WRANGLER = process.env.WRANGLER_JS || join(execFileSync(WIN ? "npm.cmd" : "npm", ["root", "-g"], { encoding: "utf8", shell: WIN }).trim(), "wrangler", "bin", "wrangler.js");
const sql = cmd => { const out = execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", "--local", "--persist-to", PERSIST, "--json", "--command", cmd], { cwd: STORE, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); return JSON.parse(out.slice(out.indexOf("["))).flatMap(r => r.results); };
const t = JSON.parse(execFileSync(process.execPath, [join(STORE, "tools", "setup-token.mjs"), "--persist-to", PERSIST, "--base", B], { encoding: "utf8" }).trim().split(/\r?\n/).pop());
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
// the token script writes the local files from outside the store, which can drop the store's next connection: one warm request first
for (let i = 0; i < 3; i++) { try { await fetch(B + "/api/setup/x"); break; } catch { await new Promise(r => setTimeout(r, 1000)); } }

const b = await pw.webkit.launch();
try {
  const c = await b.newContext({ ...pw.devices["iPhone 13"], extraHTTPHeaders: { "CF-Connecting-IP": "10.92.0.1" } }), p = await c.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  const shot = async (name, full = false) => { if (!SHOTS) return; await p.waitForTimeout(350); await p.screenshot({ path: join(SHOTS, name + ".jpg"), type: "jpeg", quality: 82, fullPage: full }); };
  const fits = async label => { const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok(w[0] <= w[1], label + ": no sideways scroll", JSON.stringify(w)); };
  const next = () => p.click("[data-next]");
  const h = () => p.locator(".su__h").innerText();
  await p.goto(t.link, { waitUntil: "networkidle" });
  ok(p.viewportSize().width === 390, "an iPhone at 390");
  await p.waitForSelector("[data-next]");
  ok(/Set up your shop app/.test(await h()) && await p.locator("[data-next]").innerText() === "Start", "it opens on one plain line and Start");
  const bb = await p.locator("[data-next]").boundingBox(); ok(bb.height >= 56 && bb.width >= 340, "the button is thumb-sized", JSON.stringify(bb));
  await fits("hello"); await shot("01-hello");

  const pick = async (name, value) => { await p.click(`label:has(> input[name="${name}"][value="${value}"])`); ok(await p.locator(`input[name="${name}"][value="${value}"]`).isChecked(), `${name}: ${value || "not sure yet"} is picked`); };
  const checked = name => p.$eval(`input[name="${name}"]:checked`, i => i.value);
  const step = () => p.locator("[data-step]").innerText();
  const go = async sel => { await next(); await p.waitForSelector(sel); await p.waitForTimeout(80); };
  const nextVisible = async label => { const b = await p.locator("[data-next]").boundingBox(); ok(b && b.y + b.height <= 664 + 1, label + ": the way forward is on screen without scrolling", JSON.stringify(b)); };
  await go("#name");
  ok(/first name/.test(await h()) && await step() === "1 of 17", "screen 1 of 17: just the name", await step());
  ok(await p.locator("#name").evaluate(e => parseFloat(getComputedStyle(e).fontSize)) >= 16, "fields are 16 px or more (iOS never zooms)");
  await next(); ok(/first name/.test(await p.locator("#name-err").innerText()), "an empty name is caught on the phone");
  await p.type("#name", "Anjel"); ok(await p.locator("#name-err").innerText() === "", "typing clears the old error"); await fits("you"); await shot("02-name");
  await go("#phone"); ok(/order texts/.test(await h()), "screen 2: the mobile number"); await p.fill("#phone", "519 555 0142"); await shot("03-mobile");
  await go("#pin");
  ok(/Pick your PIN/.test(await h()) && await p.locator("#pin").getAttribute("type") === "password" && await p.locator("#pin").getAttribute("inputmode") === "numeric", "screen 3: the PIN, hidden, number pad");
  await p.fill("#pin", "482915"); await p.fill("#pin2", "482916"); await next();
  ok(/don’t match/.test(await p.locator("#pin2-err").innerText()) && await p.locator("#pin2").getAttribute("aria-invalid") === "true", "two different PINs are caught");
  await shot("04-pin-mismatch");
  await p.fill("#pin2", "482915"); await p.click("[data-show]"); ok(await p.locator("#pin").getAttribute("type") === "text", "Show the numbers shows them"); await p.click("[data-show]");
  ok(!(await p.content()).includes("482915"), "the PIN is never written into the page's markup");
  await go("#etransfer_email"); ok(/e.transfers go/.test(await h()), "screen 4: the e-transfer email");
  await p.fill("#etransfer_email", "pay@shop.test"); await fits("money"); await shot("05-money");
  await go('input[name="autodeposit"]');
  ok(/Autodeposit/.test(await h()) && /fake/.test(await p.locator(".su__sub").innerText()) && await checked("autodeposit") === "no", "screen 5: Autodeposit, with the one-line why, Not yet picked");
  await pick("autodeposit", "yes"); await fits("autodeposit"); await nextVisible("autodeposit"); await shot("06-autodeposit");
  await go('input[name="alerts"]'); ok(await checked("alerts") === "no" && await p.locator("#shop_email").isHidden(), "screen 6: order emails, No picked, no field"); await shot("07-alerts");
  await go('input[name="day"]');
  const days = await p.$$eval('input[name="day"]', a => a.map(i => i.value + (i.checked ? "+" : "-")).join(" "));
  ok(days === "1+ 2+ 3+ 4+ 5+ 6+ 0-" && await p.locator("#from").inputValue() === "16" && await p.locator("#to").inputValue() === "20", "screen 7: Mon to Sat, 4 to 8 pm prefilled", days);
  await fits("days"); await shot("08-days");
  await go('input[name="drive"]');
  ok(/Who drives/.test(await h()) && await checked("drive") === "me" && await p.locator('[data-for="drive:byday"]').isHidden(), "screen 8: I do is picked; the turns stay shut");
  await nextVisible("drivers"); await shot("09-drivers");
  await pick("drive", "byday"); await p.fill("#driver2", "Sam"); ok(await p.locator(".su__dayrow").count() === 6 && await p.locator("[data-them]").first().innerText() === "Sam", "We take turns: a Me | Sam row per delivery day");
  await p.click('label:has(> input[name="d5"][value="them"])'); await p.click('label:has(> input[name="d6"][value="them"])'); await fits("drivers"); await shot("10-drivers-turns", true);
  await go('input[name="float"]');
  ok(/carry change/.test(await h()) && await checked("float") === "yes" && await p.locator("#floatAmt").inputValue() === "100", "screen 9: change, Yes $100 prefilled");
  await fits("float"); await nextVisible("float"); await shot("11-float");
  await go('input[name="till"]'); ok(/till/.test(await h()) && await checked("till") === "driver_till", "screen 10: the till, the driver picked"); await nextVisible("till"); await shot("12-till");
  await go("#min"); ok(await p.locator("#min").inputValue() === "25", "screen 11: $25 prefilled"); await shot("13-min");
  await go("#cap"); ok(await p.locator("#cap").innerText() === "3", "screen 12: 3 bowls prefilled");
  await p.click('[data-cap="1"]'); await p.click('[data-cap="-1"]'); ok(await p.locator("#cap").innerText() === "3", "the bowls stepper goes up and down"); await shot("14-bowls");
  await go('input[name="shisha"]'); ok(/Shisha on deliveries/.test(await h()) && await checked("shisha") === "0", "screen 13: shisha, Pickup only picked"); await nextVisible("shisha"); await shot("15-shisha");
  await go('input[name="backup"]');
  ok(await checked("backup") === "none" && /your order waits/.test(await p.locator(".su__quote").innerText()), "screen 14: Only me picked, with what customers see"); await shot("16-backup");
  await pick("backup", "someone"); await p.fill("#helper", "Sam");
  await go('input[name="legal"]'); ok(/business name/.test(await h()) && await checked("legal") === "later" && await p.locator("#legal_name").isHidden(), "screen 15: business name, I'll add them later picked");
  await nextVisible("legal"); await shot("17-legal");
  await pick("legal", "now"); await p.fill("#hst_number", "12345"); await next(); ok(/HST number/.test(await p.locator("#hst_number-err").innerText()), "a short HST number is caught");
  await p.fill("#hst_number", ""); await pick("legal", "later");
  await go("#pickup_hours");
  ok(await p.locator("#pickup_hours").inputValue() === "Mon to Sat 10 am to 9 pm, Sun 11 am to 7 pm", "screen 16: the footer's hours prefilled, all of it in view"); await fits("hours"); await shot("18-hours");
  await go("#shop_phone"); ok(await p.locator("#shop_phone").inputValue() === "519-255-2222" && await step() === "17 of 17", "screen 17: the shop phone prefilled"); await shot("19-phone");
  // back works, and keeps what was typed
  await p.click("[data-back]"); await p.waitForSelector("#pickup_hours"); await p.click("[data-back]"); await p.waitForSelector('input[name="legal"]'); await p.click("[data-back]"); await p.waitForSelector('input[name="backup"]');
  ok(await checked("backup") === "someone" && await p.locator("#helper").inputValue() === "Sam", "Back keeps the answers");
  await go('input[name="legal"]'); await go("#pickup_hours"); await go("#shop_phone");
  await go(".slip");
  const slip = await p.locator(".slip").innerText();
  ok(/Anjel/.test(slip) && /519 555 0142/.test(slip) && /pay@shop\.test, Autodeposit on/.test(slip) && /Mon to Sat, 4 to 8 pm/.test(slip) && /\$25/.test(slip) && /Sam can say yes to orders/.test(slip) && /Mon to Thu: you\. Fri and Sat: Sam/.test(slip) && /\$100/.test(slip) && /Pickup only/.test(slip) && /Later/.test(slip) && !/482915/.test(slip), "the slip reads everything back, never the PIN", slip.replace(/\s+/g, " "));
  ok(await p.locator(".slip").evaluate(e => getComputedStyle(e).backgroundColor) !== await p.evaluate(() => getComputedStyle(document.body).backgroundColor), "the slip is its own light paper");
  ok(/We switch them on together/.test(await p.locator(".su__off").innerText()) && await p.locator("[data-next]").innerText() === "That’s right", "the last screen: deliveries stay off, one That’s right");
  await fits("check"); await shot("20-check", true);
  // a line on the slip goes back to that one screen and Save comes straight back
  await p.click('[data-to="min"]'); await p.waitForSelector("#min"); ok(await p.locator("[data-next]").innerText() === "Save", "a slip line opens that screen with Save");
  await p.fill("#min", "30"); await go(".slip"); ok(/\$30/.test(await p.locator(".slip").innerText()), "Save comes back to the slip with the change");
  await p.click('[data-to="shisha"]'); await p.waitForSelector('input[name="shisha"]'); await pick("shisha", "1"); await go(".slip"); ok(/Delivered too/.test(await p.locator(".slip").innerText()), "shisha changed to delivered on the slip");
  await go(".su__h--big");
  ok(/All set, Anjel/.test(await h()) && await p.locator(".su__url").innerText() === "theonestopshop.ca/admin", "done: All set, with the address on its own line"); await fits("done"); await shot("21-done");
  const st = sql("SELECT name, role, can_confirm FROM staff ORDER BY id"), s = Object.fromEntries(sql("SELECT key, value FROM settings").map(r => [r.key, r.value]));
  ok(st.some(x => x.name === "Anjel" && x.role === "owner" && x.can_confirm === 1) && st.some(x => x.name === "Sam" && x.can_confirm === 1), "the phone's answers made his owner row and the helper", JSON.stringify(st));
  const want = { owner_phone: "519 555 0142", etransfer_email: "pay@shop.test", etransfer_autodeposit: "yes", shop_email: "", min_order_cents: "3000", delivery_window: "4 to 8 pm", delivery_days: "1,2,3,4,5,6", cap_bowls: "3",
    delivery_drivers: '{"1":"me","2":"me","3":"me","4":"me","5":"Sam","6":"Sam"}', cash_float_cents: "10000", till_cash: "driver_till", shisha_delivery: "1", orders_backup: "Sam", legal_name: "", hst_number: "",
    pickup_hours: "Mon to Sat 10 am to 9 pm, Sun 11 am to 7 pm", shop_phone: "519-255-2222", delivery_requests: "0" };
  ok(Object.entries(want).every(([k, v]) => s[k] === v) && !("setup_token_hash" in s), "the settings are saved as he answered, deliveries still off", JSON.stringify(Object.entries(want).filter(([k, v]) => s[k] !== v).map(([k]) => [k, s[k]])));
  ok(!errs.length, "no page errors in the flow", errs.join(" | ")); errs.length = 0;
  // the used link is itself a 404 answer, so the browser logs that one load
  await p.reload({ waitUntil: "networkidle" }); ok(/This link has been used/.test(await p.locator("h1").innerText()), "opening the link again: used"); await shot("22-used");
  ok(errs.every(e => /status of 404/.test(e)), "no page errors on the used page but its own 404", errs.join(" | "));
  await c.close();
} finally { await b.close(); }
console.log(f ? `${f} of ${n} FAILED` : `ALL ${n} PASSED`);
process.exit(f ? 1 : 0);
