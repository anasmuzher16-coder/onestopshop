// A full copy of the shop's records as one JSON document: products, stock history, orders, emails, the change log.
// Used by the "Download a backup" link in the back office and by the nightly job. Uploaded photos are not
// included (they are large); the product rows that point at them are.
// Staff rows are copied without their PIN hashes; sign-in sessions, codes and attempts are never copied.
import { hideLinks } from "./ledger.js";
const TABLES = ["categories", "boxes", "products", "stock_moves", "orders", "order_items", "emails", "audit_log", "settings", "staff", "refunds", "pay_events",
  "customers", "loyalty_ledger", "alerts", "favourites", "stock_alerts", "account_settings", "marketing_consents"];   // accounts: points are owed to customers, so they are backed up too
const COLS = { staff: "id, name, active, created_by, created_at, removed_at" };
export async function snapshot(db) {
  const res = await db.batch(TABLES.map(t => db.prepare(`SELECT ${COLS[t] || "*"} FROM ${t}`)));
  const tables = {}; TABLES.forEach((t, i) => { tables[t] = res[i].results; });
  // a customer's confirm link (src/ledger.js) never leaves in a backup: whoever holds the file could answer for the customer
  tables.emails = tables.emails.map(e => ({ ...e, html: hideLinks(e.html), body: hideLinks(e.body) }));
  return { store: "One Stop Shop", taken_at: new Date().toISOString(), counts: Object.fromEntries(TABLES.map(t => [t, tables[t].length])), tables };
}
// Nightly: one file per day in the BACKUPS bucket, the last 30 kept. Does nothing until the bucket is connected.
export async function nightly(env) {
  if (!env.BACKUPS) { console.log(JSON.stringify({ at: "backup", skipped: "no bucket connected" })); return; }
  try { await save(env); } catch (e) { console.error(JSON.stringify({ at: "backup", failed: String(e && e.message || e) })); throw e; }   // a failed night shows red in the Worker's logs
}
async function save(env) {
  const snap = await snapshot(env.DB), key = `backups/${snap.taken_at.slice(0, 10)}.json`;
  await env.BACKUPS.put(key, JSON.stringify(snap), { httpMetadata: { contentType: "application/json" } });
  const all = (await env.BACKUPS.list({ prefix: "backups/" })).objects.map(o => o.key).sort();
  for (const old of all.slice(0, Math.max(0, all.length - 30))) await env.BACKUPS.delete(old);
  console.log(JSON.stringify({ at: "backup", saved: key, kept: Math.min(all.length, 30) }));
}
