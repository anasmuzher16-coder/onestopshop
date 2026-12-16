// The Dijji ledger (2026-12-16, branch dijji-ledger). Dijji takes 5% of online sales instead of a monthly fee; the money goes
// straight to the shop, so Dijji needs a count the shop cannot quietly change or hide. Three parts:
//   askConfirms(env)          every 10 minutes: emails the customer after a handover or collection ("Yes, that's right" or
//                             "Something's wrong"), and after a cancel or taken-back handover of an order that was already ready or
//                             sent ("I got it" or "That's right, I didn't"). Through the order emails' own path (src/email.js
//                             writeEmail): kept, retried, and held while mail is off. Never by text: texts go out by hand from the
//                             shop's phone, which the owner controls.
//   confirmRoute(...)         /confirm/<order>: the customer's answer, from a link that only works once. No sign-in. Recorded in
//                             order_confirms (migration 0018), whose triggers refuse any change or removal once answered.
//   dijjiRoute(...)           /api/dijji/statement?month=YYYY-MM: the statement (src/report.js statement) for Dijji, behind the
//                             DIJJI_KEY secret (header X-Dijji-Key). 503 while DIJJI_KEY is unset.
//   monthlySend(env)          the daily cron: on the 1st (or the first day after it that mail is on), last month's statement to the
//                             shop inbox and DIJJI_EMAIL, once per month (dijji_statements, claimed before anything is written).
//   weeklySend(env)           the daily cron, on Monday: the last seven days (orders, sales, the 5%, flags, funnel) to DIJJI_EMAIL only.
//   dijjiNote(env, ...)       an instant copy to DIJJI_EMAIL: every order as it is placed (src/checkout.js), and every red flag as it
//                             happens (a ready or sent order cancelled or taken back, money ticked in by the owner or short, an
//                             "I got it" on a cancelled order, a "Something's wrong"). Once per event (dijji_notes.op).
//   beaconRoute(...)          /api/beacon: the funnel counts (cart, checkout, call) from public/app.js, per day, no personal data.
// No back office or app route writes order_confirms, dijji_statements, dijji_notes or funnel_days; the owner reads the statement at
// /api/admin/report/dijji.
// Who sends (review fix, 2026-12-16): only the live Worker with mail on (canSend) claims an order_confirms, dijji_notes or
// dijji_statements row. The preview (or live with mail off) claims nothing: the sweeps and sends skip, and an instant note is kept
// as a held email carrying its op ('dijji op: <op>' in emails.detail) that the live Worker's next sweep claims and sends
// (releaseNotes). A claimed question or note whose email is missing or held is written again by the live sweep, never stuck.
// The answer links are keyed with DIJJI_KEY, or PIN_PEPPER without it (both set by Dijji, never ADMIN_KEY, which the owner knows):
// with neither no link is written, no customer is asked, and the statement says so.
import { writeEmail, mailReady, strictAddr, frame, plain, esc } from "./email.js";
import { statement, statementFor, statementCsv, monthOf, DONE_AT, WAS_READY, HANDED, dayStart } from "./report.js";
import { sameSecret } from "./staff.js";
import { keyedHash, sourceOf } from "./guard.js";

