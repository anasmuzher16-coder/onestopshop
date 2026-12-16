// Address checks for the store Worker: status codes, page titles, robots, security headers, catalogue module.
// Needs the store running (npx wrangler dev --port 4420 --local). node store/tools/smoke-http.mjs
import { readFileSync } from "node:fs";
import { SEED_FILES, seedPath } from "./seed-files.mjs";
const B = process.env.BASE || "http://127.0.0.1:4420";
// hoses whose drawn-bag photo is approved (store/catalog/live/hose-drawnbag-2026-11-27.sql, hose-zanobia-2026-11-28.sql): those lose the "to be replaced" tag
const DRAWN = new Set(await (async () => { const fs = await import("node:fs"); return ["hose-drawnbag-2026-11-27.sql", "hose-zanobia-2026-11-28.sql", "hose-gen-2026-11-28.sql"].flatMap(f => (fs.readFileSync(new URL("../catalog/live/" + f, import.meta.url), "utf8").match(/^UPDATE products SET details[^\n]*WHERE sku IN \(([^)]*)\)/m)?.[1] || "").match(/OSS-\d+/g) || []); })());
// the shop hookahs whose cleaned photo the seed puts in (the hookah-clean files): no tag, framed like the Ace hookahs
const CLEANED = new Set(SEED_FILES.filter(f => /\/(hookah-(clean|gen)|photos-w1-)/.test(f))   // hookah-gen: held photos re-rendered by image generation, also untagged; photos-w1: OSS-140032 cut out of its own photo
  .flatMap(f => [...readFileSync(seedPath(f), "utf8").matchAll(/^UPDATE products .* WHERE sku = '(OSS-14\d{4})'/gm)].map(m => m[1])));
