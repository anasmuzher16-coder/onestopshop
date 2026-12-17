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

// launch-review-3 (2026-12-16): the last carrier lines a customer could see with card off, and a guard so the next one cannot slip.
{ const read = p => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n"), app = read("../public/app.js");
  const linesWith = (s, re) => s.split("\n").filter(l => re.test(l));
  ok(/^const SHIP_COMING = "Shipping across Canada is coming\.";$/m.test(app) && /^const shipSay = \(on, off = ""\) => CARD_ON \? on : off;$/m.test(app), "one shared gate for shipping words (shipSay) and the one allowed sentence (SHIP_COMING)");
  ok(/^const cpQuote = lines => CARD_ON && state\.dest && /m.test(app), "no Canada Post quote anywhere while card is off: cpQuote itself carries the gate (the set page used it ungated)");
  const ships = linesWith(app, /<dt>Ships as<\/dt>/);
  ok(ships.length === 1 && /: CARD_ON \? `<div><dt>Ships as<\/dt>/.test(ships[0]), "the set's Ships as N boxes row only with card on", ships.join("\n").slice(0, 200));
  ok(/shipSay\("Shipping" \+ \(q \? " to " \+ esc\(state\.dest\.full\)/.test(app) && /<div><dt>Getting it<\/dt><dd>\$\{state\.dest \? "Free pickup in Windsor" : "Pickup free, or local delivery"\}/.test(app), "card off, the set shows the local delivery or pickup choice, never a Shipping row");
  for (const [said, what] of [["Or skip shipping", "the cart's options legend"], ["Add postal code for shipping", "the phone dock's button"], ["Choose shipping or pickup in your cart.", "the checkout's far or down refusal"],
    ["Canada Post does not carry it. Pickup is free", "the item page's local-only line"], ["Never shipped by Canada Post. ", "the charcoal line on the item page"], [", never by Canada Post", "the cart's charcoal note"],
    [" It is not shipped by Canada Post or any other carrier.", "the terms' charcoal rule"], [" If we ship it, the carrier gets", "the privacy page's carrier sentence"], [" or shipped", "the privacy page's delivery address"],
    ["pickup, delivery or shipping", "the privacy page's browser storage"], ["Delivery, shipping and pickup", "the item page's ways heading"]]) {
    const hit = app.split("\n").filter(l => l.includes(said)); ok(hit.length === 1 && (hit[0].includes(`shipSay(${JSON.stringify(said)}`) || hit[0].includes(`shipSay(${JSON.stringify(said).slice(0, -1)}`)), `${what}: only through shipSay`, hit.join("\n").slice(0, 200)); }
  ok(!/We do not ship by carrier yet|Charcoal will never be shipped/.test(app) && /\["Shipping, later", \[SHIP_COMING\]\]\] : \[\]\),/.test(app), "the local-only terms and Shipping page say only that shipping is coming");
  ok(/Choose \$\{shipSay\("shipping", "delivery"\)\} or pickup in <a class="link" href="\/cart">your cart<\/a> first\./.test(app), "a direct visit to checkout with nothing chosen asks for delivery or pickup while card is off");
  // the server's words: no "Not shipped." with local delivery on, and the bare API error names no shipping
  const wk = read("../src/worker.js"), seo = read("../src/seo.js"), co = read("../src/checkout.js");
  ok(/: local \? " Pickup in Windsor or local delivery near Windsor\." : counterRow\(p\) \? /.test(wk) && /: localNow\(\) \? "Pickup in Windsor or local delivery near Windsor\." : counterRow\(p\) \? /.test(seo), "an item page's meta and server copy say pickup or local delivery while local delivery is on, never Not shipped");
  ok(!/Choose shipping or pickup/.test(co) && /json\(\{ error: "Choose delivery or pickup\." \}, 400\)/.test(co), "the order API's missing-method error says delivery or pickup");
  // search: "shipping" and "canada post" answer with the one sentence; "delivery" says local delivery is available when it is on
  const S = await import("../public/search-core.js"), row = (pages, w) => pages.find(p => p.words.includes(w));
  ok(S.SHIP_COMING === "Shipping across Canada is coming.", "search uses the same allowed sentence");
  const localP = S.pagesFor({ card: false, local: true }), pickP = S.pagesFor({ card: false, local: false }), pauseP = S.pagesFor({ paused: true }), cardP = S.pagesFor({ card: true, local: true });
  ok(row(localP, "shipping").sub === "Shipping across Canada is coming. Pickup is free, and we deliver locally in Windsor-Essex." && row(localP, "canada post") === row(localP, "shipping"), "card off, local on: shipping and canada post answer with the allowed sentence plus pickup and local delivery", JSON.stringify(row(localP, "shipping")));
  ok(row(localP, "delivery").label === "Local delivery" && !/coming|off/i.test(row(localP, "delivery").label + row(localP, "delivery").sub), "card off, local on: delivery says local delivery is available, never coming", JSON.stringify(row(localP, "delivery")));
  ok(row(pickP, "shipping").sub.startsWith("Shipping across Canada is coming. ") && !/deliver/i.test(row(pickP, "shipping").sub) && /off/.test(row(pickP, "delivery").label), "pickup only: shipping says it is coming with pickup only, delivery says it is off", JSON.stringify([row(pickP, "shipping"), row(pickP, "delivery")]));
  ok(row(cardP, "shipping").label === "Shipping across Canada", "card on: search still answers with shipping across Canada");
  for (const [name, pages] of [["local only", localP], ["pickup only", pickP], ["paused", pauseP]]) {
    const words = pages.map(p => `${p.label} ${p.sub}`).join("\n").replace(/Shipping across Canada is coming\./g, "");   // the help page is "Delivery and returns" now (design review, 2026-12-17)
    ok(!/ship|canada post|carrier|once we take card|card payment/i.test(words), `search, ${name}: no shipping words but the allowed sentence, no "once we take card"`, words.match(/.*(ship|canada post|carrier|card).*/i)?.[0]); }

  // The guard: every customer string naming shipping, Canada Post or a carrier in these files sits behind the card gate (on its own
  // line: CARD_ON, shipSay, shipsNow, canShip, cpQuote, cardReady), is the allowed sentence, or is on this allowlist with its reason.
  // Code (comments, the "ship" method value, the /shipping address, object keys, variables named ship/ships/shipping) is not a customer string.
  const GATE = /\bCARD_ON\b|\bshipSay\(|\bshipsNow\(|\bcanShip\(|\bcpQuote\(|\bcardReady\(/;
  const FILE_GATE = { "public/search-core.js": /\bcard \?/, "src/worker.js": /\bships \?/ };   // search-core: card = the oss-pay meta, never paused; worker: ships = shipsNow(cat) (describe)
  const WORD = /\bship(s|ping|ped)?\b|canada post|\bcarriers?\b/i;
  const CODE = [/(^|[\s;,(])\/\/.*$/, /^\s*\*.*$/, /^\s*\/\*.*$/, /<!--.*?-->/g, /["'`]\/?ship(ping|ped)?["'`]/g, /\/shipping\b/g, /\.ship\b/g, /\bship(ping|ped)?\s*:/g,
    /\bships?\b(?=\s*(\?|&&|\)|,|=[^=]))/g, /(&&|\|\||\?|=|\()\s*ships?\b/g, /\bshipping\b(?=\s*([,;)]|=[^=]))/g, /(\(|,\s*|=\s*)shipping\b/g];
  const PHRASE = [[/Shipping across Canada is coming\.?/gi, "the one allowed sentence (owner, 2026-12-16)"]];   // "Shipping and returns" no longer allowed: the page is "Delivery and returns" (design review, 2026-12-17)
  const ALLOW = [
    ["public/app.js", /^\s*(ships|shipsOne|groundOne): "/, "SAY lines, read only behind shipsNow() (homeLine) and the item page's localOnly(p) || LOCAL_ONLY branch inside a section hidden when PICKUP_ONLY"],
    ["public/app.js", /^const QC_NOTE = /, "the Quebec note, drawn only at CARD_ON && toQuebec() (asserted above)"],
    ["public/app.js", /How we ship glass|inside the shipping box|ships with signature and full coverage|How shipping works/, "the glass-pack section, inside ${shipsNow() ? ... } on the item page"],
    ["public/app.js", /\$\{o\.carrier\} \$\{o\.service\}|\$\{chosen\.carrier\} \$\{chosen\.service\}/, "carrier rows render opts or chosen, which come only from cpQuote (CARD_ON-gated, asserted above)"],
    ["public/app.js", /Leave the charcoal out, ship the rest|leave the charcoal out to ship the rest|The rest can now be shipped\./, "the drop-the-charcoal option and its result, shown only when mixed, which is CARD_ON && ... in shipChoice (asserted above)"],
    ["public/app.js", /too heavy for the carrier/, "shown only when tooHeavy, which is CARD_ON && ... (asserted above)"],
    ["public/app.js", /<h2 class="h3">Shipping<\/h2>|\["Shipping, later", \[SHIP_COMING\]\]/, "a heading whose only text is the allowed sentence"],
    ["public/app.js", /ship across Canada except Quebec, for now: the site|Shipping is worked out at checkout|Hookahs ship taken apart|<h2 class="h3">What we ship<\/h2>|Everything in the shop except charcoal\. Some items/, "viewShipping's last branch: ORDERS_OFF, PICKUP_ONLY and LOCAL_ONLY return above it, so it is card on"],
    ["public/app.js", /nationwide: \{ h: "Where should we ship it\?"|We can ship it to you anywhere in Canada except Quebec/, "the nationwide sheet: opened only from data-reach, drawn only while choosing (shipsNow())"],
    ["public/app.js", /The tracking number follows when it ships|Shipping by \$\{o\.service \|\| "carrier"\}|o\.service === "Local delivery" \? "Delivery" : "Shipping"\}<\/dt>/, "an order's own page: a carrier order exists only if it was paid by card"],
    ["public/app.js", /: "We sell for pickup in Windsor, local delivery and shipping within Canada|: "Tax is added at checkout, based on the province the order ships to/, "privacy and terms: the last branch after ORDERS_OFF, PICKUP_ONLY and LOCAL_ONLY is card on"],
    ["public/account.js", /localStorage\.setItem\("oss:ship", JSON\.stringify\("pickup"\)\)/, "the cart's remembered pickup choice, a storage key, never shown"],
    ["public/search-core.js", /words: \[.*"canada post"/, "words a shopper types into search, never shown"],
    ["src/worker.js", /at our Windsor counter, shipped across Canada except Quebec, for now\.`/, "describe() for a section: counterOnly and local return above, so this last branch is card on"],
    ["src/worker.js", / Shipped across Canada except Quebec, or free pickup in Windsor\."/, "describe() for an item: paused, counterOnly and local come first, so Not shipped and Shipped are card on"],
    ["src/seo.js", /"Shipped across Canada except Quebec, or free pickup in Windsor\."/, "the item's server copy: pickupOnlyNow and localNow come first, so the last two branches are card on"],
    ["src/checkout.js", /it cannot be shipped by Canada Post\./, "carrier refusals: a non-local ship needs pay card, refused with pay_off above while !cardReady(env)"],
    ["src/checkout.js", /We do not ship to Quebec yet|Canada Post fuel rate is out of date|too big for the carrier|That shipping service is not available/, "the carrier branch of the order API, reachable only with pay card (refused while !cardReady(env)); the fuel line is a server log"]];
  const used = new Set(), phraseUsed = new Set(), loose = [];
  for (const f of ["public/app.js", "public/account.js", "public/search-core.js", "public/index.html", "src/worker.js", "src/seo.js", "src/checkout.js"]) {
    read("../" + f).split("\n").forEach((l, i) => {
      const noComment = l.replace(CODE[0], "$1").replace(CODE[3], "");
      let s = noComment; for (const re of CODE.slice(1)) s = s.replace(re, "");
      for (const [re, why] of PHRASE) if (re.test(s)) { phraseUsed.add(why); s = s.replace(re, ""); }
      if (!WORD.test(s) || GATE.test(noComment) || (FILE_GATE[f] && FILE_GATE[f].test(noComment))) return;
      const a = ALLOW.find(([af, re]) => af === f && re.test(l)); if (a) { used.add(a); return; }
      loose.push(`${f}:${i + 1}: ${s.trim().slice(0, 160)}`); }); }
  ok(!loose.length, `every shipping, Canada Post or carrier string is gated, the allowed sentence, or allowlisted (${loose.length} loose)`, "\n" + loose.join("\n"));
  const stale = ALLOW.filter(a => !used.has(a)); ok(!stale.length, "every allowlist entry still matches a line (no stale exemptions)", stale.map(a => a[0] + " " + a[1]).join("\n"));
  ok(phraseUsed.size === PHRASE.length, "both allowed phrases are still in use");
  ok(!/once we take card/i.test(["../public/app.js", "../public/search-core.js", "../public/index.html", "../src/worker.js", "../src/seo.js", "../src/checkout.js"].map(read).join("\n")), "no \"opens once we take card payment\" phrasing anywhere a customer reads"); }
console.log(f ? `FAILED ${f} of ${n}` : `PASS ${n}/${n}`); process.exit(f ? 1 : 0);
