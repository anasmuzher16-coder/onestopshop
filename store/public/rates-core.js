// Rate engine for the mockup. Production swaps the sheet lookup for a live Canada Post Rating API
// call (see docs/SHIPPING.md); packing and the interface stay the same.
// Every price comes from cp-sheet.js, generated from the Canada Post price guide by tools/build-rates.py.
// Shared by the store pages and the server. The box sizes are handed in, so this file imports nothing page-only.
let BOXES = {};
export function useBoxes(b) { BOXES = b; }
import { KGS, SHEET } from "./cp-sheet.js";

export const ORIGIN = { postal: "N9A", city: "Windsor", prov: "ON" };

const PROV_BY_LETTER = {
  A: "NL", B: "NS", C: "PE", E: "NB", G: "QC", H: "QC", J: "QC",
  K: "ON", L: "ON", M: "ON", N: "ON", P: "ON", R: "MB", S: "SK", T: "AB", V: "BC", X: "NT", Y: "YT",
};
const CITY_HINT = {
  N9: "Windsor", N8: "Windsor", M5: "Toronto", M4: "Toronto", M6: "Toronto", K1: "Ottawa", K2: "Ottawa",
  H2: "Montreal", H3: "Montreal", G1: "Quebec City", R3: "Winnipeg", S4: "Regina", S7: "Saskatoon",
  T2: "Calgary", T3: "Calgary", T5: "Edmonton", T6: "Edmonton", V5: "Vancouver", V6: "Vancouver",
  V8: "Victoria", B3: "Halifax", E1: "Moncton", A1: "St. John's", C1: "Charlottetown", X1: "Yellowknife",
  Y1: "Whitehorse", P3: "Sudbury", P7: "Thunder Bay", L8: "Hamilton", N6: "London", K7: "Kingston",
};
// zone 1 = same metro, 2 = southern Ontario, 3 = Ontario north / Quebec, 4 = Prairies / Maritimes,
// 5 = BC / NL, 6 = territories. Approximates Canada Post rate codes until the live API is wired.
function zoneFor(fsa) {
  const L = fsa[0], P = PROV_BY_LETTER[L];
  if (fsa.startsWith("N8") || fsa.startsWith("N9") || fsa.startsWith("N0R")) return 1;
  if (L === "N" || L === "L" || L === "M" || L === "K") return 2;
  if (L === "P" || P === "QC") return 3;
  if (["MB", "SK", "AB", "NB", "NS", "PE"].includes(P)) return 4;
  if (P === "BC" || P === "NL") return 5;
  return 6;
}

export function parsePostal(raw) {
  const s = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  // Canadian postal code: A1A 1A1. D, F, I, O, Q, U never appear; W and Z never lead.
  if (!/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z](\d[ABCEGHJ-NPRSTV-Z]\d)?$/.test(s)) return null;
  const fsa = s.slice(0, 3);
  return {
    fsa, full: s.length === 6 ? `${fsa} ${s.slice(3)}` : fsa, complete: s.length === 6,
    prov: /^X0[ABC]/.test(fsa) ? "NU" : PROV_BY_LETTER[s[0]], city: CITY_HINT[s.slice(0, 2)] || null,
    rural: s[1] === "0", zone: zoneFor(fsa),
  };
}

// --- Packing: what actually goes on the truck -------------------------------------------
// Hookahs and glass ship in their own carton. Loose items are consolidated: they ride in a
// hookah carton if they fit its spare space, otherwise they fill as many boxes as needed.
// No parcel may exceed 30 kg real weight (Canada Post maximum, price guide "weight over 30 kg").
export const MAX_KG = 30, MAX_QTY = 20;   // the most of one item in one order; the server refuses more (src/guard.js ORDER_CAPS.perLine), so the cart never offers it
const LOOSE_FILL = 0.35, BOX_FILL = 0.7, RIDE_SHARE = 0.15;
const boxVol = b => b.l * b.w * b.h;
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const looseVol = p => boxVol(BOXES[p.box]) * LOOSE_FILL;

