// Placing an order. The server works out every number itself (prices, packing, shipping, tax) from the database,
// so nothing the shopper's phone sends can change what is charged. Stock comes down in the same step and can
// never go below zero. Then one of two things:
//  - pay by card: the order waits ('pending', pay 'awaiting') with its stock held, and the shopper is sent to
//    Stripe's own page for exactly the server's total. Only a signed Stripe webhook marks it paid (src/pay.js).
//  - pay at the counter (pickup only): a REQUEST (2026-11-27). It is placed with pay 'pay_at_pickup' and takes no stock
//    and holds nothing, so no number of requests can block another shopper. The shop checks the shelf and marks it ready,
//    which takes the stock in one transaction (src/admin.js); the customer is told to wait for that email before coming in.
import * as rates from "../public/rates-core.js";
import { loadCatalog, scopeCatalog, toStorefront, isCharcoal } from "./catalog.js";
import { deliveryQuote, deliveryGate } from "./delivery.js";
import { cardReady, openCheckout, releaseHeld, receipt, HOLD_MIN, LATE_SESSION_MS } from "./pay.js";
import { customerFrom } from "./account.js";
import { orderLoyalty, orderLoyaltyStatements } from "./loyalty.js";
import { cleanSource } from "./source.js";
import { nameOk, phoneOk, callable, ORDER_CAPS, PICKUP_CAPS, SHOP_BRAKE_PER_MIN, orderLimits, orderWho, orderAttempt, pickupRequestHours, statusToken, READY_HOLD_DAYS } from "./guard.js";
import { mailReady } from "./email.js";
import { deliveryWays, newRequestAlerts, local as shopLocal, dayWords, shopNow } from "./shopapp.js";
import { orderPlacedNote } from "./ledger.js";
import { flushAlerts } from "./alerts.js";
import { newPickupAlert } from "./team.js";
import { splitReady, pickupCol } from "./split.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
const text = (v, max) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= max ? v.trim() : null;
const cents = n => Math.round(n * 100);
const code = () => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", b = crypto.getRandomValues(new Uint8Array(6)); return "W" + [...b].map(x => a[x % a.length]).join(""); };

const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
const codeFrom = hex => "W" + Array.from({ length: 6 }, (_, i) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[parseInt(hex.slice(i * 2, i * 2 + 2), 16) % 32]).join("");
const wait = ms => new Promise(f => setTimeout(f, ms));
const parsed = s => { try { return JSON.parse(s || "{}"); } catch { return {}; } };
const age = row => Date.now() - Date.parse(row.created_at + (row.created_at.endsWith("Z") ? "" : "Z"));
const OPEN_MS = 120000;   // an attempt still unfinished after this long died part way; it no longer blocks a new one
// Shisha is tobacco. Stripe sells it only with its written approval (stripe.com/legal/restricted-businesses), so until
// the shop has that and sets STRIPE_TOBACCO_OK=1, shisha is paid at the counter. Keyed on the section and on a details flag.
const tobacco = p => p.cat === "shisha" || !!(p.details && p.details.tobacco);

