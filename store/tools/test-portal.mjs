// The staff portal on the storefront (src/portal.js, plan C:\dev\oss-work\launch\PORTAL-BUILD-PLAN-2026-12-13.md). Run by ci-suites as
// test-portal (the workers.dev preview's settings) and test-portal+live (theonestopshop.ca's: LIVE=1, priced catalogue, its own address).
//   - a customer, and anyone with a forged cookie (oss_view=staff alone, or a made-up session), gets the public answers, byte for byte
//   - a signed-in person gets the bar; the staff view (session AND oss_view=staff) gets every item, hidden ones marked
//   - cache separation: private, no-store, Vary: Cookie and noindex on every staff answer, its own ETag ("s..."), and the public copy
//     is never changed by a staff request (and the other way round)
//   - /api/item-edit: 401 with no session, the person's own rights (403 when staff change a price), the PIN again on a kept phone
//   - the write guards (Fetch Metadata, Origin, JSON, marker) hold on the view switch and the editor
//   - /api/photo: 404 for customers, 200 for the staff view (on theonestopshop.ca, for an item it does not show yet)
//   - checkout reads the public catalogue: a hidden item cannot be ordered from the staff view
// Needs BASE and PERSIST (the suite's local database); changes local data.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { catalogScope, hiddenWhy, scopeCatalog, liveShown } from "../src/catalog.js";
import { staffName } from "../src/portal.js";