const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ','now')";
const TZ = "America/Toronto";
const money = c => "$" + (c / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
// The two answers each question takes, and what the customer's buttons say.
export const CHOICES = { handed: ["right", "wrong"], cancelled: ["got_it", "not_got"], taken_back: ["got_it", "not_got"], refunded: ["refunded", "not_refunded"] };
const SAY = { right: "Yes, that's right", wrong: "Something's wrong", got_it: "I got it", not_got: "That's right, I didn't", refunded: "Yes, refunded", not_refunded: "No, I paid and kept nothing" };
// the answers that are red flags, with a note box, and an instant copy to Dijji
const FLAG_ANSWERS = ["wrong", "got_it", "not_refunded"];
// How long after a handover or cancel the email waits: the handover's Undo is 2 minutes (src/shopapp.js unhandover), so a tap taken
// back never asks the customer anything. A handover taken back is asked about only if it is not handed over again within a day.
export const ASK_AFTER_MIN = 3, TAKEN_BACK_H = 24, ASK_BATCH = 25;

// A link's key: the first 128 bits of a keyed hash of the order, the question and the answer, keyed with DIJJI_KEY if it is set,
// otherwise PIN_PEPPER. Both are Worker secrets Dijji set and the shop owner never sees. NEVER ADMIN_KEY: the owner knows the
// passcode and could forge the customer's answer. A key that is blank or only spaces counts as unset. With neither there is no key
// (null): no link is written, no customer is asked (askConfirms) and every link is refused (confirmRoute). Links written under one
// key stop working if it changes (so setting DIJJI_KEY later ends links signed with PIN_PEPPER). What makes a link single-use is the
// answer column (filled once).
const keyOf = v => typeof v === "string" && v.trim() ? v.trim() : null;
export const linkSecret = env => keyOf(env.DIJJI_KEY) || keyOf(env.PIN_PEPPER);
export const confirmToken = async (env, id, ask, choice) => { const key = linkSecret(env); return key ? (await sha(`confirm|${key}|${id}|${ask}|${choice}`)).slice(0, 32) : null; };
// Only the live Worker with a working mail service sends anything for the ledger (mailReady is src/email.js's own test: RESEND_API_KEY
// and EMAIL_FROM). Anywhere else nothing is claimed, so the live Worker still sends it later.
export const canSend = env => env.LIVE === "1" && mailReady(env);
export const KEY_OFF = "confirmations off: no signing key";
const sameText = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const origin = env => String(env.SITE_URL || env.SITE_ORIGIN || "https://onestopshop-store.anas-dev.workers.dev").replace(/\/$/, "");   // as account.js siteOrigin
export const confirmLink = async (env, id, ask, choice) => { const k = await confirmToken(env, id, ask, choice); if (!k) throw new Error(KEY_OFF); return `${origin(env)}/confirm/${id}?a=${ask}&c=${choice}&k=${k}`; };
// The back office and the backup never show a working link (the owner could answer for the customer): the key is blanked.
export const hideLinks = s => typeof s === "string" ? s.replace(/(\/confirm\/[A-Z0-9]{3,12}\?a=[a-z_]+(?:&amp;|&)c=[a-z_]+(?:&amp;|&)k=)[a-f0-9]{32}/g, "$1hidden") : s;

// ---------- the email ----------
const btn = (href, label, dark) => `<a href="${esc(href)}" style="display:inline-block;margin:4px 8px 4px 0;padding:12px 18px;font-weight:700;text-decoration:none;border-radius:4px;${dark ? "background:#17110d;color:#ffffff" : "background:#ffffff;color:#17110d;border:2px solid #17110d"}">${esc(label)}</a>`;
const howPaid = o => o.paid_by === "cash" ? "cash at the door" : o.paid_by === "etransfer" ? "e-transfer" : o.paid_by === "etransfer+cash" ? "e-transfer and cash at the door"
  : o.payment_ref === "counter" || o.paid_by === "counter" ? "at the counter" : o.pay_method === "card" ? "card" : o.pay_choice === "etransfer" ? "e-transfer" : o.pay_choice === "cash" ? "cash at the door" : "at the counter";
// What they got (or what was cancelled), the amount, how they paid, and the two buttons. Kind 'order_shipped': the emails table only
// takes its fixed kinds (migration 0010), and this is the "it reached you" email of that family, retried the same way.
// The shisha held at the counter on a delivery order (order_items.pickup) is listed with what the shop recorded for it, so a customer
// who paid for shisha marked "put back" can say so.
const COUNTER_SAY = { paid: "picked up and paid at the counter", back: "marked not picked up, put back on the shelf" };
export async function confirmMail(env, o, items, ask) {
  const site = env.SITE_NAME || "One Stop Shop", first = String(o.name || "").trim().split(/\s+/)[0] || "there", [yes, no] = CHOICES[ask];
  const links = { [yes]: await confirmLink(env, o.id, ask, yes), [no]: await confirmLink(env, o.id, ask, no) };
  const handed = ask === "handed", refunded = ask === "refunded", held = items.filter(i => i.pickup);
  const counter = handed && held.length && o.counter_cents > 0 ? [...held.map(i => [`${i.qty} &times; ${esc(i.name)}, held at the counter`, money(i.unit_cents * i.qty)]),
    ["Shisha at the counter", esc(COUNTER_SAY[o.counter_outcome] || "still waiting at the counter")]] : [];
  const rows = [...items.filter(i => !i.pickup).map(i => [`${i.qty} &times; ${esc(i.name)}`, money(i.unit_cents * i.qty)]),
    [handed ? `Paid, ${esc(howPaid(o))}` : refunded ? "Refunded at the counter" : "Order total", money(refunded ? (o.refunded_cents || o.total_cents) : o.total_cents), true], ...counter];
  const heading = handed ? `Did you get order ${esc(o.id)}?` : refunded ? `Order ${esc(o.id)} was refunded` : ask === "cancelled" ? `Your order ${esc(o.id)} was cancelled` : `Order ${esc(o.id)} was marked not handed over`;
  const intro = handed ? `Hi ${esc(first)}. Our records say you got this order${o.method === "pickup" ? " at the counter" : " at your door"}. Is that right? One tap tells us.${o.counter_outcome === "back" && counter.length ? " The shisha held at the counter is marked not picked up. If you paid for it, tap Something's wrong." : ""}`
    : refunded ? `Hi ${esc(first)}. Our records say order ${esc(o.id)} was refunded to you at the counter, ${money(o.refunded_cents || o.total_cents)}. Did you get the money back? One tap tells us.`
    : `Hi ${esc(first)}. ${ask === "cancelled" ? `Your order ${esc(o.id)} was cancelled.` : `Our records say order ${esc(o.id)} was not handed over.`} If you did get it, tell us. One tap is all it takes.`;
  const buttons = `${btn(links[yes], SAY[yes], true)}${btn(links[no], SAY[no], false)}`;
  const foot = `${buttons}<br><br>Each button works once. Questions? Call the counter at 519-255-2222.`;
  const text = `${plain(handed ? `Did you get order ${o.id}?` : heading.replace(/&[a-z#0-9]+;/gi, ""), intro, rows, "")}\n\n${SAY[yes]}: ${links[yes]}\n${SAY[no]}: ${links[no]}\n\nEach link works once. Questions? Call the counter at 519-255-2222.`;
  return { kind: "order_shipped", subject: handed ? `Did you get your ${site} order ${o.id}?` : refunded ? `Your ${site} order ${o.id} was refunded. Did you get the money back?` : ask === "cancelled" ? `Your ${site} order ${o.id} was cancelled. Did you get it?` : `Your ${site} order ${o.id}: did you get it?`, html: frame(site, heading, intro, rows, foot), body: text };
}

// ---------- the sweep: who to ask ----------
// The first run only marks the time (settings 'confirm_since'), so orders handed over before this went live are never asked.
// Live Worker with mail on only (canSend): the preview, or live with mail off, claims nothing, so live asks later.
export async function askConfirms(env) {
  const db = env.DB;
  if (!canSend(env)) return { asked: 0, skipped: env.LIVE === "1" ? "mail is off" : "not the live Worker" };
  let since; try { since = await db.prepare("SELECT value FROM settings WHERE key = 'confirm_since'").first("value"); } catch { return { asked: 0 }; }
  if (!since) { await db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_by) VALUES ('confirm_since', ${NOW}, 'dijji ledger')`).run(); return { asked: 0, started: true }; }
  const keyed = !!linkSecret(env);
  if (!keyed) console.error(JSON.stringify({ at: "confirm-ask", problem: KEY_OFF + ": no answer links written, no customer asked. Set DIJJI_KEY or PIN_PEPPER with: npx wrangler secret put DIJJI_KEY" }));
  const ready = `strftime('%Y-%m-%dT%H:%M:%SZ','now','-${ASK_AFTER_MIN} minutes')`;
  let due;
  try { due = (await db.prepare(`SELECT * FROM (
      SELECT o.*, 'handed' AS ask FROM orders o WHERE o.status = 'collected' AND ${DONE_AT("o")} >= ?1 AND ${DONE_AT("o")} <= ${ready}
        AND NOT EXISTS (SELECT 1 FROM order_confirms c WHERE c.order_id = o.id AND c.ask = 'handed')
      UNION ALL SELECT o.*, 'cancelled' FROM orders o WHERE o.status = 'cancelled' AND o.cancelled_at >= ?1 AND o.cancelled_at <= ${ready} AND ${WAS_READY("o")}
        AND NOT EXISTS (SELECT 1 FROM order_confirms c WHERE c.order_id = o.id AND c.ask IN ('cancelled','taken_back'))
      UNION ALL SELECT o.*, 'taken_back' FROM orders o WHERE o.status = 'ready' AND EXISTS (SELECT 1 FROM audit_log a WHERE a.target = o.id AND a.action = 'order.delivered_undo' AND a.at >= ?1 AND a.at <= strftime('%Y-%m-%dT%H:%M:%SZ','now','-${TAKEN_BACK_H} hours'))
        AND NOT EXISTS (SELECT 1 FROM order_confirms c WHERE c.order_id = o.id AND c.ask IN ('cancelled','taken_back'))
      UNION ALL SELECT o.*, 'refunded' FROM orders o WHERE o.status = 'refunded' AND ${HANDED("o")}
        AND EXISTS (SELECT 1 FROM refunds r WHERE r.order_id = o.id AND r.status = 'succeeded' AND r.detail = 'counter' AND r.updated_at >= ?1 AND r.updated_at <= ${ready})
        AND NOT EXISTS (SELECT 1 FROM order_confirms c WHERE c.order_id = o.id AND c.ask = 'refunded')
    ) LIMIT ${ASK_BATCH}`).bind(since).all()).results; }
  catch (e) { if (/no such table/i.test(String(e && e.message))) return { asked: 0 }; throw e; }   // a database without migration 0018
  let asked = 0;
  for (const o of due) {
    // a ready or sent order cancelled (the expiry timer included) or a handover taken back: Dijji hears it too (the back office's
    // own cancel already sent this copy at the tap; the op makes this one a no-op then). Sent with or without a signing key.
    if (o.ask === "cancelled" || o.ask === "taken_back") await dijjiNote(env, `${o.ask === "cancelled" ? "cancel" : "takenback"}:${o.id}`, o.id, o.ask === "cancelled" ? `order ${o.id} was cancelled after it was ready or sent` : `order ${o.id}: a handover was taken back and not redone in a day`,
      [["Order", esc(o.id)], ["Total", money(o.total_cents)], ["Paid in so far", money(o.paid_cents || 0)], ...(o.ask === "cancelled" ? [["Cancelled by", esc(o.cancelled_by || "the store (timer)")], ["Reason", esc([o.cancel_reason, o.cancel_note].filter(Boolean).join(": ") || o.pay_status || "")]] : [])]);
    if (!keyed) continue;   // no signing key: nothing claimed, so these are asked once one is set
    // the row is the claim: only the run whose insert went in writes the email, so two runs never ask twice
    const claim = await db.prepare("INSERT OR IGNORE INTO order_confirms (order_id, ask) VALUES (?1, ?2)").bind(o.id, o.ask).run();
    if (!claim.meta.changes) continue;
    if (!strictAddr(o.email)) continue;   // no address we can mail: counted as "no email" on the statement
    await sendAsk(env, o);
    asked++;
  }
  const again = keyed ? await askAgain(env) : 0, released = await releaseNotes(env);
  return { asked, ...(again ? { again } : {}), ...(released ? { released } : {}), ...(keyed ? {} : { off: KEY_OFF }) };
}
// Write one question's email and point the question at that exact emails row (writeEmail's own id, never a lookup).
async function sendAsk(env, o, sendKey) {
  const db = env.DB, items = (await db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY sku").bind(o.id).all()).results;
  const mail = await writeEmail(env, o.id, o.email, { ...await confirmMail(env, o, items, o.ask), ...(sendKey ? { send_key: sendKey } : {}) });
  if (mail) await db.prepare("UPDATE order_confirms SET email_id = ?3 WHERE order_id = ?1 AND ask = ?2 AND answer IS NULL").bind(o.id, o.ask, mail).run();
  return mail;
}
// A question claimed whose email never went out: asked again, never stuck. Only when there is no email row, or its row will never be
// tried again (next_try_at NULL: held while mail was off, or it gave up). A row still held or failed with a try booked belongs to
// retryEmails, so it is never written a second time beside it (review 2026-12-16: two sends with two keys). The new email reuses the
// old row's send key, so the mail service sees the same request. Five minutes' grace so a question still being written is left alone;
// a month at most.
async function askAgain(env) {
  const db = env.DB;
  const list = (await db.prepare(`SELECT o.*, c.ask AS ask, c.email_id AS old_email, (SELECT e.send_key FROM emails e WHERE e.id = c.email_id) AS old_key FROM order_confirms c JOIN orders o ON o.id = c.order_id
    WHERE c.answer IS NULL AND c.asked_at <= strftime('%Y-%m-%dT%H:%M:%SZ','now','-5 minutes') AND c.asked_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days') AND o.email LIKE '%_@_%'
      AND (c.email_id IS NULL OR EXISTS (SELECT 1 FROM emails e WHERE e.id = c.email_id AND e.status IN ('held','failed') AND e.next_try_at IS NULL)) ORDER BY c.asked_at DESC LIMIT ${ASK_BATCH}`).all()).results;
  let n = 0;
  for (const o of list) {
    if (!strictAddr(o.email)) continue;
    const mail = await sendAsk(env, o, o.old_key);
    if (!mail) continue;
    if (o.old_email) await db.prepare("UPDATE emails SET detail = ?2 WHERE id = ?1 AND status IN ('held','failed') AND next_try_at IS NULL").bind(o.old_email, `replaced by email #${mail}`).run();
    n++;
  }
  return n;
}

