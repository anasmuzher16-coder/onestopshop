// The one delivery promise (roadmap 1.4) and the receipt's agreement (roadmap 1.6), node only: the shared words every page,
// the checkout and the receipt email use. node store/tools/test-promise.mjs
// Also scans the customer pages' code for the old promises that must never come back ("paid online", "ship to every province",
// "cancelled after N days", minutes promised while orders are confirmed by hand).
import { readFileSync } from "node:fs";
import { nextDelivery, hourWords } from "../public/rates-core.js";
import { orderPlaced, agreement, AGREEMENT_OVER_CENTS } from "../src/email.js";

let n = 0, f = 0; const ok = (c, msg, extra = "") => { n++; if (!c) { f++; console.log("FAIL", msg, extra); } };
const at = iso => new Date(iso);   // Windsor is UTC-5 in December

// Mon to Sat, 4 to 8 pm, cut-off 7 pm (the plan's defaults). 2026-12-04 is a Friday.
const D = { days: "1,2,3,4,5,6", window: "4 to 8 pm", cut: 19 };
ok(nextDelivery(D, at("2026-12-04T15:00:00Z")).line === "Next delivery: tomorrow, 4 to 8 pm. Order by 7 pm today.", "Friday 10 am: tomorrow, order by 7 pm today", nextDelivery(D, at("2026-12-04T15:00:00Z")).line);
ok(nextDelivery(D, at("2026-12-04T23:59:00Z")).line === "Next delivery: tomorrow, 4 to 8 pm. Order by 7 pm today.", "Friday 6:59 pm is still before the cut-off");
ok(nextDelivery(D, at("2026-12-05T00:00:00Z")).line === "Next delivery: Monday, 4 to 8 pm. Order by 7 pm Sunday.", "Friday 7 pm: past the cut-off, no Sunday run, so Monday (order by Sunday 7 pm)", nextDelivery(D, at("2026-12-05T00:00:00Z")).line);
ok(nextDelivery(D, at("2026-12-05T15:00:00Z")).line === "Next delivery: Monday, 4 to 8 pm. Order by 7 pm tomorrow.", "Saturday morning: Monday, order by 7 pm tomorrow (Sunday)");
ok(nextDelivery(D, at("2026-12-07T00:30:00Z")).line === "Next delivery: Tuesday, 4 to 8 pm. Order by 7 pm tomorrow.", "Sunday 7:30 pm: Tuesday");
ok(nextDelivery(D, at("2026-12-04T15:00:00Z")).runDate === "Saturday, December 5", "the run's date in words for the order page", nextDelivery(D, at("2026-12-04T15:00:00Z")).runDate);
ok(nextDelivery({ days: "5", window: "noon to 3 pm", cut: 12 }, at("2026-12-03T15:00:00Z")).line === "Next delivery: tomorrow, noon to 3 pm. Order by noon today.", "Fridays only, noon cut-off, on Thursday morning");
// Wednesdays only (breaker 2026-12-04): a run a week or more away carries its date, never a bare weekday that reads as today
ok(nextDelivery({ days: "3" }, at("2026-12-09T15:00:00Z")).line === "Next delivery: Wednesday, December 16, 4 to 8 pm. Order by 7 pm Tuesday.", "Wednesday morning, Wednesdays only: next week's run is dated", nextDelivery({ days: "3" }, at("2026-12-09T15:00:00Z")).line);
ok(nextDelivery({ days: "3" }, at("2026-12-09T01:30:00Z")).line === "Next delivery: Wednesday, December 16, 4 to 8 pm. Order by 7 pm Tuesday, December 15.", "Tuesday 8:30 pm, past the cut-off: both the run and the cut-off are dated", nextDelivery({ days: "3" }, at("2026-12-09T01:30:00Z")).line);
ok(nextDelivery({ days: "0" }, at("2026-12-06T15:00:00Z")).line === "Next delivery: Sunday, December 13, 4 to 8 pm. Order by 7 pm Saturday.", "Sundays only, on a Sunday", nextDelivery({ days: "0" }, at("2026-12-06T15:00:00Z")).line);
ok(nextDelivery({ days: "", window: "x" }) === null && nextDelivery({ days: "9" }) === null, "no delivery day set: no promise at all (never a made-up day)");
ok(nextDelivery({ days: "0,1,2,3,4,5,6", cut: 99 }, at("2026-12-04T15:00:00Z")).orderBy === "7 pm today", "a cut-off out of range falls back to 7 pm");
ok(nextDelivery({}, at("2026-12-04T15:00:00Z")).line === nextDelivery(D, at("2026-12-04T15:00:00Z")).line, "blank settings use the plan's defaults");
ok(hourWords(19) === "7 pm" && hourWords(12) === "noon" && hourWords(9) === "9 am", "hours in words");
ok(!/minute/i.test(JSON.stringify(nextDelivery(D))), "the promise never names minutes");

