// The price page's reading of a typed price (public/prices.js), on its own so tools/test-prices.mjs can test it in Node.
export const MAX = 5000000;   // cents: the server's own ceiling (src/admin.js itemInfo), $50,000
// A price as typed: dollars, an optional cents part of one or two digits ("12", "12.5", "12.50", "$12.50", "12,50").
// Returns { cents } or { error }.
export function readPrice(raw) {
  const t = String(raw ?? "").trim().replace(/^\$\s*/, "").replace(/\s+/g, "");
  if (!t) return { error: "Type a price first." };
  const m = t.match(/^(\d{1,6})(?:[.,](\d{0,2}))?$/) || t.match(/^()[.,](\d{1,2})$/);
  if (!m) return { error: /[.,]\d{3,}$/.test(t) ? "Use at most 2 numbers after the point, like 12.50." : "Type the price as a number, like 12.50." };
  const cents = (+m[1] || 0) * 100 + +(String(m[2] || "").padEnd(2, "0") || 0);
  if (!(cents > 0)) return { error: "The price must be more than $0." };
  if (cents > MAX) return { error: "That is over $50,000. Check the price." };
  return { cents };
}