// Cologne and anything else marked ground_only may not fly: the cart is then limited to the ground services.
export function pack(lines) {
  const parcels = packAll(lines);
  parcels.ground = lines.some(l => l.product.ship === "ground_only" && l.qty > 0);
  return parcels;
}
function packAll(lines) {
  const parcels = [], loose = [];
  for (const { product, qty } of lines) {
    const n = Math.min(MAX_QTY, Math.max(0, Math.floor(Number(qty) || 0)));
    for (let i = 0; i < n; i++) {
      if (["M", "L", "T", "XL"].includes(product.box) || product.glass && product.box !== "XS") {
        const b = BOXES[product.box];
        parcels.push({ box: product.box, ...b, kg: round(product.kg + b.tare, 2), value: product.price, glass: !!product.glass, fill: null, items: [product.sku] });
      } else loose.push(product);
    }
  }
  if (!loose.length) return parcels;
  const vol = loose.reduce((v, p) => v + looseVol(p), 0), kg = loose.reduce((k, p) => k + p.kg, 0);
  const host = parcels.filter(p => p.box !== "XS" && p.box !== "S").sort((a, b) => boxVol(b) - boxVol(a))[0];
  if (host && vol <= boxVol(host) * RIDE_SHARE && host.kg + kg <= MAX_KG) {
    host.kg = round(host.kg + kg, 2); host.value += loose.reduce((v, p) => v + p.price, 0); host.items.push(...loose.map(p => p.sku));
    return parcels;
  }
  // Loose parts: first-fit into L-sized bins, shrink each bin to the smallest box that holds it, then
  // rebalance. Tried in several orders; the packing that bills least wins.
  const cap = boxVol(BOXES.L) * BOX_FILL;
  const boxKey = bin => ["XS", "S", "M", "L"].find(k => boxVol(BOXES[k]) * BOX_FILL >= bin.vol) || "L";
  const dimKg = b => boxVol(b) / RATE_CARD.divisor;
  const move = (it, from, to) => {
    from.list.splice(from.list.indexOf(it), 1); from.vol -= looseVol(it); from.kg -= it.kg; from.value -= it.price;
    to.list.push(it); to.vol += looseVol(it); to.kg += it.kg; to.value += it.price;
  };
  const attempt = order => {
    const bins = [];
    for (const p of [...loose].sort(order)) {
      let bin = bins.find(b => b.vol + looseVol(p) <= cap && b.kg + p.kg + BOXES.L.tare <= MAX_KG);
      if (!bin) bins.push(bin = { vol: 0, kg: 0, value: 0, list: [] });
      bin.vol += looseVol(p); bin.kg += p.kg; bin.value += p.price; bin.list.push(p);
    }
    // A box is billed on the larger of its weight and its size, so a light box has billed weight to spare:
    // move items out of boxes billed on real weight into boxes with spare, heaviest first.
    for (let pass = 0; pass < 3; pass++) for (const to of bins) for (const from of bins) {
      if (from === to) continue;
      const tb = BOXES[boxKey(to)], fb = BOXES[boxKey(from)];
      if (from.kg + fb.tare <= dimKg(fb)) continue;
      for (const it of [...from.list].sort((x, y) => y.kg - x.kg)) {
        if (from.list.length > 1 && to.vol + looseVol(it) <= boxVol(tb) * BOX_FILL && to.kg + it.kg + tb.tare <= dimKg(tb)) move(it, from, to);
      }
    }
    const out = bins.map(bin => { const key = boxKey(bin), bx = BOXES[key];
      return { box: key, ...bx, kg: round(bin.kg + bx.tare, 2), value: bin.value, glass: bin.list.some(x => x.glass), fill: round(bin.vol / boxVol(bx)), items: bin.list.map(x => x.sku) }; });
    const score = out.reduce((t, p) => t + (sheetPrice("exp", 3, billableKg(p)) ?? 1e6), 0);
    return { out, score };
  };
  const orders = [(x, y) => looseVol(y) - looseVol(x) || y.kg - x.kg, (x, y) => y.kg - x.kg || looseVol(y) - looseVol(x), (x, y) => looseVol(x) - looseVol(y) || x.kg - y.kg, (x, y) => x.kg - y.kg];
  const best = orders.map(attempt).sort((x, y) => x.score - y.score || x.out.length - y.out.length)[0];
  parcels.push(...best.out);
  return parcels;
}