// the agreement on an order over $50 (Ontario CPA internet agreements): seller, HST number, total, delivery, payment, cancel rights
const order = (total, extra = {}) => ({ id: "W1BBBBB", name: "Ahmed Khalil", method: "ship", ship_service: "Local delivery", pay_choice: "cash", pay_status: "pay_at_pickup", subtotal_cents: total - 600, shipping_cents: 0, tax_cents: 600, total_cents: total, tax_province: "ON", created_at: "2026-12-04T15:00:00Z", eta: "Comes Saturday, December 5, 4 to 8 pm, once we text to confirm", ...extra });
const items = [{ sku: "OSS-8004", name: "Coconut charcoal, 1 kg", qty: 1, unit_cents: 4800 }];
{ const small = orderPlaced("One Stop Shop", order(AGREEMENT_OVER_CENTS), items);
  ok(!/Your agreement with us/.test(small.html) && agreement(order(AGREEMENT_OVER_CENTS)) === null, "exactly $50.00 carries no agreement (the rule is over $50)");
  const blank = orderPlaced("One Stop Shop", order(5420), items);
  ok(/Your agreement with us/.test(blank.html) && /Your agreement with us/.test(blank.body), "over $50: the receipt carries the agreement in both the HTML and the plain text");
  ok(/Seller: One Stop Shop, 760 Wyandotte St E, Windsor, ON N9A 3J4\. Phone 519-255-2222\./.test(blank.body) && !/TBD/.test(blank.body) && !/HST number/.test(blank.body), "a blank legal name and HST number are left out of the sentence, never TBD", blank.body.slice(-900));
  ok(/Tax, ON \(HST 13%\)/.test(blank.html) && /Tax, ON \(HST 13%\)/.test(blank.body), "the receipt shows Ontario's 13% HST");
  const named = orderPlaced("One Stop Shop", order(5420, { legal: { legal_name: "2741 Ontario Inc.", hst_number: "123456789 RT0001" }, origin: "https://theonestopshop.ca" }), items);
  ok(/Seller: 2741 Ontario Inc\., operating as One Stop Shop, 760 Wyandotte St E/.test(named.body) && /HST number 123456789 RT0001/.test(named.body), "the owner's legal name and HST number come from settings", named.body.slice(-900));
  ok(/Total \$54\.20, tax included/.test(named.body) && /Local delivery to your address. Comes Saturday, December 5, 4 to 8 pm, once we text to confirm./.test(named.body) && /Cash at the door/.test(named.body), "it names the total, the delivery promise and how they pay");
  ok(/cancel for a full refund/.test(named.body) && /refund within 15 days/.test(named.body) && /Consumer Protection Act/.test(named.body), "it states the cancel and refund rights");
  ok(/https:\/\/theonestopshop\.ca\/terms/.test(named.body), "it links the full terms on the shop's address");
  ok(!/—/.test(named.html + named.body), "no em dashes in the receipt"); }

// the old promises are gone from every customer page's code
const src = ["../public/app.js", "../src/email.js", "../src/worker.js", "../src/seo.js", "../public/index.html"].map(p => readFileSync(new URL(p, import.meta.url), "utf8")).join("\n");
for (const [re, what] of [[/paid online/i, "paid online"], [/every province/i, "ship to every province"], [/cancelled after/i, "cancelled after N days"]]) {
  const m = src.match(re); ok(!m, `no "${what}" anywhere in the customer pages`, m && src.slice(Math.max(0, m.index - 80), m.index + 80)); }
