// Texts and emails from the owner app (dashboard-council/PLAN.md section 7), behind one small interface:
//   queueAlert(db, { audience, kind, order_id, body, delay_s, ... })  -> a statement that writes one row to the outbox (alerts)
//   flushAlerts(env)                                                  -> sends what is due, or files it as a dry run
// Nothing leaves until a provider is set up: SMS needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM (secrets), email
// needs the shop's mail service (src/email.js mailReady). Until then every due row turns 'dry_run' with the reason in detail,
// so the outbox shows exactly what would have gone, to whom, and when. A row waiting out its Undo window is 'waiting'.
const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ','now')";
export const smsReady = env => !!(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM) && env.ALERTS_LIVE === "1";
export const UNDO_S = 10;

// One outbox row. `delay_s` holds it back (the Undo window); `at_iso` holds it until a set time (quiet hours).
export function queueAlert(db, { channel = "sms", audience, recipient = "", kind, order_id = null, body, delay_s = 0, at_iso = null, op = null, actor = "store" }) {
  const after = at_iso ? "?7" : `strftime('%Y-%m-%dT%H:%M:%SZ','now','+${Math.max(0, Math.round(delay_s))} seconds')`;
  return db.prepare(`INSERT INTO alerts (channel, audience, recipient, kind, order_id, body, send_after, op, actor) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ${after}, ?8, ?9)`)
    .bind(channel, audience, String(recipient || ""), kind, order_id, String(body).slice(0, 640), at_iso, op, actor);
}

// The provider calls. Kept apart so a test or a later phase can swap them; neither runs while its keys are missing.
async function sendSms(env, to, body) {
  const form = new URLSearchParams({ To: to, From: env.TWILIO_FROM, Body: body });
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID)}/Messages.json`, { method: "POST",
    headers: { Authorization: "Basic " + btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`), "Content-Type": "application/x-www-form-urlencoded" }, body: form, signal: AbortSignal.timeout(10000) });
  return r.ok ? { ok: true } : { ok: false, why: `Twilio answered ${r.status}` };
}

// Due rows, oldest first, at most 50 a run. Each row is claimed by moving it out of 'waiting' first, so two runs never send one twice.
export async function flushAlerts(env) {
  const db = env.DB;
  let due;
  try { due = (await db.prepare(`SELECT * FROM alerts WHERE status = 'waiting' AND send_after <= ${NOW} ORDER BY id LIMIT 50`).all()).results; }
  catch { return { tried: 0 }; }   // a database without migration 0015
  let tried = 0;
  for (const a of due) {
    const live = a.channel === "sms" ? smsReady(env) && /^\+?\d{10,15}$/.test(a.recipient.replace(/[\s()-]/g, "")) : false;   // email alerts stay in the outbox (the order emails cover the shop inbox)
    if (!live) {
      const why = a.channel === "sms" ? (smsReady(env) ? "no phone number to send to" : "dry run: no Twilio account yet") : "dry run: alert emails are not switched on";
      await db.prepare(`UPDATE alerts SET status = 'dry_run', detail = ?2, sent_at = ${NOW} WHERE id = ?1 AND status = 'waiting'`).bind(a.id, why).run();
      continue;
    }
    const claim = await db.prepare(`UPDATE alerts SET status = 'failed', detail = 'sending' WHERE id = ? AND status = 'waiting'`).bind(a.id).run();
    if (!claim.meta.changes) continue;
    tried++;
    let r; try { r = await sendSms(env, a.recipient, a.body); } catch (e) { r = { ok: false, why: String(e && e.message || e).slice(0, 200) }; }
    await db.prepare(`UPDATE alerts SET status = ?2, detail = ?3, sent_at = ${NOW} WHERE id = ?1`).bind(a.id, r.ok ? "sent" : "failed", r.ok ? null : r.why).run();
  }
  return { tried, due: due.length };
}
// After a tap that queued a text with an Undo window: wait the window out, then send what is still due.
export const flushSoon = (env, s = UNDO_S + 1) => new Promise(r => setTimeout(r, s * 1000)).then(() => flushAlerts(env)).catch(e => console.error(JSON.stringify({ at: "alerts", message: String(e && e.message || e) })));