// --- Rating -------------------------------------------------------------------------------
// FUEL: Canada Post's published domestic fuel surcharge, relief rate, for the week shown. It changes
// weekly (canadapost.ca/fuelsurcharge), which is why production must read it from the Rating API.
// Each row is one published week; the newest row that has started is the one in force. Add next week's
// row when Canada Post posts it. Rows 1 and 2 read 2026-11-15; row 3 read 2026-11-23 from
// canadapost-postescanada.ca/cpc/en/support/kb/sending/rates-dimensions/fuel-surcharges-on-mail-and-parcels (Domestic, 45.50%, 38.60% with relief).
const FUEL_WEEKS = [
  { from: "2026-11-09", pct: 0.412, week: "Nov 9 to Nov 15, 2026" },
  { from: "2026-11-16", pct: 0.399, week: "Nov 16 to Nov 22, 2026" },
  { from: "2026-11-23", pct: 0.386, week: "Nov 23 to Nov 29, 2026" },
];
// stale: the newest row's week has ended. The last posted rate is still used, but the cart says so and the server logs it.
export const fuelOn = (day = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" })) => {
  const row = FUEL_WEEKS.filter(w => w.from <= day).pop() || FUEL_WEEKS[0], last = FUEL_WEEKS[FUEL_WEEKS.length - 1];
  return { ...row, stale: row === last && Date.parse(day + "T00:00:00Z") > Date.parse(last.from + "T00:00:00Z") + 6 * 864e5 };
};
export const FUEL = fuelOn();
export const RATE_CARD = {
  divisor: 5000,        // cm3 per kg, Priority / Xpresspost / Expedited (Canada Post "How to cube an item")
  coveragePer100: 2.75, // "Additional Liability Coverage ... $2.75 per additional $100"
  signature: 2.00,      // mandatory with additional coverage (guide footnote 1)
  carriers: [
    // Regular Parcel: same price table as Expedited at this level, but cubed at 6000 and the first $100 of
    // coverage is not free ($2.75). Cheaper for bulky boxes, slower, no delivery guarantee.
    { id: "cp-reg", sheet: "exp", divisor: 6000, first100: 2.75, carrier: "Canada Post", service: "Regular Parcel", days: [2, 3, 5, 6, 8, 12] },
    { id: "cp-exp", sheet: "exp", divisor: 5000, first100: 0, carrier: "Canada Post", service: "Expedited Parcel", days: [1, 2, 3, 4, 6, 9] },
    { id: "cp-xp", sheet: "xp", divisor: 5000, first100: 0, carrier: "Canada Post", service: "Xpresspost", days: [1, 1, 2, 2, 3, 5] },
  ],
};
const cents = n => Math.round(n * 100);

// Billable weight = the larger of real and volumetric weight, rounded UP to the next row on the sheet
// (0.5, 0.75, 1.0, then every 0.5 kg to 30).
export function billableKg(parcel, divisor = RATE_CARD.divisor) {
  const w = Math.max(parcel.kg, (parcel.l * parcel.w * parcel.h) / divisor);
  return KGS.find(k => k >= w - 1e-9) ?? Math.ceil(w * 2 - 1e-9) / 2;
}
export function sheetPrice(sheet, zoneIndex, kg) {
  const i = KGS.indexOf(kg);
  return i >= 0 ? SHEET[sheet].zones[zoneIndex][i] : null; // nothing over 30 kg is priced
}

// Returns options sorted by price, each itemised, all money in whole cents internally.
// Returns [] if any parcel cannot ship (real or billed weight over 30 kg): the counter quotes those by hand.
export function quote(dest, parcels, fuelPct = fuelOn().pct) {   // read at call time: a Worker has no clock at load
  if (!dest || !parcels.length || parcels.some(p => p.kg > MAX_KG)) return [];
  const z = dest.zone - 1, out = [];
  for (const c of RATE_CARD.carriers) {
    if (parcels.ground && c.id === "cp-xp") continue;
    let freight = 0, cover = 0, ok = true;
    const perParcel = parcels.map(p => {
      const kg = billableKg(p, c.divisor), f = sheetPrice(c.sheet, z, kg);
      if (f === null) { ok = false; return null; }
      freight += cents(f);
      if (p.glass && p.value > 100) cover += cents(c.first100) + Math.ceil((p.value - 100) / 100) * cents(RATE_CARD.coveragePer100) + cents(RATE_CARD.signature);
      return { box: p.box, actualKg: p.kg, billableKg: kg, freight: f };
    });
    if (!ok) continue;
    const fuel = Math.round(freight * fuelPct);
    out.push({ id: c.id, carrier: c.carrier, service: c.service, days: c.days[z], perParcel, freight: freight / 100, cover: cover / 100, fuel: fuel / 100, total: (freight + cover + fuel) / 100 });
  }
  return out.sort((a, b) => a.total - b.total || a.days - b.days);
}

