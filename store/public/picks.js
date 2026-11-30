// Which pieces stand in the home page's first screen. The page and the Worker both use this, so the picture the
// Worker tells the browser to fetch early is always the one the page shows first.
// (Was, design review 2026-11-28: something a shopper can order leads. Owner 2026-11-30: fixed pieces instead, see heroPicks.)
// One from each section in turn so the row is never five tins of one thing. Shisha (details.tobacco) is never in the first screen: tobacco promotion rules are
// not checked yet (docs/SHIPPING.md), so the hero stays with charcoal and foil; shisha is still listed everywhere else.
// A "Price TBD" hookah (one per family, its own photo, the shop's ticked ones first) only fills a place the orderable pieces
// cannot, and never leads.
export const shelfOf = list => list.filter(p => !p.family || p.lead);
export const ticked = p => !!(p.facts && p.facts.stamp && p.facts.stamp !== "none");
// The hookahs the Hookahs page lists, out of the section's shelf (one card per family): the shop's ticked pieces only; null where
// the section has no catalogue families (the page then lists its whole shelf). The page and its filters both use this one list
// (app.js shopGrid, find.js listOf), so ?kind= never keeps a hookah the page does not show (tools/test-find.mjs checks it).
export const hookahsListed = list => { const fams = list.filter(p => p.family); return fams.length ? fams.filter(ticked) : null; };
export const orderable = p => !!p && p.state === "sale" && p.stock !== 0;
// a cut-out photo of the piece itself: never a stand-in original (photo_full, the hero shows no tag), a full-tile upload or a dark resin shot
export const cutOut = p => !p.dark && !p.photo && !!p.img && !(p.facts && p.facts.photo_full);
// one from each section in turn (sections in the order they first appear in the list), each section's own order kept
export function byTurns(list) {
  const secs = new Map(); for (const p of list) { if (!secs.has(p.cat)) secs.set(p.cat, []); secs.get(p.cat).push(p); }
  const lists = [...secs.values()], out = [], most = Math.max(0, ...lists.map(l => l.length));
  for (let i = 0; i < most; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}
// pieces of a brand not seen yet in that section first, then the rest: never two tins of one maker side by side while another
// maker waits (design review, 2026-11-28: three Zanobia tubs and two Starbuzz boxes in one row)
// taken: pieces already on the page, whose makers count as seen
const makerKey = p => p.cat + "|" + ((p.facts && p.facts.brand) || (p.details && p.details.brand) || p.sku);
export function distinct(list, taken = []) {
  const seen = new Set(taken.filter(Boolean).map(makerKey)), first = [], rest = [];
  for (const p of list) { const k = makerKey(p); (seen.has(k) ? rest : first).push(p); seen.add(k); }
  return [...first, ...rest];
}
const ownHookah = p => p.cat === "hookahs" && (p.family ? p.facts.photo === "own" : true);
// Owner, 2026-11-30: while the shop's prices go in one by one, the storefront must not shuffle. The first screen no longer leads with
// whatever is priced: it is the same pieces whatever has a price, in the shop's own order (a hookah first, the shop's ticked
// ones before the rest, then one piece from each other section in turn, shisha never). A price going in only changes the
// sticker on a piece, never which pieces stand here or where.
export function heroPicks(products, n = 5) {
  const shelf = shelfOf(products).filter(cutOut), hk = shelf.filter(p => ownHookah(p) && (p.family || ticked(p)));
  const rest = shelf.filter(p => p.cat !== "hookahs" && !(p.details && p.details.tobacco));
  return byTurns(distinct([...hk.filter(ticked), ...hk.filter(p => !ticked(p)), ...rest])).slice(0, n);
}