// ---------- the customer's answer ----------
const PAGE_HEAD = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" };
const page = (env, title, inner, status = 200) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | ${esc(env.SITE_NAME || "One Stop Shop")}</title></head>
<body style="margin:0;background:#f4f0e8;font-family:Arial,Helvetica,sans-serif;color:#1b1713;line-height:1.5"><main style="max-width:480px;margin:0 auto;padding:40px 20px">
<p style="font-weight:800;letter-spacing:.02em;margin:0 0 24px">ONE STOP <span style="color:#e0291c">SHOP</span></p><h1 style="font-size:24px;line-height:1.2;margin:0 0 12px">${esc(title)}</h1>${inner}</main></body></html>`, { status, headers: PAGE_HEAD });
const BTN = "display:block;width:100%;margin:16px 0 0;padding:14px;font:700 16px Arial,Helvetica,sans-serif;background:#17110d;color:#fff;border:0;border-radius:4px;cursor:pointer";
// GET shows one button and changes nothing (mail scanners open links on their own; a GET that recorded an answer would let them
// answer for the customer). POST records the answer, once.
export async function confirmRoute(request, env, url) {
  const id = (url.pathname.match(/^\/confirm\/([A-Z0-9]{3,12})$/) || [])[1], ask = url.searchParams.get("a") || "", choice = url.searchParams.get("c") || "", k = url.searchParams.get("k") || "";
  const dead = () => page(env, "This link does not work", `<p>Check that the whole link was copied from the email, or call the counter at 519-255-2222.</p>`, 404);
  if (!id || !CHOICES[ask] || !CHOICES[ask].includes(choice) || !/^[a-f0-9]{32}$/.test(k)) return dead();
  const want = await confirmToken(env, id, ask, choice);   // null without a signing key: every link is refused
  if (!want || !sameText(want, k)) return dead();
  const db = env.DB, row = await db.prepare("SELECT answer, answered_at FROM order_confirms WHERE order_id = ? AND ask = ?").bind(id, ask).first().catch(() => null);
  if (!row) return dead();
  const thanks = () => page(env, "Thank you", `<p>We have your answer for order ${esc(id)}. You can close this page.</p>`);
  if (row.answer) return page(env, "We already have your answer", `<p>Each link works once, and order ${esc(id)} is already answered. Thank you. Questions? Call the counter at 519-255-2222.</p>`, 409);
  const asksNote = FLAG_ANSWERS.includes(choice);
  if (request.method === "GET" || request.method === "HEAD") {
    const action = `/confirm/${id}?a=${ask}&amp;c=${choice}&amp;k=${k}`;
    const lead = choice === "right" ? `Tap below to tell us you got order ${esc(id)}.` : choice === "wrong" ? `Sorry about that. Tell us what went wrong with order ${esc(id)}, if you like, then send.`
      : choice === "got_it" ? `Tell us you got order ${esc(id)}. A few words on when or how help us, if you like.`
      : choice === "refunded" ? `Tap below to tell us you got the money back for order ${esc(id)}.`
      : choice === "not_refunded" ? `Sorry about that. Tell us you paid for order ${esc(id)} and got neither the order nor the money back. A few words help us, if you like.`
      : `Tap below to tell us you did not get order ${esc(id)}.`;
    return page(env, SAY[choice], `<p>${lead}</p><form method="post" action="${action}">${asksNote ? `<label style="display:block;font-weight:700;margin:16px 0 6px" for="note">Anything to add (optional)</label><textarea id="note" name="note" maxlength="500" rows="4" style="width:100%;box-sizing:border-box;font:16px Arial,Helvetica,sans-serif;padding:10px;border:1px solid #b9b0a2;border-radius:4px"></textarea>` : ""}<button type="submit" style="${BTN}">Send: ${esc(SAY[choice])}</button></form>`);
  }
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, POST" } });
  if (+(request.headers.get("content-length") || 0) > 4096) return page(env, "That is too long", `<p>Keep the note under 500 characters and send it again.</p>`, 413);
  const form = await request.formData().catch(() => null), raw = asksNote && form ? String(form.get("note") || "") : "";
  const note = raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, 500) || null;
  // one statement decides: the answer goes in only while there is none, so a second tap (or the other link) changes nothing
  const res = await db.batch([
    db.prepare(`UPDATE order_confirms SET answer = ?3, note = ?4, answered_at = ${NOW} WHERE order_id = ?1 AND ask = ?2 AND answer IS NULL`).bind(id, ask, choice, note),
    db.prepare("INSERT INTO audit_log (actor, action, target, before, after) SELECT 'customer (email link)', 'order.customer_answer', ?1, NULL, ?2 WHERE changes() = 1").bind(id, JSON.stringify({ ask, answer: choice, ...(note ? { note: true } : {}) })),
  ]);
  if (!res[0].meta.changes) return page(env, "We already have your answer", `<p>Each link works once, and order ${esc(id)} is already answered. Thank you.</p>`, 409);
  // the two answers that are red flags reach Dijji at once
  if (FLAG_ANSWERS.includes(choice)) await dijjiNote(env, `answer:${id}:${ask}`, id, choice === "got_it" ? `the customer says they GOT order ${id}, which the shop ${ask === "cancelled" ? "cancelled" : "marked not handed over"}`
      : choice === "not_refunded" ? `the customer says they PAID for order ${id} and got no refund, though the shop recorded one at the till` : `the customer says something is wrong with order ${id}`,
    [["Order", esc(id)], ["Answer", esc(SAY[choice])], ...(note ? [["Their note", esc(note)]] : [])]);
  return thanks();
}

// ---------- Dijji's own route ----------
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow" } });
export async function dijjiRoute(request, env, url) {
  const dk = keyOf(env.DIJJI_KEY); if (!dk) return json({ error: "Not set up." }, 503);   // DIJJI_KEY only here (optional): blank counts as unset
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  if (!(await sameSecret(request.headers.get("X-Dijji-Key") || "", dk))) { console.error(JSON.stringify({ at: "dijji", problem: "wrong key" })); return json({ error: "Wrong key." }, 401); }
  const mo = monthOf(url.searchParams.get("month")); if (!mo) return json({ error: "Month looks like 2026-11." }, 400);
  const s = await statement(env.DB, mo), sent = await env.DB.prepare("SELECT sent_at, sales_cents, dijji_cents, sent_to FROM dijji_statements WHERE period = ?").bind(mo).first().catch(() => null);
  if (url.searchParams.get("format") === "csv") return new Response(statementCsv(s), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="dijji-statement-${mo}.csv"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  return json({ ...s, sent });
}

// ---------- the monthly email ----------
const parts = ms => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms)).filter(p => p.type !== "literal").map(p => [p.type, p.value]));
export const lastMonth = ms => { const p = parts(ms), y = +p.year, m = +p.month; return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`; };
const shopInbox = async (env, db) => { const s = await db.prepare("SELECT value FROM settings WHERE key = 'shop_email'").first("value").catch(() => null); return strictAddr(s) ? s : strictAddr(env.OWNER_EMAIL) ? env.OWNER_EMAIL : ""; };   // as alerts.js
export function statementMail(env, s) {
  const site = env.SITE_NAME || "One Stop Shop", c = s.confirmations, f = s.flags, fu = s.funnel;
  const mo = s.month ? new Date(s.month + "-15T12:00:00Z").toLocaleDateString("en-CA", { month: "long", year: "numeric", timeZone: "UTC" }) : `the week of ${s.period.replace(/^week:/, "")}`;
  const ids = list => list.map(x => x.id).join(", ") || "none";
  const rows = [["Orders placed", String(s.orders_placed)], ["Delivered or collected", String(s.delivered_or_collected)], ["Sales", money(s.sales_cents)], [`Dijji's ${s.cut.rate_bp / 100}%`, money(s.dijji_cents), true],
    ["Cancelled", `${s.cancelled.count}${s.cancelled.count ? ` (${Object.entries(s.cancelled.reasons).map(([k, v]) => `${esc(k)} ${v}`).join(", ")})` : ""}`],
    ["Customers after handover", `yes ${c.handed.right}, wrong ${c.handed.wrong}, no answer ${c.handed.no_answer}, no email ${c.handed.no_email}`],
    ["Customers after a cancel", `got it ${c.cancelled.got_it}, didn't ${c.cancelled.not_got}, no answer ${c.cancelled.no_answer}`],
    ["Customers after a till refund", `refunded ${c.refunded.refunded}, paid and kept nothing ${c.refunded.not_refunded}, no answer ${c.refunded.no_answer}`],
    ...(f.confirmations_off.length ? [["Customer confirmations", esc(KEY_OFF)]] : []),
    ["Says they got a cancelled order", esc(ids(f.got_it_on_cancelled))], ["Says the till refund never came", esc(ids(f.not_refunded))], ["Says something is wrong", esc(ids(f.something_wrong))], ["Cancelled after ready or sent", esc(ids(f.cancelled_after_ready))],
    ["Marked paid by the owner", esc(ids(f.paid_by_owner))], ["Money ticked in short", esc(ids(f.paid_short))], ["Given back after handover", esc(f.refunded_after_handover.map(x => `${x.id} ${money(x.amount_cents)}`).join(", ") || "none")],
    ["Paid, not collected after 24 hours", esc(ids(f.paid_not_collected))], ["Shisha put back after money was recorded", esc(ids(f.shisha_back_paid))],
    ["Cart views, checkouts started", `${fu.cart}, ${fu.checkout}`], ["Orders placed, calls tapped", `${fu.order}, ${fu.call}`], ["Orders per checkout started", fu.orders_per_checkout === null ? "no checkouts" : String(fu.orders_per_checkout)]];
  const csv = statementCsv(s), heading = `Online sales, ${esc(mo)}`, intro = `Dijji's cut is ${s.cut.rate_bp / 100}% of ${esc(s.cut.basis)}, on orders handed over and paid. Windsor time. The spreadsheet copy is below.`;
  return { kind: "new_order", subject: `${site}: ${s.month ? "online sales statement" : "weekly digest"} for ${mo}, Dijji ${money(s.dijji_cents)}`,
    html: frame(site, heading, intro, rows, `<pre style="white-space:pre-wrap;font:12px/1.4 Menlo,Consolas,monospace;color:#1b1713">${esc(csv)}</pre>`), body: `${plain(heading, intro, rows, "")}\n\n${csv}` };
}
// The daily cron (0 8 * * *, 3 or 4 am in Windsor). Sends last month's statement once: the dijji_statements row is the claim, written
// with the figures before any email, so a second run or the other Worker finds it and stops. While mail is off nothing is claimed,
// and the first day mail is on that month sends it (a late statement beats none); the API route has it every day either way.
export async function monthlySend(env, now = Date.now()) {
  const db = env.DB;
  if (!canSend(env)) return { skipped: env.LIVE === "1" ? "mail is off" : "not the live Worker" };
  const month = lastMonth(now);
  if (await db.prepare("SELECT 1 AS y FROM dijji_statements WHERE period = ?").bind(month).first("y").catch(() => 1)) return { skipped: "already sent", month };
  const to = [await shopInbox(env, db), strictAddr(env.DIJJI_EMAIL) ? env.DIJJI_EMAIL : ""].filter(Boolean);
  if (!to.length) return { skipped: "no address to send to", month };
  const s = await statement(db, month, { keyMissing: !linkSecret(env) });
  const claim = await db.prepare("INSERT OR IGNORE INTO dijji_statements (period, sales_cents, dijji_cents, sent_to, snapshot) VALUES (?1, ?2, ?3, ?4, ?5)").bind(month, s.sales_cents, s.dijji_cents, to.join(", "), JSON.stringify(s)).run();
  if (!claim.meta.changes) return { skipped: "already sent", month };
  const mail = statementMail(env, s);
  for (const addr of [...new Set(to)]) await writeEmail(env, null, addr, mail);
  console.log(JSON.stringify({ at: "dijji-statement", month, sent_to: to.length, sales_cents: s.sales_cents, dijji_cents: s.dijji_cents }));
  return { sent: to.length, month };
}

