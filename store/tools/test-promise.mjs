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
console.log(f ? `FAILED ${f} of ${n}` : `PASS ${n}/${n}`); process.exit(f ? 1 : 0);
