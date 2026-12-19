// Alerts from the owner app (dashboard-council/PLAN.md section 7), behind one small interface:
//   queueAlert(db, { audience, kind, order_id, body, delay_s, ... })  -> a statement that writes one row to the outbox (alerts)
//   flushAlerts(env)                                                  -> sends what is due through the channels this Worker has
//
// Channels (roadmap 1.3; launch/alerts-provider/RESEARCH.md: Twilio, Telnyx, Sinch and AWS all refuse tobacco shops):
//   owner rows ("sms", audience owner)  a push to the owner's phone through Pushover (PUSHOVER_TOKEN + PUSHOVER_USER, secrets the
//                                       owner makes; we never create them). A new order rings as an emergency push: it repeats
//                                       until he opens it. If the push keeps failing, or no push keys exist but the mail service
//                                       does, the shop inbox gets it by email instead (src/email.js writeEmail).
//   customer rows ("sms", audience customer)  sent by a person from the shop's own phone: the app's "Text them" button opens
//                                       Messages with the words filled in (public/shop-app.js). Rows wait in the outbox until then.
//   shop rows (the shop's screen)       the app shows the order card itself, so the row is closed as shown.
//   email rows                          through the shop's mail service once it is set up (src/email.js mailReady).
//   SMS by a provider stays behind its own switch (SMS_PROVIDER=twilio, ALERTS_LIVE=1 and the Twilio secrets). Off for this shop.
//
// A row no channel on this Worker can send stays 'waiting', never 'dry_run': the preview and live Workers share one database,
// so a Worker without the keys must leave the row for one that has them. A failed send is tried again (1, 5 and 15 minutes
// later); after MAX_TRIES it is 'failed' and an owner row falls back to the shop email. Tries are counted in `detail`
// ("try 2: Pushover answered 500"), so no database change is needed.
import { mailReady, writeEmail, strictAddr, frame, plain, esc } from "./email.js";

const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ','now')";
export const smsReady = env => env.SMS_PROVIDER === "twilio" && !!(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM) && env.ALERTS_LIVE === "1";
export const pushReady = env => !!(env.PUSHOVER_TOKEN && env.PUSHOVER_USER);
export const UNDO_S = 10;
export const MAX_TRIES = 4;
const RETRY_MIN = [1, 5, 15], FALLBACK_MIN = 15, LEASE_MIN = 5;
export const STALE_H = 24;   // owner alerts older than this are closed, never pushed: no flood of old emergencies when the keys arrive
// Canada's anti-spam law (CASL): every text to a customer says how to stop them. Order texts are transactional, but the line is cheap.
export const OPT_OUT = "Reply STOP to opt out.";
export const optOut = body => { const b = String(body || "").trim(); return /reply stop/i.test(b) ? b.slice(0, 640) : `${b.slice(0, 640 - OPT_OUT.length - 1)} ${OPT_OUT}`; };

// One outbox row. `delay_s` holds it back (the Undo window); `at_iso` holds it until a set time (quiet hours).
export function queueAlert(db, { channel = "sms", audience, recipient = "", kind, order_id = null, body, delay_s = 0, at_iso = null, op = null, actor = "store" }) {
  const after = at_iso ? "?7" : `strftime('%Y-%m-%dT%H:%M:%SZ','now','+${Math.max(0, Math.round(delay_s))} seconds')`;
  return db.prepare(`INSERT INTO alerts (channel, audience, recipient, kind, order_id, body, send_after, op, actor) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ${after}, ?8, ?9)`)
    .bind(channel, audience, String(recipient || ""), kind, order_id, audience === "customer" ? optOut(body) : String(body).slice(0, 640), at_iso, op, actor);
}

// ---- the provider calls. Each answers { ok } or { ok: false, why, final } (final: trying again cannot help) ----
const linkOf = body => (String(body).match(/https?:\/\/\S+$/) || [""])[0];
const textOf = body => String(body).replace(/\s*https?:\/\/\S+$/, "") || String(body);
// One Pushover account per store (owner 2026-12-13). The push title names the store (settings store_location, default Wyandotte, the
// account live now on PUSHOVER_TOKEN + PUSHOVER_USER). A second store gets its own pair later as PUSHOVER_TOKEN_<PLACE> and
// PUSHOVER_USER_<PLACE> (PUSHOVER_USER_LAUZON): when both are set for the location in settings they are used, else the shared pair.
export const DEFAULT_LOCATION = "Wyandotte";
export const pushKeys = (env, location) => { const k = String(location || "").toUpperCase().replace(/[^A-Z]/g, "");
  return k && env["PUSHOVER_TOKEN_" + k] && env["PUSHOVER_USER_" + k] ? { token: env["PUSHOVER_TOKEN_" + k], user: env["PUSHOVER_USER_" + k] } : { token: env.PUSHOVER_TOKEN, user: env.PUSHOVER_USER }; };