const B = (process.env.BASE || "http://127.0.0.1:4420").replace(/\/$/, ""), PERSIST = process.env.PERSIST, LIVE = process.env.EXPECT_LIVE === "1";
const KEY = process.env.ADMIN_KEY || readFileSync(new URL("../.dev.vars", import.meta.url), "utf8").match(/ADMIN_KEY=(.+)/)[1].trim();
const S = LIVE ? "live" : "preview";
let n = 0, f = 0; const ok = (c, msg, extra = "") => { n++; if (!c) { f++; console.log("FAIL", `${S}: ${msg}`, String(extra).slice(0, 400)); } };
if (!PERSIST) { console.log("FAIL test-portal needs PERSIST"); process.exit(1); }
const WIN = process.platform === "win32", STORE = fileURLToPath(new URL("..", import.meta.url));
const WRANGLER = process.env.WRANGLER_JS || join(execFileSync(WIN ? "npm.cmd" : "npm", ["root", "-g"], { encoding: "utf8", shell: WIN }).trim(), "wrangler", "bin", "wrangler.js");
const settle = async () => { for (let i = 0; i < 30; i++) { try { const r = await fetch(B + "/", { headers: { Connection: "close" } }); await r.arrayBuffer(); if (r.status === 200) return; } catch {} await new Promise(r => setTimeout(r, 500)); } };
const sql = async cmd => { const out = JSON.parse(execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", "--local", "--persist-to", PERSIST, "--json", "--command", cmd], { cwd: STORE, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].results; await settle(); return out; };
let ip = 1; const nextIp = () => `10.93.${ip++}.9`;
async function req(path, { method = "GET", body, cookie, headers = {}, type = "application/json", marker = true, from = "10.93.0.2" } = {}) {
  const h = { "CF-Connecting-IP": from, Connection: "close", ...headers }; if (cookie) h.Cookie = cookie;
  if (body !== undefined) { h["Content-Type"] = type; if (marker) h["X-OSS-Admin"] = "1"; }
  const send = () => fetch(B + path, { method, headers: h, body: body === undefined ? undefined : typeof body === "string" ? body : body instanceof Uint8Array ? body : JSON.stringify(body), redirect: "manual", signal: AbortSignal.timeout(30000) });
  const r = await send().catch(async e => { if (e?.cause?.code !== "ECONNRESET") throw e; await new Promise(res => setTimeout(res, 1000)); return send(); });
  const buf = new Uint8Array(await r.arrayBuffer()), t = new TextDecoder().decode(buf); let data = null; try { data = JSON.parse(t); } catch {}
  return { r, status: r.status, data, t, h: k => r.headers.get(k) || "" };
}
const sessionOf = r => ((r.r.headers.get("set-cookie") || "").match(/oss_admin=[a-f0-9]{64}/) || [""])[0];
const mod = async cookie => { const r = await req("/api/catalog-module", { cookie }); return { ...r, P: (await import("data:text/javascript;base64," + Buffer.from(r.t).toString("base64"))).PRODUCTS }; };

// ---------- the rules themselves ----------
ok(catalogScope({}) === "all" && catalogScope({}, true) === "all" && catalogScope({ CATALOG_SCOPE: "priced" }) === "priced" && catalogScope({ CATALOG_SCOPE: "priced" }, true) === "staff", "scopes: the staff view is its own scope only where the public one is priced");
ok(hiddenWhy({ name: "Remove", price_cents: 500, photo_ok: 1 }) === "removed" && hiddenWhy({ name: "x", price_cents: 0, photo_ok: 1 }) === "price" && hiddenWhy({ name: "x", price_cents: 500, photo_ok: 0 }) === "photo" && hiddenWhy({ name: "x", price_cents: 500, photo_ok: 1 }) === null, "the reasons an item is not on the public site");
{ const cat = { products: [{ sku: "a", name: "x", price_cents: 500, photo_ok: 1 }, { sku: "b", name: "x", price_cents: 0, photo_ok: 1 }] };
  const pub = scopeCatalog({ CATALOG_SCOPE: "priced" }, cat), st = scopeCatalog({ CATALOG_SCOPE: "priced" }, cat, true);
  ok(pub.products.length === 1 && !("hidden" in pub.products[0]) && st.products.length === 2 && st.products[1].hidden === "price" && !("hidden" in st.products[0]) && cat.products.every(p => !("hidden" in p)), "scopeCatalog: public drops, staff marks, the source rows are never changed");
  ok(scopeCatalog({}, cat, true) === cat, "scopeCatalog: the preview's staff view is its public copy"); }
ok(staffName("Sam #3") === "Sam" && staffName("owner") === "Owner" && staffName("") === "Owner", "the bar's name");

// ---------- people ----------
const owner = await req("/api/admin/login", { method: "POST", body: { passcode: KEY }, from: nextIp() }), OC = sessionOf(owner);
ok(owner.status === 200 && OC, "the owner signs in", owner.t);
const PIN_S = "482915", PIN_A = "582916";
for (const [name, pin] of [["Sam", PIN_S], ["Anjel", PIN_A]]) { const r = await req("/api/admin/staff", { method: "POST", body: { name, pin }, cookie: OC, from: nextIp() }); ok(r.status === 201, `${name} is added`, r.t); }
const ids = Object.fromEntries((await req("/api/admin/staff", { cookie: OC })).data.staff.map(s => [s.name, s.id]));
{ const r = await req(`/api/admin/app/staff/${ids.Anjel}`, { method: "PUT", body: { role: "owner", can_confirm: true }, cookie: OC }); ok(r.status === 200, "Anjel gets the owner role", r.t); }
const pinIn = async (name, pin, keep = false) => req("/api/admin/login", { method: "POST", body: { name, pin, keep }, from: nextIp() });
const sam = await pinIn("Sam", PIN_S), SC = sessionOf(sam); ok(sam.status === 200 && SC && sam.data.owner === false, "Sam signs in with his PIN, as staff", sam.t);
const anj = await pinIn("Anjel", PIN_A, true), AC = sessionOf(anj); ok(anj.status === 200 && AC && anj.data.owner === true && anj.data.long === true, "Anjel signs in on his phone, as the owner, kept", anj.t);
const STAFF = c => `${c}; oss_view=staff`;

// ---------- customers and forged cookies: the public answers ----------
const pub = await mod(), pubTag = pub.h("etag");
ok(pub.status === 200 && /^"c/.test(pubTag) && pub.h("cache-control") === "no-cache" && !/cookie/i.test(pub.h("vary")) && !pub.P.some(p => "hidden" in p), "a customer gets the public module (\"c\" tag, no-cache, nothing hidden in it)", pubTag + " " + pub.h("cache-control"));
const forged = [["oss_view=staff alone", "oss_view=staff"], ["a made-up session", "oss_admin=" + "ab".repeat(32) + "; oss_view=staff"], ["a signed-out session", null]];
{ const out = await req("/api/admin/login", { method: "POST", body: { passcode: KEY }, from: nextIp() }), gone = sessionOf(out); await req("/api/admin/logout", { method: "POST", body: {}, cookie: gone }); forged[2][1] = gone + "; oss_view=staff"; }
for (const [what, c] of forged) {
  const m = await mod(c); ok(m.status === 200 && m.h("etag") === pubTag && m.t === pub.t, `${what}: the public module, byte for byte`, m.h("etag"));
  const h = await req("/", { cookie: c }); ok(h.status === 200 && !/oss-staff|data-staff-bar|open-edit\.(js|css)/.test(h.t) && h.h("cache-control") === "no-cache", `${what}: the public page, no bar, no editor`, h.h("cache-control"));
  const e = await req("/api/item-edit/OSS-1001", { cookie: c }); ok(e.status === 401, `${what}: the item editor answers 401`, e.status);
  const v = await req("/api/portal/view", { method: "POST", body: { view: "staff" }, cookie: c }); ok(v.status === 401 && !/oss_view=staff/.test(v.h("set-cookie")), `${what}: the view switch answers 401`, v.status);
}
{ const g = await req("/api/portal/view"); ok(g.status === 200 && g.data.signed === false, "a customer is told nobody is signed in"); }

// ---------- signed in, customer view (the default): the bar, the public catalogue ----------
{ const h = await req("/", { cookie: SC });
  ok(h.status === 200 && /data-staff-bar data-view="customer"/.test(h.t) && /Signed in as <\/span><b>Sam<\/b>/.test(h.t) && /<meta name="oss-staff" content="customer">/.test(h.t) && /<meta name="oss-staff-owner" content="0">/.test(h.t), "signed in: the bar, customer view, his name", h.t.match(/<div class="stbar[^]*?<\/div><\/div>/)?.[0] || "");
  ok(h.h("cache-control") === "private, no-store" && /cookie/i.test(h.h("vary")) && /noindex/.test(h.h("x-robots-tag")) && /<meta name="robots" content="noindex, nofollow">/.test(h.t), "signed in: the page is private, no-store, varies by cookie, noindex", [h.h("cache-control"), h.h("vary"), h.h("x-robots-tag")].join(" | "));
  ok(/<script type="module" src="\/open-edit\.js">/.test(h.t) && (h.t.match(/href="\/open-edit\.css"/g) || []).length === 1, "signed in: the bar's script and styles, once");
  const m = await mod(SC); ok(m.h("etag") === pubTag && m.t === pub.t, "customer view: the module is the public one", m.h("etag"));
  const g = await req("/api/portal/view", { cookie: SC }); ok(g.data.signed === true && g.data.view === "customer" && g.data.name === "Sam" && g.data.owner === false, "the view is customer until switched", g.t); }

// ---------- the view switch: write guards ----------
{ const V = (o = {}) => req("/api/portal/view", { method: "POST", body: { view: "staff" }, cookie: SC, ...o });
  ok((await V({ headers: { "Sec-Fetch-Site": "cross-site" } })).status === 403 && (await V({ headers: { "Sec-Fetch-Site": "same-site" } })).status === 403, "switch: another site's page (Fetch Metadata) is refused");
  ok((await V({ headers: { Origin: "https://evil.example" } })).status === 403, "switch: another Origin is refused");
  ok((await V({ marker: false })).status === 400, "switch: no marker is refused");
  ok((await V({ body: "view=staff", type: "application/x-www-form-urlencoded" })).status === 415, "switch: a plain form post is refused");
  ok((await V({ body: { view: "admin" } })).status === 400, "switch: only staff or customer");
  ok((await req("/api/portal/view", { method: "PUT", body: { view: "staff" }, cookie: SC })).status === 405, "switch: only POST writes");
  const on = await V(), sc = on.h("set-cookie");
  ok(on.status === 200 && /^oss_view=staff; Path=\/; HttpOnly;/.test(sc) && /SameSite=Strict/.test(sc) && /Max-Age=43200/.test(sc), "switch: staff view sets an HttpOnly, SameSite=Strict cookie for 12 hours", sc);
  const off = await V({ body: { view: "customer" } }); ok(off.status === 200 && /oss_view=;.*Max-Age=0/.test(off.h("set-cookie")), "switch: customer view clears it", off.h("set-cookie")); }

// ---------- the staff view ----------
const st = await mod(STAFF(SC)), stTag = st.h("etag");
ok(st.status === 200 && /^"s/.test(stTag) && st.h("cache-control") === "private, no-store" && /cookie/i.test(st.h("vary")) && /noindex/.test(st.h("x-robots-tag")), "staff view: its module has its own tag (\"s\") and is private, no-store, varies by cookie, noindex", [stTag, st.h("cache-control"), st.h("vary"), st.h("x-robots-tag")].join(" | "));
{ const r = await req("/api/catalog-module", { cookie: STAFF(SC), headers: { "If-None-Match": pubTag } }); ok(r.status === 200 && r.h("etag") === stTag, "staff view: the public tag never gets a 304 for the staff module", r.status); }
{ const r = await req("/api/catalog-module", { headers: { "If-None-Match": stTag } }); ok(r.status === 200 && r.h("etag") === pubTag && r.t === pub.t, "a customer: the staff tag never gets a 304 for the public module", r.status); }
{ const r = await req("/api/catalog-module", { cookie: STAFF(SC), headers: { "If-None-Match": stTag } }); ok(r.status === 304 && r.h("cache-control") === "private, no-store", "staff view: its own tag gets a 304, still private", r.status); }
const hidden = st.P.filter(p => p.hidden), pubSkus = new Set(pub.P.map(p => p.sku));
if (LIVE) {
  ok(st.P.length > pub.P.length && hidden.length === st.P.length - pub.P.length && hidden.every(p => !pubSkus.has(p.sku)) && st.P.filter(p => !p.hidden).every(p => pubSkus.has(p.sku)), "live staff view: every public item plus the hidden ones, each hidden one marked", `${st.P.length} vs ${pub.P.length}, hidden ${hidden.length}`);
  ok(hidden.some(p => p.hidden === "price") && hidden.every(p => ["price", "photo", "removed"].includes(p.hidden)), "live staff view: hidden says why (price, photo or removed)", JSON.stringify([...new Set(hidden.map(p => p.hidden))]));
  ok(hidden.every(p => p.state !== "sale" && p.stock === 0), "live staff view: a hidden item is never for sale (drawn Soon or Price TBD)", JSON.stringify(hidden.filter(p => p.state === "sale").map(p => p.sku).slice(0, 5)));
} else ok(st.P.length === pub.P.length && !hidden.length, "preview staff view: the same items as the public one (nothing is hidden from the public there)", `${st.P.length} vs ${pub.P.length}`);
// the public copy is untouched by the staff request, whichever comes first
{ const again = await mod(); ok(again.h("etag") === pubTag && again.t === pub.t && !again.P.some(p => "hidden" in p), "after a staff request the public module is unchanged"); }
// the feed, the sitemap and robots.txt are always the public ones
for (const p of ["/api/catalog", "/robots.txt", "/sitemap.xml"]) { const a = await req(p), b = await req(p, { cookie: STAFF(SC) }); ok(a.status === b.status && a.t === b.t && !/"hidden"/.test(b.t), `${p} is the same for the staff view as for a customer`, `${a.status}/${b.status}`); }

// a hidden item's page: 404 for customers on live, 200 in the staff view with its line; noindex and private either way for staff
const hsku = (LIVE ? hidden.find(p => p.hidden === "price") : st.P.find(p => p.state === "tbd"))?.sku;
ok(!!hsku, "an unpriced item to open", hsku);
if (hsku) {
  const c = await req("/p/" + hsku), s = await req("/p/" + hsku, { cookie: STAFF(SC) }), sv = await req("/p/" + hsku, { cookie: SC });
  ok(c.status === (LIVE ? 404 : 200), `a customer opening unpriced /p/${hsku}`, c.status);
  ok(s.status === 200 && /data-staff-bar data-view="staff"/.test(s.t) && /<meta name="oss-staff" content="staff">/.test(s.t) && s.h("cache-control") === "private, no-store" && /noindex/.test(s.h("x-robots-tag")) && /content="noindex, nofollow"/.test(s.t), "staff view: the unpriced item's page opens, private and noindex, with the bar", [s.status, s.h("cache-control")].join(" "));
  ok(sv.status === (LIVE ? 404 : 200), "customer view while signed in: the same answer a customer gets", sv.status);
}
{ const h = await req("/", { cookie: STAFF(SC) }); ok(/Every item, hidden ones marked/.test(h.t) && /aria-pressed="true">Staff<span class="stbar__v"> view<\/span>/.test(h.t), "staff view: the bar says so"); }

// ---------- /api/item-edit ----------
const E = (sku, o = {}) => req("/api/item-edit/" + sku, { cookie: STAFF(SC), ...o });
const target = LIVE ? hsku : st.P.find(p => p.state === "tbd" && !p.family)?.sku || hsku;
{ const r = await req("/api/item-edit/" + target); ok(r.status === 401, "item-edit: no session, 401", r.status); }
{ const r = await req("/api/item-edit/" + target, { method: "PUT", body: { stock: { counted: 1, seen: 0 } } }); ok(r.status === 401, "item-edit: a save with no session, 401", r.status); }
ok((await req("/api/item-edit/" + target, { cookie: SC })).status === 200, "item-edit: the session is what counts (the view cookie only picks the page)");
const g = await E(target);
ok(g.status === 200 && g.data.editable === true && g.data.staff === true && g.data.owner === false && g.data.scope === "staff" && g.data.actor === `Sam #${ids.Sam}`, "item-edit: Sam reads the editor's fields with his own rights", g.t);
ok(!["supplier_id", "facts_known", "cost_cents", "details"].some(k => k in (g.data || {})), "item-edit: nothing private in the answer");
ok((await E("OSS-999999")).status === 404 && (await E(target + "/x")).status === 404 && (await E(target, { method: "POST", body: {} })).status === 405, "item-edit: only a real item, only GET and PUT");
// write guards
{ const W = o => E(target, { method: "PUT", body: { name: "Hijack" }, ...o });
  ok((await W({ headers: { "Sec-Fetch-Site": "cross-site" } })).status === 403, "item-edit: another site's page (Fetch Metadata) is refused");
  ok((await W({ headers: { Origin: "https://evil.example" } })).status === 403, "item-edit: another Origin is refused");
  ok((await W({ marker: false })).status === 400, "item-edit: no marker is refused");
  ok((await W({ body: "name=Hijack", type: "text/plain" })).status === 415, "item-edit: a plain form post is refused");
  ok((await E(target, { method: "PUT", body: JSON.stringify({ name: "x", pad: "y".repeat(17000) }) })).status === 413, "item-edit: a body over 16 KB is refused");
  const back = await E(target); ok(back.data.name === g.data.name, "item-edit: nothing was written by a refused save"); }
// staff: no price (403), stock yes (logged under his own name)
{ const r = await E(target, { method: "PUT", body: { price_cents: 1999 } }); ok(r.status === 403 && /owner/i.test(r.data?.error || ""), "item-edit: Sam changing a price is refused (403)", r.t); }
{ const r = await E(target, { method: "PUT", body: { stock: { counted: 4, seen: g.data.stock } } });
  ok(r.status === 200 && r.data.stock === 4, "item-edit: Sam counts the shelf", r.t);
  const h = await req(`/api/admin/products/${target}/history`, { cookie: OC }), mv = h.data.moves.find(m => m.reason === "count"), au = h.data.changes.find(a => a.action === "product.info");
  ok(mv && mv.actor === `Sam #${ids.Sam}` && au && au.actor === `Sam #${ids.Sam}`, "item-edit: his count is logged under his own name, never as preview (open)", JSON.stringify({ mv: mv?.actor, au: au?.actor }));
  const e2 = await E(target); ok(e2.data.stock === 4 && e2.data.price_cents === g.data.price_cents, "item-edit: the price stayed as it was"); }
// the owner sets a price; a kept phone past its 12 fresh hours is asked for the PIN again first
{ await sql(`UPDATE sessions SET fresh_until = strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 hour') WHERE staff_id = ${ids.Anjel}`);
  const r = await req("/api/item-edit/" + target, { method: "PUT", body: { price_cents: 2450 }, cookie: STAFF(AC) });
  ok(r.status === 401 && r.data?.reauth === true, "item-edit: Anjel's kept phone is asked for his PIN again before a price", r.t);
  const ga = await req("/api/item-edit/" + target, { cookie: STAFF(AC) }); ok(ga.data.owner === true && ga.data.long === true, "item-edit: the editor knows he is the owner on a kept phone", ga.t);
  const re = await pinIn("Anjel", PIN_A, true), AC2 = sessionOf(re); ok(re.status === 200 && AC2, "Anjel types his PIN again");
  const r2 = await req("/api/item-edit/" + target, { method: "PUT", body: { price_cents: 2450 }, cookie: STAFF(AC2) });
  ok(r2.status === 200 && r2.data.price_cents === 2450, "item-edit: then his price saves", r2.t);
  const h = await req(`/api/admin/products/${target}/history`, { cookie: OC }), au = h.data.changes.find(a => a.action === "product.info" && JSON.parse(a.after || "{}").price_cents === 2450);
  ok(au && au.actor === `Anjel #${ids.Anjel}`, "item-edit: his price is logged under his name", JSON.stringify(au)); }
// the owner passcode can price too, and the open path stays shut (no open switch in this suite)
{ const r = await req("/api/item-edit/" + target, { method: "PUT", body: { price_cents: 2500 }, cookie: STAFF(OC) }); ok(r.status === 200 && r.data.price_cents === 2500, "item-edit: the owner passcode sets a price", r.t); }
ok((await req("/api/open-edit/" + target, { cookie: STAFF(SC) })).status === 404, "the open edit path stays 404 without its switch, signed in or not");
// a removed staff member's session ends at once, and with it the staff view
{ const lee = await req("/api/admin/staff", { method: "POST", body: { name: "Lee", pin: "693027" }, cookie: OC, from: nextIp() });
  const li = await pinIn("Lee", "693027"), LC = sessionOf(li); ok(li.status === 200 && (await req("/api/item-edit/" + target, { cookie: STAFF(LC) })).status === 200, "Lee signs in and can open the editor");
  await req(`/api/admin/staff/${lee.data.id}`, { method: "DELETE", body: {}, cookie: OC });
  const m = await mod(STAFF(LC)); ok(m.h("etag") === (await mod()).h("etag") && (await req("/api/item-edit/" + target, { cookie: STAFF(LC) })).status === 401, "a removed person's staff view and editor end at once", m.h("etag")); }

// ---------- /api/photo: 404 for customers, 200 for the staff view ----------
{ const ph = LIVE ? hidden.find(p => p.hidden === "price" && p.sku !== target)?.sku : target;
  const jpg = new Uint8Array(400); jpg[0] = 0xff; jpg[1] = 0xd8; jpg[2] = 0xff;
  const up = await req(`/api/admin/products/${ph}/photo`, { method: "POST", body: jpg, type: "image/jpeg", cookie: OC }); ok(up.status === 200, "a photo is uploaded for " + ph, up.t);
  const c = await req(`/api/photo/${ph}`), s = await req(`/api/photo/${ph}`, { cookie: STAFF(SC) }), cv = await req(`/api/photo/${ph}`, { cookie: SC }), hd = await req(`/api/photo/${ph}`, { method: "HEAD", cookie: STAFF(SC) });
  if (LIVE) {
    ok(c.status === 404 && cv.status === 404, "live: a customer (and customer view) gets 404 for a photo the site does not show", `${c.status}/${cv.status}`);
    ok(s.status === 200 && s.h("content-type") === "image/jpeg" && s.h("cache-control") === "private, no-store" && /cookie/i.test(s.h("vary")) && hd.status === 200, "live: the staff view gets the photo, private and never stored", [s.status, s.h("cache-control"), hd.status].join(" "));
    const forgedPh = await req(`/api/photo/${ph}`, { cookie: "oss_view=staff" }); ok(forgedPh.status === 404, "live: oss_view=staff alone gets 404 for it", forgedPh.status);
  } else ok(c.status === 200 && s.status === 200, "preview: the photo shows to everyone (everything is shown there)", `${c.status}/${s.status}`);
  const pubPh = pub.P.find(p => p.photo)?.sku; if (pubPh) { const r = await req(`/api/photo/${pubPh}`); ok(r.status === 200 && /immutable/.test(r.h("cache-control")), "a shown item's photo is still public and kept a year"); } }

// ---------- checkout reads the public catalogue ----------
if (LIVE) {
  const pick = hidden.find(p => p.price > 0) || null;
  await sql(`UPDATE products SET price_cents = 1500, active = 1, stock = 5, photo_ok = 0 WHERE sku = '${target}'; INSERT INTO audit_log (actor, action, target) VALUES ('test', 'photo', '${target}')`);
  const m = await mod(STAFF(SC)), t = m.P.find(p => p.sku === target);
  ok(t && t.hidden === "photo" && t.state === "soon" && t.stock === 0, "live staff view: a priced item with no approved photo is drawn Soon, never for sale", JSON.stringify(t && { h: t.hidden, s: t.state, n: t.stock }));
  const o = await req("/api/orders", { method: "POST", cookie: STAFF(SC), from: nextIp(), body: { name: "Portal Test", email: `portal-${Date.now()}@example.com`, phone: "519-555-0100", pay: "at_pickup", method: "pickup", lines: [{ sku: target, qty: 1 }] } });
  // checkout reads the public catalogue, where the item does not exist ("no longer sold"); the staff catalogue would have answered
  // "not on sale yet" (not_for_sale), so this tells the two apart (breaker 2026-12-13)
  ok(o.status === 409 && o.data?.sku === target && /no longer sold/.test(o.data?.error || "") && !o.data?.not_for_sale, "live: a hidden item cannot be ordered, even from the staff view: checkout never sees it", o.status + " " + o.t);
  void pick;
}

for (const c of [OC, SC, AC]) await req("/api/admin/logout", { method: "POST", body: {}, cookie: c });
console.log(f ? `FAIL ${f} of ${n} checks` : `PASS ${n} checks`); process.exit(f ? 1 : 0);