// the Drive folder "One stop batch 2" (batch3-2026-11-29.sql): new rows put in already on their own cut-out photo, untagged
const B3ROWS = SEED_FILES.filter(f => /\/batch3-/.test(f)).flatMap(f => [...readFileSync(seedPath(f), "utf8").matchAll(/^INSERT OR IGNORE INTO products .* VALUES \('(OSS-1[34]\d{4})'.*?'((?:hookah|bowl)-[a-z0-9-]+)'/gm)].map(m => [m[1], m[2]]));
const B3 = new Set(B3ROWS.filter(r => r[0].startsWith("OSS-14")).map(r => r[0])), B3FAMS = new Set(B3ROWS.filter(r => r[0].startsWith("OSS-14")).map(r => r[1]));
const B3BOWLS = new Set(B3ROWS.filter(r => r[0].startsWith("OSS-13")).map(r => r[0])), B3BOWLFAMS = new Set(B3ROWS.filter(r => r[0].startsWith("OSS-13")).map(r => r[1]));
// everything on the site now (allnow-2026-11-29.sql, owner 2026-11-29): batch 3's bowls (720 px quick cuts, no 1440), batch 2's 18
// held hookah rows (new colours on two batch-3 cards, eight new cards), and the three Titanium rolls
const ANROWS = SEED_FILES.filter(f => /\/allnow-/.test(f)).flatMap(f => [...readFileSync(seedPath(f), "utf8").matchAll(/^INSERT OR IGNORE INTO products .* VALUES \('(OSS-1[34]\d{4})'.*?'((?:hookah|bowl)-[a-z0-9-]+)'/gm)].map(m => [m[1], m[2]]));
// the owner's cobra hookah (cobra-sort-2026-11-30.sql): one new card, Price TBD, its photo cut from his picture, never tagged
const CB = new Set(["OSS-140212"]);
// photo wave W0 (photos-w0-2026-12-03.sql): priced hookahs whose photo was not 1:1 with the shop's show the drawn stand-in until reshot
const W0ALL = new Set(SEED_FILES.filter(f => /\/photos-w0-/.test(f)).flatMap(f => [...readFileSync(seedPath(f), "utf8").matchAll(/^UPDATE products SET img = '',.* WHERE sku = '(OSS-14\d{4})'/gm)].map(m => m[1])))
// photo wave W1 (photos-w1-2026-12-03.sql) puts a re-cut photo back on W0 rows (OSS-140024, glass in the shop photo's colour)
const W1BACK = new Set(SEED_FILES.filter(f => /\/photos-w1-/.test(f)).flatMap(f => [...readFileSync(seedPath(f), "utf8").matchAll(/^UPDATE products SET img = 'hookah\/.* WHERE sku = '(OSS-14\d{4})'/gm)].map(m => m[1])));
const W0 = new Set([...W0ALL].filter(s => !W1BACK.has(s)));
const AN = new Set(ANROWS.filter(r => r[0].startsWith("OSS-14")).map(r => r[0])), ANFAMS = new Set(ANROWS.filter(r => r[0].startsWith("OSS-14") && !B3FAMS.has(r[1])).map(r => r[1]));   // new cards only
const ANBOWLS = new Set(ANROWS.filter(r => r[0].startsWith("OSS-13")).map(r => r[0])), ANBOWLFAMS = new Set(ANROWS.filter(r => r[0].startsWith("OSS-13")).map(r => r[1]));
// the Drive folder "One stop batch 4" (batch4-2026-12-03.sql): the shop's kitchen and serving pieces, new rows in Misc, Price TBD,
// each its own card on its own cut-out photo (every colour its own listing)
const B4 = new Set(SEED_FILES.filter(f => /\/batch4-2026-/.test(f)).flatMap(f => [...readFileSync(seedPath(f), "utf8").matchAll(/^INSERT OR IGNORE INTO products .* VALUES \('(OSS-16\d{4})'/gm)].map(m => m[1])));
// duplicates merged into another listing (catalog/live/dupes-*.sql, 2026-12-04): seeded, then retired, so they leave the shop's view;
// read from the file's own merge list (sku, img, keeper), so the counts below follow it exactly
const MERGED = new Set(SEED_FILES.filter(f => /\/dupes-2026-/.test(f)).flatMap(f => [...readFileSync(seedPath(f), "utf8").matchAll(/^\s*\('(OSS-\d+)', '[^']+', 'OSS-\d+',/gm)].map(m => m[1])));
const B4L = new Set([...B4].filter(s => !MERGED.has(s)));   // batch 4 as shown
// the same folder, updated later on 2026-12-03 (batch4-colognes-2026-12-03.sql): its colognes, new rows in Cologne, Price TBD, each
// on the listing photo the owner picked or "Photo coming soon" (the shop-home master, batch 4's block after OSS-160086)
const K4 = new Set(SEED_FILES.filter(f => /\/batch4-colognes2?-/.test(f)).flatMap(f => [...readFileSync(seedPath(f), "utf8").matchAll(/^INSERT OR IGNORE INTO products .* VALUES \('(OSS-16\d{4})'/gm)].map(m => m[1])));
// the Drive folder "One stop batch 5" (batch5-2026-12-03.sql): the shop's home pieces (mirrors, clocks, glassware, wall art), new rows
// in Misc, Price TBD, each its own card on its own photo; + batch5b (the owner's answers): the decorative sword, OSS-170081
const B5 = new Set(SEED_FILES.filter(f => /\/batch5[bc]?-/.test(f)).flatMap(f => [...readFileSync(seedPath(f), "utf8").matchAll(/^INSERT OR IGNORE INTO products .* VALUES \('(OSS-17\d{4})'/gm)].map(m => m[1])));
// "One stop Batch 6" (batch6-2026-12-03.sql): the shop's bowls (Bowls) and 35 ml pen sprays (Cologne), OSS-18NNNN, Price TBD
const B6 = new Set(SEED_FILES.filter(f => /\/batch6-/.test(f)).flatMap(f => [...readFileSync(seedPath(f), "utf8").matchAll(/^INSERT OR IGNORE INTO products .* VALUES \('(OSS-18\d{4})'/gm)].map(m => m[1])));
// the Drive upload "One stop everything" (batch7-2026-12-13.sql): bukhoor, incense burners, saucepans and pots, OSS-19NNNN, Misc, Price TBD
const B7 = new Set(SEED_FILES.filter(f => /\/batch7-/.test(f)).flatMap(f => [...readFileSync(seedPath(f), "utf8").matchAll(/^INSERT OR IGNORE INTO products .* VALUES \('(OSS-19\d{4})'/gm)].map(m => m[1])));
const BASES = ["hookah-cup-hookah-base", "hookah-tumbler-hookah-base"];
let n = 0, f = 0;
const ok = (cond, msg) => { n++; if (!cond) { f++; console.log("FAIL", msg); } };
const get = async p => { const r = await fetch(B + p, { redirect: "manual", signal: AbortSignal.timeout(15000) }); return { r, t: await r.text() }; };
const want = { "/": 200, "/shop": 200, "/shop/hookahs": 200, "/shop/nope": 404, "/p/OSS-1001": 301, "/p/OSS-100024": 200, "/p/OSS-9601": 200, "/shop/shisha": 200, "/p/NOPE": 404, "/cart": 200, "/shipping": 200,
  "/set": 200, "/search": 200, "/gifts/under-50": 301, "/cart/x": 404, "/shop/hookahs/x": 404, "/index.html": 301, "/api/catalog-module": 200, "/catalog.js": 404, "/nope": 404, "/styles.css": 200, "/api/catalog": 200,
  "/api/x": 404, "/admin": 200, "/privacy": 200, "/terms": 200, "/checkout": 200, "/order/WABC234": 200, "/order/nope": 404, "/app.js": 200, "/route.js": 200, "/img/pc/hookah00.webp": 200, "/nothing.png": 404 };
for (const [p, code] of Object.entries(want)) { const { r } = await get(p); ok(r.status === code, `${p} gave ${r.status}, wanted ${code}`); }

// product photos may not be embedded by other sites (owner, 2026-11-28; src/worker.js photoRefOk): a foreign Referer gets a 403,
// no Referer (a direct visit, crawlers, link preview bots), this site, the store's workers.dev copies and search engines get the photo
{ const pic = async ref => { const r = await fetch(B + "/img/pc/hookah00.webp", { headers: ref ? { Referer: ref } : {}, signal: AbortSignal.timeout(15000) }); await r.arrayBuffer(); return r; };
  for (const [ref, code] of [["", 200], [B + "/p/OSS-100024", 200], ["https://onestopshop-store.anas-dev.workers.dev/", 200], ["https://abc12345-onestopshop-store.anas-dev.workers.dev/shop", 200],
    ["https://www.google.com/", 200], ["https://images.google.ca/", 200], ["https://www.bing.com/images", 200],
    ["https://example.com/stolen.html", 403], ["https://onestopshop-store.evil.workers.dev/", 403], ["https://anas-dev.workers.dev.evil.com/", 403], ["https://google.com.evil.net/", 403], ["https://google.attacker.com/", 403], ["https://www.google.co.uk/", 200], ["android-app://com.google.android.gm/", 200], ["not a url", 403]]) {
    const r = await pic(ref); ok(r.status === code, `photo with Referer "${ref}" gave ${r.status}, wanted ${code}`);
    if (code === 200) ok(/immutable/.test(r.headers.get("cache-control") || "") && /image\/webp/.test(r.headers.get("content-type") || ""), `photo with Referer "${ref}" keeps its year-long caching and type: ${r.headers.get("cache-control")} ${r.headers.get("content-type")}`); }
  const other = await fetch(B + "/img/smoke-a.webp", { headers: { Referer: "https://example.com/" }, signal: AbortSignal.timeout(15000) }); await other.arrayBuffer();
  ok(other.status === 200, "only product photos are guarded: a page image with a foreign Referer still loads: " + other.status);
  const up = await fetch(B + "/api/photo/OSS-100024", { headers: { Referer: "https://example.com/" }, signal: AbortSignal.timeout(15000) }); await up.arrayBuffer();
  ok(up.status === 403, "a back-office upload (/api/photo) is guarded the same way: " + up.status);
  const fake = await fetch(B + "/img/pc/nope-not-here.webp", { signal: AbortSignal.timeout(15000) }); await fake.arrayBuffer(); ok(fake.status === 404, "a missing product photo is a 404: " + fake.status); }

// the shop's questionnaire (2026-11-25): its private page, and a Send that only takes JSON, never a GET
{ const q = await get("/intake/ij9A2jg3vBRk"); ok(q.r.status === 200 && /Before the site goes live/.test(q.t) && q.r.headers.get("x-robots-tag") === "noindex, nofollow", "intake page: " + q.r.status);
  ok((await get("/intake/nope")).r.status === 404, "a wrong intake link is a 404");
  ok((await get("/api/intake/ij9A2jg3vBRk")).r.status === 405, "intake send refuses a GET");
  const bad = await fetch(B + "/api/intake/ij9A2jg3vBRk", { method: "POST", headers: { "Content-Type": "application/json" }, body: "not json", signal: AbortSignal.timeout(15000) }); ok(bad.status === 400, "intake send refuses a broken body: " + bad.status);
  const form = await fetch(B + "/api/intake/ij9A2jg3vBRk", { method: "POST", body: "a=b", signal: AbortSignal.timeout(15000) }); ok(form.status === 415, "intake send refuses a plain form post: " + form.status);
  const away = await fetch(B + "/api/intake/ij9A2jg3vBRk", { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://example.com" }, body: "{}", signal: AbortSignal.timeout(15000) }); ok(away.status === 403, "intake send refuses another site: " + away.status);
  const big = await fetch(B + "/api/intake/ij9A2jg3vBRk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: { x: "y".repeat(210000) } }), signal: AbortSignal.timeout(15000) }); ok(big.status === 413, "intake send refuses an oversized body: " + big.status);
  ok((await get("/intake.html")).r.status === 404, "the questionnaire file is not reachable without its link");
  for (const u of ["/setup", "/setup/abc", "/setup.html", "/setup.js", "/setup.css", "/api/setup"]) ok((await get(u)).r.status === 404, "the one-time owner sign-up is gone (Anjel finished it 2026-12-07): " + u);
  ok(!(await get("/admin.js")).t.includes("ij9A2jg3vBRk"), "the questionnaire link is not printed in a public file"); }
// the sample hookahs are retired (2026-11-24): a real product on sale (a shisha flavour) carries these checks now
const prod = await get("/p/OSS-9601"), h = prod.r.headers;
ok(/<title>Zanobia Herbal Molasses Double Apple, 250 g \| One Stop Shop<\/title>/.test(prod.t), "product title: " + (prod.t.match(/<title>[^<]*/) || [""])[0]);
ok(prod.t.includes(`<link rel="canonical" href="${B}/p/OSS-9601">`), "canonical link missing");
ok(/og:image" content="[^"]+\/img\/pc\/oss-9601\.webp"/.test(prod.t), "og:image missing");
ok(/application\/ld\+json">\{[^<]*"@type":"Product"[^<]*"price":"12\.99"/.test(prod.t), "product data block missing or wrong price");
const tbd = await get("/p/OSS-100024"); ok(/<title>DMX Hookah \| One Stop Shop<\/title>/.test(tbd.t) && !/"offers"/.test(tbd.t) && /Ask the counter for the price/.test(tbd.t), "a Price TBD hookah has its page, no offer, and says to ask the counter for the price");
const old = await get("/p/OSS-1001"); ok(old.r.status === 301 && /\/shop\/hookahs$/.test(old.r.headers.get("location") || ""), "a retired sample hookah redirects to its section");
// a duplicate merged into another listing (catalog/live/dupes-2026-12-04.sql): its old address goes to the listing it was merged into,
// and it is gone from the catalogue
const mg = await get("/p/OSS-160062"); ok(mg.r.status === 302 && /\/p\/OSS-160061$/.test(mg.r.headers.get("location") || ""), `a merged duplicate redirects to its keeper: ${mg.r.status} ${mg.r.headers.get("location")}`);
ok(/<meta name="robots" content="noindex, nofollow">/.test(prod.t) && h.get("x-robots-tag") === "noindex, nofollow", "noindex must be on until launch");
ok((h.get("content-security-policy") || "").includes("script-src 'self'") && h.get("x-frame-options") === "DENY" && h.get("x-content-type-options") === "nosniff", "security headers missing");
ok(!/<script(?![^>]*\bsrc=)(?![^>]*ld\+json)/.test(prod.t), "an inline script is still in the page (blocked by the security policy)");
ok(/<base href="\/">/.test(prod.t), "base tag missing");

const cat = await get("/shop/hookahs"); ok(/<title>Hookahs \| One Stop Shop<\/title>/.test(cat.t), "category title");
const nf = await get("/p/NOPE"); ok(/<title>Page not found/.test(nf.t), "404 page title");

const mod = await get("/api/catalog-module");
ok((mod.r.headers.get("content-type") || "").startsWith("text/javascript"), "catalog.js content type");
const m = await import("data:text/javascript;base64," + Buffer.from(mod.t).toString("base64"));
const ref = await import("../../site/catalog.js");
const { SAMPLE_SKUS } = await import("../src/samples.js");
const { SHELF_OF } = await import("../public/shelves.js");
// Every made-up sample is off since 2026-11-24 (owner: "Hide samples, show coming soon"). What is on view is the real stock:
// 69 charcoal items on the shop's list + the Duracubes 72 box (Price TBD), 15 foil packs + the LT foil box (Price TBD, OSS-150002, 2026-11-30) (Heat), 47 shisha flavours, 91 Ace colours (Price TBD): only the colours on pages the shop
// ticked (86 stamped, 5 with an unclear tick); the 205 on unticked pages are off view (owner, 2026-11-26: a tick means in the
// shop, in stock; nothing is ordered in). Plus the 39 Ace accessories the shop ticked (Price TBD). All ten sections stay; the
// ones left with nothing say "stock arriving soon".
const coal = m.PRODUCTS.filter(p => p.cat === "charcoal"), heat = m.PRODUCTS.filter(p => p.cat === "heat"), foil = heat.filter(p => /foil/i.test(p.name));
const acc = m.PRODUCTS.filter(p => p.acc), accBy = id => acc.filter(p => p.cat === id).length;
// 69 listed charcoal items (OSS-9116 off on 2026-11-29, drop-9116; back on 2026-11-30, restore-9116-2026-11-30.sql: the 38 mm box is real)
// + 3 Titanium single rolls (Price TBD, allnow)
// + batch 4's kitchen and serving pieces (B4, Misc, 2026-12-03) + batch 5's home pieces (B5, Misc, 2026-12-03)
ok(m.PRODUCTS.length === 69 + 3 + 1 + 15 + 1 + 47 + 91 + 39 + 33 + 65 + 102 + B3.size + B3BOWLS.size + AN.size + ANBOWLS.size + CB.size + B4L.size + B5.size + K4.size + B6.size + B7.size && m.CATEGORIES.length === ref.CATEGORIES.length + 3, `catalogue size ${m.PRODUCTS.length}/${69 + 3 + 1 + 15 + 1 + 47 + 91 + 39 + 33 + 65 + 102 + B3.size + B3BOWLS.size + AN.size + ANBOWLS.size + CB.size + B4L.size + B5.size + K4.size + B6.size + B7.size}, sections ${m.CATEGORIES.length}`);
// "One stop batch 4": every row in Misc, Price TBD, not counted, its own card and cut-out photo (720 px, no 1440), no colour, no internal note
{ const home = m.PRODUCTS.filter(p => /^OSS-16\d{4}$/.test(p.sku) && !K4.has(p.sku));
  ok(B4.size === 86 && MERGED.size === 3 && [...MERGED].every(s => B4.has(s)) && home.length === B4L.size && home.every(p => B4L.has(p.sku) && p.cat === "home" && p.sub && p.state === "tbd" && p.price === null && p.stock === 0 && !p.colour && !p.chip && p.weightTbd && p.facts.stamp === "shelf" && p.facts.photo === "own" && /^home\/[a-z0-9-]+-\d{4}$/.test(p.img) && !p.lw && !("needs_confirm" in p.facts) && !("confirm_why" in p.facts)),
    `the ${B4L.size} batch-4 pieces still shown (${B4.size} seeded, ${MERGED.size} merged away) are in Home and hosting (on a sub-shelf), Price TBD, not counted, one card each on its own photo, no internal notes: ${home.length}`);
  for (const p of home) for (const suf of ["", "-s"]) { const r = await fetch(B + `/img/pc/${p.img}${suf}.webp`); ok(r.status === 200, `photo ${p.img}${suf}.webp: ${r.status}`); } }
// the batch 4 colognes: every row in Cologne, Price TBD, not counted, its own card, its listing photo cut out (720 px, no 1440) or none yet,
// pickup or local until weighed (ground only once it ships), no colour, no internal note and never the web page the photo came from
{ const col = m.PRODUCTS.filter(p => K4.has(p.sku)), withPhoto = col.filter(p => p.img);
  ok(K4.size > 150 && col.length === K4.size && col.every(p => p.cat === "cologne" && p.state === "tbd" && p.price === null && p.stock === 0 && !p.colour && !p.chip && p.weightTbd && p.ship === "pickup_only" && p.facts.stamp === "shelf" && (p.img ? p.facts.photo === "own" && /^cologne\/[a-z0-9-]+-\d{4}$/.test(p.img) : p.facts.photo === "none") && !p.lw && !("needs_confirm" in p.facts) && !("confirm_why" in p.facts) && !("photo_src" in p.facts)),
    `the ${K4.size} batch-4 colognes are in Cologne, Price TBD, not counted, one card each, no internal notes: ${col.length}, ${withPhoto.length} with a photo`);
  for (const p of withPhoto) for (const suf of ["", "-s"]) { const r = await fetch(B + `/img/pc/${p.img}${suf}.webp`); ok(r.status === 200, `photo ${p.img}${suf}.webp: ${r.status}`); } }
// "One stop batch 5": the same model (Misc, Price TBD, not counted, its own card and photo, 720 px, no colour, no internal note)
{ const home5 = m.PRODUCTS.filter(p => /^OSS-17\d{4}$/.test(p.sku));
  ok(B5.size === 82 && home5.length === B5.size && home5.every(p => B5.has(p.sku) && p.cat === "home" && p.sub && p.state === "tbd" && p.price === null && p.stock === 0 && !p.colour && !p.chip && p.weightTbd && p.facts.stamp === "shelf" && p.facts.photo === "own" && /^home5\/[a-z0-9-]+-\d{4}$/.test(p.img) && !p.lw && !("needs_confirm" in p.facts) && !("confirm_why" in p.facts)),
    `the ${B5.size} batch-5 pieces are in Home and hosting (on a sub-shelf), Price TBD, not counted, one card each on its own photo, no internal notes: ${home5.length}`);
  for (const p of home5) for (const suf of ["", "-s"]) { const r = await fetch(B + `/img/pc/${p.img}${suf}.webp`); ok(r.status === 200, `photo ${p.img}${suf}.webp: ${r.status}`); } }
// the shop's own hookahs (2026-11-27, + the Drive folder's 75 colours in 57 cards on 2026-11-28, drive2-2026-11-28.sql): 102 colours
// (101 in 78 hookah-... families, the blue Ace Rose in the Ace Rose's family), all
// in Hookahs, Price TBD; the four Steamulations on the maker's photo, untagged; the other 98 on the shop's original photo, full
// tile, tagged "to be replaced" (facts.photo_label 'replace') unless a hookah-clean or hookah-gen file has put its cleaned photo in; every hose carries the same tag; no approved or catalogue photo
// ever does; the back office's notes never reach the storefront
{ const hk = m.PRODUCTS.filter(p => /^OSS-14\d{4}$/.test(p.sku)), fams = new Set(hk.map(p => p.family));
  const clean = hk.filter(p => CLEANED.has(p.sku)), web = hk.filter(p => !p.facts.photo_label && !CLEANED.has(p.sku) && !B3.has(p.sku) && !AN.has(p.sku) && !CB.has(p.sku)), orig = hk.filter(p => p.facts.photo_label === "replace");
  // + "One stop batch 2": B3 colours in B3FAMS new cards (batch3-2026-11-29.sql), own cut-out photo, never tagged
  const b3 = hk.filter(p => B3.has(p.sku));
  ok(B3.size > 0 && b3.length === B3.size && b3.every(p => !p.facts.photo_label && !p.facts.photo_full && B3FAMS.has(p.family)), `the ${B3.size} batch-3 hookahs are on, untagged, in ${B3FAMS.size} cards: ${b3.length}`);
  ok(AN.size === 18 && ANFAMS.size === 8 && [...AN].every(s => hk.find(p => p.sku === s && !p.facts.photo_label && !p.facts.photo_full)), `the 18 held hookah rows are on, untagged, ${ANFAMS.size} new cards: ${AN.size}`);
  ok(hk.length === 102 + B3.size + AN.size + CB.size && fams.size === 79 + B3FAMS.size + ANFAMS.size + CB.size && hk.every(p => (p.cat === "hookahs" || ((B3.has(p.sku) || AN.has(p.sku)) && BASES.includes(p.family) && p.cat === "parts" && p.sub === "bases")) && p.state === "tbd" && p.price === null && p.stock === 0 && (p.glass || (B3.has(p.sku) && p.family === "hookah-mazaya-travel-hookah-cup") || (AN.has(p.sku) && p.family === "hookah-tumbler-hookah-base")) && !p.colour && p.facts.stamp === "shelf" && (W0.has(p.sku) ? p.facts.photo === "none" && !p.img : p.facts.photo === "own" && /^hookah\//.test(p.img)) &&!("needs_confirm" in p.facts) && !("confirm_why" in p.facts) && !("photo_src" in p.facts) && p.height == null),
    `${102 + B3.size + AN.size + CB.size} shop hookahs, Price TBD, own photos, no internal notes: ${hk.length} in ${fams.size} families`);
  ok(web.length === 4 && web.every(p => /^Steamulation /.test(p.name) && !p.facts.photo_full) && orig.length === 98 - CLEANED.size && orig.every(p => p.facts.photo_full === true),
    `4 Steamulations on the maker's photo, untagged; ${98 - CLEANED.size} originals full tile and tagged: ${web.length}/${orig.length}`);
  ok([...CB].every(s => hk.find(p => p.sku === s && p.state === "tbd" && p.lead && !p.facts.photo_label && !p.facts.photo_full && /^hookah\/hookah-cobra-/.test(p.img))), "the cobra hookah is on, Price TBD, its own card, untagged");
  ok(CLEANED.size > 0 && clean.length === CLEANED.size && clean.every(p => !p.facts.photo_label && !p.facts.photo_full),
    `the ${CLEANED.size} cleaned shop photos carry no tag and are framed: ${clean.length}`);
  ok(hk.every(p => p.lead && !p.colour && !p.named && !p.chip) && hk.find(p => p.family === "ace-rose")?.lead === true, "every shop hookah colour is its own card, no colour shown (owner, 2026-11-30)");
  ok(W0ALL.size === 4 && W1BACK.size === 1 && W0.size === 3 && [...W0].every(s => hk.find(p => p.sku === s && !p.img && p.facts.photo === "none")), `the ${W0.size} W0 hookahs show the drawn stand-in (no photo) until reshot`);
  for (const p of hk) if (p.img) for (const suf of ["", "-s"]) { const r = await fetch(B + `/img/pc/${p.img}${suf}.webp`); ok(r.status === 200, `photo ${p.img}${suf}.webp: ${r.status}`); }
  const hose = m.PRODUCTS.filter(p => /^hose-/.test(p.family || ""));
  // 33 hoses, every one with a photo: each carries the tag until its drawn-bag photo is approved (DRAWN); the light blue Starbuzz
  // (OSS-120032) and the green Simba (OSS-120033) have a generated studio version made from the counter shot (owner 2026-11-28), approved by hose-gen
  const shot = hose.filter(p => p.img), waiting = shot.filter(p => !DRAWN.has(p.sku));
  ok(DRAWN.size > 0 && hose.length === 33 && hose.every(p => p.img && (DRAWN.has(p.sku) ? !p.facts.photo_label : p.facts.photo_label === "replace")) && ["OSS-120032", "OSS-120033"].every(s => DRAWN.has(s)),
    `every photographed hose is tagged "to be replaced" until its drawn-bag photo is approved: ${waiting.filter(p => p.facts.photo_label === "replace").length}/${waiting.length} tagged, ${DRAWN.size} approved, of ${hose.length}`);
  const tagged = m.PRODUCTS.filter(p => p.facts?.photo_label === "replace").map(p => p.sku);
  ok(tagged.length === 98 - CLEANED.size + waiting.length && tagged.every(s => /^OSS-1[24]\d{4}$/.test(s)), `only the shop hookahs and hoses carry the tag: ${tagged.length}`); }
// the shop's own bowls (2026-11-27): 65 colours in 28 families (28 branded, 37 under plain names) (one card each, colours as chips), all in Bowls, Price TBD, the
// shop's own photo; the back office's check-the-name notes never reach the storefront
{ const bowl = m.PRODUCTS.filter(p => /^bowl-/.test(p.family || ""));
  // + "One stop batch 2"'s Quasar bowls (batch3-2026-11-29.sql)
  // + "One stop batch 3" (allnow-2026-11-29.sql): quick 720 px cuts, no 1440 yet (the clean-up pass follows)
  ok(ANBOWLS.size === 47 && bowl.length === 65 + B3BOWLS.size + ANBOWLS.size && new Set(bowl.map(p => p.family)).size === 28 + B3BOWLFAMS.size + ANBOWLFAMS.size && bowl.every(p => p.lead) && bowl.every(p => p.cat === "bowls" && p.state === "tbd" && p.price === null && p.stock === 0 && !p.named && !p.colour && p.facts.stamp === "shelf" && p.facts.photo === "own" && /^bowl\//.test(p.img) && (ANBOWLS.has(p.sku) ? !p.lw : p.lw === 1440) && !("needs_confirm" in p.facts) && !("confirm_why" in p.facts)),
    `${65 + B3BOWLS.size + ANBOWLS.size} bowls in ${28 + B3BOWLFAMS.size + ANBOWLFAMS.size} families, Price TBD, own photos, no internal notes: ${bowl.length}`);
  for (const p of bowl) for (const suf of ANBOWLS.has(p.sku) ? ["-s", ""] : ["-s", "-l"]) { const r = await fetch(B + `/img/pc/${p.img}${suf}.webp`); ok(r.status === 200, `photo ${p.img}${suf}.webp: ${r.status}`); }
  const rose = m.PRODUCTS.find(p => p.sku === "OSS-100150");
  ok(rose && rose.img === "shop/ace-rose-red" && rose.facts.photo === "own" && !rose.facts.photo_label, `the Rose hookah shows the shop's own photo, no upscale label: ${rose && rose.img}`);
  const tsar = Object.fromEntries(m.PRODUCTS.filter(p => p.family === "ace-tsar-molotov").map(p => [p.sku, p]));
  ok(tsar["OSS-100084"]?.img === "shop/ace-tsar-molotov-green" && tsar["OSS-100084"].facts.photo === "own" && !tsar["OSS-100084"].facts.photo_label
     && tsar["OSS-100081"]?.img === "shop/ace-tsar-molotov-blue" && !tsar["OSS-100081"].facts.photo_label
     && ["OSS-100080", "OSS-100083"].every(s => tsar[s]?.img === "shop/ace-tsar-molotov-blue" && !("shown_in" in tsar[s].facts)),
    `the Tsar Molotov shows the shop's own green and blue photos: ${Object.values(tsar).map(p => p.sku + "=" + p.img).join(" ")}`);
  for (const n of ["green", "blue"]) for (const suf of ["", "-s", "-m"]) { const r = await fetch(B + `/img/pc/shop/ace-tsar-molotov-${n}${suf}.webp`); ok(r.status === 200, `photo shop/ace-tsar-molotov-${n}${suf}.webp: ${r.status}`); } }
// the shop's own hanging hoses (2026-11-27): 33 colours in 21 families (the green Simba from the Drive folder, 2026-11-28) (one card each, colours as chips), all in Hoses, Price TBD,
// nothing to sell yet; the back office's unsure-match notes never reach the storefront
{ const hose = m.PRODUCTS.filter(p => /^hose-/.test(p.family || ""));
  ok(hose.length === 33 && new Set(hose.map(p => p.family)).size === 21 && hose.every(p => p.lead) && hose.every(p => p.cat === "hoses" && p.state === "tbd" && p.price === null && p.stock === 0 && !p.named && !p.colour && p.facts.stamp === "shelf" && "length" in p.facts && (/^hose\//.test(p.img) || (["OSS-120032", "OSS-120033"].includes(p.sku) && !p.img)) && !("needs_confirm" in p.facts) && !("confirm_why" in p.facts)),
    `33 hoses in 21 families, Price TBD, own photos, no internal notes: ${hose.length}`);
  const pl = await get("/p/OSS-120011"); ok(pl.r.status === 200 && /<title>Platinum Disposable Hose \| One Stop Shop<\/title>/.test(pl.t) && /Ask the counter for the price/.test(pl.t) && !/"offers"/.test(pl.t) && !/Ace Hookah/.test(pl.t), "a hose page: its name, ask the counter for the price, no offer, never Ace");
  for (const p of hose.filter(p => p.img)) { const r = await fetch(B + `/img/pc/${p.img}-s.webp`); ok(r.status === 200, `photo ${p.img}-s.webp: ${r.status}`); } }
ok(m.PRODUCTS.filter(p => p.family || p.acc).every(p => p.facts && p.facts.stamp && p.facts.stamp !== "none"), "no unticked Ace page is on view (hookahs and accessories)");
// shelves (Option A, 2026-12-03): the 5 Ace bases join Parts, and so do the three hose parts and the screen (OSS-110026, 110027,
// 110028 from Hoses, OSS-110030 from Heat): Heat 18 - 1, Hoses 5 - 3, Parts 3 + 5 + 4
ok(acc.length === 39 && accBy("heat") === 17 && accBy("bowls") === 8 && accBy("hoses") === 2 && accBy("bases") === 0 && accBy("parts") === 12 && accBy("charcoal") === 0,
  `39 Ace accessories in their shelves, none in Charcoal: ${["heat", "bowls", "hoses", "bases", "parts", "charcoal"].map(id => id + " " + accBy(id)).join(", ")}`);
ok(acc.every(p => p.state === "tbd" && p.price === null && p.stock === 0 && p.weightTbd && !p.family && !/QUASAR|QAUSAR|HUQQABAZ|T-SAR/i.test(p.name)),
  "every accessory: Price TBD, no price, nothing to sell, weight TBD (pickup or local once priced, like the hookahs), one card each, no other maker's name");
ok(m.PRODUCTS.filter(p => p.cat === "shisha").every(p => p.details && p.details.tobacco === true), "every shisha carries its pay-at-the-counter rule itself (not only by its section)");
// the menu order (owner, 2026-11-26): hookahs, shisha, charcoal, heat, then the parts
// Option A (owner 2026-12-03, public/shelves.js): Bases is a sub-shelf of Bases and parts, Misc is Home and hosting
ok(m.CATEGORIES.map(c => c.id).join(",") === "hookahs,shisha,charcoal,heat,bowls,hoses,parts,home,cologne", "menu order " + m.CATEGORIES.map(c => c.id).join(","));
ok(m.CATEGORIES.map(c => c.short || c.name).join(",") === "Hookahs,Shisha,Charcoal,Heat,Bowls,Hoses,Parts,Hosting,Cologne", "menu labels " + m.CATEGORIES.map(c => c.short || c.name).join(","));
{ const { SHELF_TREE } = await import("../public/shelves.js"), bad = m.PRODUCTS.filter(p => p.sub && !SHELF_TREE.find(s => s.id === p.cat)?.subs.some(([k]) => k === p.sub));
  ok(!bad.length, "every sub-shelf an item names is one its shelf has: " + bad.slice(0, 3).map(p => p.sku + "=" + p.cat + "/" + p.sub).join(" "));
  const home = m.PRODUCTS.filter(p => p.cat === "home");
  ok(home.length === B4L.size + B5.size + B7.size && home.every(p => p.sub), `Home and hosting holds batch 4, 5 and 7, every piece on a sub-shelf: ${home.length}`);
  const want = [["OSS-110026", "parts", "grommets"], ["OSS-110027", "parts", "hose"], ["OSS-110028", "parts", "hose"], ["OSS-110030", "parts", "screens"]];
  ok(want.every(([s, c, sub]) => { const p = m.PRODUCTS.find(x => x.sku === s); return !p || (p.cat === c && p.sub === sub); }), "the hose parts and the screen sit in Bases and parts"); }
for (const [from, to] of [["/shop/bases", "/shop/parts?sub=bases"], ["/shop/misc", "/shop/home"], ["/shop/misc/", "/shop/home"], ["/shop/hookahs?kind=small", "/shop/hookahs?sub=travel"], ["/shop/hookahs?kind=full", "/shop/hookahs"]]) { const r = await fetch(B + from, { redirect: "manual" }); ok(r.status === 301 && (r.headers.get("location") || "").endsWith(to), `${from}: 301 to ${to}: ${r.status} ${r.headers.get("location")}`); }
const lt = foil.find(p => p.sku === "OSS-150002"), soldFoil = foil.filter(p => p !== lt);
ok(soldFoil.length === 15 && soldFoil.every(p => p.state === "sale" && p.ship === "pickup_only" && p.weightTbd), "15 foil packs: on sale, pickup or local delivery while their weight is TBD");
// the owner's Drive folder 'One stop potential missed' (missed1-2026-11-30.sql): the LT foil box, Price TBD, not counted, its own photo, not charcoal
ok(lt && lt.state === "tbd" && lt.price === null && lt.stock === 0 && lt.img === "shop/lt-aluminium-foil" && lt.facts.photo === "own" && !lt.details.charcoal && !("needs_confirm" in lt.facts) && !("confirm_why" in lt.facts),
  "the LT foil box (OSS-150002) is in Heat, Price TBD, not counted, on its own photo, not charcoal, its Needs info note kept off the page: " + JSON.stringify(lt && { s: lt.state, p: lt.price, st: lt.stock, img: lt.img }));
ok(!m.PRODUCTS.some(p => SAMPLE_SKUS.has(p.sku)) && SAMPLE_SKUS.size === 100 && !SAMPLE_SKUS.has("OSS-7009"), "no made-up sample is left in the catalogue (100 sample numbers, never 7009, the back office's next cologne; 98 are in this database, kept and switched off)");
ok(ref.PRODUCTS.every(a => SAMPLE_SKUS.has(a.sku)), "every row of the mockup's sample file is in the samples list");
ok(coal.length === 73 && ["OSS-9510", "OSS-9511", "OSS-9512"].every(s => coal.find(p => p.sku === s && p.state === "tbd" && !p.img)) && heat.length === 16 + 17 && foil.length === 16 && !heat.some(p => p.details.charcoal), `Charcoal holds the 69 listed charcoal items and the Duracubes 72 box; Heat holds the 15 foil packs, the LT foil box, 17 accessories (the screen went to Parts, 2026-12-03) and no charcoal: ${coal.length}/${heat.length}`);
// the sections the samples leave empty: still there, answering 200, saying the stock is on its way and the phone, kept out of search
const empty = m.CATEGORIES.filter(c => !m.PRODUCTS.some(p => p.cat === c.id)).map(c => c.id);
ok(empty.join(",") === "", "no section waits for its stock (Bases, Bowls, Hoses and Parts have Ace accessories since 2026-11-26; Misc has batch 4's kitchen and serving pieces and Cologne its colognes since 2026-12-03): " + empty.join(","));
{ const s = await get("/shop/cologne"); ok(s.r.status === 200 && !/: not online yet/i.test(s.t), "/shop/cologne: 200, batch 4's colognes on it, not 'not online yet'"); }
{ const s = await get("/shop/home"); ok(s.r.status === 200 && !/: not online yet/i.test(s.t) && /<title>Home and hosting \| /.test(s.t), "/shop/home: 200, Home and hosting, batch 4's pieces on it, not 'coming soon'"); }
for (const id of empty) { const s = await get("/shop/" + id); ok(s.r.status === 200 && /: not online yet/i.test(s.t) && /tel:\+15192552222/.test(s.t) && /<meta name="robots" content="noindex, nofollow">/.test(s.t) && !/"@type":"(ItemList|Product)"/.test(s.t), `/shop/${id}: 200, says not online yet with the phone, noindex, no product data`); }
// every switched-off sample's old address goes to its own section, which says what is coming (one request each)
{ const all = [...SAMPLE_SKUS]; let wrong = [];
  for (const sku of all) { const r = await fetch(B + "/p/" + sku, { redirect: "manual" }); if (["OSS-7005", "OSS-7007"].includes(sku)) { if (r.status !== 404) wrong.push(`${sku}:${r.status}`); continue; }   // listed in case a database kept them; this one never had them
    // its section's shelf (Bases to Bases and parts, Misc to Home and hosting, 2026-12-03)
    const sec = SHELF_OF[ref.PRODUCTS.find(a => a.sku === sku)?.cat || { 7: "cologne", 8: "misc" }[sku[4]]]; if (r.status !== 301 || !(r.headers.get("location") || "").endsWith("/shop/" + sec)) wrong.push(`${sku}:${r.status}`); }
  ok(!wrong.length, `every sample's old address redirects to its section (${all.length}): ${wrong.slice(0, 5).join(" ")}`); }
// the Duracubes 72-cube box (OSS-150001, 2026-11-27) is in the shop's photo but not on its price list: Price TBD, not counted
const listed = coal.filter(p => p.sku !== "OSS-150001"), dura = coal.find(p => p.sku === "OSS-150001");
// the Titanium single rolls (allnow) are Price TBD: nothing to sell yet, so the storefront shows no stock for them
const TBDROLLS = ["OSS-9510", "OSS-9511", "OSS-9512"];
ok(coal.every(p => p.ship === "pickup_only" && p.details.charcoal === true) && listed.every(p => p.stock === (TBDROLLS.includes(p.sku) ? 0 : 10)), "every charcoal item is pickup only; the listed ones start at 10 in stock (the Price TBD rolls: none to sell)");
ok(dura && dura.state === "tbd" && dura.price === null && dura.stock === 0 && dura.ship === "pickup_only" && dura.img === "shop/duracubes-coconut-charcoal-cubes-72-cubes" && dura.facts.photo === "own" && !("needs_confirm" in dura.facts) && !("confirm_why" in dura.facts),
  `the Duracubes 72 box: Price TBD, not counted, pickup only, the shop's photo, no internal notes: ${JSON.stringify(dura && { s: dura.state, p: dura.price, st: dura.stock, img: dura.img })}`);
// (a stand-in photo of a similar pack, "Photo to be replaced", as live: tools/fixtures/pack-mains-live-2026-11-28.sql)
// since catalog/live/pack-photos-2026-11-28.sql: 37 (the shop's own photos replaced 3 stand-ins and gave 6 boxes their first photo);
// since photos5-2026-11-28.sql: 38 (OSS-9142 Coco Fuego Jumbo Hexastar gets the shop's photo; its other mains are guarded on live stand-ins the seed does not hold);
// (truth-fixes-2026-11-28.sql's 39th, OSS-9116's 33 mm box photo, is gone: the 33 mm rename never ran; OSS-9116 is the 38 mm box, its live
// photo oss-9116-r12 is not in this seed)
ok(listed.filter(p => p.img && p.details.photo === "approved").length === 38 && listed.every(p => p.img ? ["approved", "replace"].includes(p.details.photo) : p.details.photo === "coming"), "38 charcoal photos on the listed items, stand-ins marked, the rest carry photo status coming");
// the shop photos are the truth (owner 2026-11-28; catalog/live/truth-fixes-2026-11-28.sql): the facts read off the shop's photos
{ const by = s => m.PRODUCTS.find(p => p.sku === s), c = by("OSS-9125"), k = by("OSS-120003");
  // OSS-9116 is back (owner 2026-11-30: "If there's a picture of one then they have it"; restore-9116-2026-11-30.sql, undoing
  // drop-9116-2026-11-29.sql): the 38 mm box on the shelf at its price, its 38 mm roll OSS-9508 names it as its box again, and the
  // 33 mm box OSS-9115 is untouched
  const roll = by("OSS-9508"), box = by("OSS-9115"), z = by("OSS-9116");
  ok(z && z.name === "Zanobia Charcoal Tablets, 100 tablets, 38 mm" && z.price === 12.99 && z.facts.size === "38 mm" && !/33/.test(z.name + z.note + z.details.description + z.details.variant),
    `OSS-9116 is the 38 mm box again: ${JSON.stringify(z && { n: z.name, p: z.price, s: z.facts.size })}`);
  ok(roll && roll.name === "Zanobia Charcoal Tablets, single roll, 38 mm" && roll.price === 1.5 && roll.details?.box_sku === "OSS-9116" && roll.note === "Single roll from the Zanobia Charcoal Tablets box", `OSS-9508 the 38 mm roll names OSS-9116 as its box: ${JSON.stringify(roll && { n: roll.name, p: roll.price, b: roll.details?.box_sku, note: roll.note })}`);
  ok(box && box.name === "Zanobia Charcoal Tablets, 100 tablets, 33 mm" && box.price === 9.99, `OSS-9115 the 33 mm box is unchanged: ${JSON.stringify(box && { n: box.name, p: box.price })}`);
  { const r = await fetch(B + "/p/OSS-9116", { redirect: "manual" }); ok(r.status === 200, `OSS-9116's page is back (200): ${r.status}`); }
  ok(c && c.name === "Cleopatra Charcoal Cubes, 72 pieces, 1 kg" && c.facts.shape === "Cube" && !/tablet/i.test(c.name + c.note + c.details.description), `OSS-9125 Cleopatra is cubes, 72 pieces, 1 kg: ${JSON.stringify(c && { n: c.name, s: c.facts.shape })}`);
  const ice = ["OSS-120017", "OSS-120018", "OSS-120019"].map(by);
  ok(ice.every(p => p && p.name === "Zanobia Disposable Hose"), "the Zanobia disposable hoses carry no 'Ice' (the bag has none): " + ice.map(p => p && p.name).join(" | "));
  ok(k && k.colour === "" && /clear white/i.test(k.details?.description || ""), `OSS-120003's hose is described clear white with a red handle, no colour name shown: ${JSON.stringify(k && { c: k.colour, d: k.details?.description })}`); }
for (const p of coal.filter(x => x.img)) { const r = await fetch(B + `/img/pc/${p.img}-s.webp`); ok(r.status === 200, `photo ${p.img}-s.webp: ${r.status}`); }
ok((await fetch(B + "/img/pc/coming-charcoal.svg")).status === 200, "the drawn stand-in is served");
// every promise follows the card switch (2026-11-27): with card payment off (this suite's mode, the live demo's) every order is a
// pickup paid at the counter, so the charcoal page says pickup only; with card on it says pickup or local delivery
const coalPage = await get("/p/OSS-9147"), cardOn = /<meta name="oss-pay" content="card">/.test(coalPage.t);
ok((cardOn ? /Pickup in Windsor or local delivery near Windsor\. Not shipped/.test(coalPage.t) : /Pickup in Windsor, paid in the shop\./.test(coalPage.t) && !/local delivery|shipped across/i.test(((coalPage.t.match(/<main[^>]*>([\s\S]*?)<\/main>/) || [])[1] || "") + ((coalPage.t.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "")))
  && /og:image" content="[^"]+\/img\/share\.jpg"/.test(coalPage.t), `a charcoal page without a photo says how it is bought (${cardOn ? "pickup or local delivery" : "pickup only, card off"}) and shares the shop image`);
if (!cardOn) {   // card off: no page the shop draws promises local delivery or shipping, in its description, its text or its footer
  for (const path of ["/", "/shop", "/shop/charcoal", "/shop/heat", "/shop/hookahs", "/p/OSS-9147"]) {
    const pg = await get(path), desc = (pg.t.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "", foot = (pg.t.match(/<p class="foot__en">([^<]*)</) || [])[1] || "";
    ok(!/local delivery|shipp|across Canada/i.test(desc + " " + foot) && /pickup|Pickup/.test(foot) && /hidden/.test((pg.t.match(/<div class="dstrip"[^>]*>/) || [""])[0]), `card off, ${path}: description and footer offer pickup only, no delivery bar: "${desc}" / "${foot}"`);
  }
}
// "One stop Batch 6": 44 bowls (Bowls, on a sub-shelf) and 13 pen sprays (Cologne), Price TBD, not counted, one card each on its own photo, no internal notes
{ const b6 = m.PRODUCTS.filter(p => /^OSS-18\d{4}$/.test(p.sku));
  ok(B6.size === 57 && b6.length === B6.size && b6.filter(p => p.cat === "bowls").length === 44 && b6.filter(p => p.cat === "cologne").length === 13 &&
     b6.every(p => B6.has(p.sku) && (p.cat === "bowls" ? p.sub && /^bowl6\/[a-z0-9-]+-\d{4}$/.test(p.img) : p.cat === "cologne" && /^cologne\/[a-z0-9-]+-\d{4}$/.test(p.img)) && p.state === "tbd" && p.price === null && p.stock === 0 && !p.colour && !p.chip && p.weightTbd && p.ship === "pickup_only" && p.facts.photo === "own" && !p.lw && !("needs_confirm" in p.facts) && !("confirm_why" in p.facts) && !("photo_src" in p.facts)),
    `the ${B6.size} batch-6 bowls and pens are in Bowls and Cologne, Price TBD, not counted, one card each on its own photo, no internal notes: ${b6.length}`);
}
// the Drive upload "One stop everything": 22 bukhoor boxes and burners (Home and hosting > Incense and burners) and 6 saucepans and pots (Kitchen), Price TBD
{ const b7 = m.PRODUCTS.filter(p => /^OSS-19\d{4}$/.test(p.sku));
  ok(B7.size === 28 && b7.length === B7.size && b7.filter(p => p.sub === "incense").length === 22 && b7.filter(p => p.sub === "kitchen").length === 6 &&
     b7.every(p => B7.has(p.sku) && p.cat === "home" && /^home7\/[a-z0-9-]+-\d{4}$/.test(p.img) && p.state === "tbd" && p.price === null && p.stock === 0 && !p.colour && !p.chip && p.weightTbd && p.ship === "pickup_only" && p.facts.photo === "own" && !p.lw && !("needs_confirm" in p.facts) && !("confirm_why" in p.facts)),
    `the ${B7.size} batch-7 items are on Home and hosting (Incense and burners, Kitchen), Price TBD, not counted, one card each on its own photo, no internal notes: ${b7.length}`);
}
// (the field-by-field match of the samples against the mockup file went with the samples: none is in the catalogue now)
for (const [id, a] of Object.entries(ref.BOXES)) { const b = m.BOXES[id]; ok(b && a.l === b.l && a.w === b.w && a.h === b.h && Math.abs(a.tare - b.tare) < 1e-9, "box " + id); }
// an item on sale whose weight is not known yet (foil; an Ace hookah once priced) is pickup or local delivery until it is (2026-11-24)
// the LT foil box (OSS-150002, Price TBD, a card of its own, weight unknown) is pickup or local like any single item with no weight (src/catalog.js toStorefront)
ok(m.PRODUCTS.every(p => (p.cat === "cologne" ? p.ship === (K4.has(p.sku) || B6.has(p.sku) ? "pickup_only" : "ground_only") : p.cat === "charcoal" || (p.weightTbd && p.state === "sale") || p.sku === "OSS-150002" || B4.has(p.sku) || B5.has(p.sku) || B6.has(p.sku) || B7.has(p.sku) ? p.ship === "pickup_only" : p.ship === "standard") && Number.isInteger(p.stock) && p.stock >= 0), "ship class and stock come through");

// more photos of one item (products.img_more, 2026-11-28): every SKU the seed gives extra photos carries them, in order, each
// served at the main photo's sizes (-s, -m, the 720 and the 1440 -l when lw says so); never on an item without a main photo
// (each line is guarded on the main photo it was framed beside: where the seed's row has another main photo, it gets none)
// A later file that moves the extra photo to the main photo and empties img_more (catalog/live/pack-photos-2026-11-28.sql:
// "UPDATE products SET img = '<new main>', img_lw = ..., img_more = NULL ... WHERE sku = ...") takes that SKU off the list, in seed order,
// and the SKU must then show the new main photo with no gallery. A swap on one line (catalog/live/photos7-2026-11-29.sql: "UPDATE
// products SET img = '<extra photo>', img_lw = 1440, img_more = '<the old main>' | NULL, ... WHERE sku = ... AND img = '<old main>'")
// makes the extra photo the main one and the old main the gallery (or none): the SKU must show exactly that.
{ const guard = new Map(), want = new Map(), cleared = new Map(), swapped = new Map();
  for (const f of SEED_FILES) for (const x of readFileSync(seedPath(f), "utf8").matchAll(/^UPDATE products SET (?:img_more = '([^']*)' WHERE sku = '(OSS-\d+)'(?: AND img = '([^']*)')?|img = '([^']*)', img_lw = [^,]+, img_more = NULL[^\n]*\n WHERE sku = '(OSS-\d+)'|img = '([^']*)', img_lw = \d+, img_more = (?:NULL|'([^']*)'), [^\n]*? WHERE sku = '(OSS-\d+)')/gm)) {
    if (x[2]) { guard.set(x[2], x[3]); want.set(x[2], JSON.parse(x[1])); cleared.delete(x[2]); swapped.delete(x[2]); }
    else if (x[5]) { guard.delete(x[5]); want.delete(x[5]); cleared.set(x[5], x[4]); swapped.delete(x[5]); }
    else { guard.set(x[8], x[6]); cleared.delete(x[8]); if (x[7]) want.set(x[8], JSON.parse(x[7])); else want.delete(x[8]); swapped.set(x[8], x[6]); } }
  const notSwapped = [...swapped].filter(([sku, img]) => { const p = m.PRODUCTS.find(x => x.sku === sku); return !p || p.img !== img || (!want.has(sku) && "more" in p); }).map(([sku]) => sku);
  ok(!notSwapped.length, `an extra photo swapped in as the main photo shows as the main photo (${swapped.size}): ` + notSwapped.join(" "));
  const notCleared = [...cleared].filter(([sku, img]) => { const p = m.PRODUCTS.find(x => x.sku === sku); return !p || p.img !== img || "more" in p || p.details?.photo !== "approved"; }).map(([sku]) => sku);   // and its "Photo to be replaced" label off
  ok(cleared.size && !notCleared.length, `an extra photo made the main photo shows as the main photo, with no gallery and no stand-in label left (${cleared.size}): ` + notCleared.join(" "));
  const g = m.PRODUCTS.filter(p => "more" in p);
  ok(g.every(p => p.img && Array.isArray(p.more) && p.more.length && p.more.every(x => typeof x.img === "string" && x.img !== p.img && (x.lw === undefined || x.lw === 1440))), "img_more only on items with a main photo, never the main photo twice");
  const off = [...want].filter(([sku, l]) => { const p = m.PRODUCTS.find(x => x.sku === sku); if (!p) return false; const applies = guard.get(sku) === undefined || guard.get(sku) === p.img;
    return JSON.stringify((p.more || []).map(x => x.img)) !== JSON.stringify(applies ? l.map(x => x.img) : []); }).map(([sku]) => sku);
  const absent = [...want.keys()].filter(sku => !m.PRODUCTS.some(x => x.sku === sku));
  const skipped = [...want.keys()].filter(sku => { const p = m.PRODUCTS.find(x => x.sku === sku); return p && guard.get(sku) !== undefined && guard.get(sku) !== p.img; });
  ok(!off.length, "the seed's extra photos come through in order: " + off.join(" "));
  ok(!absent.length, "every SKU given extra photos is on view: missing " + absent.join(" "));
  ok(!skipped.length, "every img_more line's main-photo guard holds in the seed (as it must live): " + skipped.join(" "));
  ok(g.length >= want.size, `every SKU given extra photos has its gallery (${g.length} of ${want.size})`);
  for (const p of g) for (const x of p.more) for (const suf of ["", "-s", "-m", ...(x.lw ? ["-l"] : [])]) { const r = await fetch(B + `/img/pc/${x.img}${suf}.webp`, { signal: AbortSignal.timeout(15000) }); ok(r.status === 200 && r.headers.get("content-type") === "image/webp", `extra photo ${x.img}${suf}.webp of ${p.sku}: ${r.status}`); await r.arrayBuffer(); } }
const post = await fetch(B + "/api/catalog", { method: "POST" }); ok(post.status === 405, "POST /api/catalog gave " + post.status);
console.log(f ? `FAIL ${f} of ${n} checks` : `PASS ${n} checks`);
process.exit(f ? 1 : 0);