// The weekly digest (lead, 2026-12-16): every Monday on the daily cron, the seven days Monday to Sunday just gone, to DIJJI_EMAIL only.
// Claimed per week (period 'week:<Monday>') like the monthly statement, so it never sends twice; a Monday with mail off is made up on
// the first later day of that week that mail is on.
export const weekBefore = ms => { const p = parts(ms), t = Date.UTC(+p.year, +p.month - 1, +p.day), dow = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - (dow + 7) * 864e5).toISOString().slice(0, 10); };
export async function weeklySend(env, now = Date.now()) {
  const db = env.DB;
  if (!canSend(env)) return { skipped: env.LIVE === "1" ? "mail is off" : "not the live Worker" };
  if (!strictAddr(env.DIJJI_EMAIL)) return { skipped: "no DIJJI_EMAIL" };
  const monday = weekBefore(now), period = "week:" + monday, [y, m, d] = monday.split("-").map(Number);
  if (await db.prepare("SELECT 1 AS y FROM dijji_statements WHERE period = ?").bind(period).first("y").catch(() => 1)) return { skipped: "already sent", period };
  const iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
  const s = { ...await statementFor(db, iso(dayStart(y, m, d)), iso(dayStart(y, m, d + 7)), period, { keyMissing: !linkSecret(env) }) };
  const claim = await db.prepare("INSERT OR IGNORE INTO dijji_statements (period, sales_cents, dijji_cents, sent_to, snapshot) VALUES (?1, ?2, ?3, ?4, ?5)").bind(period, s.sales_cents, s.dijji_cents, env.DIJJI_EMAIL, JSON.stringify(s)).run();
  if (!claim.meta.changes) return { skipped: "already sent", period };
  await writeEmail(env, null, env.DIJJI_EMAIL, statementMail(env, s));
  return { sent: 1, period };
}

