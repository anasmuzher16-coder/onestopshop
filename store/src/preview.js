// The preview's open edit switch (owner, 2026-11-27: "Remove the admin key for right now, have it so the preview site itself
// allows it and before launch we will lock things up"). ONE Worker setting, PREVIEW_OPEN_EDIT, never written in wrangler.jsonc:
// it is set on the demo only at deploy time (wrangler deploy --var PREVIEW_OPEN_EDIT:items). Without it everything is as before.
//   "items": anyone can fill in an item's name, colours, shelf count and price (the item editor's own fields, through
//            /api/open-edit/<sku>, from the item's page). Orders, customers, staff, settings and every other back office
//            route still need the passcode or a staff PIN.
//   "all":   the whole back office opens without a passcode; every visitor is treated as the owner.
// Never on a launched shop: with LIVE=1 the setting is ignored, whatever it says. Every open change is logged with the actor
// "preview (open) <8 characters of a keyed hash of the visitor's network>", never the address itself.
// Before launch: redeploy without the --var (docs/BACKEND-NOTES.md, GO-LIVE checklist).
import { sourceOf, keyedHash } from "./guard.js";

export const openScope = env => env.LIVE !== "1" && (env.PREVIEW_OPEN_EDIT === "items" || env.PREVIEW_OPEN_EDIT === "all") ? env.PREVIEW_OPEN_EDIT : null;
export const openActor = async (env, request) => "preview (open) " + (await keyedHash(env, "open", sourceOf(request))).slice(0, 8);
export const PREVIEW_LINE = "Preview: anyone can edit items. This will be locked before launch.";
// what a page gets while the switch is on: the scope for the page's script, the banner's and the editor's styles and script,
// and the banner itself at the very top of the page (in the flow, so it never covers anything; it scrolls away with the page)
export const previewHead = scope => `<meta name="oss-open-edit" content="${scope}"><link rel="stylesheet" href="/open-edit.css">`;
export const PREVIEW_SCRIPT = `<script type="module" src="/open-edit.js"></script>`;
export const PREVIEW_BANNER = `<p class="pvbar" role="note" data-preview-banner>${PREVIEW_LINE}</p>`;
// the same additions on any HTML page answer (the storefront shell, the back office, the questionnaire); off, the answer as it was
export function withPreview(env, res, { script = false } = {}) {
  const scope = openScope(env); if (!scope) return res;
  return new HTMLRewriter()
    .on("head", { element(e) { e.append(previewHead(scope) + (script ? PREVIEW_SCRIPT : ""), { html: true }); } })
    .on("body", { element(e) { e.prepend(PREVIEW_BANNER, { html: true }); } })
    .transform(res);
}
// The staff portal's additions to a storefront page (src/portal.js, 2026-12-13): only for a request with a live back office session.
// Meta for the page's script (which view, whether this person sets prices, the name), the editor's styles (once: the open preview
// may already have linked them), and the bar at the very top (in the flow, like the preview banner, so it never covers anything).
const escH = s => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const staffHead = (pv, { css = true } = {}) => `<meta name="oss-staff" content="${pv.view === "staff" ? "staff" : "customer"}"><meta name="oss-staff-owner" content="${pv.session.owner ? "1" : "0"}"><meta name="oss-staff-who" content="${escH(pv.name)}">${css ? `<link rel="stylesheet" href="/open-edit.css">` : ""}`;
export const staffBar = pv => { const on = pv.view === "staff";
  return `<div class="stbar" role="region" aria-label="Staff" data-staff-bar data-view="${on ? "staff" : "customer"}"><p class="stbar__who" title="Signed in as ${escH(pv.name)}"><span class="stbar__as">Signed in as </span><b>${escH(pv.name)}</b><span class="stbar__mode">&middot; ${on ? "Staff" : "Customer"}</span><span class="stbar__say"> &middot; ${on ? "Every item, hidden ones marked" : "What customers see"}</span></p>`
    + `<div class="stbar__seg" role="group" aria-label="View the shop as"><button class="stbar__btn" type="button" data-staff-view="staff" aria-pressed="${on}">Staff<span class="stbar__v"> view</span></button><button class="stbar__btn" type="button" data-staff-view="customer" aria-pressed="${!on}">Customer<span class="stbar__v"> view</span></button></div>`
    + `<a class="stbar__admin" href="/admin">Back office</a><p class="stbar__err" role="alert" data-staff-err hidden></p></div>`; };
