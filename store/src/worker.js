// One Stop Shop store Worker. Answers the page routes (each with its own title, description and a real 404),
// serves the catalogue from the database, and passes every other request to the static files.
import { shopCatalog, dropCatalog, catalogModule, catalogScope, counterRow, counterPayRow, setShishaCard, setCardOn, setDeliverOn, paidAtCounter, pickupOnly, pickupOnlyNow, localNow, shipsNow, sellable, weightUnknown, groupedFamily, CHARCOAL, isCharcoalRow, PUBLIC_PHOTO } from "./catalog.js";
import { setPickupOnly, setShishaLocal, setOrdersOff } from "../public/band.js";
import { SHELF_OF, MOVED_SHELVES } from "../public/shelves.js";
import { seoFor, liveHere, robots, sitemap, view, SSR_STYLE, originProblem, setReady } from "./seo.js";
import { heroPicks } from "../public/picks.js";
import { admin, photo, signedIn, shopDevice, openEdit } from "./admin.js";
import { openScope, openActor, previewHead, PREVIEW_SCRIPT, PREVIEW_BANNER, withPreview, staffHead, staffBar } from "./preview.js";
import { portalView, portalRoute } from "./portal.js";
import { accountRoute, stockAlerts, restockReminders, scrubCodes } from "./account.js";
import { loyaltyAdmin } from "./loyalty.js";
import { placeOrder, orderStatus, ordersOff } from "./checkout.js";
import { webhook, payStatus, sweep, cardReady } from "./pay.js";
import { deliveryWays } from "./shopapp.js";
import { flushAlerts, flushSoon } from "./alerts.js";
import { teamSweep, lowStockWatch } from "./team.js";
import { deliveryRoute } from "./delivery.js";
import { retryEmails, mailReady } from "./email.js";
import { nightly } from "./backup.js";
import { askConfirms, confirmRoute, dijjiRoute, monthlySend, weeklySend, beaconRoute } from "./ledger.js";
import { isSample } from "./samples.js";
import { sourceOf, keyedHash, pickupRequestHours } from "./guard.js";