// The order a retry refers to. The order code comes from the shopper's key, so the database's own unique id stops a second copy, with no new table.
async function findKeyed(env, key, sameOrder) {
  const db = env.DB, idem = await sha("key:" + key);
  for (let i = 0; i < 6; i++) {
    const id = codeFrom(await sha(`id:${i}:${key}`)), row = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first();
    if (!row) return { id, idem };
    const q = parsed(row.ship_quote);
    if (q.idem !== idem) continue;   // another order happens to hold this code: try the next one
    if (row.pay_status === "expired" || row.pay_status === "failed") continue;   // that try closed unpaid: this is a new order
    if (q.idem_req !== sameOrder) {
      // still waiting on a card payment and the shopper changed something: close the old page, put its stock back, start fresh
      if (row.pay_status === "awaiting" && row.status === "pending" && await closeUnpaid(env, row)) continue;
      return { changed: true, id };
    }
    // a pickup request takes no stock at placement, so having none is its normal, finished state
    if (row.status === "pending" && row.pay_status === "awaiting") {
      const sold = await db.prepare("SELECT COUNT(*) AS n FROM stock_moves WHERE ref = ? AND reason = 'sale'").bind(id).first("n");
      if (!sold) {   // written but no stock taken yet
        if (age(row) < OPEN_MS) return { open: true };
        await db.batch([db.prepare("DELETE FROM order_items WHERE order_id = ?").bind(id), db.prepare("DELETE FROM orders WHERE id = ? AND status = 'pending' AND release_op IS NULL").bind(id)]);
        return { id, idem };
      }
      if (row.pay_status === "awaiting" && !row.pay_session) {   // stock held, payment page not made yet
        if (age(row) < OPEN_MS / 4) return { open: true };
        if (age(row) > LATE_SESSION_MS) { await releaseHeld(db, id, "failed"); continue; }
      }
    }
    return { row };
  }
  return { spent: true };   // every slot for this key is used: a random code here could not be found by a retry
}
// An unpaid order whose details changed. True once its page is closed at Stripe (or never existed) and its stock is back.
async function closeUnpaid(env, row) {
  if (row.pay_session) {
    const base = String(env.STRIPE_API_BASE || "https://api.stripe.com").replace(/\/+$/, "");
    if (base !== "https://api.stripe.com" && !/^http:\/\/(127\.0\.0\.1|localhost):\d{2,5}$/.test(base)) return false;
    const r = await fetch(`${base}/v1/checkout/sessions/${encodeURIComponent(row.pay_session)}/expire`, { method: "POST", headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "Idempotency-Key": `expire-${row.id}` }, signal: AbortSignal.timeout(10000) }).catch(() => null);
    const s = r ? await r.json().catch(() => ({})) : {};
    if (!r || !r.ok || s.status !== "expired") return false;   // it was paid meanwhile, or Stripe could not be reached: leave it alone
  }
  await releaseHeld(env.DB, row.id, "expired");
  return true;
}
// The answer for an order that already exists: its figures, and where the payment stands.
async function replay(env, origin, row) {
  const db = env.DB;
  let pay = payOut(row);
  if (row.pay_method === "card" && row.pay_status === "awaiting" && !row.pay_session) {
    try { pay = { ...pay, ...(await openCheckout(env, origin, row)) }; } catch (e) { console.error(JSON.stringify({ at: "checkout", order: row.id, message: String(e && e.message || e) })); return stillOpen(); }
  }
  const items = (await db.prepare(`SELECT sku, name, qty, unit_cents, ${await pickupCol(db)} FROM order_items WHERE order_id = ? ORDER BY sku`).bind(row.id).all()).results.map(({ pickup, ...i }) => pickup ? { ...i, pickup: true } : i), q = parsed(row.ship_quote), a = parsed(row.address);
  return json({ ok: true, replayed: true, pay, order: { id: row.id, method: row.method, name: row.name, email: row.email, ...(await follow(env, row.id, row.phone)), ...(row.pay_status === "pay_at_pickup" ? { request: true } : {}), service: row.ship_service, province: row.tax_province, subtotal_cents: row.subtotal_cents, deal_cents: rates.dealOf(row), reward_cents: row.reward_cents || 0, shipping_cents: row.shipping_cents, tax_cents: row.tax_cents, total_cents: row.total_cents,
    tax_label: rates.taxLabel(row.tax_province), days: q.days ?? null, eta: q.eta ?? null, address: row.method === "ship" ? { line1: a.line1, city: a.city, province: a.province, postal: a.postal } : null, ...counterOf(row, items), items } });
}
// the pickup lines' own figure (roadmap 1.5): items before tax, the tax, and what the counter collects (orders.counter_cents)
const counterOf = (row, items) => { const sub = items.filter(i => i.pickup).reduce((t, i) => t + i.unit_cents * i.qty, 0); return row.counter_cents > 0 && sub > 0 ? { counter: { subtotal_cents: sub, tax_cents: row.counter_cents - sub, total_cents: row.counter_cents } } : {}; };
const payOut = row => ({ method: row.pay_choice || row.pay_method, status: row.pay_status, ...(row.pay_status === "awaiting" && row.pay_url ? { url: row.pay_url, session: row.pay_session } : {}), ...(row.pay_session ? { session: row.pay_session } : {}) });
// How the shop tells this customer the order is ready, by the one mail switch (email.js mailReady): "email" when the mail service is
// connected, "call" while it is not (nothing is emailed, so the shop calls or texts the phone). The status link lets the customer
// look the order up again without signing in (orderStatus below).
const follow = async (env, id, phone) => ({ notify: mailReady(env) ? "email" : "call", phone: phone || null, status_url: `/order/${id}?k=${await statusToken(env, id)}` });
const stillOpen = () => json({ error: "Your order is still going through. Wait a moment, then try again.", in_progress: true }, 409);

// GET /api/order-status?id=W...&k=...: the customer's own status link, shown on the order confirmation (2026-11-27). The key is a
// keyed hash of the order id (guard.js statusToken), checked in constant time, so only someone shown the link can read it. The
// answer carries the first name, what was asked for, the order's total (what to bring to the counter; design review 2026-11-27)
// and where the order stands; never the email, phone, address, line prices or payment details.
const sameText = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
export async function orderStatus(request, env, url) {
  if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "Method not allowed" }, 405);
  const id = url.searchParams.get("id") || "", k = url.searchParams.get("k") || "";
  const nope = () => json({ error: "We cannot find that order. Check the link, or call the counter at 519-255-2222 with your order number." }, 404);
  if (!/^W[A-Z0-9]{6}$/.test(id) || !/^[a-f0-9]{32}$/.test(k) || !sameText(await statusToken(env, id), k)) return nope();
  const db = env.DB, o = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first();
  if (!o) return nope();
  const items = (await db.prepare(`SELECT sku, name, qty, ${await pickupCol(db)} FROM order_items WHERE order_id = ? ORDER BY sku`).bind(id).all()).results.map(({ pickup, ...i }) => pickup ? { ...i, pickup: true } : i);   // the item code tells look-alike listings apart; pickup: held at the counter (roadmap 1.5)
  const closed = ["cancelled", "refunded"].includes(o.status) || ["expired", "failed"].includes(o.pay_status);
  const status0 = closed ? "cancelled" : o.status === "pending" ? (o.pay_status === "pay_at_pickup" ? "requested" : "payment") : o.status === "paid" || o.status === "packed" ? "preparing" : o.status;   // ready, shipped, collected
  // a local delivery paid by e-transfer or cash (migration 0015): sent by the shop = confirmed, handed over = delivered
  const choice = o.pay_choice || null, status = choice ? (status0 === "ready" ? "confirmed" : status0 === "collected" ? "delivered" : status0) : status0;
  const readyAt = o.status === "ready" ? Date.parse(String(o.ready_at || o.updated_at).replace(/Z?$/, "Z")) : NaN;
  return json({ ok: true, order: { id: o.id, first: String(o.name || "").split(" ")[0], status, method: o.method, local: o.ship_service === "Local delivery", pay_at_counter: o.pay_method === "at_pickup", notify: mailReady(env) ? "email" : "call",
    ...(Number.isInteger(o.total_cents) ? { total_cents: o.total_cents } : {}), ...(o.counter_cents > 0 && o.counter_outcome !== "back" ? { counter_cents: o.counter_cents } : {}), ...(Number.isFinite(readyAt) && !choice ? { held_until: new Date(readyAt + READY_HOLD_DAYS * 864e5).toISOString() } : {}),
    ...(choice ? { pay_choice: choice, paid: o.paid_cents >= o.total_cents, ...(o.deliver_on && status === "confirmed" ? { deliver_words: dayWords(o.deliver_on, shopLocal(new Date()).date) } : {}) } : {}), items } });
}