// What each owner push's button says: the order's page, or the back office for stock pushes (src/team.js)
const URL_TITLE = { low_stock: "Open the back office", count_reminder: "Open the back office" };
// Pushover (https://pushover.net/api): priority 2 repeats every `retry` seconds until he opens it, for at most `expire` seconds.
// Only a new delivery order is urgent; every team push (src/team.js) is normal priority.
async function sendPush(env, a, location = DEFAULT_LOCATION) {
  const urgent = a.kind === "new_order", link = linkOf(a.body), keys = pushKeys(env, location);
  let test = false; try { const r = await env.DB.prepare("SELECT key, value FROM settings WHERE key IN ('orders_test', 'orders_online')").all(); const t = Object.fromEntries((r.results || []).map(x => [x.key, x.value])); test = t.orders_test === "1" && t.orders_online === "0"; } catch {}   // test mode (live paused, preview taking orders): every push says so; once live reopens no push is ever called a test (T3 job 72)
  const form = new URLSearchParams({ token: keys.token, user: keys.user, title: `${test ? "TEST - " : ""}One Stop Shop ${location}`.trim(), message: (test ? "TEST ONLY, not a real customer. " : "") + textOf(a.body),
    priority: urgent ? "2" : "0", ...(urgent ? { retry: "60", expire: "3600", sound: "persistent" } : {}), ...(link ? { url: link, url_title: URL_TITLE[a.kind] || (a.order_id ? "Open the order" : "Open the back office") } : {}) });
  const r = await fetch("https://api.pushover.net/1/messages.json", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form, signal: AbortSignal.timeout(10000) });
  if (r.ok) return { ok: true };
  const why = (await r.json().catch(() => null))?.errors;
  return { ok: false, why: `Pushover answered ${r.status}${Array.isArray(why) ? ": " + why.join("; ").slice(0, 120) : ""}`, final: r.status >= 400 && r.status < 500 && r.status !== 429 };
}
// The owner's "Send a test push" (App settings): one normal-priority push straight through Pushover, never through the outbox,
// at most one a minute (settings 'team_test_push_at', claimed in one statement so two taps cannot both send). Answers
// { ok, message } with the words to show: sent, Pushover's own error, "Pushover keys not set", or the wait.
export const TEST_PUSH_GAP_S = 60;
export async function testPush(env, actor = "owner") {
  const db = env.DB, location = (await db.prepare("SELECT value FROM settings WHERE key = 'store_location'").first("value").catch(() => null)) || DEFAULT_LOCATION;
  const keys = pushKeys(env, location); if (!keys.token || !keys.user) return { ok: false, code: "no_keys", message: "Pushover keys not set." };
  const claim = await db.prepare(`INSERT INTO settings (key, value, updated_by, updated_at) VALUES ('team_test_push_at', ${NOW}, ?1, ${NOW})
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at WHERE settings.value <= strftime('%Y-%m-%dT%H:%M:%SZ','now','-${TEST_PUSH_GAP_S} seconds')`).bind(String(actor)).run();
  if (!claim.meta.changes) return { ok: false, code: "wait", message: "A test push went less than a minute ago. Try again in a minute." };
  let r; try { r = await sendPush(env, { kind: "test", order_id: null, body: `${`One Stop Shop ${location}`.trim()}: test, alerts are working` }, location); } catch (e) { r = { ok: false, why: String(e && e.message || e).slice(0, 200) }; }
  return r.ok ? { ok: true, message: "Sent. Check the phone." } : { ok: false, code: "pushover", message: r.why };
}
async function sendSms(env, to, body) {
  const form = new URLSearchParams({ To: to, From: env.TWILIO_FROM, Body: body });
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID)}/Messages.json`, { method: "POST",
    headers: { Authorization: "Basic " + btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`), "Content-Type": "application/x-www-form-urlencoded" }, body: form, signal: AbortSignal.timeout(10000) });
  return r.ok ? { ok: true } : { ok: false, why: `Twilio answered ${r.status}`, final: r.status >= 400 && r.status < 500 && r.status !== 429 };
}
const phoneOk = p => /^\+?\d{10,15}$/.test(String(p || "").replace(/[\s()-]/g, ""));
const shopInbox = async (env, db) => { const s = await db.prepare("SELECT value FROM settings WHERE key = 'shop_email'").first("value").catch(() => null); return strictAddr(s) ? s : strictAddr(env.OWNER_EMAIL) ? env.OWNER_EMAIL : ""; };
const HEADING = { new_order: "New order", out_for_delivery: "Sent for delivery", handed_over: "Delivered", new_pickup: "New pickup order", cancelled_order: "Order cancelled", not_collected: "Not picked up yet", low_stock: "Out of stock", count_reminder: "Today's count", etransfer_in: "E-transfer in" };
// The owner alert as an email to the shop inbox, through the order emails' own path (kept, retried and shown in the back office).
function alertMail(env, a, why) {
  const site = env.SITE_NAME || "One Stop Shop", link = linkOf(a.body), text = textOf(a.body);
  const heading = HEADING[a.kind] || "From the shop app", intro = `${esc(text)}${link ? ` <a href="${esc(link)}">${URL_TITLE[a.kind] || (a.order_id ? "Open the order" : "Open the back office")}</a>` : ""}`;
  return { kind: "new_order", subject: `${site}: ${text.slice(0, 90)}`, html: frame(site, heading, intro, [], `Sent by email because ${esc(why)}.`), body: plain(heading, `${text}${link ? " " + link : ""}`, [], `Sent by email because ${why}.`) };
}
async function emailFallback(env, db, a, why) {
  if (!mailReady(env)) return "no email service set up";
  const to = await shopInbox(env, db); if (!to) return "no shop email to send to";
  await writeEmail(env, a.order_id, to, alertMail(env, a, why));
  return `emailed the shop at ${to}`;
}

