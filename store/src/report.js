// The monthly sales report: what the shop sold online in one calendar month (Windsor time), what came back, and
// the studio's share. Money is whole cents throughout; the share is rounded once, at the end, half away from zero.
//
// How a month is counted (ledger style, so a closed month's sales never change later):
//   sales     = every order placed in the month that took money (see SOLD), on its order date
//   refunds   = money given back in the month, on the day: each card refund (part or whole), or a cancelled order, as a minus line
//   net       = sales - refunds
//   studio share = rate x net, on the basis in settings: "subtotal" (items, before tax and delivery, the default)
//                  or "total" (everything the customer paid). The owner still has to confirm the basis in writing.
const TZ = "America/Toronto";
const parts = ms => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(ms)).filter(p => p.type !== "literal").map(p => [p.type, p.value]));
const offset = ms => { const p = parts(ms); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms; };
// The UTC instant of midnight at the start of the 1st of a month in Windsor (handles the switch to and from summer time).
export function monthStart(y, m) { return dayStart(y, m, 1); }
// the same for any day (the weekly digest, src/ledger.js weeklySend); Date.UTC rolls a day past the month's end into the next month
export function dayStart(y, m, d) {
  const guess = Date.UTC(y, m - 1, d); let t = guess - offset(guess); const o2 = offset(t); if (guess - o2 !== t) t = guess - o2; return t;
}
const iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
export const localDay = s => { const p = parts(Date.parse(s)); return `${p.year}-${p.month}-${p.day}`; };
export function monthOf(v) {
  if (v === null || v === undefined || v === "") { const p = parts(Date.now()); return `${p.year}-${p.month}`; }
  const m = /^(20[2-9]\d)-(0[1-9]|1[0-2])$/.exec(String(v)); return m ? m[0] : null;
}
export const share = (basisCents, bp) => { const x = basisCents * bp; const r = Math.floor((Math.abs(x) + 5000) / 10000); return x < 0 ? -r : r; };   // integer maths: no floating point in money

