// The shop's two "remove" markers (owner rule, 2026-12-03): the name REMOVE or the 9999 price. theonestopshop.ca never shows
// either, and the staff view calls both "removed", never a price. Pure: no store needed.   node store/tools/test-remove-marker.mjs
import { liveShown, hiddenWhy } from "../src/catalog.js";
let n = 0, f = 0; const ok = (c, name) => { n++; if (!c) { f++; console.log("FAIL", name); } };
const base = { name: "Starbuzz bowl", price_cents: 2499, photo_ok: 1 };
ok(liveShown(base) && hiddenWhy(base) === null, "a priced item with an approved photo is shown");
ok(!liveShown({ ...base, price_cents: 999900 }), "a $9,999 marker price is never shown on the live site");
ok(hiddenWhy({ ...base, price_cents: 999900 }) === "removed", "the staff view reads the $9,999 marker as removal");
ok(!liveShown({ ...base, name: " remove " }) && hiddenWhy({ ...base, name: "REMOVE" }) === "removed", "the name REMOVE is never shown and reads as removal");
ok(liveShown({ ...base, price_cents: 999899 }) && liveShown({ ...base, price_cents: 999901 }), "only the marker itself is caught, not prices beside it");
ok(!liveShown({ ...base, price_cents: 0 }) && hiddenWhy({ ...base, price_cents: 0 }) === "price", "no price: not shown, waiting on a price");
console.log(f ? `FAIL ${f}/${n}` : `PASS ${n}/${n}`); process.exit(f ? 1 : 0);