// Which due rows this Worker can do something with. Everything else stays 'waiting' for a Worker that can.
function canDo(env) {
  const push = pushReady(env), sms = smsReady(env), mail = mailReady(env);
  const parts = ["a.audience = 'shop'"];
  if (push || sms) parts.push("(a.channel = 'sms' AND a.audience = 'owner')");
  else if (mail) parts.push(`(a.channel = 'sms' AND a.audience = 'owner' AND a.send_after <= strftime('%Y-%m-%dT%H:%M:%SZ','now','-${FALLBACK_MIN} minutes'))`);
  if (sms) parts.push("(a.channel = 'sms' AND a.audience = 'customer')");
  if (mail) parts.push("a.channel = 'email'");
  return parts.join(" OR ");
}

// Due rows, oldest first, at most 50 a run. A row is claimed by a compare-and-set on its exact state before anything is sent, so
// two Workers (or two runs) never send one twice. The claim is a 5-minute lease: a Worker that stops mid-send leaves the row
// 'failed' with "try N: sending", and the next run after the lease takes it again as the next try.
export async function flushAlerts(env) {
  const db = env.DB;
  let due;
  try { due = (await db.prepare(`SELECT a.* FROM alerts a WHERE ((a.status = 'waiting' AND a.send_after <= ${NOW}) OR (a.status = 'failed' AND a.detail LIKE 'try %: sending' AND a.send_after <= ${NOW})) AND (${canDo(env)}) ORDER BY a.id LIMIT 50`).all()).results; }
  catch { return { tried: 0 }; }   // a database without migration 0015
  let tried = 0, sent = 0;
  // the store this Worker's pushes speak for (settings store_location; src/team.js), read once a run
  const location = due.some(a => a.audience === "owner") ? (await db.prepare("SELECT value FROM settings WHERE key = 'store_location'").first("value").catch(() => null)) || DEFAULT_LOCATION : DEFAULT_LOCATION;
  for (const a of due) {
    const claim = (status, detail, extra = "") => db.prepare(`UPDATE alerts SET status = ?2, detail = ?3${extra} WHERE id = ?1 AND status = ?4 AND COALESCE(detail, '') = ?5 AND send_after = ?6`)
      .bind(a.id, status, detail, a.status, a.detail || "", a.send_after).run().then(r => r.meta.changes > 0);
    if (a.audience === "shop") { await claim("sent", "shown on the shop's screen in the app", `, sent_at = ${NOW}`); continue; }
    if (a.channel === "email") {
      const to = strictAddr(a.recipient) ? a.recipient : await shopInbox(env, db);
      if (!to) { await claim("failed", "no email address to send to"); continue; }
      if (!(await claim("sent", "handed to the mail service", `, sent_at = ${NOW}`))) continue;
      await writeEmail(env, a.order_id, to, alertMail(env, a, "the shop app wrote it as an email")); sent++; continue;
    }
    // an owner row with no push or text service here goes by email (canDo let it through only once it has waited long enough)
    const way = a.audience === "owner" ? (pushReady(env) ? "push" : smsReady(env) && phoneOk(a.recipient) ? "sms" : "email") : "sms";
    // an alert written more than STALE_H hours ago never rings the phone: the order is already on the app's cards. Measured from
    // when it was written (retries and parking move send_after); STALE_H is longer than any quiet-hours wait (cut-off to 9 am)
    if (a.audience === "owner" && Date.now() - Date.parse(String(a.at).replace(/Z?$/, "Z")) > STALE_H * 3600e3) { await claim("failed", `too old to ring the phone (over ${STALE_H} hours); the order is in the app`); continue; }
    if (way === "email") {
      if (!(await claim("sent", "sending by email", `, sent_at = ${NOW}`))) continue;
      const said = await emailFallback(env, db, a, "no phone alert service is set up yet");
      if (/^emailed/.test(said)) { sent++; await db.prepare("UPDATE alerts SET status = 'sent', detail = ?2 WHERE id = ?1").bind(a.id, said).run(); continue; }
      // nowhere to send it yet: look again in an hour, so a stuck row never fills every run's batch
      await db.prepare(`UPDATE alerts SET status = 'waiting', detail = ?2, sent_at = NULL, send_after = strftime('%Y-%m-%dT%H:%M:%SZ','now','+60 minutes') WHERE id = ?1`).bind(a.id, said).run(); continue;
    }
    if (!phoneOk(a.recipient) && way === "sms") { await claim("failed", "no phone number to send to"); continue; }
    const n = (+((String(a.detail || "").match(/^try (\d+):/) || [])[1]) || 0) + 1;
    // a claim whose Worker stopped counts as a try, so the cap holds even when sends never report back
    if (n > MAX_TRIES) {   // claimed first, so two runs never both send the fallback email
      if (!(await claim("failed", `gave up after ${MAX_TRIES} tries that never reported back`, `, sent_at = ${NOW}`))) continue;
      const fell = a.audience === "owner" ? "; " + await emailFallback(env, db, a, "the phone alert never reported back") : "";
      if (fell) await db.prepare("UPDATE alerts SET detail = detail || ?2 WHERE id = ?1").bind(a.id, fell.slice(0, 300)).run();
      console.error(JSON.stringify({ at: "alerts", problem: "gave up", alert: a.id, tries: MAX_TRIES, fallback: fell })); continue; }
    if (!(await claim("failed", `try ${n}: sending`, `, send_after = strftime('%Y-%m-%dT%H:%M:%SZ','now','+${LEASE_MIN} minutes')`))) continue;
    tried++;
    let r; try { r = way === "push" ? await sendPush(env, a, location) : await sendSms(env, a.recipient, a.body); } catch (e) { r = { ok: false, why: String(e && e.message || e).slice(0, 200) }; }
    if (r.ok) { sent++; await db.prepare(`UPDATE alerts SET status = 'sent', detail = ?2, sent_at = ${NOW} WHERE id = ?1`).bind(a.id, `try ${n}: sent by ${way === "push" ? "Pushover" : "text"}`).run(); continue; }
    if (!r.final && n < MAX_TRIES) {
      await db.prepare(`UPDATE alerts SET status = 'waiting', detail = ?2, send_after = strftime('%Y-%m-%dT%H:%M:%SZ','now','+${RETRY_MIN[n - 1]} minutes') WHERE id = ?1`).bind(a.id, `try ${n}: ${r.why}`).run();
      continue;
    }
    const fell = a.audience === "owner" ? "; " + await emailFallback(env, db, a, `the phone alert failed (${r.why})`) : "";
    console.error(JSON.stringify({ at: "alerts", problem: "gave up", alert: a.id, kind: a.kind, tries: n, why: r.why, fallback: fell }));
    await db.prepare(`UPDATE alerts SET status = 'failed', detail = ?2, sent_at = ${NOW} WHERE id = ?1`).bind(a.id, `gave up after ${n} ${n === 1 ? "try" : "tries"}: ${r.why}${fell}`.slice(0, 400)).run();
  }
  return { tried, sent, due: due.length };
}
// After a tap that queued a text with an Undo window: wait the window out, then send what is still due.
export const flushSoon = (env, s = UNDO_S + 1) => new Promise(r => setTimeout(r, s * 1000)).then(() => flushAlerts(env)).catch(e => console.error(JSON.stringify({ at: "alerts", message: String(e && e.message || e) })));