// local delivery and pickup only until card payment opens (owner 2026-12-16): no shipping offer a customer can see while card is off.
// Every line that offers shipping by carrier carries the card gate (CARD_ON in the page, cardReady on the server), and the page's
// own postal sheet says "Shipping across Canada is coming."
{ const read = p => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n"), app = read("../public/app.js"), co = read("../src/checkout.js"), html = read("../public/index.html");
  const linesWith = (s, re) => s.split("\n").filter(l => re.test(l));
  const appShip = linesWith(app, /ship it or pick it up free|See shipping and pickup/);
  ok(appShip.length >= 3 && appShip.every(l => /canShip\(/.test(l)) && /const canShip = lines => CARD_ON && carried\(lines\);/.test(app), "the cart's far and down messages offer shipping only with card on", appShip.join("\n").slice(0, 300));
  const coShip = linesWith(co, /ship it or pick it up free/);
  ok(coShip.length === 1 && /!cardReady\(env\) \|\|/.test(coShip[0]), "the checkout's far and down answers offer shipping only with card on", coShip.join("\n").slice(0, 200));
  const sheet = (html.match(/<p class="sheet__p">([^<]*)<\/p>/) || [])[1] || "";
  ok(sheet && !/ship(ping)? (options )?anywhere|except Quebec/i.test(sheet) && /Shipping across Canada is coming\./.test(sheet), "the postal sheet's own words do not offer shipping today", sheet);
  ok(/plain: \{ h: sheetH\.textContent, p: CARD_ON \? /.test(app), "the sheet offers shipping options only once card is on");
  const terms = linesWith(app, /We ship within Canada/);
  ok(terms.length === 1 && /LOCAL_ONLY \? \[\] : \[CARD_ON \? \["Shipping", /.test(terms[0]) && /: \["Shipping, later", \["Shipping across Canada is coming\."\]\]/.test(terms[0]), "the terms say we ship within Canada only with card on; pickup only says shipping is coming", terms.join("").slice(0, 200));
  ok(/const o = CARD_ON \? cpQuote\(cartLines\(\)\)\[0\] \|\| null : null;/.test(app), "the far message's button falls back to pickup, never a carrier, while card is off");
  // the cart's other carrier lines (breaker, 2026-12-16): each sits behind the card gate, directly or through a value computed with it
  for (const [re, gate, what] of [[/mixed = .*counter && lines\.some/, /mixed = CARD_ON && /, "leave the charcoal out and ship the rest"], [/const tooHeavy = /, /const tooHeavy = CARD_ON && /, "too heavy for the carrier"],
    [/\$\{QC_NOTE\}/, /CARD_ON && toQuebec\(\)/, "not shipping to Quebec (cart)"], [/msg: "We do not ship to Quebec yet"/, /CARD_ON && toQuebec\(\)/, "not shipping to Quebec (item page)"],
    [/"Ships across Canada"/, /CARD_ON \? "Ships across Canada" : "Pickup or local delivery"/, "a cart line's Ships across Canada"], [/"How we pack it"/, /!CARD_ON \? "How you get it" : "How we pack it"/, "How we pack it and the box sizes"],
    [/"Pickup or delivery" : "Shipping"\}<\/dt>/, /counter \|\| !CARD_ON \? "Pickup or delivery" : "Shipping"/, "the totals' Shipping row"]]) {
    const hit = linesWith(app, re); ok(hit.length === 1 && gate.test(hit[0]), `${what}: only with card on`, hit.join("\n").slice(0, 200)); }
  ok(/\(opts\.length \|\| canLocal \|\| \(!CARD_ON && state\.dest\?\.complete && !checking\)\)/.test(app), "card off and out of the area, the cart still offers the free pickup"); }
console.log(f ? `FAILED ${f} of ${n}` : `PASS ${n}/${n}`); process.exit(f ? 1 : 0);
