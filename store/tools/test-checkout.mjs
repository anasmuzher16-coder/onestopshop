// Checkout checks against the running local store: the server prices the order itself, tax follows the province,
// stock comes down and never oversells, cologne cannot take the fast service, bad input is refused.
// node store/tools/test-checkout.mjs   (changes the local sample data: reseed afterwards)
import { samplesOn } from "./fixtures/samples-on.mjs";
import { withPhone } from "./fixtures/phone.mjs";
import { readFileSync } from "node:fs";
import { parsePostal, pack, quote } from "../../site/rates.js";
import { PRODUCTS } from "../../site/catalog.js";
import { fuelOn, cologneDeal, dealFor, dealOf, multibuyDeal, multibuyParts, dealWord, dropDeal, MULTIBUY } from "../public/rates-core.js";   // the fuel rate changes weekly: the sample engine is given this week's, so it still checks packing and rates
const B = process.env.BASE || "http://127.0.0.1:4420";
// the made-up sample rows this suite buys, switched back on in its own throwaway database (tools/fixtures/samples-on.mjs)
await samplesOn(B, ["OSS-2001", "OSS-7001", "OSS-7002", "OSS-7006", "OSS-7008", "OSS-8003", "OSS-8004"]);
const KEY = readFileSync(new URL("../.dev.vars", import.meta.url), "utf8").match(/ADMIN_KEY=(.+)/)[1].trim();
let n = 0, f = 0; const ok = (c, msg) => { n++; if (!c) { f++; console.log("FAIL", msg); } };
// each order comes from its own made-up address, as real shoppers do: the per-visitor order limits (src/guard.js) have their own checks in test-orders
const shopper = () => `10.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}`;
// each order is its own shopper's email too (one email places at most 5 orders in 10 minutes, src/guard.js); a retry with the same
// order key keeps the same email, so the retry checks still test what they did
let nth = 0; const ownMail = b => b && typeof b.email === "string" && /^(test|pay)@example\.com$/.test(b.email) ? { ...b, email: b.email.replace("@", "-" + (b.order_key || "n" + ++nth) + "@") } : b;   // a separate inbox, not a +tag: since 2026-11-27 +tags count as the same inbox for the order limits (src/guard.js normEmail)
// a counter pickup carries its customer's phone (needed while the shop's mail is off, 2026-11-27: tools/fixtures/phone.mjs)
const post = async body => { const r = await fetch(B + "/api/orders", { method: "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": shopper() }, body: JSON.stringify(withPhone(ownMail(body))) }); return { status: r.status, data: await r.json().catch(() => ({})) }; };
const stockOf = async sku => (await (await fetch(B + "/api/catalog")).json()).products.find(p => p.sku === sku)?.stock;
const who = { name: "Test Shopper", email: "test@example.com" }, to = { postal: "M5V 2T6", address: { line1: "1 Test Street", city: "Toronto" } };