// Online orders on or off (owner, 2026-12-12: "make sure orders are offline"): settings key orders_online, "0" is off. Off, no order
// can be placed (the server refuses, whatever the page says) and the cart and checkout say to call or come in. A missing row reads as on,
// a failed read as off.
export const ORDERS_OFF_WORDS = "Online orders are paused for now. Call the counter at 519-255-2222 or come in to the shop.";
// Test mode (owner, 2026-12-18: "only use the system for testing until I say so"): orders_online "0" and orders_test "1" keep the
// live site paused while the preview Worker (LIVE "0", same database, same Pushover) still takes orders, and every push says TEST.
export async function ordersOff(env) { try { const r = await env.DB.prepare("SELECT key, value FROM settings WHERE key IN ('orders_online', 'orders_test')").all(); const s = Object.fromEntries((r.results || []).map(x => [x.key, x.value])); return s.orders_online === "0" && !(s.orders_test === "1" && env.LIVE !== "1"); } catch { return true; } }   // a failed read keeps orders off: the owner said "make sure"
export async function placeOrder(request, env, url) {
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) return json({ error: "Send JSON." }, 415);
  const origin = request.headers.get("Origin"); if (origin && origin !== url.origin) return json({ error: "Wrong origin." }, 403);
  if (await ordersOff(env)) return json({ error: ORDERS_OFF_WORDS, orders_off: true }, 503);   // the owner's switch (settings orders_online = "0")
  const body = await request.json().catch(() => null); if (!body || typeof body !== "object") return json({ error: "That order could not be read." }, 400);
  const db = env.DB;
  const name = text(body.name, 80), email = text(body.email, 120), phone = body.phone ? text(String(body.phone), 30) : null, note = body.note ? text(String(body.note), 240) : null;
  if (!name) return json({ error: "Tell us the name for the order.", field: "name" }, 400);
  // the name goes into the shop's emails: letters only, never anything a mail app could turn into a link (src/guard.js)
  if (!nameOk(name)) return json({ error: "Write the name in letters. Spaces, apostrophes, hyphens and periods are fine.", field: "name" }, 400);
  // the phone goes into the shop's new-order note: digits and separators only, never anything a mail app makes a link
  if (phone && !phoneOk(phone)) return json({ error: "Enter the phone number in digits, like 519-555-0144.", field: "phone" }, 400);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "That email address does not look right.", field: "email" }, 400);
  const method = body.method === "pickup" ? "pickup" : body.method === "ship" ? "ship" : null;
  if (!method) return json({ error: "Choose delivery or pickup." }, 400);
  const pay = body.pay === undefined || body.pay === "card" ? "card" : ["at_pickup", "etransfer", "cash"].includes(body.pay) ? body.pay : null;
  if (!pay) return json({ error: "Choose how to pay." }, 400);
  // Local delivery paid by e-transfer before delivery or cash at the door: a REQUEST like a counter pickup (nothing taken, nothing
  // paid), open only while the owner has delivery requests switched on (src/shopapp.js deliveryWays); e-transfer only once its email is set.
  const deliv = pay === "etransfer" || pay === "cash", ways = deliv ? await deliveryWays(env, true) : null;
  if (deliv && (!ways.on || !ways[pay])) return json({ error: ways.on ? "E-transfer is not set up yet. Choose cash at the door." : "Delivery orders are not open yet. Choose pickup, or call the counter at 519-255-2222.", field: "pay" }, 400);
  if (deliv && (method !== "ship" || body.service !== "local")) return json({ error: "E-transfer and cash at the door are for our own local delivery. Choose local delivery, or pickup.", field: "pay" }, 400);
  if (pay === "at_pickup" && method !== "pickup") return json({ error: cardReady(env) ? "Paying at the counter is for pickup orders. Pay by card for delivery." : (await deliveryWays(env, true)).on ? "Paying at the counter is for pickup orders. For local delivery, pay by e-transfer or cash at the door." : "Paying at the counter is for pickup orders. Local delivery is switched off for the moment.", field: "pay" }, 400);
  // While the shop's mail is not connected (email.js mailReady), no receipt or "ready" email can reach anyone, so a pickup request
  // needs a phone: the shop calls or texts it when the order is on the shelf (2026-11-27). With mail on, the phone stays optional.
  if (method === "pickup" && pay === "at_pickup" && !mailReady(env) && !callable(phone || "")) return json({ error: "Enter a phone number with its area code, like 519-555-0144. We call or text you when your order is ready.", field: "phone", phone_needed: true }, 400);
  if (!Array.isArray(body.lines) || !body.lines.length) return json({ error: "Your cart is empty." }, 400);
  // caps no real counter order reaches (src/guard.js ORDER_CAPS): a bigger order is a phone call. An unpaid pickup (paid at the
  // counter) holds no stock, but each one is staff time at the shelf, so it has the lower PICKUP_CAPS; a card order keeps ORDER_CAPS.
  const CAPS = pay === "at_pickup" || deliv ? PICKUP_CAPS : ORDER_CAPS;
  const tooBig = json({ error: deliv ? `Delivery orders take up to ${CAPS.units} items, ${CAPS.perLine} of any one item. For more, call the counter at 519-255-2222.` : pay === "at_pickup" ? `Pickup orders paid at the counter take up to ${CAPS.units} items, ${CAPS.perLine} of any one item. For more, call the counter at 519-255-2222.` : `Online orders take up to ${CAPS.units} items, ${CAPS.perLine} of any one item. For a bigger order, call the counter at 519-255-2222.`, too_big: true, per_item: CAPS.perLine, units: CAPS.units }, 400);
  if (body.lines.length > ORDER_CAPS.lines * 3) return tooBig;

  const want = new Map();
  for (const l of body.lines) {
    // a whole number of items, sent as a number: 99.9 or "50" is refused, never rounded
    if (!l || typeof l !== "object" || typeof l.sku !== "string" || !Number.isInteger(l.qty) || l.qty < 1) return json({ error: "Something in the cart could not be read. Refresh and try again." }, 400);
    want.set(l.sku, (want.get(l.sku) || 0) + l.qty);
  }
  if (want.size > CAPS.lines || [...want.values()].some(q => q > CAPS.perLine) || [...want.values()].reduce((a, q) => a + q, 0) > CAPS.units) return tooBig;
  const cat = scopeCatalog(env, await loadCatalog(db)), store = toStorefront(cat), bySku = Object.fromEntries(store.PRODUCTS.map(p => [p.sku, p]));
  rates.useBoxes(store.BOXES);
  // a retry of an order that already went through gets that order back, before stock or the brake can refuse it
  const key = body.order_key === undefined ? null : typeof body.order_key === "string" && /^[A-Za-z0-9-]{16,64}$/.test(body.order_key) ? body.order_key : false;
  if (key === false) return json({ error: "That order could not be read. Refresh and try again." }, 400);
  let keyed = null, sameOrder = null;
  if (key) {
    const postal = rates.parsePostal(body.postal)?.full || "";
    sameOrder = await sha(JSON.stringify([[...want].map(([s, q]) => [s, q]).sort(), method, method === "ship" ? String(body.service || "") : "", method === "ship" ? postal : "", email.toLowerCase(), name, phone || "", note || "", ...(method === "ship" ? [String(body.address?.line1 || "").trim().toLowerCase(), String(body.address?.city || "").trim().toLowerCase()] : []), pay, body.use_reward === true]));
    keyed = await findKeyed(env, key, sameOrder);
    for (let i = 0; keyed.open && i < 3; i++) { await wait(300); keyed = await findKeyed(env, key, sameOrder); }
    if (keyed.open) return stillOpen();
    if (keyed.spent) return json({ error: "This order was tried too many times. Refresh the page and place it again.", key_spent: true }, 409);
    if (keyed.changed) return json({ error: `We already have this as order ${keyed.id}. To change its details, call the counter at 519-255-2222.`, existing_order: keyed.id }, 409);
    if (keyed.row) return replay(env, url.origin, keyed.row);
  }
  if (pay === "card" && !cardReady(env)) return json({ error: method === "pickup" ? "Card payment is not switched on yet. Choose pay at the counter." : "Card payment is not switched on yet. Call the counter at 519-255-2222 to order.", pay_off: true }, 503);
  // Per visitor and per email first (src/guard.js): one network reaches its own limit (3 unpaid orders held, 5 orders in 10
  // minutes) long before the shop-wide brake below, which takes 20 or more networks at once to reach.
  const customer = await customerFrom(request, env), own = !!customer && String(customer.email || "").toLowerCase() === email.toLowerCase();
  const who = await orderWho(env, request), group = await orderWho(env, request, 48), lim = { who, group, email, phone, own, mailOn: mailReady(env) }, limit = await orderLimits(env, lim);
  if (!limit.ok) return json({ error: limit.words, limited: limit.why }, 429);
  // an order removed again (refused, or its reward gone) takes its network rows with it, so a refused burst never counts against
  // everyone else on a shared address (breaker, 2026-11-27)
  const unattempt = oid => limit.missing ? [] : [db.prepare("DELETE FROM order_attempts WHERE order_id = ?").bind(oid)];
  // the shop-wide brake, against a real flood only; a shopper signed in with this very email has shown the inbox is theirs and passes
  if (!own) {
    const recent = await db.prepare("SELECT COUNT(*) AS n FROM orders WHERE created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 minute')").first("n");
    if (recent >= SHOP_BRAKE_PER_MIN) return json({ error: "The shop is busy. Try again in a minute.", limited: "busy" }, 429);
  }

  const lines = [];
  for (const [sku, qty] of want) {
    const p = bySku[sku];
    if (!p) return json({ error: "One of the items is no longer sold. Remove it and try again.", sku, stock: 0 }, 409);
    // On view but not for sale: no shop price yet ("Price TBD"), or priced but not switched on ("Coming soon"). Never sold, whatever the request says.
    if (p.state !== "sale") return json({ error: p.state === "tbd" ? `${p.name} cannot be ordered online. Ask the counter for the price, and remove it to try again.` : `${p.name} is not on sale yet. Remove it and try again.`, sku, stock: 0, not_for_sale: true }, 409);
    if (p.stock < qty) return json({ error: p.stock ? `Only ${p.stock} left of ${p.name}.` : `${p.name} has just sold out.`, sku, stock: p.stock }, 409);
    // Charcoal (and anything stored as pickup_only) goes by pickup or our own local delivery, never by Canada Post or any
    // carrier (owner, 2026-11-24). Every service other than "local" is a carrier service, so all of them are refused.
    if (method === "ship" && body.service !== "local" && (p.ship === "pickup_only" || isCharcoal(p))) return json({ error: `${p.name} is pickup only or local delivery near Windsor: it cannot be shipped by Canada Post.`, sku, local_only: true }, 409);
    // shisha is never paid by card for delivery (it goes with our own driver for e-transfer or cash only, once the owner says yes),
    // and never goes by Canada Post or any carrier, whatever the card company says (Canada Post's tobacco rules; roadmap stage 3)
    if (method === "ship" && pay === "card" && tobacco(p)) return json({ error: `${p.name} is picked up and paid at the counter: it cannot be paid by card for delivery. Choose pickup, or take it out to have the rest delivered.`, sku, field: "pay", counter_only: true }, 409);
    if (method === "ship" && body.service !== "local" && tobacco(p)) return json({ error: `${p.name} is pickup only or local delivery near Windsor: it cannot be shipped by Canada Post.`, sku, local_only: true }, 409);
    if (pay === "card" && tobacco(p) && env.STRIPE_TOBACCO_OK !== "1") return json({ error: `${p.name} is paid at the counter when you pick it up.`, sku, field: "pay", counter_only: true }, 409);
    // shisha by our own local delivery only once the owner said yes at sign-up (settings shisha_delivery). Until then a
    // delivery order still takes it, as a pickup line (roadmap 1.5): held at the counter and paid there, never in the driver's bag.
    if (deliv && tobacco(p) && !ways.shisha && !(await splitReady(db))) return json({ error: `${p.name} is paid and picked up at the counter. Take it out to have the rest delivered.`, sku, field: "pay", counter_only: true }, 409);   // a database without migration 0016 keeps the old rule
    lines.push({ product: p, qty, pickup: deliv && tobacco(p) && !ways.shisha });
  }
  // the delivered lines carry the order's figures (minimum, delivery fee, points, tax, total: what the door or the e-transfer collects);
  // the pickup lines are paid at the counter, so they get their own figure with tax (orders.counter_cents)
  const sent = lines.filter(l => !l.pickup), held = lines.filter(l => l.pickup);
  if (!sent.length) return json({ error: "Shisha is pickup only. Choose pickup for this order, or add something to deliver.", field: "pay", counter_only: true, sku: held[0].product.sku, pickup_lines: held.map(l => l.product.sku) }, 409);
  const subtotal = sent.reduce((a, l) => a + cents(l.product.price) * l.qty, 0), heldCents = held.reduce((a, l) => a + cents(l.product.price) * l.qty, 0);
  // the cologne deal (rates-core.js cologneDeal) comes off the delivered or shipped items before anything else: the minimum, the
  // free-delivery line, points and tax all count what is paid after it. Stored as part of the figures, never as its own column:
  // deal = subtotal + shipping + tax - reward - total (rates.dealOf), so every order before the deal reads 0.
  const deal = rates.dealFor(sent.map(l => ({ sku: l.product.sku, cat: l.product.cat, cents: cents(l.product.price), qty: l.qty }))), items = subtotal - deal;
  const counter = held.length ? { subtotal_cents: heldCents, ...(t => ({ tax_cents: t.tax, total_cents: t.total }))(rates.orderTotals(heldCents, 0, "ON")) } : null;
  if (deliv && items < ways.min_cents) return json({ error: `Delivery orders start at ${rates.money(ways.min_cents / 100)} of items before tax${deal ? ", after the deal" : ""}${held.length ? ", not counting the shisha picked up at the counter" : ""}. Add something, or pick it up free.`, field: "pay", min_cents: ways.min_cents }, 409);
  let shipping = 0, service = null, quote = {}, province = "ON", address = {}, eta = null;
  if (method === "ship") {
    const dest = rates.parsePostal(body.postal);
    if (!dest || !dest.complete) return json({ error: "Enter the full postal code, like N9A 1A1.", field: "postal" }, 400);
    const line1 = text(body.address && body.address.line1, 120), city = text(body.address && body.address.city, 60);
    if (!line1) return json({ error: "Enter the street address.", field: "line1" }, 400);
    if (!city) return json({ error: "Enter the city or town.", field: "city" }, 400);
    if (body.service === "local") {   // the fee comes only from the road distance worked out here
      if (!phone || String(phone).replace(/\D/g, "").length < 10) return json({ error: "Enter a phone number so the driver can reach you.", field: "phone" }, 400);
      const d = await deliveryQuote(env, { line1, city, postal: dest.full }, request.headers.get("CF-Connecting-IP") || "local", await deliveryGate(env, request));   // the same per-visitor lookup count as the delivery check
      // carrier shipping only once card payment is on (it is the only way a shipped order is paid): local only today, so pickup alone
      const other = !cardReady(env) || lines.some(l => l.product.ship === "pickup_only" || isCharcoal(l.product)) ? "You can still pick it up free." : "You can still ship it or pick it up free.";
      if (d.status !== "ok") return json({ error: d.status === "far" ? `${dest.full} is past our 25 km delivery area. ${other}` : d.status === "down" ? `Delivery cannot be checked right now. ${other}` : "We could not confirm that address. Check the street number and postal code.", field: "line1", delivery: d.status }, 409);
      const due = rates.localDue(d.fee_cents, items);   // $200.00 of items before tax delivers free
      if (body.delivery_fee_cents !== due) return json({ error: `Delivery to this address is ${due ? "$" + due / 100 : "free"}. Check the new total, then place your order.`, delivery: "ok", fee_cents: due, base_fee_cents: d.fee_cents }, 409);
      shipping = due; service = "Local delivery"; province = "ON";
      // a delivery request (e-transfer or cash) goes out on the next run after we confirm it: the one promise every page says (rates-core.js nextDelivery)
      const run = deliv ? rates.nextDelivery({ days: ways.days, window: ways.window, cut: ways.cut }, shopNow(env, request, url)) : null;
      eta = run ? `Comes ${run.runDate}, ${run.window}, once we text to confirm` : rates.localEta(); quote = { id: "local", eta, metres: d.metres, shop: d.shop, base_fee_cents: d.fee_cents, ...(d.confirm ? { confirm_address: true } : {}) };
      address = { line1, city, province, postal: dest.full };
    } else {
    // No carrier shipping to Quebec until the site is also in French (Charter of the French Language, as amended by Bill 96;
    // plan section 8, not legal advice). Pickup stays open to everyone.
    if (dest.prov === "QC") return json({ error: "We do not ship to Quebec yet: the site is in English only for now. Pickup in Windsor is free.", field: "postal", quebec: true }, 409);
    if (rates.fuelOn().stale) console.error(JSON.stringify({ at: "checkout", problem: "Canada Post fuel rate is out of date: add this week's row to FUEL_WEEKS in rates-core.js", using: rates.fuelOn().week }));
    const parcels = rates.pack(lines), opts = rates.quote(dest, parcels);
    if (!opts.length) return json({ error: "One box is too big for the carrier. Call the counter and we will sort it out." }, 409);
    const chosen = opts.find(o => o.id === body.service);
    if (!chosen) return json({ error: "That shipping service is not available for this cart. Pick another.", field: "service" }, 409);
    shipping = cents(chosen.total); service = chosen.service; province = dest.prov;
    quote = { id: chosen.id, days: chosen.days, parcels: chosen.perParcel, fuel: chosen.fuel, cover: chosen.cover };
    address = { line1, city, province, postal: dest.full };
    }
  }
  // signed in: the order joins the account; with points on, a reward the customer asked for comes off the items before tax
  const loy = await orderLoyalty(db, customer, body.use_reward === true, items);
  if (loy.refused) { const t = rates.orderTotals(items, shipping, province); return json({ error: "Your points reward is not available on this order. Check the new total, then place your order.", reward_gone: true, repriced: { subtotal_cents: subtotal, deal_cents: deal, shipping_cents: shipping, tax_cents: t.tax, total_cents: t.total } }, 409); }
  const { tax, total } = rates.orderTotals(items - loy.reward_cents, shipping, province);
  // the shopper agreed to a figure: if ours is different, nothing is placed and they are shown the new one
  if (body.expected_total_cents !== undefined && body.expected_total_cents !== total) return json({ error: `The total is now ${rates.money(total / 100)}. Check it, then place your order.`, repriced: { subtotal_cents: subtotal, deal_cents: deal, reward_cents: loy.reward_cents, shipping_cents: shipping, tax_cents: tax, total_cents: total } }, 409);
  // Stripe takes no card payment under 50 cents: a points reward that leaves less than that is paid at the counter
  if (pay === "card" && total < 50) return json({ error: "There is almost nothing left to pay. Choose pay at the counter, or add an item.", field: "pay" }, 409);
  if (key) quote = { ...quote, idem: keyed.idem, idem_req: sameOrder };

  // 1 write the order as pending  2 card: take the stock, one guarded step per item (a pickup request takes none)  3 open the payment page, or put everything back
  const id = key ? keyed.id : code(), acct = orderLoyaltyStatements(db, id, customer, loy), src = cleanSource(body.source, url.hostname);   // where the order came from (short codes only)
  let first;
  try { first = await db.batch([
    // a delivery request is stored like a counter request (pay_method 'at_pickup', pay 'pay_at_pickup', so every old guard holds) with
    // pay_choice saying how it is paid, and no pay_expires_at: it never lapses (it waits on the shop, not the customer)
    db.prepare(`INSERT INTO orders (id, status, method, email, name, phone, address, subtotal_cents, shipping_cents, tax_cents, total_cents, tax_province, ship_service, ship_quote, pay_method, pay_status, pay_expires_at, source, source_detail${deliv ? ", pay_choice" : ""}${counter ? ", counter_cents" : ""})
      VALUES (?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${deliv ? "NULL" : `strftime('%Y-%m-%dT%H:%M:%SZ','now','+${pay === "card" ? `${HOLD_MIN} minutes` : `${pickupRequestHours(env)} hours`}')`}, ?, ?${deliv ? ", ?" : ""}${counter ? ", ?" : ""})`)
      .bind(id, method, email, name, phone, JSON.stringify({ ...address, ...(note ? { note } : {}) }), subtotal, shipping, tax, total, province, service, JSON.stringify(quote), deliv ? "at_pickup" : pay, pay === "card" ? "awaiting" : "pay_at_pickup", src.source, src.detail, ...(deliv ? [pay] : []), ...(counter ? [counter.total_cents] : [])),
    ...lines.map(l => l.pickup ? db.prepare("INSERT INTO order_items (order_id, sku, name, qty, unit_cents, pickup) VALUES (?,?,?,?,?,1)").bind(id, l.product.sku, l.product.name, l.qty, cents(l.product.price))
      : db.prepare("INSERT INTO order_items (order_id, sku, name, qty, unit_cents) VALUES (?,?,?,?,?)").bind(id, l.product.sku, l.product.name, l.qty, cents(l.product.price))),
    ...acct.statements,
    ...(limit.missing ? [] : [orderAttempt(db, who, id), ...(group !== who ? [orderAttempt(db, group, id)] : [])]),   // last, so the reward's index above stays where it is
  ]); } catch (e) {   // two copies of one retry at the same moment: the database let one through
    if (!key || !/UNIQUE|constraint/i.test(String(e && e.message))) throw e;
    let again = await findKeyed(env, key, sameOrder);
    for (let i = 0; again.open && i < 3; i++) { await wait(300); again = await findKeyed(env, key, sameOrder); }
    return again.row ? replay(env, url.origin, again.row) : stillOpen();
  }
  // the reward's points were spent by another order a moment ago: nothing is placed, the shopper sees the full price
  if (acct.redeemAt >= 0 && !first[1 + lines.length + acct.redeemAt].meta.changes) {
    await db.batch([db.prepare("DELETE FROM loyalty_ledger WHERE order_id = ?").bind(id), db.prepare("DELETE FROM order_items WHERE order_id = ?").bind(id), db.prepare("DELETE FROM orders WHERE id = ?").bind(id), ...unattempt(id)]);
    const t = rates.orderTotals(items, shipping, province);
    return json({ error: "Your points reward is not available on this order. Check the new total, then place your order.", reward_gone: true, repriced: { subtotal_cents: subtotal, deal_cents: deal, shipping_cents: shipping, tax_cents: t.tax, total_cents: t.total } }, 409);
  }
  // Many tries at the same moment all pass the check above before any is written: counted again now, with this order in,
  // so a burst from one visitor or one email gets no further than its limit. Nothing is held yet, so this one is simply removed.
  const after = await orderLimits(env, { ...lim, placed: 1 });
  if (!after.ok) {
    await db.batch([db.prepare("DELETE FROM loyalty_ledger WHERE order_id = ?").bind(id), db.prepare("DELETE FROM order_items WHERE order_id = ?").bind(id), db.prepare("DELETE FROM orders WHERE id = ? AND status = 'pending' AND release_op IS NULL").bind(id), ...unattempt(id)]);
    return json({ error: after.words, limited: after.why }, 429);
  }
  // Dijji's copy of the order, the moment it is kept (src/ledger.js, 2026-12-16): written before the shop can touch the order, and
  // the day's order count for the funnel. Never fails the order.
  const dijjiCopy = async () => { try { const row = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first(); if (row) await orderPlacedNote(env, row, lines.reduce((t, l) => t + l.qty, 0)); }
    catch (e) { console.error(JSON.stringify({ at: "checkout", order: id, problem: "Dijji copy not written", message: String(e && e.message || e) })); } };
  // A pay-at-the-counter pickup is a request: nothing is taken or held now. The shop takes the stock when it marks it ready.
  if (pay === "at_pickup" || deliv) {
    await dijjiCopy();
    await receipt(env, id, "at_pickup");
    // a pickup request: a normal push to the owner's phone (src/team.js), sent after the answer like the delivery alert below
    if (!deliv) { try { if (await newPickupAlert(env, { id, name, total_cents: total, units: lines.reduce((t, l) => t + l.qty, 0) }, url.origin)) {
      const go = flushAlerts(env).catch(e => console.error(JSON.stringify({ at: "alerts", order: id, message: String(e && e.message || e) }))); if (typeof env.waitUntil === "function") env.waitUntil(go); else await go; } }
      catch (e) { console.error(JSON.stringify({ at: "checkout", order: id, problem: "pickup alert not written", message: String(e && e.message || e) })); } }
    if (deliv) { try { await newRequestAlerts(env, { id, name, phone, address: JSON.stringify(address), total_cents: total, pay_choice: pay, items: lines.filter(l => !l.pickup).map(l => ({ name: l.product.name, qty: l.qty })) }, url.origin);
      // the alert goes out after the answer (a slow push service never holds up the customer's Place order)
      const go = flushAlerts(env).catch(e => console.error(JSON.stringify({ at: "alerts", order: id, message: String(e && e.message || e) }))); if (typeof env.waitUntil === "function") env.waitUntil(go); else await go; } catch (e) { console.error(JSON.stringify({ at: "checkout", order: id, problem: "alerts not written", message: String(e && e.message || e) })); } }   // says plainly: wait for our "ready" email before coming in (kept, not sent, while mail is off)
    return json({ ok: true, pay: { method: pay, status: "pay_at_pickup" }, order: { id, method, name, email, ...(await follow(env, id, phone)), service, province, subtotal_cents: subtotal, deal_cents: deal, reward_cents: loy.reward_cents, points: loy.earn, account: !!customer, shipping_cents: shipping, tax_cents: tax, total_cents: total,
      tax_label: rates.taxLabel(province), days: quote.days ?? null, eta, address: method === "ship" ? address : null, request: true, ...(counter ? { counter } : {}),
      items: lines.map(l => ({ sku: l.product.sku, name: l.product.name, qty: l.qty, unit_cents: cents(l.product.price), ...(l.pickup ? { pickup: true } : {}) })) } }, 201);
  }
  const took = await db.batch(lines.flatMap(l => [
    // the guard repeats the sale rule in the same statement: switched off, unpriced, or repriced since this order was worked out, it does not sell;
    // and the order must still be open (a payment page that closed meanwhile has already put everything back)
    db.prepare(`UPDATE products SET stock = stock - ?1, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = ?2 AND stock >= ?1 AND active = 1 AND price_cents > 0 AND price_cents = ?4 AND EXISTS (SELECT 1 FROM orders WHERE id = ?3 AND status = 'pending' AND release_op IS NULL)`).bind(l.qty, l.product.sku, id, cents(l.product.price)),
    db.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor) SELECT ?2, -?1, 'sale', ?3, 'store' WHERE changes() = 1").bind(l.qty, l.product.sku, id),
  ]));
  const failed = lines.filter((l, i) => !took[i * 2].meta.changes);
  if (failed.length) {
    const got = lines.filter((l, i) => took[i * 2].meta.changes);
    await db.batch([
      ...got.flatMap(l => [db.prepare("UPDATE products SET stock = stock + ? WHERE sku = ?").bind(l.qty, l.product.sku), db.prepare("INSERT INTO stock_moves (sku, delta, reason, ref, actor) VALUES (?, ?, 'released', ?, 'store')").bind(l.product.sku, l.qty, id)]),
      db.prepare("DELETE FROM loyalty_ledger WHERE order_id = ? AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = 'pending' AND release_op IS NULL)").bind(id, id),
      db.prepare("DELETE FROM order_items WHERE order_id = ? AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = 'pending' AND release_op IS NULL)").bind(id, id), db.prepare("DELETE FROM orders WHERE id = ? AND status = 'pending' AND release_op IS NULL").bind(id),
    ]);
    const now = await db.prepare("SELECT stock, price_cents, active FROM products WHERE sku = ?1").bind(failed[0].product.sku).first();
    if (now && now.stock >= failed[0].qty && (now.price_cents !== cents(failed[0].product.price) || now.active !== 1))   // not sold out: its price or its switch changed
      return json({ error: `${failed[0].product.name} changed while you were checking out. Refresh to see it now.`, sku: failed[0].product.sku, changed: true }, 409);
    return json({ error: `${failed[0].product.name} sold out while you were checking out.`, sku: failed[0].product.sku, stock: now?.stock ?? 0 }, 409);
  }
  let payInfo = { method: pay, status: "awaiting" };
  {
    try {
      const row = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first();
      payInfo = { ...payInfo, ...(await openCheckout(env, url.origin, row)) };
    } catch (e) {   // Stripe could not make the page: nothing was charged, so the stock goes straight back
      console.error(JSON.stringify({ at: "checkout", order: id, problem: "payment page not made", message: String(e && e.message || e) }));
      await releaseHeld(db, id, "failed");
      return json({ error: "The payment page did not open. Nothing was charged. Try again in a minute.", pay_down: true }, 503);
    }
  }   // a card receipt waits for the webhook
  await dijjiCopy();
  return json({ ok: true, pay: payInfo, order: { id, method, name, email, ...(await follow(env, id, phone)), service, province, subtotal_cents: subtotal, deal_cents: deal, reward_cents: loy.reward_cents, points: loy.earn, account: !!customer, shipping_cents: shipping, tax_cents: tax, total_cents: total,
    tax_label: rates.taxLabel(province), days: quote.days ?? null, eta, address: method === "ship" ? address : null,
    items: lines.map(l => ({ sku: l.product.sku, name: l.product.name, qty: l.qty, unit_cents: cents(l.product.price) })) } }, 201);
}