const SECURITY = {
  "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000",
};
const money = cents => "$" + (cents / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// online orders paused (settings orders_online = "0"): every description says so, with the counter's number (public/app.js SAY.paused)
const PAUSED_SAY = "Online orders are paused for now: come in, or call 519-255-2222.";
// What each page says about itself. Returns null for an address that does not exist.
function describe(path, cat, site, paused = false) {
  const [a, b, extra] = path.split("/").filter(Boolean);
  // the home line follows the hero (owner, 2026-11-26): shipping is promised only once something that can ship is on sale
  // and every promise follows the card switch (breaker, 2026-11-27): card payment off, every order is a pickup paid at the counter
  // card off: pickup only, or pickup and local delivery when that is on (breaker, 2026-12-13: it said "paid in the shop" while delivery was open)
  const ships = shipsNow(cat), counterOnly = pickupOnlyNow(), local = localNow();
  const base = paused ? { title: `${site} | Hookahs and accessories, Windsor`, desc: `Hookahs, charcoal, shisha and foil at our Windsor counter. ${PAUSED_SAY}`, index: true }   // public/app.js SAY.paused
    : ships ? { title: `${site} | Hookahs and accessories, Windsor, shipped across Canada`, desc: "Hookahs, charcoal, shisha and foil from our Windsor counter. Pickup, local delivery, and shipping across Canada except Quebec, for now.", index: true }
    : counterOnly ? { title: `${site} | Hookahs and accessories, Windsor`, desc: "Hookahs, charcoal, shisha and foil from our Windsor counter. Free pickup in Windsor: order online, pay when you pick it up.", index: true }   // public/app.js SAY.pickup
    : { title: `${site} | Hookahs and accessories, Windsor`, desc: "Hookahs, charcoal, shisha and foil from our Windsor counter. Free pickup in Windsor, or local delivery near Windsor from $10.", index: true };   // the home page's own line (public/app.js SAY.local)
  if (!a) return base;
  if (extra) return null;
  if (a === "shop") {
    if (!b) return { ...base, title: `Shop | ${site}` };
    const c = cat.categories.find(x => x.id === b); if (!c) return null;
    const list = cat.products.filter(p => p.category_id === c.id), n = new Set(list.map(p => p.sku)).size, counter = n && list.every(counterRow);
    // nothing on the shelf yet (the samples came off, 2026-11-24): the page says the stock is on its way, and is kept out
    // of search results and the sitemap until it holds something (a page with no products is thin content)
    if (!n) return { title: `${c.name} | ${site}`, desc: paused ? `${c.name}: not online yet. ${PAUSED_SAY}` : `${c.name}: not online yet. Call 519-255-2222 and we will check the shelf.`, index: false };   // orders paused: say so here too (round 8 suite)
    // nothing in this section can be bought yet: say what stage it is at, never "in stock"
    if (paused) return { title: `${c.name} | ${site}`, desc: `${n} ${c.id === CHARCOAL ? "kinds of hookah charcoal" : c.id === "heat" ? "foil and heat items" : c.name.toLowerCase()} at our Windsor counter. ${PAUSED_SAY}`, index: true };   // online orders paused: the counter only (breaker, round 6)
    if (n && !list.some(sellable)) return { title: `${c.name} | ${site}`, desc: list.some(p => p.price_cents > 0) ? `${n} ${c.name.toLowerCase()} at our Windsor counter. Not sold online yet.` : `${n} ${c.name.toLowerCase()} in the shop at our Windsor counter. Ask the counter for prices.`, index: true };
    if (n && list.every(paidAtCounter)) return { title: `${c.name} | ${site}`, desc: `${n} ${c.name.toLowerCase()} at our Windsor counter. Pickup, paid in the shop.`, index: true };   // shisha while card payment for it waits on approval
    if (counterOnly) return { title: `${c.name} | ${site}`, desc: `${n} ${c.id === CHARCOAL ? "kinds of hookah charcoal" : c.id === "heat" ? "foil and heat items" : c.name.toLowerCase()} at our Windsor counter. Pickup in Windsor, paid in the shop.`, index: true };
    if (local && !counter) return { title: `${c.name} | ${site}`, desc: `${n} ${c.id === "heat" ? "foil and heat items" : c.name.toLowerCase()} at our Windsor counter. Pickup in Windsor or local delivery near Windsor.`, index: true };
    return { title: `${c.name} | ${site}`, desc: counter ?`${n} ${c.id === CHARCOAL ? "kinds of hookah charcoal" : c.id === "heat" ? "foil and heat items" : c.name.toLowerCase()} at our Windsor counter. Pickup or local delivery only.` : `${n} ${c.id === "heat" ? "foil and heat items" : c.name.toLowerCase()} at our Windsor counter, shipped across Canada except Quebec, for now.`, index: true };   // never "in stock": the count includes sold-out items
  }
  if (a === "p") {
    const p = cat.products.find(x => x.sku === b); if (!p) return null;
    const said = sellable(p) ? money(p.price_cents) : p.price_cents > 0 ? `${money(p.price_cents)} at our Windsor counter. Not sold online yet` : "Ask the counter for the price";   // no shop price yet: nothing else stands in for it
    return { title: `${p.name} | ${site}`, desc: `${(() => { try { const d = JSON.parse(p.details || "{}").description; return d ? d + " " : p.note ? p.note + ". " : ""; } catch { return p.note ? p.note + ". " : ""; } })()}${said}.${paused ? " " + PAUSED_SAY : !sellable(p) ? "" : paidAtCounter(p) || counterOnly ? " Pickup in Windsor, paid in the shop." : local ? " Pickup in Windsor or local delivery near Windsor." : counterRow(p) ? " Pickup in Windsor or local delivery near Windsor. Not shipped." : " Shipped across Canada except Quebec, or free pickup in Windsor."}`, index: true, product: p };
  }
  if (a === "order") return b && /^W[A-Z0-9]{6}$/.test(b) ? { ...base, title: `Order ${b} | ${site}`, index: false } : null;
  if (b) return null;
  const fixed = { account: "Your account", privacy: "Privacy", terms: "Terms of sale", checkout: "Checkout", cart: "Cart", shipping: "Delivery and returns", set: "Build a set", search: "Search" };
  if (!Object.hasOwn(fixed, a)) return null;
  // online orders paused (settings orders_online = "0"): the shipping page says so, as public/app.js viewShipping does (breaker, 2026-12-14)
  if (a === "shipping" && paused) return { title: `${fixed[a]} | ${site}`, desc: "Online orders are paused for now. Come in to our Windsor counter or call 519-255-2222 to buy. Returns: all sales are final, except faulty, wrong, damaged or undelivered items.", index: true };
  return { ...base, title: `${fixed[a]} | ${site}`, index: ["shipping", "privacy", "terms"].includes(a) || (a === "set" && setReady(cat)) };
}

// A product that has been taken off the shop (the demo's made-up samples, 2026-11-24) is never deleted, because orders
// point at it. Its old address sends people to its section (which says what is coming) instead of a dead end. One small
// read, and only on a miss.
async function retiredTo(env, path, cat) {
  const m = path.match(/^\/p\/(OSS-\d{4,6})\/?$/); if (!m) return null;
  // a duplicate listing merged into another (catalog/live/dupes-*.sql, 2026-12-04): its old address goes to the item it was merged
  // into, and only while that item is in this store's own catalogue, so theonestopshop.ca never points at an item it does not show
  // (an unpriced keeper there stays a plain 404). The merge is read from the change log line the SQL wrote, never from a guess, and
  // the row must still be off and off view (listed is never rewritten by a catalogue re-seed, availability can be). The caller
  // answers it with a 302, not cached: it holds only while the keeper is shown.
  const merged = await env.DB.prepare("SELECT json_extract(a.after, '$.merged_into') AS to_sku FROM audit_log a JOIN products p ON p.sku = a.target WHERE a.target = ?1 AND a.action = 'product.merged' AND p.active = 0 AND p.listed = 0 ORDER BY a.id DESC LIMIT 1").bind(m[1]).first();
  if (merged && merged.to_sku !== m[1] && cat && cat.products.some(p => p.sku === merged.to_sku)) return `/p/${merged.to_sku}`;
  if (isSample(m[1])) {   // the retired samples (src/samples.js)
    const row = await env.DB.prepare("SELECT p.category_id FROM products p JOIN categories c ON c.id = p.category_id WHERE p.sku = ?1 AND p.active = 0 AND p.listed = 0 AND p.supplier_id IS NULL AND c.active = 1").bind(m[1]).first();
    return row ? `/shop/${SHELF_OF[row.category_id] || row.category_id}` : null;
  }
  // an unticked catalogue page, on view until 2026-11-26 (owner: a tick means in the shop; the rest came off): its old address goes
  // to its section. Anything else the shop switches off is a plain 404.
  if (!/^OSS-1[01]\d{4}$/.test(m[1])) return null;
  const row = await env.DB.prepare("SELECT p.category_id FROM products p JOIN categories c ON c.id = p.category_id WHERE p.sku = ?1 AND p.supplier_id IN ('ace', 'ace-acc') AND json_extract(p.facts_known, '$.stamp') = 'none' AND c.active = 1").bind(m[1]).first();
  return row ? `/shop/${SHELF_OF[row.category_id] || row.category_id}` : null;
}
// Charcoal left Heat for its own section (2026-11-24). Old links to the charcoal side of Heat (the coal finder, its boxes,
// rolls, shapes, piece counts, sizes and makes, the old search jumps and business cards) go to the same view in Charcoal,
// with the same filters. Plain /shop/heat and its foil filters stay where they are.
const COAL_KEYS = new Set(["find", "shape", "n", "made", "mm"]);
function charcoalMoved(url) {
  if (url.pathname.replace(/\/+$/, "") !== "/shop/heat" || !url.search) return null;
  const q = url.searchParams, type = (q.get("type") || "").split(",").filter(Boolean);
  const coalType = type.filter(t => t === "box" || t === "roll"), coalSort = ["piece", "most"].includes(q.get("sort"));   // the per-piece sorts are Charcoal's now
  const coal = [...q.keys()].some(k => COAL_KEYS.has(k)) || coalType.length > 0 || coalSort;
  if (!coal || (type.includes("foil") && !coalType.length)) return null;   // a foil link stays in Heat
  const out = new URLSearchParams(); for (const [k, v] of q) if (k === "sort" || k === "brand" || COAL_KEYS.has(k)) out.append(k, v);
  if (coalType.length) out.set("type", coalType.join(","));   // "box,foil" keeps its charcoal half
  const s = out.toString(); return "/shop/charcoal" + (s ? "?" + s.replace(/%2C/gi, ",") : "");
}
// The "How should we get it to you?" strip above a shop page's band (public/app.js syncDelivery): drawn already open when the
// page will open it, so the band below is in its final place from the first paint. The page keeps the cookie oss-ask ("0" once
// the visitor has answered or closed it); without it this is a first visit, which is asked. A section whose items for sale
// never ship (all pickup or local, or shisha while it is paid at the counter) never asks, the same rule as the page.
const askCookie = request => ((request.headers.get("Cookie") || "").match(/(?:^|;\s*)oss-ask=([01])(?:;|$)/) || [])[1];
// One bar, following what can be ordered (breaker and design review, 2026-11-27), the same rule as the page: card payment off, no
// bar at all (every order is a pickup); card on with nothing on sale that ships by carrier, the slim local-delivery bar ("slim");
// card on and something ships, the local-or-nationwide question ("choose"). Answers false, "slim" or "choose".
const SLIM_MSG = "Local delivery from $10 near Windsor", SLIM_ACT = "Check your postal code";   // public/app.js deliveryNow() with no postal code
function asksHow(request, env, url, cat) {
  const [, a, sec = ""] = url.pathname.replace(/\/+$/, "").split("/");   // read the way the page reads it (route.js, app.js syncDelivery); /shop//x never gets here, route() collapses it first
  if (a !== "shop" || askCookie(request) === "0" || pickupOnly()) return false;
  const card = env.STRIPE_TOBACCO_OK === "1", forSec = [...view(cat).front.values()].filter(p => p.cat === sec && p.state === "sale"), ships = shipsNow(cat);
  const local = p => p.ship === "pickup_only" || !!(p.details && p.details.charcoal), counterOnly = p => (p.cat === "shisha" || (p.details && p.details.tobacco)) && !card;
  if (forSec.length > 0 && (forSec.every(local) || forSec.every(p => ships ? local(p) || counterOnly(p) : counterOnly(p)))) return false;   // a heading that says pickup or local delivery only needs no bar (app.js syncDelivery)
  return ships ? "choose" : "slim";
}
// The footer's one line about how orders reach people, by the same truth (index.html holds the plain fallback).
const reachLine = cat => pickupOnly() ? "Pickup at our Windsor counter, paid in the shop." : shipsNow(cat) ? "From Windsor across Canada, except Quebec for&nbsp;now." : "Pickup and local delivery in Windsor.";
// Answers that differ by who is asking (the staff portal, src/portal.js): never stored by any cache, never indexed, and marked as
// varying by cookie, so a staff copy can never be served to a customer (2026-12-13 plan, risks).
const PRIVATE = { "Cache-Control": "private, no-store", Vary: "Cookie", "X-Robots-Tag": "noindex, nofollow" };
async function page(request, env, url, ctx) {
  // a signed-in person (staff or owner): the bar, and in the staff view every item. Everyone else (no session) gets the public page.
  const pv = await portalView(request, env);
  const cat = await shopCatalog(env, ctx, !!pv?.internal);
  const ways = await deliveryWays(env), facts = counterFacts(ways);
  const paused = await ordersOff(env); setDeliverOn(ways.on, ways.shisha, paused); setPickupOnly(paused || (!cardReady(env) && !ways.on)); setShishaLocal(!paused && !cardReady(env) && ways.on && !!ways.shisha); setOrdersOff(paused);   // what this page says about delivery (describe, seo.js) and the band's pickup line (public/band.js)
  const site = env.SITE_NAME || "One Stop Shop";
  const d = describe(url.pathname, cat, site, paused);
  if (!d) { const to = await retiredTo(env, url.pathname, cat); if (to) { const moved = to.startsWith("/p/");   // a merged duplicate (302, held only while its keeper shows) or a retired section item (301)
    return new Response(null, { status: moved ? 302 : 301, headers: { ...SECURITY, Location: url.origin + to, "Cache-Control": moved ? "no-store" : "public, max-age=3600", "X-Robots-Tag": "noindex, nofollow" } }); } }
  const meta = d || { title: `Page not found | ${site}`, desc: "That page does not exist.", index: false, missing: true };
  // indexable only when the shop is live AND this is its own address (SITE_ORIGIN); the workers.dev copy stays noindex
  const live = liveHere(env, url); if (env.LIVE === "1" && originProblem(env)) console.error(JSON.stringify({ at: "seo", problem: originProblem(env) }));
  const seo = seoFor({ env, url, cat, meta, site }), canonical = seo.canonical, img = seo.share;
  const shell = await env.ASSETS.fetch(new URL("/index.html", url));
  const extra = [`<link rel="canonical" href="${esc(canonical)}">`, `<meta name="oss-pay" content="${cardReady(env) ? "card" : "off"}">`, await deliverMeta(env), `<meta name="oss-mail" content="${mailReady(env) ? "on" : "off"}">`, `<meta name="oss-req-hours" content="${pickupRequestHours(env)}">`, `<meta name="oss-shisha-card" content="${env.STRIPE_TOBACCO_OK === "1" ? "1" : "0"}">`,
    `<meta property="og:type" content="${meta.product ? "product" : "website"}">`, `<meta property="og:site_name" content="${esc(site)}">`, `<meta property="og:locale" content="en_CA">`,
    `<meta property="og:title" content="${esc(meta.title)}">`, `<meta property="og:description" content="${esc(meta.desc)}">`, `<meta property="og:url" content="${esc(canonical)}">`,
    // the share picture: absolute, versioned per photo (a changed photo gets a new address, so previews refresh), sized when known
    `<meta property="og:image" content="${esc(img.url)}">`, ...(img.type ? [`<meta property="og:image:type" content="${img.type}">`] : []),
    ...(img.w ? [`<meta property="og:image:width" content="${img.w}">`, `<meta property="og:image:height" content="${img.h}">`] : []), `<meta property="og:image:alt" content="${esc(img.alt)}">`,
    `<meta name="twitter:card" content="summary_large_image">`, ...seo.head.map(facts.swap), SSR_STYLE];
  if (url.pathname === "/") { const hero = heroFirst(cat); if (hero) extra.push(heroPreload(hero)); }   // the picture the first screen is waiting for
  const open = openScope(env); if (open) extra.push(previewHead(open));   // the preview's open edit (src/preview.js): off, nothing of it is in the page
  if (pv) extra.push(staffHead(pv, { css: !open }));   // the staff portal (src/portal.js): only with a live session
  if (open || pv) extra.push(PREVIEW_SCRIPT);
  // local delivery switched on with card off (roadmap 1.4): the footer says pickup and local delivery, as every page does
  const ask = !!d && !paused && asksHow(request, env, url, cat), reach = paused ? "Online orders are paused. Buy at our Windsor counter." : !cardReady(env) && ways.on ? "Pickup and local delivery in Windsor." : reachLine(cat);
  const out = new HTMLRewriter()
    .on("[data-delivery-strip]", { element(e) { if (ask) { e.removeAttribute("hidden"); e.setAttribute("data-mode", ask); } } })
    .on("[data-delivery-strip] .dstrip__btn", { element(e) { if (ask === "choose") e.setAttribute("hidden", ""); } })
    .on("[data-delivery-strip] .dstrip__msg", { element(e) { if (ask === "slim") e.setInnerContent(SLIM_MSG); } })
    .on("[data-delivery-strip] .dstrip__act", { element(e) { if (ask === "slim") e.setInnerContent(SLIM_ACT); } })
    .on("[data-delivery-strip] .dchoose", { element(e) { if (ask === "choose") e.removeAttribute("hidden"); } })
    .on(".foot__en", { element(e) { e.setInnerContent(reach, { html: true }); } })
    // the counter's facts (roadmap 1.9): his own number from the shop app settings when he gave a whole one, the printed one otherwise; no
    // delivery area while every order is a pickup, so nothing promises delivery in that mode
    .on("[data-foot-phone]", { element(e) { if (facts.phone) { e.setInnerContent(facts.phone); e.setAttribute("href", facts.tel); } } })
    .on("[data-foot-delivery]", { element(e) { if (paused || (pickupOnly() && !ways.on)) e.remove(); } })
    // signing in needs an emailed code: while the mail is off the header offers no "Sign in" (account.js shows "Account" to anyone signed in)
    .on("[data-account-link]", { element(e) { if (!mailReady(env)) e.setAttribute("hidden", ""); } })
    .on("title", { element(e) { e.setInnerContent(meta.title); } })
    .on('meta[name="description"]', { element(e) { e.setAttribute("content", meta.desc); } })
    .on('meta[name="robots"]', { element(e) { if (live && meta.index && !pv) e.remove(); else e.setAttribute("content", "noindex, nofollow"); } })
    .on("head", { element(e) { e.append(extra.join("\n") + "\n", { html: true }); } })
    .on("body", { element(e) { if (open || pv) e.prepend((open ? PREVIEW_BANNER : "") + (pv ? staffBar(pv) : ""), { html: true }); } })
    .on("main#main", { element(e) { if (seo.body) e.setInnerContent(facts.swap(seo.body), { html: true }); } })
    .on("noscript", { text(t) { if (facts.phone && /519-255-2222|15192552222/.test(t.text)) t.replace(facts.swap(t.text), { html: true }); } })   // the content in the HTML; the page replaces it when it draws
    .transform(shell);
  const headers = new Headers(out.headers);
  for (const [k, v] of Object.entries(SECURITY)) headers.set(k, v);
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Cache-Control", "no-cache");
  if (url.pathname.startsWith("/account") || url.pathname.startsWith("/order/")) headers.set("Referrer-Policy", "no-referrer");   // sign-in, unsubscribe and order-status links never leak onward
  if (!(live && meta.index)) headers.set("X-Robots-Tag", "noindex, nofollow"); else headers.delete("X-Robots-Tag");   // the shell came from the static files: a live, indexable page must never carry a copied noindex
  if (pv) for (const [k, v] of Object.entries(PRIVATE)) headers.set(k, v);   // a signed-in person's page, in either view
  // the page's oss-ask handed back as it came, its year renewed: Safari keeps a cookie written by script for 7 days only
  { const k = askCookie(request); if (k) headers.append("Set-Cookie", `oss-ask=${k}; Path=/; Max-Age=31536000; SameSite=Lax${url.protocol === "https:" ? "; Secure" : ""}`); }
  return new Response(out.body, { status: d ? 200 : 404, headers });
}
// The public catalogue feed: what a shopper can already see, nothing more. Research notes, photo rights, source lines
// and catalogue facts stay in the database; an item not on sale shows no stock count.
const FEED = ["sku", "name", "category_id", "price_cents", "weight_g", "box_id", "glass", "ship_class", "height_cm", "note", "img", "stock"];
const FEED_DETAILS = ["charcoal", "brand", "variant", "shape", "box_sku", "photo", "description", "ml", "kind", "notes"];   // allowlist: anything added to details later stays private
function publicFeed(cat) {
  return { categories: cat.categories, boxes: cat.boxes, products: cat.products.map(p => {
    const o = {}; for (const k of FEED) o[k] = p[k];
    o.for_sale = sellable(p); if (!o.for_sale) o.stock = 0; if (!(p.price_cents > 0)) o.price_cents = null;
    { const cap = (cat.caps || {})[p.category_id]; if (o.for_sale && Number.isInteger(cap)) o.stock = Math.min(o.stock, cap); }   // the per-section online cap (migration 0015), as the pages and checkout show it
    if (weightUnknown(p)) o.weight_g = null;   // the import's placeholder weight (1 g, 2,500 g) is not a fact: unknown says unknown
    // the item's own public details (the charcoal mark, brand, size, description); the shop's notes on photo rights and sources stay private
    let d = {}; try { d = JSON.parse(p.details || "{}") || {}; } catch {}
    if (isCharcoalRow(p)) d.charcoal = true;   // the mark follows the section and the charcoal list, as on the storefront
    if ("photo" in d && !PUBLIC_PHOTO.includes(d.photo)) delete d.photo;   // only the photo states a page shows; other photo notes stay private
    o.details = JSON.stringify(Object.fromEntries(FEED_DETAILS.filter(k => k in d).map(k => [k, d[k]])));
    if (counterRow(p) || counterPayRow(p)) o.ship_class = "pickup_only";   // counterPayRow: shisha, paid at the counter until card payment is approved   // charcoal, and anything whose weight is not known yet
    return o; }) };
}
// If-None-Match may carry a list of tags, weak or strong (RFC 9110 13.1.2): any one of them matching is a hit.
const matches = (request, tag) => (request.headers.get("If-None-Match") || "").split(",").some(t => t.trim().replace(/^W\//, "") === tag || t.trim() === "*");
const fnv = s => { let h = 2166136261; for (let k = 0; k < s.length; k++) h = Math.imul(h ^ s.charCodeAt(k), 16777619); return (h >>> 0).toString(36); };
const esc = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
// The first hookah in the home hero, picked by the page's own rule (public/picks.js), with the same image list, so the browser reuses this download.
const IMG_V = "?v=1794615693";   // IMG_V matches V in public/app.js; a photo with its own version (p.iv) uses that, as the page does
const heroFirst = cat => heroPicks([...view(cat).front.values()], 1)[0] || null;
const heroPreload = p => { const u = s => `img/pc/${p.img}${s}.webp${p.iv ? "?v=" + p.iv : IMG_V}`; return `<link rel="preload" as="image" fetchpriority="high" href="${u("")}" imagesrcset="${u("-s")} 360w, ${u("-m")} 540w, ${u("")} 720w${p.lw ? `, ${u("-l")} ${p.lw}w` : ""}" imagesizes="(min-width:960px) 42vw, 58vw">`; };

// Local delivery paid by e-transfer or cash (src/shopapp.js deliveryWays): which ways are open, and the hour after which an order
// hears back next morning, for the checkout's words (public/app.js DELIVER).
// oss-run carries the delivery days and window, so every page says the one delivery promise (rates-core.js nextDelivery).
// A third part names the owner's sign-up answers the checkout follows: "shisha" (shisha may go by local delivery) and "solo" (nobody
// else sends orders, so one waits while he is away). The terms page's business name and HST number ride along (oss-legal).
// The counter's number as the owner set it in the shop app (settings shop_phone; roadmap 1.9), used only when it is a whole North American
// number (real area code and exchange, no extension), so it is never dialled wrong; otherwise the printed 519-255-2222 stands. When it
// is used, every place the page prints the counter's number takes it (the footer here, the written-in content and the no-script note
// below, the page itself in public/app.js ownNumber), so one page never shows two numbers (breaker, 2026-12-04).
// His hours (pickup_hours) are not printed yet: they are free words, while the hours table, the "open now" line, search and the
// structured data all run from one fixed table (public/rates-core.js SHOP_HOURS). Printing his words beside that table would put two
// sets of hours on one page; a structured hours setting is the follow-up.
// TODO(owner): the delivery towns. No town list is stated anywhere yet (only "within 25 km by road"), so none is printed.
function counterFacts(w) {
  const raw = String(w?.shop_phone || "").trim(), d = raw.replace(/\D/g, ""), ok = /^1?[2-9]\d{2}[2-9]\d{6}$/.test(d) && d.slice(-10) !== "5192552222";   // the printed number in another dress stays printed
  const phone = ok ? raw : "", tel = ok ? "tel:+1" + d.slice(-10) : "", ten = d.slice(-10);
  const swap = str => !ok || typeof str !== "string" ? str : str.replace(/tel:\+15192552222/g, tel).replace(/\+1-519-255-2222/g, `+1-${ten.slice(0, 3)}-${ten.slice(3, 6)}-${ten.slice(6)}`).replace(/(?<!\+1-)519(?:-|&#8209;|\u2011)255(?:-|&#8209;|\u2011)2222/g, esc(phone));   // the structured data's +1- form is done above
  return { phone, tel, swap };
}
// orders paused: the page is told delivery is off too, so it promises no delivery run, bar or fee (breaker, 2026-12-14)
const deliverMeta = async env => await ordersOff(env) ? `<meta name="oss-orders" content="off">` + await deliverMeta1(env, true) : await deliverMeta1(env);
const deliverMeta1 = async (env, paused = false) => { const w0 = await deliveryWays(env), w = paused ? { ...w0, on: false } : w0, flags = [w.shisha ? "shisha" : "", w.solo ? "solo" : ""].filter(Boolean).join(",");
  return `<meta name="oss-deliver" content="${w.on ? [w.etransfer ? "etransfer" : "", "cash"].filter(Boolean).join(",") + ";" + (w.cut || 19) + (flags ? ";" + flags : "") : "off"}"><meta name="oss-legal" content="${esc(w.legal_name || "")}|${esc(w.hst_number || "")}">${w.on ? `<meta name="oss-run" content="${esc(w.days || "")}|${esc(w.window || "")}">` : ""}${(f => f.phone ? `<meta name="oss-counter" content="|${esc(f.phone)}">` : "")(counterFacts(w))}`; };
export default {
  // every night: a full copy of the shop's records into the backup bucket
  async scheduled(event, env, ctx) {
    env = withCtx(env, ctx);
    // The crons live on the live Worker (wrangler.jsonc env live; roadmap 1.3): it has the alert keys and the shop's own address.
    // The preview keeps the same crons only as a stand-in until live runs them: each live run stamps settings 'cron_live_at', and
    // the preview skips any run while that stamp is under 30 minutes old. So nothing runs twice, and a preview deployed before
    // live never leaves the shop without its backups, sweeps and alerts.
    if (env.LIVE === "1") await env.DB.prepare("INSERT INTO settings (key, value, updated_by, updated_at) VALUES ('cron_live_at', strftime('%Y-%m-%dT%H:%M:%SZ','now'), 'cron', strftime('%Y-%m-%dT%H:%M:%SZ','now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").run().catch(e => console.error(JSON.stringify({ at: "cron", problem: "could not stamp cron_live_at", message: String(e && e.message || e) })));
    else if (await env.DB.prepare("SELECT 1 AS y FROM settings WHERE key = 'cron_live_at' AND value >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 minutes')").first("y").catch(() => null)) { console.log(JSON.stringify({ at: "cron", skipped: "the live Worker runs the crons", cron: event.cron })); return; }
    if (event.cron === "*/10 * * * *") {   // every 10 minutes: unpaid orders checked with Stripe (stock it put back shows in the shop at once), and order emails the mail service refused sent again
      const swept = sweep(env).then(r => { console.log(JSON.stringify({ at: "pay-sweep", ...r })); if (r.paid || r.released) dropCatalog(ctx); });
      // the team pushes (src/team.js): pickups not collected, the morning count, low stock. The outbox is flushed after both, so a
      // push either wrote (an expiry's cancel push included) goes out on this run, not the next
      const team = teamSweep(env).then(r => { if (r && (r.nudged || r.count || r.low)) console.log(JSON.stringify({ at: "team-alerts", ...r })); });
      ctx.waitUntil(Promise.allSettled([swept, team]).then(() => flushAlerts(env)).catch(e => console.error(JSON.stringify({ at: "alerts", message: String(e && e.message || e) }))));   // the owner app's outbox
      // the customers' confirmation emails (src/ledger.js, 2026-12-16): after a handover, a collection, or a cancel of an order already ready or sent
      ctx.waitUntil(askConfirms(env).then(r => { if (r.asked) console.log(JSON.stringify({ at: "confirm-ask", ...r })); }).catch(e => console.error(JSON.stringify({ at: "confirm-ask", message: String(e && e.message || e) }))));
      ctx.waitUntil(retryEmails(env).then(r => { if (r.tried) console.log(JSON.stringify({ at: "email-retry", ...r })); }).catch(e => console.error(JSON.stringify({ at: "email-retry", message: String(e && e.message || e) }))));
      return;
    }
    // the Dijji statement and weekly digest (src/ledger.js): last month's on the 1st, last week's on Monday, each once
    ctx.waitUntil(monthlySend(env).then(r => r.sent && console.log(JSON.stringify({ at: "dijji-statement", ...r }))).then(() => weeklySend(env)).then(r => r && r.sent && console.log(JSON.stringify({ at: "dijji-weekly", ...r }))).catch(e => console.error(JSON.stringify({ at: "dijji-statement", message: String(e && e.message || e) }))));
    ctx.waitUntil(scrubCodes(env).then(() => nightly(env))); ctx.waitUntil(stockAlerts(env).then(() => restockReminders(env)));   // nightly: backup, and the customers' alerts and charcoal reminders
  },
  async fetch(request, env, ctx) {
    // www.theonestopshop.ca (a custom domain of the live Worker) answers with one permanent redirect to the shop's own address
    { const u = new URL(request.url), o = String(env.SITE_ORIGIN || "").replace(/\/$/, ""); if (o && u.hostname.startsWith("www.") && "https://" + u.hostname.slice(4) === o) return new Response(null, { status: 301, headers: { Location: o + u.pathname + u.search, "Cache-Control": "public, max-age=86400" } }); }
    setShishaCard(env.STRIPE_TOBACCO_OK); setCardOn(cardReady(env)); setPickupOnly(!cardReady(env)); env = withCtx(env, ctx); return demoNoindex(await route(request, env, ctx), env, request); },
};
// The request's env with one extra: env.waitUntil, so code deep in the order flow (src/email.js) can finish a send after
// the answer has gone, without every function passing ctx along. Bindings and settings are read through to the real env.
const withCtx = (env, ctx) => Object.create(env, { waitUntil: { value: p => ctx.waitUntil(p) } });
// While the shop is not live on this address, every answer says noindex: redirects, errors, API answers and uploaded
// photos too (static files on the workers.dev addresses get it from public/_headers). A page sets its own header in page().
function demoNoindex(r, env, request) {
  if (liveHere(env, new URL(request.url)) || r.headers.get("X-Robots-Tag")) return r;
  const out = new Response(r.body, r); out.headers.set("X-Robots-Tag", "noindex, nofollow"); return out;
}
const INTAKE = "ij9A2jg3vBRk";   // the questionnaire's private link: /intake/ij9A2jg3vBRk
// The questionnaire is the shop's own form, filled in by the owner or the counter a few times at most. Its link is private but
// cannot be secret forever, so (breaker, 2026-11-27): each address may send 5 times a day, one IPv6 /48 10, and all together 30 a day
// (counted in login_attempts under "k:" plus a keyed hash of the address, deleted after a day by the same sweep), and once 300
// sends are kept no more are taken until the owner clears some. Each send is labelled with when it came and a short tag for the
// place it came from (a keyed hash, never the address) and its country, so the back office can tell a stranger's send from the
// shop's own; the owner picks which send to read.
const INTAKE_LIMITS = { perPlace: 5, perBlock: 10, perDay: 30, kept: 300 };   // perBlock: one IPv6 /48 (a free tunnel holds 256 /56s)
const keyedTag = (env, s) => keyedHash(env, "intake", s);   // the same keyed hash as every other limit (src/guard.js)
async function intakeSave(request, env) {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const site = request.headers.get("Sec-Fetch-Site"), origin = request.headers.get("Origin");
  if ((site && site !== "same-origin") || (origin && origin !== new URL(request.url).origin)) return json({ error: "Wrong origin." }, 403);
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) return json({ error: "Send it from the questionnaire page." }, 415);
  if (+(request.headers.get("content-length") || 0) > 200000) return json({ error: "That is too long to send" }, 413);
  const tag = await keyedTag(env, sourceOf(request)), who = "k:" + tag, db = env.DB, block = "q:" + await keyedTag(env, "block|" + sourceOf(request, 48));
  // The shop's own sends never use up strangers' quota (breaker, 2026-11-27: 6 outside addresses could fill the 30 a day and block the
  // shop): a browser signed in to the back office, or a shop device that has signed in before (src/admin.js shopDevice), skips the
  // counts and writes none. Everyone else keeps the per-place, per-block and daily limits.
  const shop = !!(await signedIn(request, env)) || await shopDevice(request, env);
  // the /48 row ("q:") is written beside the place row ("k:"); "day" counts sends (place rows) only
  const counted = () => db.prepare("SELECT COALESCE(SUM(who = ?1),0) AS mine, COALESCE(SUM(who = ?2),0) AS blk, COALESCE(SUM(who LIKE 'k:%'),0) AS day FROM login_attempts WHERE (who LIKE 'k:%' OR who = ?2) AND at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')").bind(who, block).first();
  const over = c => c.mine > INTAKE_LIMITS.perPlace || c.blk > INTAKE_LIMITS.perBlock || c.day > INTAKE_LIMITS.perDay;
  const busy = () => json({ error: "That is a lot of sends today. Your earlier sends are kept. Try again tomorrow, or call the counter at 519-255-2222." }, 429);
  if (!shop) { const c = await counted(); if (c.mine >= INTAKE_LIMITS.perPlace || c.blk >= INTAKE_LIMITS.perBlock || c.day >= INTAKE_LIMITS.perDay) return busy(); }
  // read at most 200 KB whatever the headers say (a body sent in chunks has no length to check)
  const reader = request.body?.getReader(), parts = []; let size = 0;
  if (!reader) return json({ error: "Nothing to save" }, 400);
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > 200000) { try { await reader.cancel(); } catch {} return json({ error: "That is too long to send" }, 413); } parts.push(value); }
  let body; try { body = JSON.parse(new TextDecoder().decode(await new Blob(parts).arrayBuffer())); } catch { return json({ error: "That did not arrive whole" }, 400); }
  if (!body || typeof body.answers !== "object" || body.answers === null || Array.isArray(body.answers)) return json({ error: "Nothing to save" }, 400);
  // how many are kept: one listing, at most 1000 names, only past the daily limits above
  { let n = 0, cursor; do { const l = await env.BACKUPS.list({ prefix: "intake/", cursor, limit: 1000 }); n += l.objects.length; cursor = l.truncated && n < INTAKE_LIMITS.kept ? l.cursor : undefined; } while (cursor);
    if (n >= INTAKE_LIMITS.kept) return json({ error: "The shop's answers are full for now. Call the counter at 519-255-2222." }, 507); }
  // counted now, then counted again with this send in, so sends at the same moment get no further than the limit
  let unmark = async () => {};
  if (!shop) {
    const marks = await db.batch([db.prepare("INSERT INTO login_attempts (who, ok) VALUES (?, 0)").bind(who), db.prepare("INSERT INTO login_attempts (who, ok) VALUES (?, 0)").bind(block)]), mine = marks[0].meta.last_row_id, mineB = marks[1].meta.last_row_id;
    unmark = () => db.prepare("DELETE FROM login_attempts WHERE id IN (?, ?)").bind(mine, mineB).run();
    if (over(await counted())) { await unmark(); return busy(); }
  }
  const plain = v => typeof v === "string" ? v.slice(0, 20000) : v === true ? true : Array.isArray(v) ? v.slice(0, 50).map(x => String(x).slice(0, 120)) : String(v ?? "").slice(0, 2000);
  const answers = Object.fromEntries(Object.entries(body.answers).slice(0, 600).filter(([k]) => /^[\w-]{1,60}$/.test(k)).map(([k, v]) => [k, plain(v)]));
  const rows = (Array.isArray(body.rows) ? body.rows : []).filter(r => r && typeof r === "object" && typeof r.key === "string" && /^[\w-]{1,60}$/.test(r.key)).slice(0, 600).map(r => ({ key: r.key, ...(typeof r.item === "string" ? { item: r.item.slice(0, 120) } : {}), value: plain(r.value) }));
  const at = new Date().toISOString(), country = String(request.cf?.country || request.headers.get("CF-IPCountry") || "").replace(/[^A-Z]/g, "").slice(0, 2);
  const text = JSON.stringify({ answers, rows, sentAt: typeof body.sentAt === "string" ? body.sentAt.slice(0, 40) : null, receivedAt: at, from: tag.slice(0, 8), country });
  try { await env.BACKUPS.put(`intake/${at.replace(/[:.]/g, "-")}-${crypto.randomUUID().slice(0, 8)}.json`, text, { httpMetadata: { contentType: "application/json" }, customMetadata: { from: tag.slice(0, 8), country, ...(shop ? { shop: "1" } : {}) } }); }
  catch (e) { await unmark(); throw e; }
  // no fixed "latest" file: anyone holding the link could overwrite it. Each send is its own new file, and the back office
  // lists them all with their time and place tag (admin.js /intake), so an earlier send can never be replaced or hidden.
  return json({ ok: true });
}
// Product photos are the shop's own (owner, 2026-11-28: make them hard to take). A page elsewhere that embeds /img/pc/* sends its
// own address as the Referer and gets a 403 (a page that sets referrerpolicy="no-referrer" sends none and gets through: by design,
// since no Referer has to stay allowed). No Referer is allowed: a direct visit, a search engine's image crawler and the link
// preview bots that fetch og:image send none. Allowed referrers: this site, its launch address (SITE_ORIGIN), the store's own
// workers.dev copies, and the big search engines' result pages. A deterrent only: nothing stops a screenshot.
const SEARCH_REF = /(^|\.)(google\.(com?\.[a-z]{2}|[a-z]{2,3})|bing\.com|duckduckgo\.com|yahoo\.com|yandex\.(ru|com)|ecosia\.org)$/i;   // the host must END in the engine's own domain
export function photoRefOk(referer, url, env) {
  if (!referer) return true;
  let r; try { r = new URL(referer); } catch { return false; }
  if (r.protocol === "android-app:") return true;   // a photo link opened from an Android app (Gmail, the Google app) is a visit, not an embed
  if (r.origin === url.origin || (env && env.SITE_ORIGIN && r.origin === env.SITE_ORIGIN)) return true;
  if (r.protocol === "https:" && /^([a-z0-9-]+-)?onestopshop[a-z0-9-]*\.anas-dev\.workers\.dev$/i.test(r.hostname)) return true;   // its workers.dev address and version previews
  return SEARCH_REF.test(r.hostname);
}
async function route(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (path.startsWith("/img/")) {   // wrangler.jsonc sends /img/pc/* (and only that folder of /img) through here
        if (path.startsWith("/img/pc/") && !photoRefOk(request.headers.get("Referer"), url, env)) return new Response("Forbidden", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
        // a file the Worker answers does not get public/_headers (Cloudflare applies it to asset-first answers only): the same
        // caching is set here, so a photo is still kept a year (its address changes when the photo does)
        const a = await env.ASSETS.fetch(request); if (!a.ok && a.status !== 304) return a;
        const out = new Response(a.body, a); out.headers.set("Cache-Control", path.startsWith("/img/pc/") ? "public, max-age=31536000, immutable" : "public, max-age=86400, stale-while-revalidate=604800"); out.headers.set("Strict-Transport-Security", "max-age=31536000"); return out;
      }
      if (path === "/api/catalog-module") {
        if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
        // Always checked with the shop (so a back-office change shows on the next page), but the check is one small
        // round trip answered from memory: an unchanged catalogue is "304, use the copy you have".
        // the staff view's module (src/portal.js: a live session AND oss_view=staff) has its own tag ("s...", never "c...") and is never
        // stored, so a browser's or a cache's public copy and the staff one can never stand in for each other
        const internal = !!(await portalView(request, env))?.internal;
        const body = catalogModule(await shopCatalog(env, ctx, internal));
        const tag = `"${internal ? "s" : "c"}${fnv(body)}-${body.length}"`, head = { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache", ETag: tag, "X-Content-Type-Options": "nosniff", ...(internal ? PRIVATE : {}) };
        if (matches(request, tag)) return new Response(null, { status: 304, headers: head });
        return new Response(body, { headers: head });
      }
      if (path === "/api/catalog") {
        if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "Method not allowed" }, 405);
        // the shared copy (memory, then the data centre's cache), never a full database read per request. The feed is
        // written once per copy (not per request) and tagged: a reader that has it gets "304, unchanged" without the body,
        // and stock is never older than the shop's own copy (no-cache: always checked, never served stale from a cache).
        const cat = await shopCatalog(env, ctx), v = view(cat);
        if (!v.feed) { const body = JSON.stringify(publicFeed(cat)); v.feed = { body, tag: `"f${fnv(body)}-${body.length}"` }; }
        const head = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-cache", ETag: v.feed.tag, "X-Content-Type-Options": "nosniff" };
        if (matches(request, v.feed.tag)) return new Response(null, { status: 304, headers: head });
        return new Response(request.method === "HEAD" ? null : v.feed.body, { headers: head });
      }
      if (path === "/api/admin/loyalty") return await loyaltyAdmin(request, env, url, async (r, e) => { const s = await signedIn(r, e); return s?.owner ? s : openScope(e) === "all" ? { actor: s ? `${await openActor(e, r)} (${s.actor})` : await openActor(e, r) } : null; });   // the points program is the owner's setting, never staff
      if (path.startsWith("/api/admin/")) { const r = await admin(request, env, url); if (path.startsWith("/api/admin/app/") && r.ok) ctx.waitUntil(request.method === "GET" ? flushAlerts(env) : flushSoon(env)); if (request.method !== "GET" && r.ok) { await dropCatalog(ctx); ctx.waitUntil(stockAlerts(env, url.origin)); ctx.waitUntil(lowStockWatch(env, url.origin).then(() => flushAlerts(env)).catch(e => console.error(JSON.stringify({ at: "team-alerts", message: String(e && e.message || e) })))); } return r; }   // low stock: one push per crossing, the items one tap crossed in one push (src/team.js) // a change in the back office shows in the shop at once; anything back in stock emails whoever asked
      // the preview's open edit from an item's page (src/preview.js): a 404 unless PREVIEW_OPEN_EDIT is set; a save shows in the shop at once, as a back office one does.
      // No back-in-stock emails are sent from an open save (breaker, 2026-11-27: a stranger would choose the name in their subject line).
      if (path.startsWith("/api/open-edit/") && openScope(env)) { const r = await openEdit(request, env, url, new Set((await shopCatalog(env, ctx)).products.map(p => p.sku))); if (request.method !== "GET" && r.ok) await dropCatalog(ctx); return r; }
      // the staff portal (src/portal.js): the view switch, and the item editor with the signed-in person's own rights. A save shows in the
      // shop at once and tells whoever asked to hear about stock, as a back office save does.
      if (path === "/api/portal/view" || path.startsWith("/api/item-edit/")) {
        // the staff catalogue is read only for someone signed in (breaker 2026-12-13: an anonymous request must not cost a catalogue read)
        const internalSkus = path.startsWith("/api/item-edit/") && await portalView(request, env) ? new Set((await shopCatalog(env, ctx, catalogScope(env, true) === "staff")).products.map(p => p.sku)) : null;
        const r = await portalRoute(request, env, url, internalSkus);
        if (internalSkus && request.method !== "GET" && r.ok) { await dropCatalog(ctx); ctx.waitUntil(stockAlerts(env, url.origin)); ctx.waitUntil(lowStockWatch(env, url.origin).then(() => flushAlerts(env)).catch(e => console.error(JSON.stringify({ at: "team-alerts", message: String(e && e.message || e) })))); }
        return r;
      }
      if (path.startsWith("/api/account/")) return await accountRoute(request, env, url);
      if (path === "/api/orders") { if (request.method !== "POST") return json({ error: "Method not allowed" }, 405); const r = await placeOrder(request, env, url); if (r.ok) dropCatalog(ctx); return r; }
      if (path === "/api/dijji/statement") return await dijjiRoute(request, env, url);   // Dijji's own copy, behind DIJJI_KEY (src/ledger.js)
      if (path === "/api/beacon") return await beaconRoute(request, env);   // the shop's funnel counts: cart, checkout, call taps (src/ledger.js)
      if (path === "/api/order-status") return await orderStatus(request, env, url);   // the customer's own status link (checkout.js)
      if (path === "/api/delivery") return await deliveryRoute(request, env, url);
      if (path === "/api/pay/webhook") { const r = await webhook(request, env); if (r.ok) dropCatalog(ctx); return r; }   // Stripe calls this; the signature is the only way in
      if (path === "/api/pay/status") return await payStatus(request, env, url);
      const ph = path.match(/^\/api\/photo\/(OSS-\d{4,6})$/); if (ph && (request.method === "GET" || request.method === "HEAD")) { if (!photoRefOk(request.headers.get("Referer"), url, env)) return new Response("Forbidden", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        // theonestopshop.ca serves the shop's own upload only for an item it shows (priced and photo approved, src/catalog.js liveShown)
        // the staff view (src/portal.js) also sees the photo of an item theonestopshop.ca does not show yet; that answer is private
        let staffOnly = false;
        if (catalogScope(env) === "priced" && !(await shopCatalog(env, ctx)).products.some(p => p.sku === ph[1])) {
          staffOnly = !!(await portalView(request, env))?.internal && (await shopCatalog(env, ctx, true)).products.some(p => p.sku === ph[1]);
          if (!staffOnly) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        }
        let r = await photo(env, ph[1]);
        if (staffOnly) { r = new Response(r.body, r); for (const [k, v] of Object.entries(PRIVATE)) r.headers.set(k, v); }
        return request.method === "HEAD" ? new Response(null, r) : r; }   // link-preview crawlers often ask HEAD first
      // the shop's questionnaire (2026-11-25): a private link, one page; each Send is kept as its own file in the backups bucket
      if (path === "/api/intake/" + INTAKE) return await intakeSave(request, env);
      if (path === "/intake/" + INTAKE) {
        const page = await env.ASSETS.fetch(new URL("/intake.html", url)); if (!page.ok) return new Response("Not found", { status: 404, headers: SECURITY });
        const headers = new Headers(page.headers);
        for (const [k, v] of Object.entries(SECURITY)) headers.set(k, v);
        headers.set("X-Robots-Tag", "noindex, nofollow"); headers.set("Cache-Control", "no-cache"); headers.set("Referrer-Policy", "no-referrer");
        return withPreview(env, new Response(page.body, { status: 200, headers }));
      }
      if (path.startsWith("/api/")) return json({ error: "Not found" }, 404);
      // the customer's answer to "did you get it?" (src/ledger.js): a link from the email that works once, no sign-in
      if (path.startsWith("/confirm/")) return await confirmRoute(request, env, url);
      // an address with an empty part (/shop//shisha, //p/OSS-1001) goes to the same address with the slashes collapsed, so a
      // page has one address and its canonical link is never written with a double slash (seo.js, describe() and route.js all
      // read the collapsed path); only a page route gets here, the API answers above
      if (path.includes("//")) return new Response(null, { status: 301, headers: { ...SECURITY, Location: url.origin + path.replace(/\/{2,}/g, "/") + url.search, "Cache-Control": "public, max-age=86400" } });
      if (path === "/admin" || path.startsWith("/admin/")) {
        // a text's link to one order (/admin/o/W1042) opens the app on that order
        { const o = path.match(/^\/admin\/o\/([A-Z0-9]{3,12})$/); if (o) return Response.redirect(url.origin + "/admin?o=" + o[1], 302); }
        if (path !== "/admin") return Response.redirect(url.origin + "/admin", 302);
        const shell = await env.ASSETS.fetch(new URL("/admin.html", url)), headers = new Headers(shell.headers);
        for (const [k, v] of Object.entries(SECURITY)) headers.set(k, v);
        headers.set("Content-Security-Policy", SECURITY["Content-Security-Policy"].replace("img-src 'self' data:", "img-src 'self' data: blob:"));
        headers.set("X-Robots-Tag", "noindex, nofollow"); headers.set("Cache-Control", "no-cache");
        return withPreview(env, new Response(shell.body, { status: 200, headers }));
      }
      if (path === "/sitemap.xml") {
        // only once the shop is live, and only on its own address (SITE_ORIGIN): the demo copy stays out of search engines
        if (!liveHere(env, url)) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex, nofollow" } });
        return new Response(sitemap(env, url, await shopCatalog(env, ctx)), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600", "X-Robots-Tag": "noindex" } });
      }
      if (path === "/robots.txt") return new Response(robots(env, url), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
      if (path === "/index.html") return Response.redirect(url.origin + "/", 301);
      // the Gifts section is gone (owner, 2026-11-26: "it just adds clutter"): its old addresses go to the whole shop
      if (/^\/gifts(\/|$)/.test(url.pathname)) return new Response(null, { status: 301, headers: { ...SECURITY, Location: url.origin + "/shop", "Cache-Control": "public, max-age=86400" } });
      // Bases and Misc became shelf chips and a named shelf (Option A, 2026-12-03): Bases is the Bases chip on Bases and parts, Misc is
      // Home and hosting. One 301 each; any search words on the old address go along (the sub-shelf chip is the one the move set)
      { const m = path.match(/^\/shop\/(bases|misc)\/?$/); if (m) { const to = new URL(MOVED_SHELVES[m[1]], url.origin); for (const [k, v] of url.searchParams) if (!to.searchParams.has(k)) to.searchParams.append(k, v);
        return new Response(null, { status: 301, headers: { ...SECURITY, Location: to.origin + to.pathname + to.search, "Cache-Control": "public, max-age=86400" } }); } }
      // the hookahs' old Kind filter (?kind=, until 2026-12-03) became their sub-shelves: compact and travel is Travel and mini, statement
      // pieces Novelty and LED; full size and stem only have no sub-shelf of their own, so those links open the whole shelf
      if (/^\/shop\/hookahs\/?$/.test(path) && url.searchParams.has("kind")) { const KIND_SUB = { small: "travel", show: "novelty" }, to = new URLSearchParams();
        for (const [k, v] of url.searchParams) if (k !== "kind") to.append(k, v);
        const subs = [...new Set((url.searchParams.get("kind") || "").split(",").map(k => KIND_SUB[k]).filter(Boolean))]; if (subs.length && !to.has("sub")) to.set("sub", subs.join(","));
        const q = to.toString().replace(/%2C/gi, ","); return new Response(null, { status: 301, headers: { ...SECURITY, Location: url.origin + "/shop/hookahs" + (q ? "?" + q : ""), "Cache-Control": "public, max-age=86400" } }); }
  { const to = charcoalMoved(url); if (to) return new Response(null, { status: 301, headers: { ...SECURITY, Location: url.origin + to, "Cache-Control": "public, max-age=86400" } }); }
      const lower = path.match(/^\/p\/([A-Za-z]+-\d+)\/?$/); if (lower && lower[1] !== lower[1].toUpperCase()) return Response.redirect(`${url.origin}/p/${lower[1].toUpperCase()}`, 301);   // an item number typed in small letters
      if (path === "/intake.html") return new Response("Not found", { status: 404, headers: SECURITY });   // the questionnaire is only at its link
      if (/\.[a-z0-9]{2,5}$/i.test(path)) return env.ASSETS.fetch(request); // a file that is not there: plain 404
      if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
      return await page(request, env, url, ctx);
    } catch (err) {
      console.error(JSON.stringify({ at: "fetch", path, message: String(err && err.message || err) }));
      return new Response("Something went wrong on our side. Please try again.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