// Local delivery, the owner's terms: road distance from the shop. Up to 10 km is $10, over 10 through 25 km is $15, past 25 km is not offered. Per order, in cents.
export const LOCAL_LIMIT_M = 25000, FREE_LOCAL_CENTS = 20000;
export const deliveryFee = metres => !Number.isFinite(metres) || metres < 0 ? null : metres <= 10000 ? 1000 : metres <= LOCAL_LIMIT_M ? 1500 : null;
// An items subtotal of $200.00 or more before tax delivers free.
export const localDue = (feeCents, subtotalCents) => subtotalCents >= FREE_LOCAL_CENTS ? 0 : feeCents;
// Postal areas worth asking the map about, drawn wide around the shop: the road distance makes the real decision. Only Wallaceburg (N8A) is ruled out here.
export const localArea = d => !!d && d.prov === "ON" && /^N(?:9|0R|0P|8(?!A))/.test(d.fsa);
// Shop hours, Windsor time. [open, close] in 24h, Sunday first.
export const SHOP_HOURS = [[11, 19], [10, 21], [10, 21], [10, 21], [10, 21], [10, 21], [10, 21]];
// When a local order arrives, in words. Never an exact time.
export function localEta(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", weekday: "short", hour: "numeric", minute: "numeric", hour12: false }).formatToParts(now).map(x => [x.type, x.value]));
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday.slice(0, 3)), t = (+parts.hour % 24) + +parts.minute / 60, [open, close] = SHOP_HOURS[day];
  return t >= open && t < close ? "Arrives in about 25 minutes to 1 hour" : t < open ? "Arrives this morning" : "Arrives tomorrow morning";
}
// The one local-delivery promise while orders are confirmed by hand (roadmap 1.4), said the same on every page: an order is
// confirmed the day it comes in (before the text cut-off; after it, the next morning) and goes out on the next delivery day
// after that, the rule of src/shopapp.js nextRun. The last order for that run is the cut-off on the day before it. From the
// owner's settings: delivery_days ("1,2,3,4,5,6", 0 = Sunday), delivery_window ("4 to 8 pm"), text_cutoff_hour (19).
// Words only, never an exact time. Null when no delivery day is set.
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ymdAdd = (ymd, n) => { const [y, m, d] = ymd.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const hourWords = h => h === 0 || h === 24 ? "midnight" : h === 12 ? "noon" : h < 12 ? `${h} am` : `${h - 12} pm`;
export function nextDelivery({ days = "1,2,3,4,5,6", window = "4 to 8 pm", cut = 19 } = {}, now = new Date()) {
  const set = new Set(String(days ?? "").split(",").filter(x => /^[0-6]$/.test(x.trim())).map(Number)); if (!set.size) return null;
  const hour = Number.isInteger(+cut) && +cut >= 1 && +cut <= 23 ? +cut : 19, win = String(window || "4 to 8 pm").trim();
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now).map(x => [x.type, x.value]));
  const today = `${p.year}-${p.month}-${p.day}`, confirm = +p.hour % 24 < hour ? today : ymdAdd(today, 1);
  let run = ymdAdd(confirm, 1); for (let i = 0; i < 7 && !set.has(new Date(run + "T12:00:00Z").getUTCDay()); i++) run = ymdAdd(run, 1);
  const dated = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
  // a bare weekday only inside the coming six days; a week or more away it carries its date ("Wednesday, December 16"), so it never reads as today
  const word = d => { const ahead = Math.round((Date.parse(d) - Date.parse(today)) / 864e5); return ahead === 0 ? "today" : ahead === 1 ? "tomorrow" : ahead < 7 ? WEEKDAYS[new Date(d + "T12:00:00Z").getUTCDay()] : dated(d); };
  const runDate = dated(run);
  const orderBy = `${hourWords(hour)} ${word(ymdAdd(run, -1))}`, runWords = word(run);
  return { run, runWords, runDate, window: win, orderBy, when: `${runWords}, ${win}`, line: `Next delivery: ${runWords}, ${win}. Order by ${orderBy}.` };
}