export async function report(db, month, withRows = false) {
  const [y, m] = month.split("-").map(Number), from = iso(monthStart(y, m)), to = iso(monthStart(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1));
  const REFUND_AT = "COALESCE(cancelled_at, updated_at)";
  // a sale is an order that took money (card paid by webhook, or paid at the counter). A card page that closed unpaid,
  // or a pay-at-counter pickup nobody collected, never counts, so it never shows as a refund either.
  const SOLD = "(status <> 'pending' AND (pay_status IS NULL OR pay_status IN ('paid','refunded','part_refunded')))";
  // what came back, on the day it came back: a card refund (whole or part) from the refunds table, split across items,
  // delivery and tax in the order's own proportions; a cancelled or till-refunded order with no card refund, whole.
  // An order counts as one refunded order only when the last of its refunds empties it.
  const REFUND_LINES = `SELECT id, status, method, source, ${REFUND_AT} AS at, subtotal_cents AS subtotal, shipping_cents AS delivery, tax_cents AS tax, total_cents AS total, 1 AS whole
      FROM orders WHERE ${SOLD} AND status IN ('cancelled','refunded') AND NOT EXISTS (SELECT 1 FROM refunds r WHERE r.order_id = orders.id AND r.status = 'succeeded')
    UNION ALL SELECT o.id, o.status, o.method, o.source, r.updated_at, r.amount_cents * o.subtotal_cents / o.total_cents, r.amount_cents * o.shipping_cents / o.total_cents,
      r.amount_cents - r.amount_cents * o.subtotal_cents / o.total_cents - r.amount_cents * o.shipping_cents / o.total_cents, r.amount_cents,
      CASE WHEN o.refunded_cents >= o.paid_cents AND r.id = (SELECT MAX(id) FROM refunds x WHERE x.order_id = o.id AND x.status = 'succeeded') THEN 1 ELSE 0 END
      FROM refunds r JOIN orders o ON o.id = r.order_id WHERE r.status = 'succeeded' AND o.total_cents > 0`;
  const q = [
    db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(subtotal_cents),0) AS subtotal, COALESCE(SUM(shipping_cents),0) AS delivery, COALESCE(SUM(tax_cents),0) AS tax, COALESCE(SUM(total_cents),0) AS total
      FROM orders WHERE created_at >= ?1 AND created_at < ?2 AND ${SOLD}`).bind(from, to),
    db.prepare(`SELECT * FROM (${REFUND_LINES}) WHERE at >= ?1 AND at < ?2 ORDER BY at, id`).bind(from, to),
    db.prepare(`SELECT COALESCE(source, 'not recorded') AS source, COUNT(*) AS orders, SUM(subtotal_cents) AS subtotal FROM orders WHERE created_at >= ?1 AND created_at < ?2 AND ${SOLD} GROUP BY 1 ORDER BY subtotal DESC, source`).bind(from, to),
    db.prepare("SELECT key, value, updated_by, updated_at FROM settings WHERE key IN ('studio_share_basis','studio_share_bp')"),
  ];
  if (withRows) q.push(
    db.prepare(`SELECT 'sale' AS line, id, status, method, source, created_at AS at, subtotal_cents, shipping_cents, tax_cents, total_cents FROM orders WHERE created_at >= ?1 AND created_at < ?2 AND ${SOLD}
      UNION ALL SELECT 'refund', id, status, method, source, at, -subtotal, -delivery, -tax, -total FROM (${REFUND_LINES}) WHERE at >= ?1 AND at < ?2
      ORDER BY at, id`).bind(from, to));
  const res = await db.batch(q);
  const sales = res[0].results[0], set = Object.fromEntries(res[3].results.map(r => [r.key, r]));
  const refunds = res[1].results.reduce((t, l) => ({ orders: t.orders + l.whole, subtotal: t.subtotal + l.subtotal, delivery: t.delivery + l.delivery, tax: t.tax + l.tax, total: t.total + l.total }), { orders: 0, subtotal: 0, delivery: 0, tax: 0, total: 0 });
  const basis = set.studio_share_basis?.value === "total" ? "total" : "subtotal", bp = Math.max(0, Math.min(10000, parseInt(set.studio_share_bp?.value ?? "500", 10) || 0));
  const net = { orders: sales.orders - refunds.orders, subtotal: sales.subtotal - refunds.subtotal, delivery: sales.delivery - refunds.delivery, tax: sales.tax - refunds.tax, total: sales.total - refunds.total };
  const basisCents = net[basis];
  return {
    month, from, to, timezone: TZ, sales, refunds, net,
    studio: { basis, basis_label: basis === "total" ? "full total paid, including tax and delivery" : "subtotal before tax and delivery", rate_bp: bp, basis_cents: basisCents, share_cents: share(basisCents, bp),
      confirmed: false, basis_set_by: set.studio_share_basis?.updated_by || "setup", basis_set_at: set.studio_share_basis?.updated_at || null },
    sources: res[2].results,
    ...(withRows ? { rows: res[4].results } : {}),
  };
}

// CSV for a spreadsheet. Every cell is quoted, and a cell that a spreadsheet would run as a formula is defused.
const cell = v => { let s = v === null || v === undefined ? "" : String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
const dollars = c => (c < 0 ? "-" : "") + (Math.abs(c) / 100).toFixed(2);
export function reportCsv(r) {
  const out = [["One Stop Shop online sales", r.month, `Windsor time (${r.timezone})`]];
  out.push([], ["Line", "Date", "Order", "Status now", "Method", "Source", "Items subtotal", "Delivery", "Tax", "Total"]);
  for (const x of r.rows) out.push([x.line === "sale" ? "Sale" : "Cancelled or refunded", localDay(x.at), x.id, x.status, x.method, x.source || "not recorded", dollars(x.subtotal_cents), dollars(x.shipping_cents), dollars(x.tax_cents), dollars(x.total_cents)]);
  out.push([], ["Summary", "", "Orders", "", "", "", "Items subtotal", "Delivery", "Tax", "Total"]);
  out.push(["All sales", "", r.sales.orders, "", "", "", dollars(r.sales.subtotal), dollars(r.sales.delivery), dollars(r.sales.tax), dollars(r.sales.total)]);
  out.push(["All cancelled or refunded", "", r.refunds.orders, "", "", "", dollars(-r.refunds.subtotal), dollars(-r.refunds.delivery), dollars(-r.refunds.tax), dollars(-r.refunds.total)]);
  out.push(["Net", "", r.net.orders, "", "", "", dollars(r.net.subtotal), dollars(r.net.delivery), dollars(r.net.tax), dollars(r.net.total)]);
  out.push([], ["Studio share", `${r.studio.rate_bp / 100}% of the ${r.studio.basis_label}`, "", "", "", "", "Basis", dollars(r.studio.basis_cents), "Share", dollars(r.studio.share_cents)]);
  out.push(["Note", "The basis is waiting for the owner's written confirmation."]);
  return out.map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

// ---------- the Dijji statement (2026-12-16, branch dijji-ledger) ----------
// Dijji (the studio that built the store) takes 5% of online sales instead of a monthly fee. The money goes straight to the shop
// (e-transfer, cash at the door, the counter), so this is the count the shop cannot quietly change: it reads only the order ledger
// (orders, order_items, audit_log, refunds) and the customers' own answers (order_confirms), and none of it can be edited from the
// back office or the app. What is owed comes from the ledger alone: a customer who never answers never lowers it (lead, 2026-12-16).
//
// The cut lives here, in code Dijji deploys, NOT in the owner's settings: the monthly report above follows the owner-editable
// studio_share_* settings, and this statement deliberately does not. Change these two lines to change the deal.
export const DIJJI_CUT = { bp: 500, basis: "items after deals and points rewards, before tax and delivery" };
//
// How a month is counted (Windsor time, like the report):
//   orders placed           every order written in the month (requests, card pages, delivery orders), whatever became of it
//   delivered or collected  orders handed over (delivery handover or pickup collected) or shipped in the month, and paid. An order
//                           refunded in full after it was handed over stays a sale: the refund is a flag with its amount
//                           (refunded_after_handover), and the customer is asked whether the money came back (ask 'refunded').
//   sales                   the basis of each of those: total - delivery - tax, which is the item subtotal less deals and points
//                           (rates-core dealOf is exactly subtotal + delivery + tax - points - total), plus shisha held at the
//                           counter on a delivery order and marked picked up and paid there (its lines, before tax)
//   cancelled               orders cancelled in the month, with the reason, and whether they were already ready or sent
// The day an order counts is the day it was handed over: delivered_at (the driver's tap), else the audit line that moved it to
// collected or shipped, else its last update. A closed month only changes if a late answer comes in (flags.late_answers).
export const DONE_AT = (o = "o") => `COALESCE(${o}.delivered_at, (SELECT MIN(a.at) FROM audit_log a WHERE a.target = ${o}.id AND a.action = 'order.status' AND json_extract(a.after, '$.status') IN ('collected','shipped')), ${o}.updated_at)`;
// an order was ready or sent before it was cancelled: marked ready (pickup), sent for delivery, or the cancel's own line says so
export const WAS_READY = (o = "o") => `(${o}.ready_at IS NOT NULL OR ${o}.confirmed_at IS NOT NULL OR EXISTS (SELECT 1 FROM audit_log a WHERE a.target = ${o}.id AND a.action = 'order.cancel' AND json_extract(a.before, '$.status') IN ('ready','packed','shipped')))`;
const OWNER_ACTOR = a => a === "owner" || /^preview \(open\)/.test(a);   // the passcode, or the open preview (which acts as the owner)
const cancelWhy = c => c.cancel_reason === "no_show" ? "not picked up" : c.cancel_reason === "customer" ? "customer asked" : c.cancel_reason === "other" ? "other"
  : c.pay_status === "expired" ? (c.ready_at ? "not picked up in time (let go after the hold)" : "request not confirmed in time") : ["awaiting", "failed"].includes(c.pay_status) ? "card not paid" : "other";

// opts.keyMissing: DIJJI_KEY is not set where this runs, so no customer is being asked (flags.confirmations_off).
export async function statement(db, month, opts = {}) {
  const [y, m] = month.split("-").map(Number), from = iso(monthStart(y, m)), to = iso(monthStart(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1));
  return { month, ...await statementFor(db, from, to, month, opts) };
}
// handed over: the driver's tap, or the audit line that moved it to collected or shipped (a refunded order keeps its sale this way)
export const HANDED = (o = "o") => `(${o}.delivered_at IS NOT NULL OR EXISTS (SELECT 1 FROM audit_log a WHERE a.target = ${o}.id AND a.action = 'order.status' AND json_extract(a.after, '$.status') IN ('collected','shipped')))`;
export const PAID_WAIT_H = 24;   // a pickup marked paid but not collected for this long is a flag
// Monday's date of the week a day (YYYY-MM-DD) falls in, for the funnel's weekly totals
export const weekOf = day => { const t = Date.parse(day + "T12:00:00Z"), dow = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - dow * 864e5).toISOString().slice(0, 10); };
// The shop's funnel for a span of days: the totals, each week's (from its Monday), and orders placed per checkout started.
export function funnelOf(rows) {
  const blank = () => ({ cart: 0, checkout: 0, order: 0, call: 0 }), total = blank(), weeks = {};
  for (const r of rows) { total[r.event] += r.n; (weeks[weekOf(r.day)] ||= blank())[r.event] += r.n; }
  const ratio = t => t.checkout ? Math.round(t.order / t.checkout * 1000) / 1000 : null;
  return { ...total, orders_per_checkout: ratio(total), weeks: Object.entries(weeks).sort().map(([week, t]) => ({ week, ...t, orders_per_checkout: ratio(t) })) };
}
// The statement over any span (a calendar month, or the weekly digest's seven days): from and to are UTC instants, to not included.
export async function statementFor(db, from, to, period, opts = {}) {
  const res = await db.batch([
    db.prepare("SELECT COUNT(*) AS n FROM orders WHERE created_at >= ?1 AND created_at < ?2").bind(from, to),
    db.prepare(`SELECT * FROM (SELECT o.id, o.method, o.ship_service, o.status, o.pay_status, o.pay_choice, o.paid_by, o.delivered_by, o.subtotal_cents, o.shipping_cents, o.tax_cents, o.total_cents, o.reward_cents,
        o.total_cents - o.shipping_cents - o.tax_cents AS basis_cents, ${DONE_AT("o")} AS done_at
      FROM orders o WHERE (o.status IN ('collected','shipped') OR (o.status = 'refunded' AND ${HANDED("o")})) AND o.pay_status IN ('paid','part_refunded','refunded')) WHERE done_at >= ?1 AND done_at < ?2 ORDER BY done_at, id`).bind(from, to),
    db.prepare(`SELECT o.id, o.counter_done_at AS done_at, o.counter_done_by AS by, SUM(i.unit_cents * i.qty) AS basis_cents FROM orders o JOIN order_items i ON i.order_id = o.id AND i.pickup = 1
      WHERE o.counter_outcome = 'paid' AND o.counter_done_at >= ?1 AND o.counter_done_at < ?2 GROUP BY o.id ORDER BY o.counter_done_at, o.id`).bind(from, to),
    db.prepare(`SELECT o.id, o.method, o.ship_service, o.pay_status, o.cancel_reason, o.cancel_note, o.cancelled_by, o.cancelled_at, o.ready_at, o.paid_cents, o.total_cents, ${WAS_READY("o")} AS was_ready
      FROM orders o WHERE o.status = 'cancelled' AND o.cancelled_at >= ?1 AND o.cancelled_at < ?2 ORDER BY o.cancelled_at, o.id`).bind(from, to),
    // money recorded other than by the driver collecting it at the door: e-transfers ticked in, counter payments, and handovers
    db.prepare(`SELECT a.target AS id, a.action, a.actor, a.at, a.before, a.after, o.total_cents FROM audit_log a LEFT JOIN orders o ON o.id = a.target
      WHERE a.action IN ('order.etransfer_in','order.paid_at_counter','order.delivered') AND a.at >= ?1 AND a.at < ?2 ORDER BY a.id`).bind(from, to),
    db.prepare("SELECT name || ' #' || id AS actor FROM staff WHERE role = 'owner'"),
    // every customer answer: those for this month's orders are matched below, and any answered this month for another month's order is a late answer
    db.prepare("SELECT order_id, ask, email_id, asked_at, answer, note, answered_at FROM order_confirms WHERE asked_at >= ?1 OR (answered_at >= ?1 AND answered_at < ?2) OR order_id IN (SELECT id FROM orders WHERE cancelled_at >= ?1 AND cancelled_at < ?2)").bind(from, to),
    db.prepare(`SELECT r.order_id AS id, r.amount_cents, r.actor, r.detail, r.updated_at AS at FROM refunds r JOIN orders o ON o.id = r.order_id
      WHERE r.status = 'succeeded' AND r.updated_at >= ?1 AND r.updated_at < ?2 AND o.status IN ('collected','shipped','refunded') ORDER BY r.id`).bind(from, to),
    db.prepare("SELECT day, event, n FROM funnel_days WHERE day >= ?1 AND day < ?2").bind(localDay(from), localDay(to)),
    // a pickup marked paid (at the counter or otherwise) and still not marked collected a day later: not a sale yet, and never asked
    db.prepare(`SELECT o.id, o.paid_at AS at, o.total_cents, o.payment_ref, (SELECT a.actor FROM audit_log a WHERE a.target = o.id AND a.action = 'order.paid_at_counter' ORDER BY a.id DESC LIMIT 1) AS by
      FROM orders o WHERE o.method = 'pickup' AND o.status = 'ready' AND o.pay_status = 'paid' AND o.paid_at >= ?1 AND o.paid_at < ?2 AND o.paid_at <= strftime('%Y-%m-%dT%H:%M:%SZ','now','-${PAID_WAIT_H} hours') ORDER BY o.paid_at, o.id`).bind(from, to),
    // shisha held at the counter and marked put back, with what money the order has recorded beyond its delivered lines
    db.prepare(`SELECT o.id, o.counter_cents, o.counter_done_by AS by, o.counter_done_at AS at, o.paid_cents, o.total_cents,
        (SELECT COALESCE(SUM(json_extract(a.after, '$.amount_cents')), 0) FROM audit_log a WHERE a.target = o.id AND a.action = 'order.etransfer_in') AS ticked_cents,
        (SELECT COALESCE(SUM(json_extract(a.after, '$.got_cents')), 0) FROM audit_log a WHERE a.target = o.id AND a.action = 'order.delivered') AS got_cents
      FROM orders o WHERE o.counter_outcome = 'back' AND o.counter_done_at >= ?1 AND o.counter_done_at < ?2 ORDER BY o.counter_done_at, o.id`).bind(from, to),
  ]);
  const sales = res[1].results, counter = res[2].results, cancelled = res[3].results, money = res[4].results, ownerRows = new Set(res[5].results.map(r => r.actor));
  const isOwner = a => OWNER_ACTOR(String(a || "")) || ownerRows.has(String(a || "")) || [...ownerRows].some(o => String(a || "").endsWith(`(${o})`));
  const conf = res[6].results, ans = (id, ask) => conf.find(c => c.order_id === id && c.ask === ask) || null;
  const parse = s => { try { return JSON.parse(s || "{}") || {}; } catch { return {}; } };
  const salesCents = sales.reduce((t, s) => t + s.basis_cents, 0) + counter.reduce((t, c) => t + c.basis_cents, 0);
  // the customers' answers on this month's handed-over orders, and on this month's cancelled ones that were ready or sent
  const handed = sales.filter(s => s.status !== "refunded").map(s => ans(s.id, "handed")), tillBack = sales.filter(s => s.status === "refunded").map(s => ans(s.id, "refunded")), gone = cancelled.filter(c => c.was_ready).map(c => ans(c.id, "cancelled") || ans(c.id, "taken_back"));
  const tally = (list, yes, no) => ({ asked: list.filter(c => c && c.email_id).length, [yes]: list.filter(c => c && c.answer === yes).length, [no]: list.filter(c => c && c.answer === no).length,
    no_answer: list.filter(c => c && c.email_id && !c.answer).length, no_email: list.filter(c => !c || !c.email_id).length });
  const here = new Set([...sales.map(s => s.id), ...cancelled.map(c => c.id)]);
  const reasons = {}; for (const c of cancelled) { const w = cancelWhy(c); reasons[w] = (reasons[w] || 0) + 1; }
  return {
    period, from, to, timezone: TZ,
    cut: { rate_bp: DIJJI_CUT.bp, basis: DIJJI_CUT.basis },
    funnel: funnelOf(res[8].results),
    orders_placed: res[0].results[0].n,
    delivered_or_collected: sales.length,
    sales_cents: salesCents,
    dijji_cents: share(salesCents, DIJJI_CUT.bp),
    counter_sales_cents: counter.reduce((t, c) => t + c.basis_cents, 0),
    cancelled: { count: cancelled.length, reasons, orders: cancelled.map(c => ({ id: c.id, reason: cancelWhy(c), note: c.cancel_note || null, by: c.cancelled_by || "the store (timer)", at: c.cancelled_at, was_ready: !!c.was_ready, paid_cents: c.paid_cents })) },
    confirmations: { handed: tally(handed, "right", "wrong"), cancelled: tally(gone, "got_it", "not_got"), refunded: tally(tillBack, "refunded", "not_refunded") },
    flags: {
      // the strongest sign of a hidden sale: the customer says they got an order the shop cancelled
      got_it_on_cancelled: conf.filter(c => c.answer === "got_it").map(c => ({ id: c.order_id, ask: c.ask, answered_at: c.answered_at })).filter(c => here.has(c.id) || (c.answered_at >= from && c.answered_at < to)),
      // as strong: the shop recorded a full refund at the till, and the customer says they paid and got nothing back
      not_refunded: conf.filter(c => c.answer === "not_refunded" && (here.has(c.order_id) || (c.answered_at >= from && c.answered_at < to))).map(c => ({ id: c.order_id, note: c.note || "", answered_at: c.answered_at })),
      confirmations_off: opts.keyMissing ? [{ why: "confirmations off: DIJJI_KEY missing" }] : [],
      cancelled_after_ready: cancelled.filter(c => c.was_ready).map(c => ({ id: c.id, reason: cancelWhy(c), by: c.cancelled_by || "the store (timer)", paid_cents: c.paid_cents })),
      paid_by_owner: money.filter(a => isOwner(a.actor)).map(a => ({ id: a.id, how: a.action === "order.etransfer_in" ? "e-transfer ticked in" : a.action === "order.paid_at_counter" ? "marked paid at the counter" : "handed over by the owner", by: a.actor, at: a.at })),
      something_wrong: conf.filter(c => c.answer === "wrong" && (here.has(c.order_id) || (c.answered_at >= from && c.answered_at < to))).map(c => ({ id: c.order_id, note: c.note || "", answered_at: c.answered_at })),
      paid_short: money.filter(a => a.action === "order.etransfer_in").map(a => ({ a, b: parse(a.before), x: parse(a.after) })).filter(({ a, b, x }) => (+b.paid_cents || 0) + (+x.amount_cents || 0) < (+a.total_cents || 0))
        .map(({ a, b, x }) => ({ id: a.id, ticked_cents: +x.amount_cents || 0, total_cents: a.total_cents, short_cents: a.total_cents - (+b.paid_cents || 0) - (+x.amount_cents || 0), by: a.actor, at: a.at })),
      refunded_after_handover: res[7].results.map(r => ({ id: r.id, amount_cents: r.amount_cents, by: r.actor, how: r.detail === "counter" ? "at the till" : "to the card", at: r.at })),
      paid_not_collected: res[9].results.map(r => ({ id: r.id, paid_at: r.at, total_cents: r.total_cents, by: r.by || (r.payment_ref === "counter" ? "the counter" : r.payment_ref || "") })),
      shisha_back_paid: res[10].results.filter(r => r.paid_cents > r.total_cents || r.ticked_cents > r.total_cents || r.got_cents + r.ticked_cents > r.total_cents)
        .map(r => ({ id: r.id, counter_cents: r.counter_cents, recorded_cents: Math.max(r.paid_cents, r.ticked_cents + r.got_cents), total_cents: r.total_cents, by: r.by, at: r.at })),
      late_answers: conf.filter(c => c.answered_at && c.answered_at >= from && c.answered_at < to && !here.has(c.order_id)).map(c => ({ id: c.order_id, ask: c.ask, answer: c.answer })),
    },
    orders: [...sales.map(s => ({ id: s.id, day: localDay(s.done_at), how: s.method === "pickup" ? "pickup" : s.ship_service === "Local delivery" ? "delivery" : "shipped",
        paid_by: s.paid_by || (s.pay_status === "paid" ? "card or counter" : s.pay_status), items_cents: s.subtotal_cents, deals_cents: Math.max(0, s.subtotal_cents + s.shipping_cents + s.tax_cents - s.reward_cents - s.total_cents), points_cents: s.reward_cents || 0,
        basis_cents: s.basis_cents, dijji_cents: share(s.basis_cents, DIJJI_CUT.bp), ...(s.status === "refunded" ? { refunded: true } : {}),
        customer: (c => c?.answer || (c?.email_id ? "no answer" : "not asked"))(s.status === "refunded" ? ans(s.id, "refunded") || ans(s.id, "handed") : ans(s.id, "handed")) })),
      ...counter.map(c => ({ id: c.id, day: localDay(c.done_at), how: "shisha at the counter", paid_by: "counter", items_cents: c.basis_cents, deals_cents: 0, points_cents: 0, basis_cents: c.basis_cents, dijji_cents: share(c.basis_cents, DIJJI_CUT.bp), customer: "not asked" }))],
  };
}

// the statement as a spreadsheet: the summary, every flag, then one line per sale (the same defused cells as the report)
export function statementCsv(s) {
  const out = [["One Stop Shop online sales statement for Dijji", s.period, `Windsor time (${s.timezone})`], [`Dijji's cut: ${s.cut.rate_bp / 100}% of ${s.cut.basis}`], []];
  out.push(["Orders placed", s.orders_placed], ["Delivered or collected", s.delivered_or_collected], ["Sales", dollars(s.sales_cents)], ["Dijji's " + s.cut.rate_bp / 100 + "%", dollars(s.dijji_cents)],
    ["Cancelled", s.cancelled.count, Object.entries(s.cancelled.reasons).map(([k, v]) => `${k}: ${v}`).join("; ")],
    ["Customers asked after handover", s.confirmations.handed.asked, `yes ${s.confirmations.handed.right}`, `wrong ${s.confirmations.handed.wrong}`, `no answer ${s.confirmations.handed.no_answer}`, `no email ${s.confirmations.handed.no_email}`],
    ["Customers asked after a cancel", s.confirmations.cancelled.asked, `got it ${s.confirmations.cancelled.got_it}`, `didn't ${s.confirmations.cancelled.not_got}`, `no answer ${s.confirmations.cancelled.no_answer}`],
    ["Customers asked after a till refund", s.confirmations.refunded.asked, `refunded ${s.confirmations.refunded.refunded}`, `paid and kept nothing ${s.confirmations.refunded.not_refunded}`, `no answer ${s.confirmations.refunded.no_answer}`], []);
  const fu = s.funnel, per = r => r === null ? "no checkouts" : String(r);
  out.push(["Funnel", "Cart views", "Checkouts started", "Orders placed", "Calls tapped", "Orders per checkout"], ["All", fu.cart, fu.checkout, fu.order, fu.call, per(fu.orders_per_checkout)]);
  for (const w of fu.weeks) out.push([`Week of ${w.week}`, w.cart, w.checkout, w.order, w.call, per(w.orders_per_checkout)]);
  out.push([]);
  const f = s.flags;
  out.push(["Flags", "Order", "Detail"]);
  for (const x of f.confirmations_off) out.push(["Customer confirmations", "", x.why]);
  for (const x of f.got_it_on_cancelled) out.push(["Customer says they got a cancelled order", x.id, x.ask]);
  for (const x of f.not_refunded) out.push(["Customer says they paid and got no refund", x.id, x.note]);
  for (const x of f.something_wrong) out.push(["Customer says something is wrong", x.id, x.note]);
  for (const x of f.cancelled_after_ready) out.push(["Cancelled after it was ready or sent", x.id, `${x.reason}, by ${x.by}`]);
  for (const x of f.paid_by_owner) out.push(["Marked paid by the owner", x.id, `${x.how}, ${localDay(x.at)}`]);
  for (const x of f.paid_short) out.push(["Money ticked in short", x.id, `${dollars(x.ticked_cents)} of ${dollars(x.total_cents)}, short ${dollars(x.short_cents)}`]);
  for (const x of f.refunded_after_handover) out.push(["Money given back after handover", x.id, `${dollars(x.amount_cents)} ${x.how}`]);
  for (const x of f.paid_not_collected) out.push(["Paid, not marked collected after 24 hours", x.id, `${dollars(x.total_cents)}, paid ${localDay(x.paid_at)}${x.by ? `, by ${x.by}` : ""}`]);
  for (const x of f.shisha_back_paid) out.push(["Shisha put back after money was recorded", x.id, `${dollars(x.counter_cents)} shisha, ${dollars(x.recorded_cents)} recorded of ${dollars(x.total_cents)}, by ${x.by}`]);
  for (const x of f.late_answers) out.push(["Late answer on an earlier order", x.id, x.answer]);
  out.push([], ["Sale", "Day", "Order", "How", "Paid by", "Items", "Deals", "Points", "Basis", "Dijji", "Customer"]);
  for (const o of s.orders) out.push(["Sale", o.day, o.id, o.how, o.paid_by, dollars(o.items_cents), dollars(-o.deals_cents), dollars(-o.points_cents), dollars(o.basis_cents), dollars(o.dijji_cents), o.customer]);
  for (const c of s.cancelled.orders) out.push(["Cancelled", localDay(c.at), c.id, c.reason, c.by, "", "", "", "", "", c.was_ready ? "was ready or sent" : ""]);
  return out.map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