// NO CARD KEYS (the live demo): pickup orders are paid at the counter; shipping and local delivery are refused with the
// shop's number before anything is priced or held, so the carrier pricing below cannot be reached and is checked with keys.
const CARD = /<meta name="oss-pay" content="card">/.test(await (await fetch(B + "/")).text());
if (!CARD) {
  const noKeys = r => r.status === 503 && r.data.pay_off === true && /519-255-2222/.test(r.data.error || "") && !r.data.order;
  const at = { pay: "at_pickup" }, s2001 = await stockOf("OSS-2001"), coalSku = "OSS-9104", c0 = await stockOf(coalSku);
  for (const [what, body] of [["a ship order to Toronto", { ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-2001", qty: 1 }] }],
    ["a ship order to Alberta", { ...who, postal: "T2P 1J9", address: { line1: "2 Test Ave", city: "Calgary" }, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-8003", qty: 1 }] }],
    ["a ship order to Quebec", { ...who, postal: "H2Y 1C6", address: { line1: "4 Rue Test", city: "Montreal" }, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-8004", qty: 1 }] }],
    ["cologne by Expedited", { ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-7001", qty: 1 }] }],
    ["charcoal by Canada Post", { ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: coalSku, qty: 1 }] }],
    ["charcoal by our local delivery", { ...who, phone: "519-555-0101", postal: "N9A 1A1", address: { line1: "7 D3000 Coal St", city: "Windsor" }, method: "ship", service: "local", delivery_fee_cents: 1000, lines: [{ sku: coalSku, qty: 1 }, { sku: "OSS-8003", qty: 1 }] }],
    ]) {
    const r = await post(body); ok(noKeys(r), `no keys: ${what} is refused with the shop's number: ${r.status} ${r.data.error || ""}`);
  }
  { const r = await post({ ...who, method: "pickup", lines: [{ sku: "OSS-8004", qty: 1 }] });
    ok(r.status === 503 && r.data.pay_off === true && /pay at the counter/i.test(r.data.error || "") && !r.data.order, "no keys: a card pickup is told to pay at the counter: " + r.status + " " + (r.data.error || "")); }
  ok((await stockOf("OSS-2001")) === s2001 && (await stockOf(coalSku)) === c0, "no keys: refused orders hold no stock");
  const pu = await post({ ...who, ...at, method: "pickup", lines: [{ sku: "OSS-8004", qty: 2 }, { sku: "OSS-2001", qty: 1 }] });
  ok(pu.status === 201 && pu.data.order.shipping_cents === 0 && pu.data.order.tax_cents === Math.round(pu.data.order.subtotal_cents * 0.13) && pu.data.order.subtotal_cents === 2 * (await (await fetch(B + "/api/catalog")).json()).products.find(p => p.sku === "OSS-8004").price_cents + 30900, "no keys: a pickup paid at the counter is free, Ontario tax, the database's prices: " + pu.status + " " + (pu.data.error || JSON.stringify(pu.data.order?.subtotal_cents)));
  // rewritten 2026-11-27: a counter pickup is a request; it takes no stock until the shop marks it ready (checked below)
  ok(pu.status === 201 && pu.data.order.request === true && (await stockOf("OSS-2001")) === s2001, "no keys: the counter order is a request and takes no stock when placed");
  // the cologne deal (rates-core.js cologneDeal, 2026-12-07): buy 1 get the 2nd 50% off, or buy 2 get the 3rd free, whichever saves more
  for (const [u, want] of [[[4000], 0], [[4000, 3000], 1500], [[4000, 3000, 2000], 2000], [[6000, 5000, 1000], 2500], [[6000, 5000, 4000, 3000, 2000, 1000], 5000], [[2499, 2499], 1250], [[], 0]])
    ok(cologneDeal(u) === want, `cologne deal on ${JSON.stringify(u)} saves ${want}, got ${cologneDeal(u)}`);
  ok(dealFor([{ cat: "cologne", cents: 4000, qty: 2 }, { cat: "bowls", cents: 9000, qty: 3 }]) === 2000, "the deal counts cologne units only, qty 2 as two");
  // the hose multi-buys (owner 2026-12-12: "1 for $2.50, 3 for $5, 10 for $10" and "1 for $4.99 / $5, 4 for $10", mix any of them)
  { const h = (sku, qty, cents = 250) => ({ sku, cat: "hoses", cents, qty }), T = MULTIBUY.find(g => g.id === "hose-250").tiers, F = MULTIBUY.find(g => g.id === "hose-500").tiers;
    for (const [n, want] of [[1, 0], [2, 0], [3, 250], [4, 250], [5, 250], [6, 500], [9, 750], [10, 1500], [11, 1500], [13, 1750], [20, 3000], [23, 3250]])
      ok(dealFor([h("OSS-120008", n)]) === want, `${n} $2.50 hoses save ${want}, got ${dealFor([h("OSS-120008", n)])}`);
    ok(dealFor([h("OSS-120008", 1), h("OSS-120011", 1), h("OSS-120033", 1)]) === 250, "three different $2.50 hoses mix into one 3 for $5");
    ok(dealFor([h("OSS-120003", 2, 499), h("OSS-120025", 2, 500)]) === 998, "two $4.99 and two $5 hoses are 4 for $10, saving 9.98");
    ok(dealFor([h("OSS-120003", 3, 499)]) === 0, "three $4.99 hoses get no deal");
    ok(dealFor([h("OSS-120008", 2), h("OSS-120003", 2, 499)]) === 0, "hoses from different deals never mix");
    ok(dealFor([h("OSS-999999", 10)]) === 0, "a hose outside the deals gets nothing");
    ok(dealFor([h("OSS-120008", 3), { sku: "OSS-160001", cat: "cologne", cents: 4000, qty: 2 }]) === 2250, "hose deal and cologne deal add up");
    ok(multibuyDeal([250, 250], T).saved === 0 && multibuyDeal([], T).saved === 0 && multibuyDeal([-5, NaN, 250], T).saved === 0, "too few, empty or junk units save nothing");
    ok(JSON.stringify(multibuyParts([h("OSS-120008", 16)])[0].used.sort((a, b) => b.n - a.n)) === JSON.stringify([{ n: 10, cents: 1000, k: 1 }, { n: 3, cents: 500, k: 2 }]), "16 hoses are one 10 for $10 and two 3 for $5");
    ok(multibuyDeal([500, 500, 500, 500], F).saved === 1000, "four $5 hoses save $10");
    ok(dealWord([{ sku: "OSS-120008", unit_cents: 250, qty: 3 }], 250) === "Hose deal", "a hose deal alone reads Hose deal");
    ok(dealWord([{ sku: "OSS-160001", unit_cents: 4000, qty: 2 }], 2000) === "Cologne deal", "a cologne deal alone reads Cologne deal");
    ok(dealWord([{ sku: "OSS-120008", unit_cents: 250, qty: 3 }, { sku: "OSS-160001", unit_cents: 4000, qty: 2 }], 2250) === "Deal", "both read Deal");
    // the shop drops missing lines (rates-core dropDeal, breakers 2026-12-12): what is left never costs more
    const X = { sku: "OSS-3003", cat: "bowls", cents: 2000, qty: 1 }, o1 = [h("OSS-120008", 9), h("OSS-120009", 1), X], d0 = dealFor(o1), nine = [h("OSS-120008", 9)];
    const tog = dropDeal(o1, nine, d0), s1 = [h("OSS-120008", 9), h("OSS-120009", 1)], d1 = dropDeal(o1, s1, d0), d2 = dropDeal(s1, nine, d1);
    ok(d0 === 1500 && d1 === 1500, "dropping the bowl leaves 10 hoses at $10");
    ok(tog === d2 && 2250 - tog === 900, `9 hoses left pay $9 whether dropped together or after (${2250 - tog}, ${2250 - d2})`);
    { const p5 = [h("OSS-120008", 10), h("OSS-120003", 2, 499), h("OSS-120025", 2, 500)]; ok(1998 - dropDeal(p5, p5.slice(1), dealFor(p5)) === 1000, "each deal keeps its own rate: the 4 for $10 hoses left still pay $10"); }
    ok(dealWord([{ sku: "OSS-120008", unit_cents: 250, qty: 9 }], tog) === "Deal", "hoses left paying less than their own deal read the plain word Deal");
    const m = [h("OSS-120003", 2, 499), h("OSS-120025", 2, 500)], dm = dealFor(m);
    ok(998 - dropDeal(m, [h("OSS-120003", 2, 499)], dm) === 499 && 1000 - dropDeal(m, [h("OSS-120025", 2, 500)], dm) === 501, "half the 4 for $10 hoses pay about half of $10");
    const c = [h("OSS-120008", 3), { sku: "OSS-160001", cat: "cologne", cents: 4000, qty: 2 }, { sku: "OSS-160002", cat: "cologne", cents: 3000, qty: 1 }], dc = dealFor(c);
    ok(dc === 3250 && dropDeal(c, c.slice(0, 2), dc) === dealFor(c.slice(0, 2)), "dropping a cologne works the cologne deal out again");
    ok(dropDeal(c, [h("OSS-120008", 2), c[1], c[2]], dc) === 3167, "dropping one of 3 hoses: the 2 left pay two thirds of $5");
    ok(dropDeal([X, { ...X, sku: "OSS-3004" }], [X], 0) === 0, "an order with no deal keeps none");
    for (const [n, k] of [[10, 1], [10, 4], [13, 2], [3, 1], [20, 9]]) { const a = [h("OSS-120008", n)], dd = dealFor(a), b = [h("OSS-120008", n - k)];
      ok((n - k) * 250 - dropDeal(a, b, dd) <= n * 250 - dd, `${n} hoses less ${k} never cost more than ${n}`); } }
  ok(dealOf({ subtotal_cents: 7000, shipping_cents: 0, tax_cents: 715, reward_cents: 0, total_cents: 6215 }) === 1500 && dealOf({ subtotal_cents: 7000, shipping_cents: 0, tax_cents: 910, total_cents: 7910 }) === 0, "an order's deal reads back from its figures, 0 before the deal");
  { const cat = (await (await fetch(B + "/api/catalog")).json()).products, pr = s => cat.find(p => p.sku === s).price_cents;
    const a = pr("OSS-7001"), b = pr("OSS-7002"), deal = Math.round(Math.min(a, b) / 2), tax = Math.round((a + b - deal) * 0.13);
    const r = await post({ ...who, ...at, method: "pickup", lines: [{ sku: "OSS-7001", qty: 1 }, { sku: "OSS-7002", qty: 1 }], expected_total_cents: a + b - deal + tax });
    ok(r.status === 201 && r.data.order.subtotal_cents === a + b && r.data.order.deal_cents === deal && r.data.order.tax_cents === tax && r.data.order.total_cents === a + b - deal + tax, `two colognes: the cheaper is half off before tax (${r.status} ${JSON.stringify(r.data.order && { s: r.data.order.subtotal_cents, d: r.data.order.deal_cents, t: r.data.order.total_cents })} want deal ${deal})`);
    const old = await post({ ...who, ...at, method: "pickup", lines: [{ sku: "OSS-7001", qty: 1 }, { sku: "OSS-7002", qty: 1 }], expected_total_cents: Math.round((a + b) * 1.13) });
    ok(old.status === 409 && old.data.repriced && old.data.repriced.deal_cents === deal && old.data.repriced.total_cents === a + b - deal + tax, "a page that showed the full price is repriced with the deal, nothing placed");
    const one = await post({ ...who, ...at, method: "pickup", lines: [{ sku: "OSS-7001", qty: 1 }, { sku: "OSS-8004", qty: 1 }] });
    ok(one.status === 201 && one.data.order.deal_cents === 0 && one.data.order.total_cents === Math.round(one.data.order.subtotal_cents * 1.13), "one cologne and a non-cologne item: no deal");
  }
  ok((await post({ ...who, ...at, method: "pickup", lines: [] })).status === 400, "empty cart refused");
  ok((await post({ ...who, ...at, method: "pickup", lines: [{ sku: "NOPE", qty: 1 }] })).status === 409, "unknown item refused");
  ok((await post({ ...who, ...at, method: "pickup", lines: [{ sku: "OSS-8004", qty: -2 }] })).status === 400, "negative quantity refused");
  ok((await post({ ...who, ...at, method: "pickup", lines: [{ sku: "OSS-8004", qty: 1.5 }] })).status !== 500, "odd quantity handled");
  ok((await post({ name: "", email: "x@y.ca", ...at, method: "pickup", lines: [{ sku: "OSS-8004", qty: 1 }] })).status === 400, "missing name refused");
  ok((await post({ name: "A", email: "not-an-email", ...at, method: "pickup", lines: [{ sku: "OSS-8004", qty: 1 }] })).status === 400, "bad email refused");
  ok((await post({ ...who, ...at, method: "pickup", lines: [{ sku: "OSS-7008", qty: 1 }] })).status === 409, "sold-out item refused");
  ok((await post({ ...who, ...at, method: "ship", service: "cp-exp", ...to, lines: [{ sku: "OSS-8004", qty: 1 }] })).status === 400, "paying at the counter is for pickup only");
  ok((await fetch(B + "/api/orders")).status === 405, "orders cannot be listed by the public");
  // three shoppers after the last ones: each request is taken (none blocks another); when the shop marks them ready at the same
  // moment, exactly one gets the stock and the other two are reported short, never oversold (rewritten 2026-11-27 for requests)
  const login = await fetch(B + "/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1" }, body: JSON.stringify({ passcode: KEY }) }), cookie = (login.headers.get("set-cookie") || "").split(";")[0];
  const last = await stockOf("OSS-7006"), race = await Promise.all([1, 2, 3].map((_, i) => post({ ...who, email: `last${i}-${Date.now()}@example.com`, ...at, method: "pickup", lines: [{ sku: "OSS-7006", qty: last }] })));
  ok(race.every(r => r.status === 201) && (await stockOf("OSS-7006")) === last, `three shoppers after the last ${last}: all three requests are taken, nothing held (${race.map(r => r.status).join(",")})`);
  const readies = await Promise.all(race.map(r => fetch(`${B}/api/admin/orders/${r.data.order.id}/status`, { method: "POST", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify({ status: "ready" }) }).then(async x => ({ status: x.status, data: await x.json().catch(() => ({})) }))));
  ok(readies.filter(r => r.status === 200).length === 1 && readies.filter(r => r.status === 409 && r.data.shortfall).length === 2 && (await stockOf("OSS-7006")) === 0, `marked ready at once, exactly one gets the last ${last}, two are reported short (${readies.map(r => r.status).join(",")})`);
  const orders = (await (await fetch(B + "/api/admin/orders", { headers: { Cookie: cookie } })).json()).orders;
  ok(pu.status === 201 && orders.some(o => o.id === pu.data.order.id && o.pay_status === "pay_at_pickup"), "the back office has the counter order, to be paid at pickup");
  // ---------- 2026-11-27: the shop's mail is NOT connected here (no RESEND_API_KEY): the store calls instead of emailing ----------
  { const adm = (path, body) => fetch(B + "/api/admin" + path, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, ...(body ? { body: JSON.stringify(body) } : {}) }).then(async x => ({ status: x.status, data: await x.json().catch(() => ({})) }));
    const home = await (await fetch(B + "/")).text();
    ok(/<meta name="oss-mail" content="off">/.test(home) && /<meta name="oss-req-hours" content="72">/.test(home), "mail off: every page says so (meta oss-mail off) with the request's 72 hours");
    const noPhone = await post({ ...who, ...at, phone: "", method: "pickup", lines: [{ sku: "OSS-8004", qty: 1 }] });
    ok(noPhone.status === 400 && noPhone.data.field === "phone" && noPhone.data.phone_needed === true && /call or text/.test(noPhone.data.error || "") && !noPhone.data.order, "mail off: a pickup request with no phone is refused, asking for one: " + noPhone.status + " " + (noPhone.data.error || ""));
    const short = await post({ ...who, ...at, phone: "555-0144", method: "pickup", lines: [{ sku: "OSS-8004", qty: 1 }] });
    ok(short.status === 400 && short.data.field === "phone", "mail off: a phone with no area code is refused: " + short.status);
    for (const fake of ["000-000-0000", "111-111-1111", "(519) 055-0144", "5195550144 1"]) { const r = await post({ ...who, ...at, phone: fake, method: "pickup", lines: [{ sku: "OSS-8004", qty: 1 }] }); ok(r.status === 400 && r.data.field === "phone", `mail off: "${fake}" is not a number the shop can call back: ${r.status}`); }
    const shipNote = await post({ ...who, ...at, method: "ship", service: "cp-exp", ...to, lines: [{ sku: "OSS-8004", qty: 1 }] });
    ok(shipNote.status === 400 && /Local delivery is switched off for the moment\./.test(shipNote.data.error || "") && !/Pay by card/.test(shipNote.data.error || ""), "card off, delivery off: paying at the counter for delivery says local delivery is switched off: " + (shipNote.data.error || ""));
    const rq = await post({ ...who, email: `call-${Date.now()}@example.com`, name: "Callie Morgan", ...at, phone: "(519) 555-0177", method: "pickup", lines: [{ sku: "OSS-8004", qty: 2 }] }), o = rq.data.order || {};
    ok(rq.status === 201 && o.notify === "call" && o.phone === "(519) 555-0177" && /^\/order\/W[A-Z0-9]{6}\?k=[a-f0-9]{32}$/.test(o.status_url || ""), "mail off: the request answers notify call, the phone to call and a status link: " + JSON.stringify({ notify: o.notify, phone: o.phone, url: o.status_url }));
    const k = (o.status_url || "").split("k=")[1] || "", st = async (id = o.id, key = k) => { const r = await fetch(`${B}/api/order-status?id=${id}&k=${key}`); return { status: r.status, data: await r.json().catch(() => ({})) }; };
    const s1 = await st();
    ok(s1.status === 200 && s1.data.order.status === "requested" && s1.data.order.first === "Callie" && s1.data.order.items[0]?.qty === 2 && s1.data.order.notify === "call", "the status link shows it as requested, with the first name and what was asked for: " + JSON.stringify(s1.data));
    // 2026-11-27 (fleet/flow-polish): the order's total is now shown on its page (what to bring to the counter); nothing else about money
    ok(!/callie-|call-\d|@example|555-0177|address|unit_|subtotal|tax|pay_session|pay_url/i.test(JSON.stringify(s1.data)) && (JSON.stringify(s1.data).match(/cents|price|paid|total/gi) || []).join() === "total,cents" && s1.data.order.total_cents === o.total_cents, "the status link carries no email, phone or address, and of the money only the order's total: " + JSON.stringify(s1.data));
    ok((await st(o.id, k.replace(/^./, c => c === "a" ? "b" : "a"))).status === 404 && (await st(o.id, "")).status === 404 && (await st(pu.data.order.id, k)).status === 404, "a wrong, missing or other order's key opens nothing");
    const page = await (await fetch(B + o.status_url)).text(), pageRes = await fetch(B + o.status_url);
    ok(pageRes.status === 200 && pageRes.headers.get("referrer-policy") === "no-referrer" && /noindex/.test(pageRes.headers.get("x-robots-tag") || "") && page.length > 0, "the status page opens, never sends its link onward and is never indexed");
    const today = await adm("/summary");
    ok(today.status === 200 && today.data.mail_on === false && today.data.todo.to_confirm >= 1 && today.data.confirm.some(c => c.id === o.id && c.name === "Callie Morgan" && c.phone === "(519) 555-0177" && c.units === 2), "Today lists the new request to confirm, with the name, phone and items: " + JSON.stringify(today.data.confirm?.find(c => c.id === o.id)));
    const rd = await adm(`/orders/${o.id}/status`, { status: "ready" });
    ok(rd.status === 200 && rd.data.call?.phone === "(519) 555-0177", "mail off: marking it ready tells staff to call the customer's phone: " + JSON.stringify(rd.data));
    const s2 = await st();
    ok(s2.data.order?.status === "ready" && /^\d{4}-/.test(s2.data.order.held_until || ""), "the status link shows ready, and until when it is held: " + JSON.stringify(s2.data.order));
    await adm(`/orders/${o.id}/cancel`, { reason: "customer", op: crypto.randomUUID() });
    ok((await st()).data.order?.status === "cancelled", "and cancelled once the shop cancels it");
    const bad = await fetch(`${B}/api/order-status?id=${o.id}&k=${k}`, { method: "POST" });
    ok(bad.status === 405, "the status link only reads"); }
  const cat = await (await fetch(B + "/api/catalog")).json(), coal = cat.products.filter(p => p.category_id === "charcoal" && JSON.parse(p.details).charcoal === true);
  // the count comes from the data: every charcoal row on view in the back office is in the public feed (69 priced packs, the
  // Duracubes 72 box OSS-150001 since 2026-11-27, and the Titanium single rolls OSS-9510..9512 put on view by allnow-2026-11-29.sql)
  { const back = (await (await fetch(B + "/api/admin/products", { headers: { "X-OSS-Admin": "1", Cookie: cookie } })).json()).products
      .filter(p => p.category_id === "charcoal" && JSON.parse(p.details || "{}").charcoal === true && (p.active === 1 || p.listed === 1) && p.availability !== "dropped");
    ok(coal.length === 73 && back.length === 73 && coal.every(p => p.ship_class === "pickup_only"), `the Charcoal section holds every charcoal item on view (${back.length} in the back office, exactly 73: 69 listed, the Duracubes box, the 3 Titanium single rolls), all pickup or local delivery only: ${coal.length}`);
    ok(coal.filter(p => !p.for_sale).map(p => p.sku).sort().join() === "OSS-150001,OSS-9510,OSS-9511,OSS-9512", "the only charcoal not for sale yet is the unpriced Duracubes 72 box and the 3 Titanium single rolls: " + coal.filter(p => !p.for_sale).map(p => p.sku).join(",")); }
  const coalOk = await post({ ...who, ...at, method: "pickup", lines: [{ sku: coalSku, qty: 1 }, { sku: "OSS-8003", qty: 1 }] });
  ok(coalOk.status === 201 && coalOk.data.order.subtotal_cents === 1199 + 2195 && !/\bage\b|photo id|legal age|age_/i.test(JSON.stringify(coalOk.data)), "charcoal picked up and paid at the counter, at the shop's price, no age step: " + coalOk.status + " " + (coalOk.data.error || ""));
  if (coalOk.status === 201) {
    const seen = await (await fetch(B + "/api/admin/orders/" + coalOk.data.order.id, { headers: { Cookie: cookie } })).json();
    ok(seen.items.some(i => i.category_id === "charcoal"), "the back office can tell a charcoal order (for its staff-only ID note)");
    await fetch(B + "/api/admin/orders/" + coalOk.data.order.id + "/status", { method: "POST", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify({ status: "ready" }) });
    const mails = (await (await fetch(B + "/api/admin/orders/" + coalOk.data.order.id, { headers: { Cookie: cookie } })).json()).emails;
    ok(["order_placed", "new_order", "pickup_ready"].every(k => mails.some(m => m.kind === k)), "the receipt, the shop's new-order note and the ready-for-pickup email are written: " + mails.map(m => m.kind).join(","));
    for (const m of mails) { const e = (await (await fetch(B + "/api/admin/emails/" + m.id, { headers: { Cookie: cookie } })).json()).email; ok(!/\bID\b/.test(e.html + e.subject) && !/photo id|\bage\b|adult/i.test(e.html + e.subject), `the customer's ${m.kind} email says nothing about age or ID`); }
  }
  ok(!/MinAge|age_check|RULES/.test(await (await fetch(B + "/api/catalog-module")).text()), "no age setting reaches the storefront");
  // the item editor's weight (2026-11-27): charcoal given a real weight is still pickup only; with no card keys nothing ships anyway
  { const w = await fetch(B + `/api/admin/products/${coalSku}/info`, { method: "PUT", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify({ weight: "1.5 kg" }) });
    const r = await post({ ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: coalSku, qty: 1 }] }), fd = (await (await fetch(B + "/api/catalog")).json()).products.find(p => p.sku === coalSku);
    ok(w.status === 200 && noKeys(r) && fd.ship_class === "pickup_only" && fd.weight_g === 1500, `no keys: charcoal with a weight from the item editor is still pickup only: ${w.status} ${r.status} ${fd.ship_class} ${fd.weight_g}`); }
  console.log(f ? `FAIL ${f} of ${n} checks (no card keys)` : `PASS ${n} checks (no card keys)`); process.exit(f ? 1 : 0);
}

// a glass piece to Toronto: shipping must equal the mockup's verified engine, tax must be Ontario HST on items plus shipping.
// (The sample hookahs were retired on 2026-11-24 and the Ace hookahs have no shop price yet, so a glass base stands in.)
const hk = PRODUCTS.find(p => p.sku === "OSS-2001"), ref = quote(parsePostal("M5V 2T6"), pack([{ product: hk, qty: 1 }]), fuelOn().pct).find(o => o.id === "cp-exp");
const before = await stockOf("OSS-2001");
const a = await post({ ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-2001", qty: 1, price: 1, unit_cents: 1 }], total_cents: 1 });
ok(a.status === 201, "ship order placed: " + a.status + " " + (a.data.error || ""));
if (a.status === 201) {
  const o = a.data.order;
  ok(o.subtotal_cents === 30900, "price comes from the database, not the request: " + o.subtotal_cents);
  ok(o.shipping_cents === Math.round(ref.total * 100), `shipping ${o.shipping_cents} equals the verified engine ${Math.round(ref.total * 100)}`);
  ok(o.tax_cents === Math.round((o.subtotal_cents + o.shipping_cents) * 0.13) && o.total_cents === o.subtotal_cents + o.shipping_cents + o.tax_cents, "Ontario HST 13% on items plus shipping");
  ok(/^W[A-Z0-9]{6}$/.test(o.id), "order code " + o.id);
  ok((await stockOf("OSS-2001")) === before - 1, "stock came down by one");
}
// Alberta: GST 5%. Nova Scotia: 14%.
const ab = await post({ ...who, postal: "T2P 1J9", address: { line1: "2 Test Ave", city: "Calgary" }, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-8003", qty: 1 }] });
ok(ab.status === 201 && ab.data.order.tax_cents === Math.round((ab.data.order.subtotal_cents + ab.data.order.shipping_cents) * 0.05) && ab.data.order.tax_label === "GST 5%", "Alberta charges GST 5%");
const ns = await post({ ...who, postal: "B3H 1A1", address: { line1: "3 Test Rd", city: "Halifax" }, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-8004", qty: 1 }] });
ok(ns.status === 201 && ns.data.order.tax_label === "HST 14%", "Nova Scotia charges HST 14%");
// Quebec: no carrier shipping until the site is in French (plan section 8); nothing is held for the refused order
const qc = await post({ ...who, postal: "H2Y 1C6", address: { line1: "4 Rue Test", city: "Montreal" }, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-8004", qty: 1 }] });
ok(qc.status === 409 && qc.data.quebec === true && !qc.data.order, "Quebec is refused for shipping, in words: " + qc.status);
// pickup: free, Ontario tax, no address needed
const pu = await post({ ...who, method: "pickup", lines: [{ sku: "OSS-8004", qty: 2 }] });
ok(pu.status === 201 && pu.data.order.shipping_cents === 0 && pu.data.order.tax_cents === Math.round(pu.data.order.subtotal_cents * 0.13), "pickup is free with Ontario tax");
// cologne: ground only
ok((await post({ ...who, ...to, method: "ship", service: "cp-xp", lines: [{ sku: "OSS-7001", qty: 1 }] })).status === 409, "cologne cannot take Xpresspost");
ok((await post({ ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-7001", qty: 1 }] })).status === 201, "cologne ships by Expedited");
ok((await post({ ...who, ...to, method: "ship", service: "cp-xp", lines: [{ sku: "OSS-8003", qty: 1 }, { sku: "OSS-7002", qty: 1 }] })).status === 409, "a mixed cart with cologne cannot take Xpresspost either");
// refusals
ok((await post({ ...who, ...to, method: "ship", service: "cp-exp", lines: [] })).status === 400, "empty cart refused");
ok((await post({ ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: "NOPE", qty: 1 }] })).status === 409, "unknown item refused");
ok((await post({ ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-8004", qty: -2 }] })).status === 400, "negative quantity refused");
ok((await post({ ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-8004", qty: 1.5 }] })).status !== 500, "odd quantity handled");
ok((await post({ ...who, postal: "M5V", address: to.address, method: "ship", service: "cp-exp", lines: [{ sku: "OSS-8004", qty: 1 }] })).status === 400, "half a postal code refused");
ok((await post({ name: "", email: "x@y.ca", method: "pickup", lines: [{ sku: "OSS-8004", qty: 1 }] })).status === 400, "missing name refused");
ok((await post({ name: "A", email: "not-an-email", method: "pickup", lines: [{ sku: "OSS-8004", qty: 1 }] })).status === 400, "bad email refused");
ok((await post({ ...who, method: "pickup", lines: [{ sku: "OSS-7008", qty: 1 }] })).status === 409, "sold-out item refused");
const getR = await fetch(B + "/api/orders"); ok(getR.status === 405, "orders cannot be listed by the public");
// the last one: two shoppers at once, one wins
const last = await stockOf("OSS-7006");
const race = await Promise.all([1, 2, 3].map(() => post({ ...who, method: "pickup", lines: [{ sku: "OSS-7006", qty: last }] })));
ok(race.filter(r => r.status === 201).length === 1 && (await stockOf("OSS-7006")) === 0, `three shoppers after the last ${last}: exactly one gets it (${race.map(r => r.status).join(",")})`);
// the shop sees it
const login = await fetch(B + "/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1" }, body: JSON.stringify({ passcode: KEY }) }), cookie = (login.headers.get("set-cookie") || "").split(";")[0];
const orders = (await (await fetch(B + "/api/admin/orders", { headers: { Cookie: cookie } })).json()).orders;
ok(a.status === 201 && orders.some(o => o.id === a.data.order.id && o.status === "pending" && o.pay_status === "awaiting"), "before payment the order waits, not To pack");
if (a.data.pay?.url) await fetch(a.data.pay.url, { method: "POST", redirect: "manual" });   // pay on the Stripe stand-in: its signed webhook marks the order paid
const paidNow = (await (await fetch(B + "/api/admin/orders", { headers: { Cookie: cookie } })).json()).orders;
ok(a.status === 201 && paidNow.some(o => o.id === a.data.order.id && o.status === "paid"), "once paid, the new order is in the back office as To pack");
const hist = (await (await fetch(B + "/api/admin/products/OSS-2001/history", { headers: { Cookie: cookie } })).json()).moves;
ok(hist[0].reason === "sale" && hist[0].delta === -1, "the sale is in the stock history");
const lost = orders.filter(o => o.status === "pending" && !["awaiting", "pay_at_pickup"].includes(o.pay_status)).length; ok(lost === 0, "no half-made orders left behind (orders waiting on a payment are not half-made): " + lost);

// CHARCOAL (owner, 2026-11-24): pickup or our own local delivery only, never Canada Post or any carrier, and no age or ID
// step anywhere a customer can see (staff check ID in person).
const cat = await (await fetch(B + "/api/catalog")).json(), coal = cat.products.filter(p => p.category_id === "charcoal" && JSON.parse(p.details).charcoal === true), foilFeed = cat.products.filter(p => p.category_id === "heat" && /foil/i.test(p.name));
const coalSku = "OSS-9104", c0 = await stockOf(coalSku);
// the count comes from the data: every charcoal row on view in the back office is in the public feed (69 priced packs, the
// Duracubes 72 box OSS-150001 since 2026-11-27, and the Titanium single rolls OSS-9510..9512 put on view by allnow-2026-11-29.sql)
{ const back = (await (await fetch(B + "/api/admin/products", { headers: { Cookie: cookie } })).json()).products
    .filter(p => p.category_id === "charcoal" && JSON.parse(p.details || "{}").charcoal === true && (p.active === 1 || p.listed === 1) && p.availability !== "dropped");
  ok(coal.length === 73 && back.length === 73 && coal.every(p => p.ship_class === "pickup_only"), `the Charcoal section holds every charcoal item on view (${back.length} in the back office, exactly 73: 69 listed, the Duracubes box, the 3 Titanium single rolls), all pickup or local delivery only: ${coal.length}`);
  ok(coal.filter(p => !p.for_sale).map(p => p.sku).sort().join() === "OSS-150001,OSS-9510,OSS-9511,OSS-9512", "the only charcoal not for sale yet is the unpriced Duracubes 72 box and the 3 Titanium single rolls: " + coal.filter(p => !p.for_sale).map(p => p.sku).join(",")); }
ok(foilFeed.length === 16 && foilFeed.every(p => p.for_sale === (p.sku !== "OSS-150002")), "and Heat its 15 foil packs (since 2026-11-24) and the LT foil box, Price TBD, not for sale (OSS-150002, 2026-11-30): " + foilFeed.length);
// the Heat pieces hidden when charcoal moved in are made-up samples: kept in Heat in the database, shippable and not charcoal,
// and switched off with every other sample (owner, 2026-11-24: "Hide samples, show coming soon"), so the shop never shows them
{ const all = (await (await fetch(B + "/api/admin/products", { headers: { Cookie: cookie } })).json()).products, back = all.filter(p => /^OSS-40\d\d$/.test(p.sku));
  ok(back.length === 9 && back.every(p => p.category_id === "heat" && p.ship_class === "standard" && !JSON.parse(p.details || "{}").charcoal && p.active === 0), "the sample Heat pieces stay in Heat, shippable, not charcoal, and switched off: " + back.map(p => p.sku + ":" + p.active).join(","));
  ok(!cat.products.some(p => /^OSS-40\d\d$/.test(p.sku)), "and none of them is in the shop's catalogue"); }
ok(coal.every(p => !p.for_sale ? p.stock === 0 : p.stock === 10), "every charcoal item for sale starts at 10 in stock; the unpriced ones (Duracubes 72 box, Titanium rolls) show no count (src/worker.js publicFeed)");
// regression: no carrier service, on its own or mixed in, ever turns charcoal into a shipped order
const carrierIds = [...new Set(quote(parsePostal("M5V 2T6"), pack([{ product: PRODUCTS.find(p => p.sku === "OSS-1001"), qty: 1 }]), fuelOn().pct).map(o => o.id))];
ok(carrierIds.length >= 2, "the carrier services to try: " + carrierIds.join(","));
// an item moved into Charcoal in the back office is charcoal by its section, with or without the flag (breaker, 2026-11-24)
{ const was = cat.products.find(p => p.sku === "OSS-8003").category_id, put = c => fetch(B + "/api/admin/products/OSS-8003", { method: "PUT", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify({ category_id: c }) });
  const mv = await put("charcoal"), moved = await post({ ...who, ...to, method: "ship", service: carrierIds[0], lines: [{ sku: "OSS-8003", qty: 1 }] });
  ok(mv.status === 200 && moved.status === 409 && moved.data.local_only === true, `an item moved into Charcoal cannot go by carrier: ${mv.status} ${moved.status}`);
  await put(was); }
// and the other way: an item from the charcoal list moved out of Charcoal (to Heat, marked standard with a weight) stays
// pickup or local delivery only (breaker, 2026-11-24)
{ const put = body => fetch(B + "/api/admin/products/OSS-9102", { method: "PUT", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify(body) });
  const mv = await put({ category_id: "heat", ship_class: "standard", weight_g: 50 }), out = await post({ ...who, ...to, method: "ship", service: carrierIds[0], lines: [{ sku: "OSS-9102", qty: 1 }] });
  const feed = (await (await fetch(B + "/api/catalog")).json()).products.find(p => p.sku === "OSS-9102");
  ok(mv.status === 200 && out.status === 409 && out.data.local_only === true && feed.ship_class === "pickup_only" && JSON.parse(feed.details).charcoal === true, `charcoal moved out of Charcoal still cannot go by carrier: ${mv.status} ${out.status} ${feed.ship_class}`);
  await put({ category_id: "charcoal" }); }
// the item editor's weight (2026-11-27): charcoal given a real weight there still never goes by carrier; foil, pickup or local
// while its weight is TBD, gets carrier prices once the shop types its weight
{ const info = (sku, body) => fetch(B + `/api/admin/products/${sku}/info`, { method: "PUT", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify(body) });
  const w = await info(coalSku, { weight: "1.5 kg" }), r = await post({ ...who, ...to, method: "ship", service: carrierIds[0], lines: [{ sku: coalSku, qty: 1 }] });
  ok(w.status === 200 && r.status === 409 && r.data.local_only === true, `charcoal with a weight from the item editor still cannot go by carrier: ${w.status} ${r.status}`);
  const foilShip = { ...who, ...to, method: "ship", service: carrierIds[0], lines: [{ sku: "OSS-9301", qty: 1 }] };
  const f0 = await post(foilShip), fw = await info("OSS-9301", { weight: "120 g" }), f1 = await post(foilShip);
  ok(f0.status === 409 && f0.data.local_only === true && fw.status === 200 && f1.status === 201 && f1.data.order?.shipping_cents > 0, `foil ships by carrier once its weight is typed: ${f0.status} ${fw.status} ${f1.status} ${f1.data.error || ""}`); }
for (const service of [...carrierIds, "cp-nope", undefined]) {
  const r = await post({ ...who, ...to, method: "ship", service, lines: [{ sku: coalSku, qty: 1 }] });
  ok(r.status === 409 && /cannot be shipped/.test(r.data.error || "") && !r.data.order, `charcoal cannot be shipped by ${service}: ${r.status}`);
  const m = await post({ ...who, ...to, method: "ship", service, lines: [{ sku: "OSS-8003", qty: 1 }, { sku: coalSku, qty: 1 }] });
  ok(m.status === 409 && m.data.sku === coalSku && !m.data.order, `a mixed cart cannot ship the charcoal by ${service}: ${m.status}`);
}
ok((await stockOf(coalSku)) === c0, "refused charcoal orders take no stock");
const localCoal = await post({ ...who, phone: "519-555-0101", postal: "N9A 1A1", address: { line1: "7 D3000 Coal St", city: "Windsor" }, method: "ship", service: "local", delivery_fee_cents: 1000, lines: [{ sku: coalSku, qty: 1 }, { sku: "OSS-8003", qty: 1 }] });
ok(localCoal.status === 201 && localCoal.data.order.service === "Local delivery" && localCoal.data.order.shipping_cents === 1000, "charcoal can come by our own local delivery, with the rest of the order: " + localCoal.status + " " + (localCoal.data.error || ""));
const coalOk = await post({ ...who, method: "pickup", lines: [{ sku: coalSku, qty: 1 }, { sku: "OSS-8003", qty: 1 }] });
ok(coalOk.status === 201 && coalOk.data.order.method === "pickup", "charcoal picked up goes through with no age step: " + coalOk.status + " " + (coalOk.data.error || ""));
ok(coalOk.data.order?.subtotal_cents === 1199 + 2195, "charcoal is charged the shop's price: " + coalOk.data.order?.subtotal_cents);
ok(!/\bage\b|photo id|legal age|age_/i.test(JSON.stringify(coalOk.data)), "the order answer says nothing about age or ID");if (coalOk.status === 201) {
  const seen = await (await fetch(B + "/api/admin/orders/" + coalOk.data.order.id, { headers: { Cookie: cookie } })).json();
  ok(seen.items.some(i => i.category_id === "charcoal"), "the back office can tell a charcoal order (for its staff-only ID note)");
  if (coalOk.data.pay?.url) await fetch(coalOk.data.pay.url, { method: "POST", redirect: "manual" });   // paid on the Stripe stand-in first
  await fetch(B + "/api/admin/orders/" + coalOk.data.order.id + "/status", { method: "POST", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify({ status: "ready" }) });
  const mails = (await (await fetch(B + "/api/admin/orders/" + coalOk.data.order.id, { headers: { Cookie: cookie } })).json()).emails;
  ok(mails.length === 3 && ["order_placed", "new_order", "pickup_ready"].every(k => mails.some(m => m.kind === k)), "the receipt, the shop's new-order note and the ready-for-pickup email are written: " + mails.map(m => m.kind).join(","));
  for (const m of mails) { const e = (await (await fetch(B + "/api/admin/emails/" + m.id, { headers: { Cookie: cookie } })).json()).email; ok(!/\bID\b/.test(e.html + e.subject) && !/photo id|\bage\b|adult/i.test(e.html + e.subject), `the customer's ${m.kind} email says nothing about age or ID`); }
}
const mod = await (await fetch(B + "/api/catalog-module")).text();
ok(!/MinAge|age_check|RULES/.test(mod), "no age setting reaches the storefront");
// saving a charcoal item in the back office keeps its charcoal mark and photo status (the form only edits cologne fields)
const put = await fetch(B + "/api/admin/products/" + coalSku, { method: "PUT", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify({ note: "Edited in the back office", details: {} }) });
const after = (await (await fetch(B + "/api/catalog")).json()).products.find(p => p.sku === coalSku);
ok(put.ok && JSON.parse(after.details).charcoal === true && JSON.parse(after.details).photo === "approved", "an admin save keeps the charcoal mark and photo status");
// charcoal added in the back office, even sent as "standard" with no details, takes the pickup rule from its section
const made = await (await fetch(B + "/api/admin/products", { method: "POST", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify({ name: "Back office charcoal", category_id: "charcoal", price_cents: 1500, weight_g: 1000, box_id: "XS", ship_class: "standard", details: {}, stock: 5 }) })).json();
const madeRow = (await (await fetch(B + "/api/catalog")).json()).products.find(p => p.sku === made.sku);
ok(madeRow && madeRow.ship_class === "pickup_only" && JSON.parse(madeRow.details).charcoal === true, "charcoal added in the back office is stored as pickup only: " + made.sku);
ok((await post({ ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: made.sku, qty: 1 }] })).status === 409, "back-office charcoal cannot be shipped");
await fetch(B + "/api/admin/products/" + made.sku, { method: "PUT", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify({ ship_class: "standard" }) });
ok((await post({ ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: made.sku, qty: 1 }] })).status === 409, "switching it to standard in the back office still cannot ship it");
// an item added in the back office with no weight (2026-12-13) is pickup or local only: a carrier service is refused as local only
{ const nw = await (await fetch(B + "/api/admin/products", { method: "POST", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify({ name: "Weightless tray", category_id: "misc", price_cents: 2500, box_id: "S", ship_class: "standard", details: {}, stock: 4, active: true }) })).json();
  const r = await post({ ...who, ...to, method: "ship", service: "cp-exp", lines: [{ sku: nw.sku, qty: 1 }] });
  ok(!!nw.sku && r.status === 409 && r.data.local_only === true && r.data.sku === nw.sku, "a back-office item with no weight cannot go by a carrier (409 local only): " + r.status + " " + JSON.stringify(r.data)); }
// a Heat piece saved in the back office stays what it was: never turned into charcoal
await fetch(B + "/api/admin/products/OSS-4009", { method: "PUT", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Cookie: cookie }, body: JSON.stringify({ note: "Hammered copper and steel", details: {} }) });
const old = (await (await fetch(B + "/api/admin/products", { headers: { Cookie: cookie } })).json()).products.find(p => p.sku === "OSS-4009");
ok(old && old.ship_class === "standard" && !JSON.parse(old.details || "{}").charcoal, "a Heat piece saved in the back office is not made charcoal: " + (old && old.ship_class));console.log(f ? `FAIL ${f} of ${n} checks` : `PASS ${n} checks`); process.exit(f ? 1 : 0);