// ---------- instant copies to Dijji ----------
// One short email to DIJJI_EMAIL per event. The op is claimed first (dijji_notes), so the same event seen by two paths (the cancel
// tap and the sweep, two Workers, a retried request) emails once. Never throws: a mail problem must not undo an order or a tap.
// order_id is left off the email row, so the copy is not listed with the customer's emails on the order sheet.
export async function dijjiNote(env, op, orderId, what, rows = []) {
  try {
    if (!strictAddr(env.DIJJI_EMAIL)) return false;
    const key = String(op).slice(0, 120), db = env.DB;
    const site = env.SITE_NAME || "One Stop Shop", flag = !/^placed:/.test(key), heading = `${flag ? "Flag: " : "New order: "}${esc(what)}`;
    const mail = { kind: "new_order", subject: `Dijji copy: ${site}, ${flag ? "FLAG, " : ""}${what}`.slice(0, 180), html: frame(site, heading, flag ? "A red flag on the shop's online orders, as it happened." : "An order was just placed online, copied to Dijji before anyone at the shop could change it.", rows, "Sent to Dijji only. The monthly statement lists every one."), body: plain(heading.replace(/&[a-z#0-9]+;/gi, ""), flag ? "A red flag on the shop's online orders, as it happened." : "An order was just placed online.", rows, "") };
    if (!canSend(env)) {
      // not the live Worker with mail on: nothing is claimed. The copy is kept, held, carrying its op, and the live Worker's next
      // sweep claims and sends it (releaseNotes). Kept once per op.
      if (await db.prepare("SELECT 1 AS y FROM dijji_notes WHERE op = ?").bind(key).first("y")) return false;
      if (await db.prepare("SELECT 1 AS y FROM emails WHERE status = 'held' AND order_id IS NULL AND detail = ?").bind(PENDING + key).first("y")) return false;
      const held = await writeEmail({ ...env, RESEND_API_KEY: "" }, null, env.DIJJI_EMAIL, mail);
      if (held) await db.prepare("UPDATE emails SET detail = ?2 WHERE id = ?1 AND status = 'held'").bind(held, PENDING + key).run();
      return false;
    }
    const claim = await db.prepare("INSERT OR IGNORE INTO dijji_notes (op, order_id) VALUES (?1, ?2)").bind(key, orderId || null).run();
    if (!claim.meta.changes) return false;
    const sent = await writeEmail(env, null, env.DIJJI_EMAIL, mail);
    if (sent) await db.prepare("UPDATE dijji_notes SET email_id = ?2 WHERE op = ?1").bind(key, sent).run();
    return true;
  } catch (e) { console.error(JSON.stringify({ at: "dijji-note", op, message: String(e && e.message || e) })); return false; }
}
const PENDING = "dijji op: ";
// The live Worker's sweep (askConfirms, every 10 minutes): notes kept by a Worker that could not send are claimed and sent now, and
// a claimed note whose email is missing, or held and never to be tried again (next_try_at NULL: written while mail was off), is sent
// again (five minutes' grace for one still being written; a month at most). A held row with a retry booked belongs to retryEmails, so it
// is never written a second time beside it, and the new email reuses the old row's send key, as askAgain does (review 2, 2026-12-16).
export async function releaseNotes(env) {
  if (!canSend(env) || !strictAddr(env.DIJJI_EMAIL)) return 0;
  const db = env.DB, site = env.SITE_NAME || "One Stop Shop", MONTH = "strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days')";
  let n = 0;
  const kept = (await db.prepare(`SELECT id, subject, html, body, detail FROM emails WHERE status = 'held' AND order_id IS NULL AND detail LIKE '${PENDING}%' AND at >= ${MONTH} ORDER BY id LIMIT ${ASK_BATCH}`).all()).results;
  for (const e of kept) {
    const op = e.detail.slice(PENDING.length), oid = ((op.split(":")[1] || "").match(/^[A-Z0-9]{3,12}$/) || [null])[0];
    const claim = await db.prepare("INSERT OR IGNORE INTO dijji_notes (op, order_id) VALUES (?1, ?2)").bind(op, oid).run();
    let sent = null;
    if (claim.meta.changes) {
      sent = await writeEmail(env, null, env.DIJJI_EMAIL, { kind: "new_order", subject: e.subject, html: e.html, body: e.body });
      if (sent) await db.prepare("UPDATE dijji_notes SET email_id = ?2 WHERE op = ?1").bind(op, sent).run();
      n++;
    }
    await db.prepare("UPDATE emails SET status = 'failed', detail = ?2 WHERE id = ?1 AND status = 'held'").bind(e.id, `dijji copy handed to the live Worker: ${op}${sent ? `, sent as email #${sent}` : ", already sent"}`.slice(0, 200)).run();
  }
  const stuck = (await db.prepare(`SELECT n.op, n.order_id, n.email_id, e.subject, e.html, e.body, e.send_key AS old_key FROM dijji_notes n LEFT JOIN emails e ON e.id = n.email_id
    WHERE n.at <= strftime('%Y-%m-%dT%H:%M:%SZ','now','-5 minutes') AND n.at >= ${MONTH} AND (n.email_id IS NULL OR (e.status = 'held' AND e.next_try_at IS NULL)) ORDER BY n.at LIMIT ${ASK_BATCH}`).all()).results;
  for (const x of stuck) {
    const what = `${x.op} (sent late)`, rows = [["Event", esc(x.op)], ["Order", esc(x.order_id || "")]];
    const mail = x.subject ? { kind: "new_order", subject: x.subject, html: x.html, body: x.body }
      : { kind: "new_order", subject: `Dijji copy: ${site}, FLAG, ${what}`.slice(0, 180), html: frame(site, `Flag: ${esc(what)}`, "A Dijji copy whose email could not be written when it happened.", rows, "Sent to Dijji only."), body: plain(`Flag: ${what}`, "A Dijji copy whose email could not be written when it happened.", rows, "") };
    const sent = await writeEmail(env, null, env.DIJJI_EMAIL, { ...mail, ...(x.old_key ? { send_key: x.old_key } : {}) });
    if (!sent) continue;
    await db.prepare("UPDATE dijji_notes SET email_id = ?2 WHERE op = ?1").bind(x.op, sent).run();
    if (x.email_id) await db.prepare("UPDATE emails SET detail = ?2 WHERE id = ?1 AND status = 'held' AND next_try_at IS NULL").bind(x.email_id, `replaced by email #${sent}`).run();
    n++;
  }
  return n;
}
// The copy of a new order, called by src/checkout.js the moment it is written (any payment way), and the day's order count.
export async function orderPlacedNote(env, o, units) {
  await countFunnel(env.DB, "order").catch(() => {});
  return dijjiNote(env, "placed:" + o.id, o.id, `order ${o.id}, ${money(o.subtotal_cents)} in items`,
    [["Order", esc(o.id)], ["Items", String(units)], ["Items subtotal", money(o.subtotal_cents)], ["Total", money(o.total_cents)], ["How", esc(o.method === "pickup" ? "pickup" : o.ship_service === "Local delivery" ? "local delivery" : "shipping")],
      ["Pays by", esc(o.pay_method === "card" ? "card" : o.pay_choice === "etransfer" ? "e-transfer" : o.pay_choice === "cash" ? "cash at the door" : "at the counter")]]);
}
// Money recorded by someone other than the driver at the door, or for less than the total (called by src/shopapp.js and src/pay.js
// after the change went in). `key` is the event's own id (the tap's op), so a replayed tap never emails twice.
// always: every tick of this kind is copied, whoever made it (a counter "paid" on a pickup not yet collected, src/pay.js).
export async function moneyNote(env, { id, key, by, owner, amount_cents, total_cents, paid_before = 0, how, always = false }) {
  const short = paid_before + amount_cents < total_cents;
  if (!owner && !short && !always) return false;
  return dijjiNote(env, `money:${id}:${key}`, id, `order ${id}: ${how}${owner ? " by the owner" : ""}${short ? `, ${money(total_cents - paid_before - amount_cents)} short of the total` : ""}`,
    [["Order", esc(id)], ["Recorded", money(amount_cents)], ["Order total", money(total_cents)], ["By", esc(by)]]);
}

// ---------- the funnel ----------
export const FUNNEL = ["cart", "checkout", "call"];   // what the page may send; 'order' is counted by the server only
export const BEACON_LIMITS = { perPlace: 60, perBlock: 120 };   // a day, like the questionnaire's limits (worker.js INTAKE_LIMITS)
const today = (ms = Date.now()) => { const p = parts(ms); return `${p.year}-${p.month}-${p.day}`; };
export const countFunnel = (db, event, ms = Date.now()) => db.prepare("INSERT INTO funnel_days (day, event, n) VALUES (?1, ?2, 1) ON CONFLICT(day, event) DO UPDATE SET n = n + 1").bind(today(ms), event).run();
// POST {"e":"cart"|"checkout"|"call"}. Same-origin JSON only (like the questionnaire). Each address (IPv4, or IPv6 by its /56) counts
// at most 60 a day and its /48 120, held as keyed hashes in login_attempts ('b:' and 'c:' rows, deleted after a day by pruneGuards),
// never the address. The count and its limit row go in one batch: the count only if the limit let the row in. Always 204.
export async function beaconRoute(request, env) {
  const none = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  const site = request.headers.get("Sec-Fetch-Site"), from = request.headers.get("Origin");
  if ((site && site !== "same-origin") || (from && from !== new URL(request.url).origin)) return new Response(null, { status: 403 });
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json") || +(request.headers.get("content-length") || 0) > 200) return new Response(null, { status: 415 });
  const e = (await request.json().catch(() => ({})))?.e;
  if (!FUNNEL.includes(e)) return new Response(null, { status: 400 });
  const db = env.DB, who = "b:" + await keyedHash(env, "beacon", sourceOf(request)), block = "c:" + await keyedHash(env, "beacon", "block|" + sourceOf(request, 48));
  const DAY = "strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')";
  await db.batch([
    db.prepare(`INSERT INTO login_attempts (who, ok) SELECT ?1, 0 WHERE (SELECT COUNT(*) FROM login_attempts WHERE who = ?1 AND at >= ${DAY}) < ?3 AND (SELECT COUNT(*) FROM login_attempts WHERE who = ?2 AND at >= ${DAY}) < ?4`).bind(who, block, BEACON_LIMITS.perPlace, BEACON_LIMITS.perBlock),
    db.prepare("INSERT INTO login_attempts (who, ok) SELECT ?1, 0 WHERE changes() = 1").bind(block),
    db.prepare("INSERT INTO funnel_days (day, event, n) SELECT ?1, ?2, 1 WHERE changes() = 1 ON CONFLICT(day, event) DO UPDATE SET n = n + 1").bind(today(), e),
  ]).catch(err => console.error(JSON.stringify({ at: "beacon", message: String(err && err.message || err) })));
  return none;
}
