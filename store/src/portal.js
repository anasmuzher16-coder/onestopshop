// The staff portal on the storefront (owner approved 2026-12-13, C:\dev\oss-work\launch\PORTAL-BUILD-PLAN-2026-12-13.md).
// Staff sign in at /admin as before. On the storefront a bar then lets them switch between:
//   Staff view:    every item this database holds, including the unpriced, unphotographed and Needs-info ones theonestopshop.ca
//                  leaves out (each marked "Not on the public site: ..."), with the item editor under each item's name.
//   Customer view: exactly what customers see (the public catalogue), with only the bar on top.
// The staff view needs BOTH a real back office session (oss_admin, src/admin.js signedIn) and the cookie oss_view=staff. The
// oss_view cookie alone does nothing: without a session every answer is the public one. A request with no oss_admin cookie at all
// (every customer) costs nothing here: no database read.
// Editing goes through /api/item-edit/<sku> with the person's real rights (src/admin.js openEdit with a session): staff change stock
// and details; a price is the owner's (Anjel's owner-role PIN counts). Checkout always reads the public catalogue, so a hidden item can
// never be ordered, whoever is signed in.
import { signedIn, openEdit } from "./admin.js";

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers } });
export const VIEW_COOKIE = "oss_view";
const cookies = request => request.headers.get("Cookie") || "";
const viewCookie = request => (cookies(request).match(/(?:^|;\s*)oss_view=(staff|customer)(?:;|$)/) || [])[1] || null;
const adminCookie = request => /(?:^|;\s*)oss_admin=[a-f0-9]{64}(?:;|$)/.test(cookies(request));
// The name the bar shows: a staff row's name without its number ("Sam #3" is Sam); the owner's passcode is "Owner".
export const staffName = actor => { const a = String(actor || "").replace(/\s+#\d+$/, "").trim(); return !a || a === "owner" ? "Owner" : a.slice(0, 40); };

// One answer per request (a page asks once for its catalogue, its headers and its bar).
const seen = new WeakMap();
// null: a customer, or anyone without a live session (a forged or stale cookie included). Otherwise the session and the view chosen.
export function portalView(request, env) {
  if (seen.has(request)) return seen.get(request);
  const p = (async () => {
    if (!adminCookie(request)) return null;
    // touch: false: browsing the storefront is not back office activity, so it never keeps a sign-in from its 2-hour idle end
    const s = await signedIn(request, env, { touch: false }).catch(() => null);   // a database blip fails safe: the public view
    if (!s) return null;
    const view = viewCookie(request) === "staff" ? "staff" : "customer";
    return { session: s, view, internal: view === "staff", name: staffName(s.actor) };
  })();
  seen.set(request, p); return p;
}

// The same write guards as the back office (src/admin.js admin()): same site by Fetch Metadata and Origin, JSON, and the marker header,
// so another website can neither flip the view nor save an item for someone signed in.
function writeGuard(request, url) {
  const site = request.headers.get("Sec-Fetch-Site"); if (site && site !== "same-origin") return json({ error: "Wrong origin." }, 403);
  const origin = request.headers.get("Origin"); if (origin && origin !== url.origin) return json({ error: "Wrong origin." }, 403);
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) return json({ error: "Send JSON." }, 415);
  if (request.headers.get("X-OSS-Admin") !== "1") return json({ error: "Missing request marker." }, 400);
  return null;
}

// /api/portal/view: GET says who is signed in and which view is on; POST {view: "staff" | "customer"} switches it.
// /api/item-edit/<sku>: the item editor with the signed-in person's own rights.
// internalSkus: the staff view's catalogue (every item a signed-in person may open on the storefront).
export async function portalRoute(request, env, url, internalSkus) {
  const path = url.pathname, method = request.method;
  if (path === "/api/portal/view") {
    if (method === "GET") {
      const pv = await portalView(request, env);
      return json(pv ? { signed: true, view: pv.view, name: pv.name, owner: !!pv.session.owner } : { signed: false, view: "customer" });
    }
    if (method !== "POST") return json({ error: "Method not allowed" }, 405);
    const bad = writeGuard(request, url); if (bad) return bad;
    const s = adminCookie(request) ? await signedIn(request, env) : null;
    if (!s) return json({ error: "Sign in first.", signin: "/admin" }, 401);
    const body = await request.json().catch(() => null), view = body && body.view;
    if (view !== "staff" && view !== "customer") return json({ error: "Pick staff or customer." }, 400);
    // 12 hours, the length of an ordinary sign-in; HttpOnly and SameSite=Strict like the session itself. Customer view is the default,
    // so choosing it clears the cookie.
    const secure = url.protocol === "https:" ? " Secure;" : "";
    const set = view === "staff" ? `${VIEW_COOKIE}=staff; Path=/; HttpOnly;${secure} SameSite=Strict; Max-Age=43200` : `${VIEW_COOKIE}=; Path=/; HttpOnly;${secure} SameSite=Strict; Max-Age=0`;
    console.log(JSON.stringify({ at: "portal", event: "view", actor: s.actor, view }));
    return json({ ok: true, view }, 200, { "Set-Cookie": set });
  }
  const m = path.match(/^\/api\/item-edit\/(OSS-\d{4,6})$/);
  if (m) {
    if (method !== "GET" && method !== "PUT") return json({ error: "Method not allowed" }, 405);
    if (method === "PUT") { const bad = writeGuard(request, url); if (bad) return bad; }
    const s = adminCookie(request) ? await signedIn(request, env) : null;
    if (!s) return json({ error: "Sign in first.", signin: "/admin" }, 401);
    if (!internalSkus) return json({ error: "Sign in first.", signin: "/admin" }, 401);
    return openEdit(request, env, url, internalSkus, s);
  }
  return json({ error: "Not found" }, 404);
}
