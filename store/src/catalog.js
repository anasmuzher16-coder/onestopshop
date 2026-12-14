// Reads the catalogue from the database, and writes it out as the JavaScript module the storefront imports
// (/catalog.js), in the same shape the hand-written sample file had.
// Each photo's own version (store/tools/photo-versions.mjs): a changed photo gets a new address, the rest stay cached.
import IMG_VERSIONS from "./img-versions.json" with { type: "json" };
import SHELF_MAP from "./shelf-map.json" with { type: "json" };
import { SHELF_TREE, SHELF_OF } from "../public/shelves.js";
export { IMG_VERSIONS };
// The shelves (Option A, owner 2026-12-03; public/shelves.js): what the storefront shows. The database keeps each item's own
// section (categories.id), which the back office, checkout and the charcoal and shisha rules read; the shop's copy of the
// catalogue (shopCatalog) is put on shelves here, once, so pages, search, the sitemap, titles and the feed all agree.
// SHELF_MAP (src/shelf-map.json, from C:\dev\oss-work\ia\build\gen-map.py): sku -> [the section it was in on 2026-12-03, shelf,
// sub-shelf]. It holds only while the item is still in that section: one the shop moves in the back office goes to its new
// section's shelf with no sub-shelf (it shows under All), so the shop's own move always wins.
// Nothing moves into or out of Charcoal or Shisha, so the charcoal and pay-at-the-counter rules (keyed on the section) see the same rows.
export function shelve(cat) {
  const active = new Set(cat.categories.map(c => c.id)), byId = Object.fromEntries(cat.categories.map(c => [c.id, c]));
  const categories = SHELF_TREE.filter(s => s.from.some(f => active.has(f))).map(s => {
    const own = byId[s.id] || byId[s.from.find(f => active.has(f))];
    return { id: s.id, name: s.name, ...(s.short ? { short: s.short } : {}), tone: s.tone || own.tone };
  }).concat(cat.categories.filter(c => !SHELF_OF[c.id]));   // a section the shop adds later is its own shelf, at the end
  const shown = new Set(categories.map(c => c.id));
  const products = cat.products.map(p => {
    const m = SHELF_MAP[p.sku], fits = m && m[0] === p.category_id, shelf = fits ? m[1] : SHELF_OF[p.category_id] || p.category_id;
    return { ...p, section: p.category_id, category_id: shelf, sub: fits ? m[2] : null };
  }).filter(p => shown.has(p.category_id));
  return { ...cat, categories, products };
}
// The tick rule (owner, 2026-11-26: a tick in either Ace catalogue means in the shop): an unticked catalogue page (stamp 'none')
// never shows, even priced and switched on. One fragment, over products as p, used by the storefront and by anything that
// must agree with it (account.js: favourites and back-in-stock alerts), so a hidden row can never be reached another way.
export const TICKED = "NOT (COALESCE(p.supplier_id, '') IN ('ace', 'ace-acc') AND COALESCE(json_extract(p.facts_known, '$.stamp'), '') = 'none')";
// products.img_more (migration 0013): a JSON list of {img, lw} for the extra photos of one SKU, each processed like its main
// photo (img/pc/<img>-s/-m/.webp, and -l at lw wide when lw is set). Anything malformed, or a file the build does not have
// (img-versions.json lists every photo on disk), is dropped, never shown broken.
const MORE_IMG = /^[a-z0-9][a-z0-9_-]*(?:\/[a-z0-9][a-z0-9_-]*)*$/;
export function morePhotos(p) {
  if (!p || !p.img_more || !p.img || p.photo_ver) return [];   // the shop's own upload replaces the photo the angles were framed against
  let l; try { l = JSON.parse(p.img_more); } catch { return []; }
  if (!Array.isArray(l)) return [];
  const seen = new Set([p.img]);
  return l.filter(m => m && typeof m.img === "string" && MORE_IMG.test(m.img) && IMG_VERSIONS[m.img] && !seen.has(m.img) && seen.add(m.img)).slice(0, 12)
    .map(m => ({ img: m.img, ...(m.lw === 1440 ? { lw: 1440 } : {}), ...(IMG_VERSIONS[m.img] ? { iv: IMG_VERSIONS[m.img] } : {}) }));
}
export async function loadCatalog(db) {
  // columns from migrations, newest first: a column the database does not have yet is read as its safe default, so code that lands
  // before its migration still works. photo_ok (0014) defaults to 0: theonestopshop.ca shows nothing new until the migration and the
  // approval file have run (it fails closed, never open; the preview shows everything either way). img_more (0013): main photos only.
  let cols = { img_more: "p.img_more", photo_ok: "p.photo_ok" };
  for (let i = 0; i < 3; i++) {
    try { return await readCatalog(db, `${cols.img_more}, ${cols.photo_ok}`); }
    catch (e) {
      const msg = String(e && e.message), miss = Object.keys(cols).find(k => cols[k] === "p." + k && /no such column/i.test(msg) && msg.includes(k));
      if (!miss) throw e;
      console.error(JSON.stringify({ at: "catalog", problem: `products.${miss} missing: run the migrations` }));
      cols = { ...cols, [miss]: miss === "photo_ok" ? "0 AS photo_ok" : "NULL AS img_more" };
    }
  }
  return readCatalog(db, `${cols.img_more}, ${cols.photo_ok}`);
}
async function readCatalog(db, more) {
  const [cats, boxes, prods, capRows] = await db.batch([
    db.prepare("SELECT id, name, tone FROM categories WHERE active = 1 ORDER BY sort, name"),
    db.prepare("SELECT id, label, l_cm, w_cm, h_cm, tare_g FROM boxes ORDER BY id"),
    // Sold items (active) and items on view before they can be sold (listed: "Price TBD", "Coming soon"). Columns are
    // named one by one: the supplier's price and name never leave the database this way.
    db.prepare(`SELECT p.sku, p.name, p.category_id, p.price_cents, p.weight_g, p.box_id, p.glass, p.ship_class, p.height_cm, p.note, p.img, p.img_dark, p.img_lw, ${more}, p.photo_ver, p.details, p.stock, p.active, p.listed, p.family, p.variant_label, p.swatch_hex, p.availability, p.facts_known FROM products p JOIN categories c ON c.id = p.category_id WHERE (p.active = 1 OR (p.listed = 1 AND p.availability != 'dropped')) AND c.active = 1 AND ${TICKED} ORDER BY p.sort, p.sku`),   // a colour Ace has dropped leaves the shop's view; an unticked catalogue page never shows, even priced and on (owner, 2026-11-26: a tick means in the shop)
    // the most a section shows and sells online (settings cap_<section>, migration 0015: bowls 3), whatever the true count is
    db.prepare("SELECT key, value FROM settings WHERE key LIKE 'cap_%'"),
  ]);
  const caps = Object.fromEntries(capRows.results.filter(r => /^cap_[a-z]+$/.test(r.key) && /^\d{1,4}$/.test(r.value)).map(r => [r.key.slice(4), +r.value]));
  return { categories: cats.results, boxes: boxes.results, products: prods.results, caps };
}
// A catalogue item's weight is unknown while its facts say so and the row still holds the import's placeholder
// (1 g; 2,500 g for an Ace hookah). It cannot be priced for a carrier until the weight is known: pickup or local delivery only.
// toStorefront, counterRow (page titles and descriptions) and the public feed all use this one rule.
// A weight the shop typed in the item editor (2026-11-27) is the item's real shipping weight: it is stored in products.weight_g
// (whole grams, the column rates and checkout read) and marked details.weighed (a shop column no import touches), so even a
// weight that equals a placeholder counts as known.
// A back-office item added with no weight (weights will not be added, owner 2026-11-30) is stored the same way, 1 g with
// facts_known {"weight_g":null}: it has no family and is still unknown, so pickup or local only until a weight is typed.
export const shopWeighed = p => !!p && parse(p.details).weighed === true;
const placeholderWeight = p => p.weight_g <= 1 || (String(p.family || "").startsWith("ace-") && p.weight_g === 2500);
export const weightUnknown = p => { if (!p || shopWeighed(p)) return false; const f = parse(p.facts_known); if (!("weight_g" in f) || f.weight_g > 0) return false; return placeholderWeight(p); };
// The weight in grams the item editor starts on: the shop's own, else a real one on the row or in the facts; null while unknown
// (an import's placeholder is never shown as if it were weighed).
export const knownWeightG = p => { if (!p) return null; if (shopWeighed(p)) return p.weight_g; const f = parse(p.facts_known); if (p.weight_g <= 1 && f.weight_g > 0) return f.weight_g; if ((p.family || "weight_g" in f) && placeholderWeight(p)) return null; return p.weight_g > 0 ? p.weight_g : null; };
// A weight as the shop types it in the item editor: "250 g", "1.2 kg", "0.75kg". Whole grams after conversion (grams take no
// decimals; kilograms up to 3), from 1 g up to 30 kg, the carrier's limit for one parcel. Anything else is null (refused).
export function weightGrams(v) {
  if (typeof v !== "string" || v.length > 20) return null;
  const m = v.replace(/\s+/g, " ").trim().toLowerCase().match(/^(\d{1,5})(?:\.(\d{1,3}))? ?(g|kg)$/);
  if (!m || (m[3] === "g" && m[2] !== undefined)) return null;
  const g = m[3] === "kg" ? Number(m[1]) * 1000 + Number((m[2] || "").padEnd(3, "0")) : Number(m[1]);
  return Number.isInteger(g) && g >= 1 && g <= 30000 ? g : null;
}
// Sellable means switched on with the shop's own price. Anything else on view is shown, never sold.
export const sellable = p => !!p && p.active === 1 && p.price_cents > 0;
const parse = s => { try { const v = JSON.parse(s || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
// One card per family, colours as chips: an Ace hookah family (ace-...) and the shop's own hoses (hose-..., 2026-11-27: one
// family per hose, a colour per photo), the shop's own bowls (bowl-..., 2026-11-27, the same) and its own hookahs (hookah-...,
// 2026-11-27, the same; its blue Ace Rose joins ace-rose). Shisha flavours, charcoal
// and the Ace accessories stay one card each.
export const groupedFamily = f => /^(ace|hose|bowl|hookah)-/.test(String(f || ""));
// What a shopper may see of a catalogue item's facts. Unknown stays null and is shown as "TBD", never guessed.
const FACT_KEYS = ["includes_base", "height_cm", "length", "acrylic", "includes", "group", "stamp", "photo", "photo_hex", "colour_confirmed", "photo_label", "photo_full", "shown_in", "photo_upscale", "count", "size", "brand", "shape", "material", "weight_g", "item_weight_g", "features"];   // item_weight_g: the piece's own weight from a maker's page, shown only; never the pack weight shipping uses (weight_g)
function shownFacts(p) {
  const f = parse(p.facts_known), out = {};
  for (const k of FACT_KEYS) if (k in f) out[k] = f[k];
  return out;
}

// The storefront's copy of the catalogue. Reading the database costs a few tenths of a second on every page, so
// pages and the catalogue module are served from a copy: this worker's memory (20 s), then the data centre's cache
// (a day), then the database. A stale copy is still served at once while a fresh one is fetched behind it. Any change in the back office, and any order, drops the copy. Checkout never uses it: it reads the database.
// Before a worker uses its copy it asks the database for the catalogue's version: the newest change-log line and the newest stock
// move (two primary-key lookups, one small query). Every item edit writes the change log and every order a stock move, so a worker
// holding a copy older than the last change reads the database again at once, instead of serving the old copy for up to 20 s
// (owner, 2026-11-30: a price saved from the item panel must show on the very next page, whichever worker answers it). The Cache
// API does nothing on workers.dev, where the demo runs, so the version lives in the database, not in the cache.
const KEY0 = "https://catalogue.internal/v2", FRESH = 20e3, USABLE = 600e3;
// Two Workers share one database (2026-12-03): the workers.dev preview shows everything (the shop's working copy, prices typed
// there), and theonestopshop.ca (wrangler env "live", CATALOG_SCOPE "priced") shows only items with the shop's price, and never
// a listing the shop renamed "Remove" (OSS-100187, OSS-140041: retired, kept in the database for the preview and old orders).
// Applied where the catalogue is read (shopCatalog, and checkout's own read), so pages, search, the feed, the sitemap, page
// titles and 404s, and what can be ordered all agree. The scope is part of the cache key, so one copy never serves the other.
const RETIRED_NAME = /^\s*remove\s*$/i;
// The staff view (src/portal.js, 2026-12-13 portal plan): a signed-in person who switched the storefront to "Staff view" sees every item
// on view (what loadCatalog reads: switched on, or listed and not dropped, in an open section, ticked Ace pages), including the ones
// theonestopshop.ca leaves out, each marked with why (hidden: price, photo or removed) so the
// page can say "Not on the public site". It is its own scope ("staff"), with its own cache entry, and only ever read by a request that
// carries both a real back office session and the oss_view=staff cookie. Where the public scope is already everything (the workers.dev
// preview) the staff view reads that same copy: nothing there is hidden from the public, so there is nothing to mark.
// Checkout, the feed, the sitemap and robots.txt never ask for it (they call with internal unset).
export const catalogScope = (env, internal = false) => env && env.CATALOG_SCOPE === "priced" ? (internal ? "staff" : "priced") : "all";
// Photo approval (owner 2026-12-03, migration 0014): theonestopshop.ca also needs the item's photo approved (photo_ok = 1, set only by
// the photo pipeline's dated SQL). A price typed on the preview puts nothing on theonestopshop.ca until its photo passes.
// the 9999 marker price (999900 cents) is the shop's old "remove" habit: never public at $9,999 (round 8; six bowls went live that way on 2026-12-03)
export const REMOVE_MARK_CENTS = 999900;
export const liveShown = p => p.price_cents > 0 && p.price_cents !== REMOVE_MARK_CENTS && p.photo_ok === 1 && !RETIRED_NAME.test(String(p.name || ""));
// why theonestopshop.ca leaves an item out, first reason first (null: it is shown there)
// the shop marks an item for removal by its name (REMOVE) or by the 9999 marker price (round 7): both read as removal, never as a price
export const hiddenWhy = p => RETIRED_NAME.test(String(p.name || "")) || p.price_cents === REMOVE_MARK_CENTS ? "removed" : !(p.price_cents > 0) ? "price" : p.photo_ok !== 1 ? "photo" : null;
export function scopeCatalog(env, cat, internal = false) {
  const scope = catalogScope(env, internal);
  // the shop's Remove marker is a status, never a title (design review, 2026-12-13): the item shows as "Unnamed item OSS-1234"
  // and its tag says the rest. The back office and the editor still read the name as typed.
  const named = p => RETIRED_NAME.test(String(p.name || "")) ? { ...p, name: `Unnamed item ${p.sku}` } : p;
  if (scope === "all") return cat;   // the open preview shows names as typed (breaker, 2026-12-14): the rename is the staff view's only
  if (scope === "staff") return { ...cat, products: cat.products.map(p => { const h = hiddenWhy(p); return h ? { ...named(p), hidden: h } : p; }) };
  return { ...cat, products: cat.products.filter(liveShown) };
}
const keyOf = scope => KEY0 + (scope === "all" ? "" : "/" + scope);
// One copy per scope in this worker's memory (a live Worker answers customers and, for signed-in staff, the staff view), so one
// scope's copy never answers for the other.
const mems = new Map();   // scope -> { mem, refreshing }
const slot = scope => { let s = mems.get(scope); if (!s) mems.set(scope, s = { mem: null, refreshing: null }); return s; };
let dbRef = null;
const version = async () => { try { const r = await dbRef.prepare("SELECT (SELECT MAX(id) FROM audit_log) AS a, (SELECT MAX(id) FROM stock_moves) AS m").first(); return `${r?.a ?? 0}-${r?.m ?? 0}`; } catch { return null; } };   // null: not known (a database blip), never read as "changed"
async function refill(env, ver, internal) {
  dbRef = env.DB; const scope = catalogScope(env, internal), key = keyOf(scope), s = slot(scope); if (ver === undefined) ver = await version();
  const cat = scopeCatalog(env, shelve(await loadCatalog(env.DB)), internal); s.mem = { at: Date.now(), cat, ver };
  try { await caches.default.put(key, new Response(JSON.stringify(cat), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=86400", "X-At": String(s.mem.at), "X-Ver": ver } })); } catch {}
  return cat;
}
// internal: the staff view's copy (src/portal.js portalView decides; never a customer's request)
export async function shopCatalog(env, ctx, internal = false) {
  dbRef = env.DB; internal = !!internal && catalogScope(env, true) === "staff";
  const scope = catalogScope(env, internal), key = keyOf(scope), s = slot(scope), now = Date.now(), ver = await version();
  if (s.mem && ver !== null && s.mem.ver !== ver) { s.mem = null; return refill(env, ver, internal); }   // changed since this copy was read: the database, now
  if (s.mem && now - s.mem.at < FRESH) return s.mem.cat;
  if (s.mem && now - s.mem.at < USABLE) { // serve what we have, refresh behind it
    if (!s.refreshing) { s.refreshing = refill(env, ver, internal).catch(() => {}).finally(() => { s.refreshing = null; }); if (ctx) ctx.waitUntil(s.refreshing); }
    return s.mem.cat;
  }
  // a worker that has just started: the data centre's copy (kept a day) answers at once, however old, and a fresh one
  // is fetched behind it. Only the very first visitor to a data centre ever waits on the database.
  try {
    const hit = await caches.default.match(key);
    if (hit) {
      const cat = await hit.json(), at = +hit.headers.get("X-At") || 0, hv = hit.headers.get("X-Ver") || "0";
      if (ver !== null && hv !== ver) return refill(env, ver, internal);   // the data centre's copy is older than the last change
      s.mem = { at, cat, ver };
      if (now - at >= FRESH && !s.refreshing) { s.refreshing = refill(env, ver, internal).catch(() => {}).finally(() => { s.refreshing = null; }); if (ctx) ctx.waitUntil(s.refreshing); }
      return cat;
    }
  } catch {}
  return refill(env, ver, internal);
}
// Returns a promise a caller may await (the item editors do, so the very next page is fresh); the work is kept alive either way.
// Every scope's copy goes: the public one and the staff view's.
export function dropCatalog(ctx) {
  for (const s of mems.values()) s.mem = null;
  try {
    const d = Promise.all(["all", "priced", "staff"].map(sc => caches.default.delete(keyOf(sc)).catch(() => {})));
    if (ctx) ctx.waitUntil(d); return d;
  } catch { return Promise.resolve(); }
}

export function toStorefront(cat) {
  const BOXES = {};
  for (const b of cat.boxes) BOXES[b.id] = { l: b.l_cm, w: b.w_cm, h: b.h_cm, tare: b.tare_g / 1000, label: b.label };
  const CATEGORIES = cat.categories.map(c => ({ id: c.id, name: c.name, ...(c.short ? { short: c.short } : {}), tone: c.tone }));
  // the first colour of each family that has its own photo leads it (one card per family); else its first colour
  const lead = {};
  const grouped = p => groupedFamily(p.family);
  for (const p of cat.products) if (grouped(p)) { const own = parse(p.facts_known).photo === "own"; if (!lead[p.family] || (own && !lead[p.family].own)) lead[p.family] = { sku: p.sku, own }; }
  // The number a shopper sees AND checkout sells against: the true count, capped per section (PLAN.md section 3: bowls show at most
  // 3 while the true count stays stored for floor sales and checks). Checkout reads stock through this same function.
  const caps = cat.caps || {}, shown = p => Number.isInteger(caps[p.category_id]) ? Math.min(p.stock, caps[p.category_id]) : p.stock;
  const PRODUCTS = cat.products.map(p => {
    const details = parse(p.details);
    // charcoal by its flag, or by its section: anything in Charcoal is charcoal, so moving an item into Charcoal in the
    // back office can never leave it shippable by a carrier (breaker, 2026-11-24)
    if (isCharcoalRow(p)) details.charcoal = true;   // also an item from the charcoal list, wherever the back office puts it
    const coal = !!details.charcoal; delete details.photo_rights; delete details.photo_rejected; delete details.source_lines; delete details.photo_src;   // shop-only notes stay in the back office (photo_src: the web page a photo came from)
    if ("photo" in details && !PUBLIC_PHOTO.includes(details.photo)) delete details.photo;   // only the photo states a page shows; any other note on a photo stays in the back office
    // an item the staff view shows but theonestopshop.ca does not (p.hidden, staff scope only) is drawn "Soon" and can never go in the
    // cart there: checkout reads the public catalogue, so it would be refused anyway
    const sale = sellable(p) && !p.hidden, facts = p.family ? shownFacts(p) : {};
    // a length the shop typed in the item editor (details.length, a shop column) replaces the catalogue's; the check tick stays in the back office
    if ("length" in facts && typeof details.length === "string" && details.length) facts.length = details.length;
    delete details.length; delete details.checked;
    // a weight the shop typed (details.weighed) is the real one: it is also the weight a page shows, in place of a maker's figure
    const weighed = shopWeighed(p); delete details.weighed;
    if (weighed && p.family) facts.item_weight_g = p.weight_g;
    // a catalogue item whose pack weight is not known yet cannot be priced for a carrier: pickup or local delivery until it is
    const weightTbd = weightUnknown(p);
    const more = morePhotos(p);   // read once: it parses img_more and checks every file
    delete details.colour; delete details.colours; delete details.colour_hex;   // never shown (owner, 2026-11-30)
    if (facts && typeof facts === "object") { delete facts.shown_in; delete facts.colour_confirmed; delete facts.photo_hex; }
    return { sku: p.sku, name: p.name, cat: p.category_id, ...(p.sub ? { sub: p.sub } : {}), ...(p.hidden ? { hidden: p.hidden } : {}),
      // "sale": can go in the cart. "soon": priced and on view, not switched on yet. "tbd": waiting for the shop's price.
      state: sale ? "sale" : p.price_cents > 0 ? "soon" : "tbd",
      price: p.price_cents > 0 ? p.price_cents / 100 : null,
      // a weight set later in the master file (facts) replaces the import's 1 g placeholder, and shipping switches on by itself
      kg: (!weighed && p.weight_g <= 1 && facts.weight_g > 0 ? facts.weight_g : p.weight_g) / 1000, box: p.box_id, glass: !!p.glass,
      height: p.height_cm, note: p.note, ...(p.photo_ver ? { img: `/api/photo/${p.sku}?v=${p.photo_ver}`, photo: true, dark: false } : { img: p.img, dark: !!p.img_dark, lw: p.img_lw ?? undefined, ...(IMG_VERSIONS[p.img] ? { iv: IMG_VERSIONS[p.img] } : {}) }),
      // more photos of this item (products.img_more, 2026-11-28): the extra angles shot for this colour, after the main photo; only with a main photo
      ...(more.length ? { more } : {}),
      // an unpriced hookah is not sold at all, so it carries no "pickup only" line; once priced without a weight, it is pickup or local only
      // an unpriced Ace accessory is the same: shown, not sold, so no pickup line until it is priced (then pickup or local until weighed)
      ship: coal || (weightTbd && (sale || !(grouped(p) || String(p.family || "").startsWith("acc-")))) ? "pickup_only" : p.ship_class, stock: sale ? shown(p) : 0, details,
      ...(p.family && !grouped(p) ? { facts, ...(p.family.startsWith("acc-") ? { acc: true } : {}), ...(weightTbd ? { weightTbd: true } : {}), counted: p.availability === "counted" } : {}),   // acc: an item from Ace's accessories catalogue, one card each
      // owner, 2026-11-30: no colour selector; each colour is its own listing (lead: every row is its own card) and no colour
      // name, chip or list is shown anywhere on the storefront. The colour data stays in the database untouched.
      ...(grouped(p) ? { family: p.family, lead: true, colour: "", named: false, chip: null, facts,
        counted: p.availability === "counted", ...(weightTbd ? { weightTbd: true } : {}) } : {}) };
  });
  return { BOXES, CATEGORIES, PRODUCTS };
}

// Charcoal (owner, 2026-11-23) has its own section since 2026-11-24 (Heat keeps foil and heat management) and carries
// details.charcoal. toStorefront makes every marked item, and everything in this section, pickup or local delivery only
// (ship class pickup_only: never Canada Post or any carrier) whatever its row says, so a back-office edit can never let it ship.
export const CHARCOAL = "charcoal";
// Storefront products: charcoal (always pickup or local delivery, never a carrier).
export const isCharcoal = p => !!(p && p.details && p.details.charcoal);
// Shisha (and anything flagged tobacco) is paid at the counter until the card company approves it (STRIPE_TOBACCO_OK=1, set
// per request by the worker), so it is a pickup: pages, search results and the feed never promise shipping for it. checkout.js holds the same rule.
let shishaCard = false;
export const setShishaCard = v => { shishaCard = v === "1"; };
export const counterPayRow = p => !!p && !shishaCard && ((p.section || p.category_id) === "shisha" || !!parse(p.details).tobacco);
// Card payment on or off (src/pay.js cardReady), set per request by the worker like shishaCard. Off, every order is a pickup paid at
// the counter (checkout.js refuses delivery and shipping without card), so pages, descriptions and the delivery bar promise
// pickup only (breaker, 2026-11-27). One switch: the same value goes to the page as meta oss-pay.
let cardOn = false;
export const setCardOn = v => { cardOn = !!v; };
export const pickupOnly = () => !cardOn;
// Local delivery by e-transfer or cash (src/shopapp.js deliveryWays .on), set per page by the worker. Card off with it on, orders
// are pickup or local delivery, never shipped: what a page says about itself, and its offer data, say so (breaker, 2026-12-13).
// Online orders paused (settings orders_online = "0", src/checkout.js ordersOff): nothing is delivered or shipped, so every page
// says the counter only (breaker, 2026-12-14).
let deliverOn = false, shishaGoes = false, paused = false;
export const setDeliverOn = (v, shisha, off = false) => { paused = !!off; deliverOn = !!v && !paused; shishaGoes = deliverOn && !!shisha; };
export const ordersPaused = () => paused;
export const pickupOnlyNow = () => paused || (!cardOn && !deliverOn);   // every order is a pickup paid at the counter
export const localNow = () => !paused && !cardOn && deliverOn;          // pickup or local delivery, nothing shipped
// paid at the counter on this page: shisha while card payment for it waits, unless local delivery is on and the owner lets shisha
// go by it (shisha_delivery = 1), as public/app.js counterPay reads it (breaker, 2026-12-14)
export const paidAtCounter = p => counterPayRow(p) && !(localNow() && shishaGoes);
// Shipping by carrier is promised only when it can be ordered: card on and something that ships is on sale and in stock.
export const shipsNow = cat => !paused && cardOn && cat.products.some(p => sellable(p) && p.stock > 0 && !counterRow(p) && !counterPayRow(p));
export const counterRow = p => { if (!p) return false; if (p.ship_class === "pickup_only" || isCharcoalRow(p) || weightUnknown(p)) return true; try { return !!JSON.parse(p.details || "{}").charcoal; } catch { return false; } };
// A database row is charcoal by its section (anything in Charcoal but foil), or by coming from the charcoal list (family
// charcoal-...), so moving an item out of Charcoal in the back office never makes it shippable (breaker, 2026-11-24).
export function isCharcoalRow(p) { const f = String(p.family || ""); return ((p.section || p.category_id) === CHARCOAL && !f.startsWith("foil-")) || f.startsWith("charcoal-"); }
// The photo states a page shows; any other note on a photo stays in the back office.
export const PUBLIC_PHOTO = ["approved", "coming", "upscale", "replace"];
export function catalogModule(cat) {
  const { BOXES, CATEGORIES, PRODUCTS } = toStorefront(cat);
  // JSON is valid JavaScript; U+2028/2029 are escaped so no product text can break the module.
  const lit = v => JSON.stringify(v).split(String.fromCharCode(0x2028)).join("\\u2028").split(String.fromCharCode(0x2029)).join("\\u2029");
  return `// Served from the store database.\nexport const BOXES = ${lit(BOXES)};\nexport const CATEGORIES = ${lit(CATEGORIES)};\nexport const PRODUCTS = ${lit(PRODUCTS)};\n`;
}
