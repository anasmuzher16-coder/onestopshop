// The owner app, phase 1 (src/shopapp.js, dashboard-council/PLAN.md): local delivery paid by e-transfer or cash, from the order to
// the doorstep, through the API. Needs the store on 4420 (or BASE) with the stand-in map service and SAMPLES_TEST_ONLY=1, as
// tools/ci-suites.mjs runs it. Changes local data. node store/tools/test-shop-app.mjs
import { samplesOn } from "./fixtures/samples-on.mjs";
import { readFileSync } from "node:fs";
const B = process.env.BASE || "http://127.0.0.1:4420", KEY = process.env.ADMIN_KEY || readFileSync(new URL("../.dev.vars", import.meta.url), "utf8").match(/ADMIN_KEY=(.+)/)[1].trim();
let n = 0, f = 0; const ok = (c, msg, extra = "") => { n++; if (!c) { f++; console.log("FAIL", msg, extra); } };
const op = () => crypto.randomUUID();
let ipN = 10;
async function req(path, { method = "GET", body, cookie, headers = {} } = {}) {
  const h = { ...headers }; if (cookie) h.Cookie = cookie; if (body !== undefined) { h["Content-Type"] = "application/json"; h["X-OSS-Admin"] = "1"; }
  const r = await fetch(B + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
  const t = await r.text(); let data = null; try { data = JSON.parse(t); } catch {}
  return { r, status: r.status, data, t };
}
const A = (path, o = {}) => req("/api/admin" + path, o);
const login = async body => { const r = await A("/login", { method: "POST", body }); return { r, cookie: (r.r.headers.get("set-cookie") || "").split(/,(?=\s*oss_)/).map(c => c.split(";")[0].trim()).filter(c => c.startsWith("oss_admin=")).join("; "), raw: r.r.headers.get("set-cookie") || "" }; };

await samplesOn(B, ["OSS-8004", "OSS-3003"]);
const owner = await login({ passcode: KEY, keep: true });
ok(owner.r.status === 200 && owner.r.data.long === true, "owner signs in kept for 30 days", JSON.stringify(owner.r.data));
ok(/oss_admin=[a-f0-9]{64}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=2592000/.test(owner.raw), "the kept sign-in cookie lasts 30 days and stays SameSite=Strict", owner.raw.slice(0, 160));
const O = owner.cookie;
ok((await A("/me", { cookie: O })).data.long === true, "/me says the phone is kept");
await A("/products/OSS-8004/count", { method: "POST", cookie: O, body: { counted: 30, seen: (await A("/products", { cookie: O })).data.products.find(p => p.sku === "OSS-8004").stock } });

// settings: defaults, validation, then delivery orders on
{ const s = await A("/app/settings", { cookie: O });
  ok(s.status === 200 && s.data.settings.delivery_requests === "0" && s.data.settings.cap_bowls === "3" && s.data.settings.min_order_cents === "2500" && s.data.settings.delivery_days === "1,2,3,4,5,6", "settings start on the plan's defaults, delivery orders off", JSON.stringify(s.data && s.data.settings));
  const meta0 = (await req("/")).t; ok(/<meta name="oss-deliver" content="off">/.test(meta0), "the store says delivery orders are off");
  const off = await req("/api/orders", { method: "POST", body: { method: "ship", service: "local", pay: "cash", lines: [{ sku: "OSS-8004", qty: 1 }], name: "Off Test", email: "off@example.com", phone: "519-555-0100", postal: "N9A 1A1", address: { line1: "7 LZ12500W13500 St", city: "Windsor" } }, headers: { "CF-Connecting-IP": "10.77.0.1" } });
  ok(off.status === 400 && /not open yet/.test(off.data.error), "a cash delivery order is refused while delivery orders are off", off.t.slice(0, 160));
  const bad = await A("/app/settings", { method: "PUT", cookie: O, body: { etransfer_email: "not an email", delivery_days: "1,1" } });
  ok(bad.status === 400 && bad.data.fields.includes("etransfer_email") && bad.data.fields.includes("delivery_days"), "bad settings are refused by name");
  const put = await A("/app/settings", { method: "PUT", cookie: O, body: { delivery_requests: "1", etransfer_email: "pay@shop.test", owner_phone: "519-555-0199" } });
  ok(put.status === 200 && put.data.settings.delivery_requests === "1", "the owner turns delivery orders on");
  await new Promise(r => setTimeout(r, 31000));   // the page's switch is cached for 30 s per Worker
  ok(/<meta name="oss-deliver" content="etransfer,cash;19">/.test((await req("/")).t), "the store now offers e-transfer and cash for local delivery"); }

// staff
const pinOf = "482915";
{ const add = await A("/staff", { method: "POST", cookie: O, body: { name: "Sam", pin: pinOf } }); ok(add.status === 201 || add.status === 409, "owner adds Sam", add.t.slice(0, 100)); }
const staff = await login({ name: "Sam", pin: pinOf, keep: true }), S = staff.cookie;
ok(staff.r.status === 200 && staff.r.data.long === false && /Max-Age=43200/.test(staff.raw), "staff are never kept signed in for 30 days", JSON.stringify(staff.r.data));
// production signs PINs with PIN_PEPPER; ci-suites runs this suite with one (roadmap 1.18), so the PIN Sam just signed in with must
// have been hashed with that pepper, and must not check out with the passcode fallback a store without the pepper would use
if (process.env.PIN_PEPPER && process.env.PERSIST) {
  const { execFileSync } = await import("node:child_process"), { join } = await import("node:path"), { fileURLToPath } = await import("node:url"), { checkPin } = await import("../src/staff.js");
  // Node has no crypto.subtle.timingSafeEqual (a Workers extension): a stand-in here, in the test only
  if (!crypto.subtle.timingSafeEqual) { const { timingSafeEqual } = await import("node:crypto"); crypto.subtle.timingSafeEqual = (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b)); }
  const WIN = process.platform === "win32", STORE = fileURLToPath(new URL("..", import.meta.url));
  const WRANGLER = process.env.WRANGLER_JS || join(execFileSync(WIN ? "npm.cmd" : "npm", ["root", "-g"], { encoding: "utf8", shell: WIN }).trim(), "wrangler", "bin", "wrangler.js");
  const h = JSON.parse(execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", "--local", "--persist-to", process.env.PERSIST, "--json", "--command", "SELECT pin_hash FROM staff WHERE name = 'Sam' AND active = 1"], { cwd: STORE, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].results[0].pin_hash;
  ok(await checkPin({ PIN_PEPPER: process.env.PIN_PEPPER }, pinOf, h) && !(await checkPin({ ADMIN_KEY: KEY }, pinOf, h)), "Sam's PIN is hashed with PIN_PEPPER, as on the live site");
}

// placing a delivery order: the fee is checked first, then the order is a request
async function place(pay, ip, extra = {}) {
  const body = { method: "ship", service: "local", pay, lines: [{ sku: "OSS-8004", qty: 1 }], name: "Ahmed Khalil", email: `ahmed-${ip}@example.com`, phone: "519-555-0144", postal: "N9A 1A1", address: { line1: "7 LZ12500W13500 St", city: "Windsor" }, ...extra };
  const h = { "CF-Connecting-IP": "10.77.1." + ip };
  let r = await req("/api/orders", { method: "POST", body, headers: h });
  if (r.status === 409 && r.data.fee_cents !== undefined) r = await req("/api/orders", { method: "POST", body: { ...body, delivery_fee_cents: r.data.fee_cents }, headers: h });
  return r;
}
const first = await place("etransfer", ++ipN);
ok(first.status === 201 && first.data.pay.method === "etransfer" && first.data.order.request === true, "an e-transfer delivery order is placed as a request", first.t.slice(0, 200));
const id = first.data.order.id;
{ const st = await req(`/api/order-status?id=${id}&k=${new URL(B + first.data.order.status_url).searchParams.get("k")}`);
  ok(st.data.order.status === "requested" && st.data.order.pay_choice === "etransfer" && !st.data.order.held_until, "the customer's status page says requested, no pickup hold", JSON.stringify(st.data.order).slice(0, 200)); }
{ const small = await req("/api/orders", { method: "POST", body: { method: "ship", service: "local", pay: "cash", lines: [{ sku: "OSS-8004", qty: 1 }], name: "Lo Min", email: "lo@example.com", phone: "519-555-0100", postal: "N9A 1A1", address: { line1: "7 LZ12500W13500 St", city: "Windsor" }, delivery_fee_cents: 1500 }, headers: { "CF-Connecting-IP": "10.77.2.1" } });
  await A("/app/settings", { method: "PUT", cookie: O, body: { min_order_cents: "10000" } });
  const under = await place("cash", ++ipN); ok(under.status === 409 && under.data.min_cents === 10000, "an order under the minimum is refused, with the minimum", under.t.slice(0, 160));
  await A("/app/settings", { method: "PUT", cookie: O, body: { min_order_cents: "2500" } }); ok(small.status !== 500, "a small order never errors"); }
const a11 = b => /^Sent for delivery /.test(b) && /\d+ items? \(/.test(b) && /, to [^,]+, /.test(b) && /Sent by the owner\./.test(b);
const stockOf = async sku => (await A("/products", { cookie: O })).data.products.find(p => p.sku === sku).stock;
const s0 = await stockOf("OSS-8004");
ok((await A("/app/settings", { cookie: O })).data.outbox.some(a => a.order_id === id && a.audience === "owner" && /^New delivery order: .*Find the items, then tap Got it, set aside\./.test(a.body) && a.status !== "sent"), "the new-order text to the owner is in the outbox, not sent");
// roadmap 1.3: without alert keys nothing is filed as a dry run; rows wait for a Worker that has the keys, or for the shop phone
{ await new Promise(r => setTimeout(r, 800)); const set = await A("/app/settings", { cookie: O }), mine = set.data.outbox.filter(a => a.order_id === id);
  ok(!set.data.outbox.some(a => a.status === "dry_run"), "no outbox row is ever a dry run", JSON.stringify(set.data.outbox.map(a => [a.kind, a.status])));
  ok(mine.some(a => a.audience === "owner" && a.kind === "new_order" && a.status === "waiting"), "the owner alert waits for the push keys (no Pushover here)", JSON.stringify(mine.map(a => [a.audience, a.kind, a.status, a.detail])));
  ok(mine.some(a => a.audience === "shop" && a.status === "sent" && /shop.s screen/.test(a.detail || "")), "the shop-screen row is closed as shown in the app", JSON.stringify(mine.map(a => [a.audience, a.status, a.detail])));
  ok(!mine.some(a => a.channel === "email"), "no duplicate email row: the shop inbox has the order email already");
  ok(set.data.push_live === false && set.data.sms_live === false, "settings say push and SMS are not set up here");
  ok(/^Comes \w+day, \w+ \d{1,2}, 4 to 8 pm, once we text to confirm$/.test(first.data.order.eta || ""), "the order says the one delivery promise, never minutes", first.data.order.eta);
  ok(/<meta name="oss-run" content="1,2,3,4,5,6\|4 to 8 pm">/.test((await req("/")).t), "the pages carry the delivery days and window for the promise");
  // "Text them": the customer text waits for a person, with an sms: link that fills in the words (asserted, never opened)
  const h = await A("/app/home", { cookie: O }), t = (h.data.texts || []).find(x => x.order_id === id && x.kind === "order_placed");
  ok(t && t.sms === "sms:+15195550144?&body=" + encodeURIComponent(t.body), "the owner sees a Text them link to the customer with the words filled in", JSON.stringify(h.data.texts));
  ok(t && t.body.endsWith("Reply STOP to opt out.") && /order \w+ is in/.test(t.body), "the customer text carries the CASL opt-out line", t && t.body);
  ok(((await A("/app/home", { cookie: S })).data.texts || []).length === 0, "the shop device without send rights sees no texts to send");
  ok((await A(`/app/alerts/${t.id}/texted`, { method: "POST", cookie: S, body: { op: op() } })).status === 403, "staff without send rights cannot tick a text");
  const tx = await A(`/app/alerts/${t.id}/texted`, { method: "POST", cookie: O, body: { op: op() } }); ok(tx.status === 200, "the owner ticks it as texted", tx.t.slice(0, 120));
  ok((await A(`/app/alerts/${t.id}/texted`, { method: "POST", cookie: O, body: { op: op() } })).status === 409, "a second tick says already done");
  ok(!((await A("/app/home", { cookie: O })).data.texts || []).some(x => x.id === t.id), "a texted one leaves the list");
  ok((await A("/app/settings", { cookie: O })).data.outbox.some(a => a.id === t.id && a.status === "sent" && /^texted by hand by /.test(a.detail || "")), "the outbox says who texted it by hand");
  const ut = await A(`/app/alerts/${t.id}/untexted`, { method: "POST", cookie: O, body: { op: op() } }); ok(ut.status === 200 && ((await A("/app/home", { cookie: O })).data.texts || []).some(x => x.id === t.id), "Undo puts it back on the list", ut.t.slice(0, 120));
  await A(`/app/alerts/${t.id}/texted`, { method: "POST", cookie: O, body: { op: op() } }); }

// the shop looks; staff cannot send, cancel or mark paid
{ const h = await A("/app/home", { cookie: S }); const o = h.data.orders.find(x => x.id === id);
  ok(o && h.data.me.can_confirm === false && h.data.money.length === 0, "the shop device sees the order to look for and no money card");
  ok((await A(`/app/orders/${id}/send`, { method: "POST", cookie: S, body: { op: op() } })).status === 403, "staff cannot send an order");
  ok((await A(`/orders/${id}/cancel`, { method: "POST", cookie: S, body: { reason: "other", note: "x", op: op() } })).status === 403, "staff cannot cancel a delivery order");
  ok((await A(`/orders/${id}/status`, { method: "POST", cookie: S, body: { status: "ready" } })).status === 403, "staff cannot confirm it through the old screen either");
  ok((await A(`/orders/${id}/status`, { method: "POST", cookie: O, body: { status: "ready" } })).status === 409, "the old Mark ready refuses a delivery request, even for the owner (it is sent from the app)");
  ok((await A(`/orders/${id}/paid`, { method: "POST", cookie: O, body: {} })).status === 409, "the old counter Paid refuses a delivery request");
  const bc = await A("/orders/bulk-cancel", { method: "POST", cookie: S, body: { ids: [id], confirm: 1, op: op() } });
  ok(bc.status === 200 && bc.data.cancelled.length === 0, "staff bulk-cancel leaves a delivery order alone", bc.t.slice(0, 160));
  const look = await A(`/app/orders/${id}/line`, { method: "POST", cookie: S, body: { sku: "OSS-8004", found: true, op: op() } });
  ok(look.status === 200 && look.data.set_aside === true, "Sam finds it and sets it aside", look.t.slice(0, 160));
  ok(await stockOf("OSS-8004") === s0 - 1, "set aside holds the stock"); }

// the owner sends it: one yes counts once
let sendOp = op();
{ const h = await A("/app/home", { cookie: O }), o = h.data.orders.find(x => x.id === id);
  ok(o && o.set_aside && o.set_aside_by === "Sam", "the owner's card says Sam set it aside");
  const s = await A(`/app/orders/${id}/send`, { method: "POST", cookie: O, body: { op: sendOp } });
  ok(s.status === 200 && /^\d{4}-\d\d-\d\d$/.test(s.data.deliver_on) && /pay@shop\.test/.test(s.data.text) && s.data.undo_s === 10, "Send it sets the run day and words the e-transfer text", s.t.slice(0, 240));
  ok(await stockOf("OSS-8004") === s0 - 1, "send takes nothing more after set aside: stock moved once");
  const again = await A(`/app/orders/${id}/send`, { method: "POST", cookie: O, body: { op: op() } });
  ok(again.status === 409 && again.data.already && /sent this at/.test(again.data.error), "a second phone sees it already sent", again.t.slice(0, 160));
  const un = await A(`/app/orders/${id}/unsend`, { method: "POST", cookie: O, body: { op: sendOp } });
  ok(un.status === 200, "Undo inside 10 s takes the send back", un.t.slice(0, 120));
  { const ob = (await A("/app/settings", { cookie: O })).data.outbox.filter(a => a.order_id === id && a.kind === "out_for_delivery");
    ok(ob.length === 1 && ob[0].status === "undone", "Undo takes the team's Sent for delivery push back too", JSON.stringify(ob.map(a => a.status))); }
  ok((await A("/app/home", { cookie: O })).data.orders.some(x => x.id === id && x.set_aside), "the order is back on the card, still set aside");
  sendOp = op(); const s2 = await A(`/app/orders/${id}/send`, { method: "POST", cookie: O, body: { op: sendOp } }); ok(s2.status === 200, "sent again");
  { const ob = (await A("/app/settings", { cookie: O })).data.outbox.filter(a => a.order_id === id && a.kind === "out_for_delivery" && a.status !== "undone");
    ok(ob.length === 1 && a11(ob[0].body), "the team's Sent for delivery push names the items, the street and who sent it", ob[0] && ob[0].body); }
  ok(await stockOf("OSS-8004") === s0 - 1, "undo and resend still moved stock once");
  // after the 10 s Undo, the confirm text is a Text them card for the shop phone (no SMS service takes a tobacco shop)
  ok(!((await A("/app/home", { cookie: O })).data.texts || []).some(x => x.order_id === id && x.kind === "order_confirmed"), "inside the Undo window the confirm text is not on the list yet");
  await new Promise(r => setTimeout(r, 11000));
  const ct = ((await A("/app/home", { cookie: O })).data.texts || []).find(x => x.order_id === id && x.kind === "order_confirmed");
  ok(ct && ct.sms.startsWith("sms:+15195550144?&body=") && decodeURIComponent(ct.sms.split("&body=")[1]) === ct.body && /pay@shop\.test/.test(ct.body) && ct.body.endsWith("Reply STOP to opt out."), "after Undo runs out the confirm text is ready to send from the shop phone, opt-out included", JSON.stringify(ct)); }
const order = async oid => (await A(`/orders/${oid}`, { cookie: O })).data.order;
const day = (await order(id)).deliver_on;
// money: staff cannot tick it; a short e-transfer, then the rest
{ ok((await A(`/app/orders/${id}/money`, { method: "POST", cookie: S, body: { op: op() } })).status === 403, "staff cannot tick money in");
  const h = await A("/app/home", { cookie: O }), m = h.data.money.find(x => x.id === id); ok(m && m.owed_cents > 0, "the money check lists the e-transfer");
  ok((await A(`/app/orders/${id}/money`, { method: "POST", cookie: O, body: { op: op(), amount_cents: null } })).status === 400, "an amount that is not a number is refused, never read as all of it");
  const pop = op(), part = await A(`/app/orders/${id}/money`, { method: "POST", cookie: O, body: { op: pop, amount_cents: 1000 } });
  const again = await A(`/app/orders/${id}/money`, { method: "POST", cookie: O, body: { op: pop, amount_cents: 1000 } }); ok(again.data && again.data.replayed && (await order(id)).paid_cents === 1000, "the same money tap sent twice counts once");
  ok((await A(`/app/orders/${id}/unsend`, { method: "POST", cookie: O, body: { op: sendOp } })).status === 409, "Undo of a send is refused once money is in");
  ok(part.status === 200 && part.data.short_cents === m.owed_cents - 1000, "a short e-transfer is recorded as partial");
  const o1 = await order(id); ok(o1.paid_cents === 1000 && o1.pay_status === "pay_at_pickup", "partial money keeps the order unpaid", JSON.stringify({ p: o1.paid_cents, s: o1.pay_status }));
  const sweep = await fetch(B + "/__scheduled?cron=" + encodeURIComponent("*/10 * * * *")); await sweep.text(); await new Promise(r => setTimeout(r, 1500));
  ok((await order(id)).status === "ready", "the sweep never cancels a delivery order with money in");
  const rest = await A(`/app/orders/${id}/money`, { method: "POST", cookie: O, body: { op: op() } });
  ok(rest.status === 200 && (await order(id)).pay_status === "paid", "the rest comes in: paid"); }
// the run, on its day: the driver (staff) hands it over
{ const NOWH = { "X-OSS-Test-Now": day + "T17:00:00Z" };
  const before = await A("/app/home", { cookie: S }); ok(!before.data.run.some(x => x.id === id), "not on today's run before its day");
  const h = await A("/app/home", { cookie: S, headers: NOWH }), stop = h.data.run.find(x => x.id === id);
  ok(stop && stop.collect_cents === 0, "on its day it is on the run, nothing to collect");
  const wrong = await A(`/app/orders/${id}/handover`, { method: "POST", cookie: S, body: { op: op(), got_cents: 500 } }); ok(wrong.status === 409, "cash is never taken on a paid order");
  const hop = op(), hand = await A(`/app/orders/${id}/handover`, { method: "POST", cookie: S, body: { op: hop, got_cents: 0 } });
  ok(hand.status === 200 && (await order(id)).status === "collected" && (await order(id)).id_checked_by, "handed over, with the staff-side ID tick");
  { const ob = (await A("/app/settings", { cookie: O })).data.outbox.filter(a => a.order_id === id && a.kind === "handed_over");
    ok(ob.length === 1 && /^Delivered: order /.test(ob[0].body) && /by Sam/.test(ob[0].body) && ob[0].status === "waiting", "the team's Delivered push waits out the 2-minute undo", ob[0] && JSON.stringify([ob[0].status, ob[0].body])); }
  const twice = await A(`/app/orders/${id}/handover`, { method: "POST", cookie: O, body: { op: op(), got_cents: 0 } }); ok(twice.status === 409 && /handed this over/.test(twice.data.error), "a second phone sees it already handed over");
  const st = await req(`/api/order-status?id=${id}&k=${new URL(B + first.data.order.status_url).searchParams.get("k")}`); ok(st.data.order.status === "delivered" && !/ID/.test(JSON.stringify(st.data.order)), "the customer's page says delivered, no ID wording"); }

// cash at the door: collect exactly, then delivered
{ const c = await place("cash", ++ipN), cid = c.data.order.id; ok(c.status === 201 && c.data.pay.method === "cash", "a cash order is placed");
  ok((await A(`/app/orders/${cid}/send`, { method: "POST", cookie: O, body: { op: op() } })).status === 200, "sent straight away (his yes writes the count if needed)");
  const d = (await order(cid)).deliver_on, NOWH = { "X-OSS-Test-Now": d + "T17:00:00Z" };
  const stop = (await A("/app/home", { cookie: O, headers: NOWH })).data.run.find(x => x.id === cid); ok(stop && stop.collect_cents === c.data.order.total_cents, "the run says how much cash to collect");
  ok((await A(`/app/orders/${cid}/handover`, { method: "POST", cookie: S, body: { op: op(), got_cents: 100 } })).status === 409, "the wrong cash is refused");
  const cant = await A(`/app/orders/${cid}/cant`, { method: "POST", cookie: S, body: { op: op(), why: "no_answer" }, headers: NOWH }); ok(cant.status === 200 && cant.data.deliver_on > d, "No answer keeps it for the next run");
  const got = await A(`/app/orders/${cid}/handover`, { method: "POST", cookie: S, body: { op: op(), got_cents: stop.collect_cents } });
  const o = await order(cid); ok(got.status === 200 && o.status === "collected" && o.paid_by === "cash" && o.paid_cents === o.total_cents, "cash collected: paid by cash, delivered"); }

// a paid e-transfer order cancelled: refund owed is recorded, and ticked when sent back
{ const c = await place("etransfer", ++ipN), cid = c.data.order.id;
  await A(`/app/orders/${cid}/send`, { method: "POST", cookie: O, body: { op: op() } }); await A(`/app/orders/${cid}/money`, { method: "POST", cookie: O, body: { op: op() } });
  const can = await A(`/orders/${cid}/cancel`, { method: "POST", cookie: O, body: { reason: "customer", op: op() } });
  ok(can.status === 200 && can.data.refund_owed === true && can.data.refund_owed_cents === c.data.order.total_cents, "cancelling a paid e-transfer order records the refund owed", can.t.slice(0, 200));
  const h = await A("/app/home", { cookie: O }); ok(h.data.refunds.some(x => x.id === cid && x.refund_owed_cents === c.data.order.total_cents), "the money card lists the refund owed");
  ok((await A(`/app/orders/${cid}/refund-sent`, { method: "POST", cookie: O, body: { op: op() } })).status === 200 && !(await A("/app/home", { cookie: O })).data.refunds.some(x => x.id === cid), "ticked as sent back, it leaves the card");
  ok((await A("/app/settings", { cookie: O })).data.outbox.some(a => a.order_id === cid && /cancel order/.test(a.body) && /back by e-transfer/.test(a.body)), "the customer's cancel text says the money comes back");
  const cp = (await A("/app/settings", { cookie: O })).data.outbox.filter(a => a.order_id === cid && a.audience === "owner" && a.kind === "cancelled_order");
  ok(cp.length === 1 && new RegExp(`^Order ${cid} cancelled\\. If its items were set aside, put them back on the shelf\\.`).test(cp[0].body), "the owner's phone gets one push: a sent order took stock, so it says to put the items back (owner 2026-12-17)", JSON.stringify(cp)); }

// something missing: send the rest, the total is redone
{ await A("/products/OSS-3003/count", { method: "POST", cookie: O, body: { counted: 10, seen: await stockOf("OSS-3003") } });
  const c = await place("cash", ++ipN, { lines: [{ sku: "OSS-8004", qty: 1 }, { sku: "OSS-3003", qty: 1 }] }), cid = c.data.order.id;
  ok(c.status === 201, "a two-item order is placed", c.t.slice(0, 160));
  await A(`/app/orders/${cid}/line`, { method: "POST", cookie: S, body: { sku: "OSS-3003", found: false, op: op() } });
  const h = (await A("/app/home", { cookie: O })).data.orders.find(x => x.id === cid); ok(h && h.any_missing && h.lines.find(l => l.sku === "OSS-3003").missing, "Not here shows on the owner's card");
  const s = await A(`/app/orders/${cid}/send`, { method: "POST", cookie: O, body: { op: op(), drop: ["OSS-3003"] } });
  const o = await order(cid); ok(s.status === 200 && /was not on the shelf/.test(s.data.text) && o.total_cents < c.data.order.total_cents, "Send the rest drops the missing line and redoes the total", s.t.slice(0, 200)); }

// the online cap: bowls show and sell at most 3, the true count stays
{ const cat = await (await fetch(B + "/api/catalog")).json(), bowl = (cat.PRODUCTS || cat.products || []).find(p => p.sku === "OSS-3003");
  ok(bowl && bowl.stock === 3 && await stockOf("OSS-3003") >= 9, "a bowl with 9+ on the count shows 3 online", JSON.stringify(bowl && bowl.stock));
  const four = await req("/api/orders", { method: "POST", body: { method: "pickup", pay: "at_pickup", lines: [{ sku: "OSS-3003", qty: 4 }], name: "Cap Test", email: "cap@example.com", phone: "519-555-0100" }, headers: { "CF-Connecting-IP": "10.77.3.1" } });
  ok(four.status === 409 && four.data.stock === 3, "checkout sells at most 3 bowls", four.t.slice(0, 160));
  // a pickup request rings the owner's phone as a normal push (src/team.js new_pickup): who, how many items, the total, its link
  const two = await req("/api/orders", { method: "POST", body: { method: "pickup", pay: "at_pickup", lines: [{ sku: "OSS-3003", qty: 2 }], name: "Pick Up Test", email: "pick@example.com", phone: "519-555-0101" }, headers: { "CF-Connecting-IP": "10.77.3.2" } });
  const pid = two.data && two.data.order && two.data.order.id, outbox = (await A("/app/settings", { cookie: O })).data.outbox, push = outbox.find(a => a.order_id === pid && a.audience === "owner" && a.kind === "new_pickup");
  ok(two.status === 201 && push && /^New pickup order: 2 items, \$\d+\.\d\d\. Set it aside and mark it ready\. https?:\/\/\S+\/admin\/o\/[A-Z0-9]+$/.test(push.body) && push.status !== "sent", "a pickup request writes the owner's pickup push (not sent: no Pushover here)", JSON.stringify([two.status, push, outbox.map(a => [a.kind, a.order_id])]).slice(0, 400)); }

// "Send a test push" (App settings): the owner only; with no Pushover keys here it says so and sends nothing
{ const st = await A("/app/settings/test-push", { method: "POST", cookie: S, body: { op: op() } });
  ok(st.status === 403, "plain staff cannot send a test push", st.t.slice(0, 160));
  const ow = await A("/app/settings/test-push", { method: "POST", cookie: O, body: { op: op() } });
  ok(ow.status === 409 && ow.data.error === "Pushover keys not set.", "the owner's test push without keys answers 'Pushover keys not set.'", ow.t.slice(0, 160));
  const nomark = await req("/api/admin/app/settings/test-push", { method: "POST", cookie: O });
  ok(nomark.status >= 400 && nomark.status !== 409, "without the request marker and JSON it is refused before it runs", String(nomark.status)); }

// Sold one, and Gone
{ const t = await A("/app/tiles", { cookie: S }); ok(t.status === 200 && Array.isArray(t.data.tiles) && t.data.tiles.length > 0 && t.data.tiles.length <= 6, "Sold one opens on up to 6 tiles");
  const was = await stockOf("OSS-8004"), o1 = op();
  const a = await A("/app/sold", { method: "POST", cookie: S, body: { sku: "OSS-8004", op: o1 } }), a2 = await A("/app/sold", { method: "POST", cookie: S, body: { sku: "OSS-8004", op: o1 } });
  ok(a.status === 200 && a.data.stock === was - 1 && a2.data.replayed && await stockOf("OSS-8004") === was - 1, "a floor sale takes one, a repeated tap counts once");
  const o2 = op(); await A("/app/sold", { method: "POST", cookie: S, body: { sku: "OSS-8004", op: o2 } });
  const u = await A("/app/sold/undo", { method: "POST", cookie: S, body: { ops: [o1, o2] } }); ok(u.data.undone === 2 && await stockOf("OSS-8004") === was, "Undo puts both back");
  ok((await A("/app/sold/undo", { method: "POST", cookie: S, body: { ops: [o1, o2] } })).data.undone === 0, "a second Undo changes nothing");
  const g = await A("/app/gone", { method: "POST", cookie: S, body: { sku: "OSS-3003", op: op() } });
  const hist = (await A("/products/OSS-3003/history", { cookie: O })).data;
  ok(g.status === 200 && g.data.stock === 0 && hist.moves[0].ref === "gone" && hist.changes.some(c => /"gone":true/.test(c.after || "")), "Gone / can't find it sets the count to 0 and logs it", g.t.slice(0, 160)); }

// roadmap 1.18: the four answers only the old sign-up page set, now saved from App settings, with the server's own checks
{ const put = body => A("/app/settings", { method: "PUT", cookie: O, body }), get = async () => (await A("/app/settings", { cookie: O })).data;
  // who drives deliveries: "me" or an active staff member's id per delivery day (names are looked up when shown)
  const SAM = (await get()).staff.find(p => p.name === "Sam").id;
  const dr = await put({ delivery_drivers: JSON.stringify({ 1: "me", 6: SAM }) });
  ok(dr.status === 200 && JSON.parse(dr.data.settings.delivery_drivers)[6] === SAM && JSON.parse(dr.data.settings.delivery_drivers)[1] === "me", "the owner saves who drives deliveries", dr.t.slice(0, 160));
  for (const bad of [JSON.stringify({ 9: SAM }), JSON.stringify({ 1: "Sam2" }), JSON.stringify({ 1: "Sam" }), JSON.stringify({ 1: -SAM }), JSON.stringify(["me"]), "me"]) { const r = await put({ delivery_drivers: bad });
    ok(r.status === 400 && r.data.fields.includes("delivery_drivers"), `who drives is refused when it is not a day and a staff id: ${bad}`, r.t.slice(0, 160)); }
  ok(JSON.parse((await get()).settings.delivery_drivers)[6] === SAM, "a refused save leaves who drives as it was");
  // anyone on the team drives with their own sign-in (no driver list): an id not on the team is refused, Me in any case is stored plainly
  const nob = await put({ delivery_drivers: JSON.stringify({ 1: 999999 }) }); ok(nob.status === 400 && nob.data.fields.includes("delivery_drivers") && /people on the team/.test(nob.data.error), "who drives must be someone on the team", nob.t.slice(0, 160));
  const cs = await put({ delivery_drivers: JSON.stringify({ 1: "ME", 2: String(SAM) }) }); ok(cs.status === 200 && cs.data.settings.delivery_drivers === JSON.stringify({ 1: "me", 2: SAM }), "Me in any case is the owner, and an id is stored as a number", cs.t.slice(0, 160));
  { const ts = await put({ toString: "x" }); ok(ts.status === 400 && ts.data.error === "Nothing to save.", "a key that is not a setting (even an object's own built-in name) saves nothing"); }
  ok((await put({ delivery_drivers: "" })).data.settings.delivery_drivers === "", "who drives can be cleared to not set");
  // e-transfer Autodeposit is on: yes, no, or not sure
  const ad = await put({ etransfer_autodeposit: "yes" }); ok(ad.status === 200 && ad.data.settings.etransfer_autodeposit === "yes", "the owner saves that Autodeposit is on", ad.t.slice(0, 160));
  const adBad = await put({ etransfer_autodeposit: "maybe" }); ok(adBad.status === 400 && adBad.data.fields.includes("etransfer_autodeposit"), "Autodeposit takes only yes, no or not sure");
  ok((await put({ etransfer_autodeposit: "no" })).data.settings.etransfer_autodeposit === "no", "Autodeposit can be set back to not yet");
  // who puts door cash in the till
  const tc = await put({ till_cash: "driver_till" }); ok(tc.status === 200 && tc.data.settings.till_cash === "driver_till", "the owner saves who puts door cash in the till", tc.t.slice(0, 160));
  const tcBad = await put({ till_cash: "the safe" }); ok(tcBad.status === 400 && tcBad.data.fields.includes("till_cash"), "door cash takes only the driver, the owner or not sure");
  ok((await put({ till_cash: "ring_in" })).data.settings.till_cash === "ring_in", "door cash can be changed to the owner rings it in");
  // who else can send orders: someone on the team, who then can send orders; never a name that is not on the team
  const lee = await A("/staff", { method: "POST", cookie: O, body: { name: "Lee", pin: "593017" } }), leeId = lee.data && lee.data.id;
  ok(lee.status === 201, "the owner adds Lee", lee.t.slice(0, 100));
  const leeIn = await login({ name: "Lee", pin: "593017" });
  ok(leeIn.r.status === 200 && (await A("/me", { cookie: leeIn.cookie })).data.can_confirm === false, "Lee starts without send rights");
  const nobody = await put({ orders_backup: "Nobody" });
  ok(nobody.status === 400 && nobody.data.fields.includes("orders_backup") && /people on the team/.test(nobody.data.error), "who else can send orders must be on the team", nobody.t.slice(0, 160));
  const bk = await put({ orders_backup: "lee" });
  ok(bk.status === 200 && bk.data.settings.orders_backup === "Lee", "the owner picks Lee as who else can send orders, spelled as the team list has it", bk.t.slice(0, 160));
  const set1 = await get(); ok(set1.staff.find(p => p.name === "Lee").can_confirm === 1, "picking Lee gives Lee send rights");
  ok((await A("/me", { cookie: leeIn.cookie })).status === 401, "Lee's old sign-in ends, so the new rights apply from the next one");
  const leeAgain = await login({ name: "Lee", pin: "593017" }); ok((await A("/me", { cookie: leeAgain.cookie })).data.can_confirm === true, "Lee signs in again able to send orders");
  ok((await put({ orders_backup: "Lee" })).status === 200 && (await A("/me", { cookie: leeAgain.cookie })).status === 200, "saving the same pick again changes nothing and keeps Lee signed in");
  ok((await put({ orders_backup: "none" })).data.settings.orders_backup === "none", "the owner can say only he sends orders");
  ok((await get()).staff.find(p => p.name === "Lee").can_confirm === 0 && (await A("/me", { cookie: leeAgain.cookie })).status === 401, "Only me takes Lee's send rights away, and ends Lee's sign-in");
  // the other way: Lee picked again, then "Can send orders" turned off on the People list clears the pick
  ok((await put({ orders_backup: "Lee" })).status === 200 && (await get()).staff.find(p => p.name === "Lee").can_confirm === 1, "Lee picked again can send orders");
  const empty = await A(`/app/staff/${leeId}`, { method: "PUT", cookie: O, body: {} }); ok(empty.status === 400, "the People list refuses a change that says nothing", empty.t.slice(0, 120));
  const lee3 = await login({ name: "Lee", pin: "593017" }), same = await A(`/app/staff/${leeId}`, { method: "PUT", cookie: O, body: { can_confirm: true } });
  ok(same.status === 200 && same.data.changed === false && (await A("/me", { cookie: lee3.cookie })).status === 200, "a change to what is already so writes nothing and keeps Lee signed in");
  const off = await A(`/app/staff/${leeId}`, { method: "PUT", cookie: O, body: { can_confirm: false } }), after = await get();
  ok(off.status === 200 && after.staff.find(p => p.name === "Lee").can_confirm === 0 && after.settings.orders_backup === "", "turning Lee's sending off clears who else can send orders", JSON.stringify([off.status, after.settings.orders_backup]));
  ok((await put({ orders_backup: "" })).data.settings.orders_backup === "", "who else can send orders can go back to not sure");
  await A(`/staff/${leeId}`, { method: "DELETE", cookie: O, body: {} }); }

// deep link from a text, and sign-out of kept phones
{ const r = await fetch(B + "/admin/o/" + id, { redirect: "manual" }); ok(r.status === 302 && r.headers.get("location").endsWith("/admin?o=" + id), "a text's link opens the app on that order");
  const f = await A("/app/home?focus=" + id, { cookie: O }); ok(f.data.focus && f.data.focus.id === id && f.data.focus.delivered_by === "Sam", "a finished order opened from a link says who did it");
  ok((await A("/app/sessions/revoke-all", { method: "POST", cookie: S, body: { op: op() } })).status === 403, "staff cannot sign out the owner's phone");
  const rv = await A("/app/sessions/revoke-all", { method: "POST", cookie: O, body: { op: op() } }); ok(rv.status === 200 && rv.data.ended >= 1, "the owner signs out every kept phone");
  ok((await A("/me", { cookie: O })).status === 401, "the kept phone is signed out"); }
console.log(f ? `FAIL ${f}/${n}` : `PASS ${n}/${n}`); process.exit(f ? 1 : 0);