export const days = n => n + (n === 1 ? " day" : " days");
export const money = n => (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Sales tax by the province the parcel goes to (pickup is Ontario). GST/HST only: provincial sales tax in BC,
// Saskatchewan, Manitoba and Quebec is charged once the shop is registered there.
const HST = { ON: 0.13, NB: 0.15, NL: 0.15, PE: 0.15, NS: 0.14 };
export const taxRate = prov => HST[prov] ?? 0.05;
// The one sum for an order's money, in whole cents, used by the checkout page and the server alike.
export const orderTotals = (subtotal, shipping, prov) => { const tax = Math.round((subtotal + shipping) * taxRate(prov)); return { subtotal, shipping, tax, total: subtotal + shipping + tax }; };
export const taxLabel = prov => `${HST[prov] ? "HST" : "GST"} ${Math.round(taxRate(prov) * 100)}%`;

// The shop's cologne deal (the sign on the cologne shelf): buy 1, get the 2nd 50% off, or buy 2, get the 3rd free. Taken off online
// too, automatically. Every cologne unit in the cart counts, dearest first; runs are consecutive in that order, and the grouping
// that saves the shopper the most wins: a run of 3 makes its cheapest free, a run of 2 takes half off its cheaper one. Items only,
// before tax and before any points reward. Input: the unit prices in cents of every cologne unit (qty 2 = two entries). Output: cents saved.
export const DEAL_CAT = "cologne";
export function cologneDeal(units) {
  const u = (units || []).map(Number).filter(n => Number.isFinite(n) && n > 0).map(Math.round).sort((a, b) => b - a);
  const best = [0];
  for (let i = 1; i <= u.length; i++) {
    best[i] = best[i - 1];
    if (i >= 2) best[i] = Math.max(best[i], best[i - 2] + Math.round(u[i - 1] / 2));
    if (i >= 3) best[i] = Math.max(best[i], best[i - 3] + u[i - 1]);
  }
  return best[u.length];
}
// Multi-buy deals (the shop's hose signs, owner 2026-12-12: "mix any of them"): every unit of any SKU in a group counts together,
// and a run of `n` units costs `cents`. Dearest first, the grouping that saves the most wins, the rest pay their own price.
// Items only, before tax and before any points reward, like the cologne deal.
export const MULTIBUY = [
  { id: "hose-250", word: "Hose deal", say: "3 for $5, 10 for $10", noun: "hoses",
    skus: ["OSS-120008", "OSS-120009", "OSS-120010", "OSS-120011", "OSS-120012", "OSS-120013", "OSS-120033"], tiers: [{ n: 10, cents: 1000 }, { n: 3, cents: 500 }] },
  { id: "hose-500", word: "Hose deal", say: "4 for $10", noun: "hoses",
    skus: ["OSS-120003", "OSS-120025"], tiers: [{ n: 4, cents: 1000 }] },
];
export const multibuyOf = sku => MULTIBUY.find(g => g.skus.includes(sku)) || null;
// cents saved on a list of unit prices by a group's tiers, and which tiers the best grouping used ({ saved, used: [{ n, cents, k }] })
export function multibuyDeal(units, tiers) {
  const u = (units || []).map(Number).filter(n => Number.isFinite(n) && n > 0).map(Math.round).sort((a, b) => b - a), pre = [0];
  u.forEach((c, i) => { pre[i + 1] = pre[i] + c; });
  const best = [0], how = [null];
  for (let i = 1; i <= u.length; i++) {
    best[i] = best[i - 1]; how[i] = null;
    for (const t of tiers || []) if (i >= t.n) { const run = pre[i] - pre[i - t.n], s = best[i - t.n] + run - t.cents; if (run > t.cents && s > best[i]) { best[i] = s; how[i] = t; } }
  }
  const used = new Map(); for (let i = u.length; i > 0;) { const t = how[i]; if (t) { used.set(t, (used.get(t) || 0) + 1); i -= t.n; } else i--; }
  return { saved: best[u.length], used: [...used].map(([t, k]) => ({ n: t.n, cents: t.cents, k })) };
}
const unitsOf = (lines, keep) => (lines || []).filter(l => l && keep(l)).flatMap(l => Array.from({ length: Math.max(0, Math.floor(+l.qty || 0)) }, () => +l.cents));
// Each multi-buy group's saving on cart lines [{ sku, cents, qty }]: [{ group, saved, used }] for the groups that save something.
export const multibuyParts = lines => MULTIBUY.map(g => ({ group: g, ...multibuyDeal(unitsOf(lines, l => g.skus.includes(l.sku)), g.tiers) })).filter(p => p.saved > 0);
// The deal for a list of cart lines [{ sku, cat, cents, qty }]: the cologne deal on the cologne units plus every multi-buy group.
export const dealFor = lines => cologneDeal(unitsOf(lines, l => l.cat === DEAL_CAT && !multibuyOf(l.sku))) + multibuyParts(lines).reduce((a, p) => a + p.saved, 0);
// The deal on what is left when the shop drops missing lines (src/shopapp.js "Send the rest"), from the lines before this drop
// [{ sku, cat, cents, qty }], the lines left, and the deal the order holds now (dealOf). Fewer items never cost more:
//   the cologne deal is worked out again on what is left (fewer bottles never cost more);
//   each multi-buy deal on its own: a hose deal can break apart (10 for $10 less one is 3 for $5 three times, $15), so the hoses left
//   in it pay their share, by price, of what that deal's hoses paid before, or their own deal on what is left if that is less.
// What each deal's hoses paid before comes from the deal the order holds: its own saving, any amount above that (an earlier drop)
// shared out by price, and on an order that never had the hose deal, only what it had. (breakers, 2026-12-12)
export function dropDeal(before, left, held) {
  const qty = l => Math.max(0, Math.floor(+l.qty || 0)), sub = ls => ls.reduce((t, l) => t + Math.round(+l.cents) * qty(l), 0);
  const B = (before || []).filter(Boolean), L = (left || []).filter(Boolean);
  const colo = ls => cologneDeal(unitsOf(ls, l => l.cat === DEAL_CAT && !multibuyOf(l.sku)));
  const gs = MULTIBUY.map(g => { const b = B.filter(l => g.skus.includes(l.sku)), lf = L.filter(l => g.skus.includes(l.sku));
    return { g, bSub: sub(b), lSub: sub(lf), own: multibuyDeal(unitsOf(b, () => true), g.tiers).saved, ownLeft: multibuyDeal(unitsOf(lf, () => true), g.tiers).saved }; });
  const ownAll = gs.reduce((a, x) => a + x.own, 0), bAll = gs.reduce((a, x) => a + x.bSub, 0), have = Math.max(0, (+held || 0) - colo(B));
  let out = colo(L);
  for (const x of gs) {
    if (!x.lSub) continue;
    // this deal's saving before the drop: its share of what the order holds for the hose deals
    const saved = have <= ownAll ? (ownAll ? Math.round(have * x.own / ownAll) : 0) : x.own + (bAll ? Math.round((have - ownAll) * x.bSub / bAll) : 0);
    const paid = Math.max(0, x.bSub - Math.min(x.bSub, saved));
    out += x.lSub - Math.min(x.lSub - x.ownLeft, x.bSub ? Math.round(paid * x.lSub / x.bSub) : x.lSub);
  }
  return Math.min(sub(L), out);
}
export const DEAL_WORDS = { head: "Buy 1, get the 2nd 50% off", or: "or buy 2, get the 3rd free", sub: "Taken off in your cart by itself, whichever way saves you more.", row: "Cologne deal" };
// The receipt row's word for an order's deal, from its items [{ sku, unit_cents | cents, qty }] and the deal it got: a hose deal
// alone reads "Hose deal", no hoses "Cologne deal", anything else "Deal".
export const dealWord = (items, cents) => { const m = multibuyParts((items || []).map(i => ({ sku: i.sku, cents: i.unit_cents ?? i.cents, qty: i.qty }))).reduce((a, p) => a + p.saved, 0);
  return !(items || []).some(i => multibuyOf(i.sku)) ? DEAL_WORDS.row : m === cents ? MULTIBUY[0].word : "Deal"; };   // no hose: the cologne deal; exactly the hose deal: Hose deal; anything else (both, or a drop shared it out) the plain word, never a wrong one
// An order's deal, read back from its stored figures (no column of its own): every order placed before the deal reads 0.
export const dealOf = o => Math.max(0, (+o?.subtotal_cents || 0) + (+o?.shipping_cents || 0) + (+o?.tax_cents || 0) - (+o?.reward_cents || 0) - (+o?.total_cents || 0));
