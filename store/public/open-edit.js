// The preview's open edit on an item's own page (owner, 2026-11-27: "have it so they can fill in price on the actual item page,
// let's make it as easy as possible"). Loaded only while the Worker's PREVIEW_OPEN_EDIT switch is on (src/preview.js writes the
// script tag and the meta below into the page; off, neither is there and /api/open-edit answers 404).
// The item page gets an "Edit this item" bar under its name, and a sheet with the back office item editor's own fields: name,
// shelf count and price (no weight: owner 2026-12-13, staff never enter weights; no colours: owner, 2026-11-30, each colour is its own listing). Save goes through the same server save as the back office
// (src/admin.js itemInfo), then the page reloads in place to show the new price and stock.
// The staff portal (src/portal.js, 2026-12-13): with a live back office session the page also carries oss-staff ("staff" or
// "customer"), and the bar at the top switches between them. In the staff view this editor saves through /api/item-edit with the
// person's own rights (a price is the owner's; a kept phone is asked for the PIN again); otherwise it is the preview's open edit as before.
const SCOPE = document.querySelector('meta[name="oss-open-edit"]')?.content;
const STAFF = document.querySelector('meta[name="oss-staff"]')?.content || null, INTERNAL = STAFF === "staff";
const API = INTERNAL ? "/api/item-edit/" : "/api/open-edit/";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const HEX = /^#[0-9a-f]{6}$/i, SKU = /^OSS-\d{4,6}$/;
const NEED = { price: "price", stock: "shelf count", length: "length", check: "a name check" };   // never a weight (owner, 2026-12-13)
const needs = d => (d.needs || []).filter(k => Object.hasOwn(NEED, k));   // a need the panel has no words for is not printed
const words = l => l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l.at(-1) : l[0] || "";
// the common hookah colours (the back office's copy was removed 2026-12-13): Clear and Rainbow are drawn by CSS
const PALETTE = [["Black", "#141414"], ["Silver", "#c3c5c9"], ["Gold", "#c9a24a"], ["Rose gold", "#c48b7f"], ["Red", "#c2262e"], ["Blue", "#2b59c3"], ["Green", "#2e8b57"], ["Purple", "#6c3fa6"], ["Pink", "#e58bb4"], ["White", "#f3f1ea"], ["Clear", ""], ["Rainbow", ""], ["Gunmetal", "#4b5057"], ["Bronze", "#8a5a2b"]];
const swatch = (name, hex, on, custom) => `<button class="sw" type="button" data-sw data-name="${esc(name)}"${custom && HEX.test(hex) ? ` data-hex="${esc(hex)}"` : ""} aria-pressed="${on}"><i class="sw__dot${name === "Clear" && !custom ? " sw__dot--clear" : name === "Rainbow" && !custom ? " sw__dot--rainbow" : ""}"${HEX.test(hex) ? ` style="background:${hex}"` : ""}></i><span>${esc(name)}</span></button>`;
const store = { get(k) { try { return JSON.parse(sessionStorage.getItem("oss:oe-" + k)); } catch { return null; } }, set(k, v) { try { v == null ? sessionStorage.removeItem("oss:oe-" + k) : sessionStorage.setItem("oss:oe-" + k, JSON.stringify(v)); } catch {} } };

// one request per item at a time (the page may redraw while it is on its way); known: the answers already back
const cache = new Map(), known = new Map();
function load(sku, fresh = false) {
  if (!fresh && cache.has(sku)) return cache.get(sku);
  const p = fetch(API + sku, { credentials: "same-origin", headers: { Accept: "application/json" } }).then(r => r.ok ? r.json() : null).catch(() => null).then(d => { if (d) known.set(sku, d); else cache.delete(sku); return d; });   // a failed request is tried again on the next draw
  cache.set(sku, p); return p;
}

let sheet = null;
function makeSheet() {
  sheet = document.createElement("dialog");
  sheet.className = "sheet oe"; sheet.setAttribute("aria-labelledby", "oe-h"); sheet.dataset.oeSheet = "";
  document.body.append(sheet);
  sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close(); });   // a tap on the dimmed page closes it
  return sheet;
}

// A name read the way the server reads it (src/admin.js cleanItemName, copied: this file cannot import the Worker's), after the
// no-break spaces the editor shows between a number and its unit become plain spaces again. So an untouched name is never sent.
const cleanItemName = v => typeof v !== "string" ? v : v.replace(/[\t\r\n\u2028\u2029\u000b\u000c\u0085]+/g, " ").replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\u200e\u200f\u061c]/g, "").replace(/[­ᅟᅠ᠎​-‍⁠-⁯ㅤ﻿￹-￻\u{e0000}-\u{e007f}]/gu, "").replace(/ {2,}/g, " ").trim();
const cleanName = v => cleanItemName(String(v || "").replace(/\u00a0/g, " "));
// shown with a no-break space between a number and its unit (27 mm), so a unit never starts a line in the box
const showName = v => String(v || "").replace(/(\d) (mm|cm|m|in|kg|g|ml|oz|L|ft|inches|inch|pcs|pieces|sheets|tablets)\b/g, "$1\u00a0$2");

// ---------- the bar under the item's name ----------
// The staff view says what an item hidden from theonestopshop.ca is waiting on, so "filled in" never reads as "live"
// (design review, 2026-12-13). The reason is the one the page drew (app.js hiddenLine, data-hidden).
// One line, one pattern for all three (design review, 2026-12-13); the Hidden tag on the photo says the rest.
const WAIT = { photo: "Waiting on the owner: photo approval", price: "Waiting on the owner: a price", removed: "Waiting on the owner: confirm removal" };   // one pattern for all three (design review, round 6)
function needLine(d) {
  const why = INTERNAL ? $(".pdp[data-hidden]")?.dataset.hidden : null, wait = why ? WAIT[why] || "" : "";
  const n = needs(d).filter(k => !(why === "price" && k === "price"));   // the price it waits on is said once, as the owner's
  if (n.length) return `Needs ${words(n.map(k => NEED[k]))}.${wait ? " " + wait : ""}`;
  return wait || "Everything is filled in.";
}
const shownSku = () => { const s = $(".pdp [data-stage]")?.dataset.stage; return SKU.test(s || "") ? s : null; };
async function ensureBar() {
  const sku = shownSku(), name = $(".pdp .pdp__name");
  if (!sku || !name) return;
  const had = $("[data-oe-bar]");
  if (had && had.dataset.oeBar === sku) return;
  if (known.has(sku) && !known.get(sku)?.editable) { had?.remove(); return; }   // known not editable: never drawn again (no draw-and-remove loop)
  had?.remove();
  const bar = document.createElement("div");
  bar.className = "oe-bar"; bar.dataset.oeBar = sku;
  bar.innerHTML = `<p class="oe-bar__k">${INTERNAL ? "Staff" : "Shop edit"}</p><p class="oe-bar__need" data-oe-need></p>
    <div class="oe-bar__row"><button class="btn oe-bar__edit" type="button" data-oe-open>Edit this item</button><a class="oe-bar__next" data-oe-next hidden href="/shop">Next item that needs info</a></div>
    <p class="oe-bar__said" role="status" data-oe-said></p>`;
  name.after(bar);   // under the name
  const saved = store.get("saved"); if (saved && typeof saved.msg === "string") { $("[data-oe-said]", bar).textContent = saved.sku === sku ? saved.msg : `Previous item ${saved.sku}: ${saved.msg}`; store.set("saved", null); }   // after "Save and next" it names the item it was for
  const d = await load(sku); if (!bar.isConnected) return;
  if (!d) { $("[data-oe-need]", bar).textContent = "Could not load this item. Tap Edit this item to try again."; return; }   // the bar stays (no redraw), the button tries again
  if (!d.editable) { bar.remove(); return; }   // a made-up sample or anything else not editable here: no bar at all
  $("[data-oe-need]", bar).textContent = needLine(d);
  const next = $("[data-oe-next]", bar);
  if (d.next) { next.href = "/p/" + d.next; next.hidden = false; next.textContent = `Next item that needs info (${d.left - (d.needs.length ? 1 : 0)} left)`; }
  if (store.get("open") === sku) { store.set("open", null); openSheet(sku); }
}

// ---------- the editor ----------
async function openSheet(sku) {
  const d = await load(sku, true); if (!d || !d.editable) return;
  if (!sheet) makeSheet();
  sheet.innerHTML = `<form class="sheet__form oe__form" data-oe-form="${esc(d.sku)}" novalidate>
    <div class="oe__top"><div><p class="oe__meta"><span class="nowrap">${esc(d.sku)}</span></p><h2 class="sheet__h" id="oe-h">Edit this item</h2></div><button class="oe__x" type="button" data-oe-close>Close</button></div>
    <p class="sheet__p">Fill in what you know and leave the rest. Only what you change is saved.</p>
    <label class="field__label" for="oe-name">Name</label>
    <textarea class="field field--text oe__name" id="oe-name" name="name" rows="1" maxlength="80" autocomplete="off" spellcheck="false" enterkeyhint="next" required>${esc(showName(d.name))}</textarea>
    ${d.has_length ? `<label class="field__label" for="oe-length">Length</label>
    <input class="field field--text" id="oe-length" name="length" value="${esc(d.length)}" maxlength="30" autocomplete="off" placeholder="60.5 inches" aria-describedby="oe-length-say">
    <p class="oe__help" id="oe-length-say">Up to 30 letters and numbers, like 60.5 inches.</p>` : ""}
    ${d.check ? `<label class="oe__check"><input type="checkbox" id="oe-checked" name="checked" value="1"> <span>Checked with the shop</span></label>
    <p class="oe__help">Tick it once the name and length are right. It cannot be unticked here.</p>` : ""}
    <div class="oe__nums">
      <div><label class="field__label" for="oe-stock">Stock, on the shelf</label><input class="field num" id="oe-stock" name="stock" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" enterkeyhint="next" value="${d.counted ? esc(d.stock) : ""}" data-seen="${esc(d.stock)}" data-was="${d.counted ? esc(d.stock) : ""}" aria-describedby="oe-stock-say">
        <p class="oe__help" id="oe-stock-say">${d.counted ? "Counted. Type a new count." : "Not counted yet. Type what is on the shelf, 0 if none."}</p></div>
      <div><label class="field__label" for="oe-price">Price, $ CAD</label><input class="field num" id="oe-price" name="price" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${d.price_cents ? (d.price_cents / 100).toFixed(2) : ""}"${priceLocked(d) ? ` readonly aria-readonly="true" data-locked` : ""} aria-describedby="oe-price-say">
        <p class="oe__help" id="oe-price-say">${priceLocked(d) ? "Prices are set by the owner." : d.price_cents ? "In dollars, like 24.99." : "In dollars, like 24.99. A price puts it on sale in place of Price TBD."}</p></div></div>
    <div class="oe__reauth" data-oe-reauth hidden></div>
    <p class="field__err" role="alert" data-oe-err hidden></p>
    <div class="sheet__row oe__act"><button class="btn" type="submit" data-then="stay">Save</button>${d.next ? `<button class="btn btn--ghost" type="submit" data-then="next">Save and next item</button>` : ""}</div>
    <div class="sheet__row oe__gone"><button class="btn btn--ghost oe__gonebtn" type="submit" data-then="gone" data-oe-gone>Gone / can't find it</button><p class="oe__help">Not in the shop any more? This sets the count to 0 and logs it.</p></div></form>`;
  const f = $("[data-oe-form]", sheet); f.dataset.next = d.next || ""; f.dataset.actor = d.actor || ""; f.dataset.priceWas = d.price_cents || ""; f.dataset.nameWas = d.name; f.dataset.lengthWas = d.length || "";
  count(f);
  if (!sheet.open) sheet.showModal();
  grow($("#oe-name", sheet));
  $("#oe-name", sheet).focus({ preventScroll: true });   // the first field, never Close (design review, 2026-12-14)
}
const picked = f => $$("[data-sw][aria-pressed=true]", f).map(b => b.dataset.hex ? { name: b.dataset.name, hex: b.dataset.hex } : { name: b.dataset.name });
function count(f) { const n = picked(f).length, o = $("[data-oe-count]", f); if (o) o.textContent = n ? `${n} picked` : "none picked"; }
// A field's error sits under that field, in place of its helper line (design review, 2026-12-14); an error with no field (a save that
// failed) sits above the buttons. An empty message puts every helper line back.
const fail = (f, msg, input) => { if (input) $$("button[type=submit]:not([data-oe-gone])", f).forEach(b => { b.classList.add("oe-wait", "oe-rest"); b.blur(); });   // a field to fix first: Save rests, dimmed, until a field changes (round 7)
   const e = $("[data-oe-err]", f), at = input && f.querySelector("#" + (input.getAttribute("aria-describedby") || "").split(" ")[0]);
  if (!msg) $$("[data-say]", f).forEach(h => { h.textContent = h.dataset.say; h.removeAttribute("data-say"); h.classList.remove("field__err", "oe__help--err"); h.removeAttribute("role"); });
  if (msg && at) { if (!at.hasAttribute("data-say")) at.dataset.say = at.textContent; at.textContent = msg; at.classList.add("field__err", "oe__help--err"); at.setAttribute("role", "alert"); e.textContent = ""; e.hidden = true; }
  else { e.textContent = msg; e.hidden = !msg; }
  if (input) { input.setAttribute("aria-invalid", "true"); input.focus(); } };
function addColour(f) {
  const name = f.newcol.value.replace(/\s+/g, " ").trim();
  if (!/^\p{L}[\p{L} &/'-]{0,23}$/u.test(name)) return fail(f, "Give the colour a name, letters only, up to 24.", f.newcol);
  const same = $$("[data-sw]", f).find(b => b.dataset.name.toLowerCase() === name.toLowerCase());
  if (same) same.setAttribute("aria-pressed", "true"); else $("[data-swgrid]", f).insertAdjacentHTML("beforeend", swatch(name, f.newhex.value, true, true));
  fail(f, ""); f.newcol.removeAttribute("aria-invalid"); f.newcol.value = ""; f.newhex.value = "#808080"; count(f); f.newcol.focus();
}

document.addEventListener("click", e => {
  const t = e.target;
  if (t.closest("[data-oe-open]")) { const s = t.closest("[data-oe-bar]")?.dataset.oeBar || t.closest("[data-oe-open]").dataset.oeSku; if (s && SKU.test(s)) openSheet(s); return; }   // the bar's button, or the phone's bottom bar in the staff view
  if (!sheet || !sheet.contains(t)) return;
  const f = $("[data-oe-form]", sheet); let el;
  if (t.closest("[data-oe-close]")) return sheet.close();
  if ((el = t.closest("[data-sw]"))) { el.setAttribute("aria-pressed", el.getAttribute("aria-pressed") === "true" ? "false" : "true"); return count(f); }
  if ((el = t.closest("[data-oe-addcol]"))) { const box = $("[data-oe-newcol]", f), open = box.hidden; box.hidden = !open; el.setAttribute("aria-expanded", String(open)); if (open) f.newcol.focus(); return; }
  if (t.closest("[data-oe-addgo]")) return addColour(f);
});
// Enter in the name goes to the next field, as its keyboard key says (enterkeyhint="next"); a name is one line
document.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && e.target.id === "oe-name" && sheet?.contains(e.target)) { e.preventDefault(); const f = e.target.form, next = [...f.elements].find((x, i, a) => i > a.indexOf(e.target) && /^(INPUT|TEXTAREA|SELECT)$/.test(x.tagName) && x.type !== "hidden" && !x.readOnly && !x.disabled); next?.focus(); } });
// the name's box grows with it where field-sizing is not supported (Safari before 18.4)
const grow = el => { if (CSS.supports?.("field-sizing", "content")) return; el.style.height = "auto"; el.style.height = el.scrollHeight + 2 + "px"; };
document.addEventListener("input", e => { if (e.target.id === "oe-name") grow(e.target); });
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.name === "newcol" && sheet?.contains(e.target)) { e.preventDefault(); addColour(e.target.form); } });
document.addEventListener("submit", async e => {
  const f = e.target.closest("[data-oe-form]"); if (!f) return; e.preventDefault();
  if (f.dataset.busy === "1") return;   // a second tap while the first save is on its way never writes twice
  const sku = f.dataset.oeForm, then = e.submitter?.dataset.then || "stay";
  fail(f, ""); $$("[aria-invalid]", f).forEach(i => i.removeAttribute("aria-invalid"));
  if (then === "gone") {   // "Gone / can't find it" (owner, 2026-12-03): the count goes to 0 on the server, logged as gone; nothing else is sent
    const b = e.submitter; f.dataset.busy = "1"; b.disabled = true; b.textContent = "Saving...";
    try { const r = await fetch(API + sku, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1" }, body: JSON.stringify({ gone: true }) }), d = await r.json().catch(() => ({}));
      if (!r.ok) { f.dataset.busy = ""; b.disabled = false; b.textContent = "Gone / can't find it"; return fail(f, d.error || "That did not save. Try again."); }
      store.set("saved", { sku, msg: "Marked gone. The count is 0." }); if (f.dataset.next) { store.set("open", f.dataset.next); location.assign("/p/" + f.dataset.next); } else location.reload(); }
    catch { f.dataset.busy = ""; b.disabled = false; b.textContent = "Gone / can't find it"; fail(f, "No answer from the site. Try again."); }
    return;
  }
  const body = {}, name = cleanName(f.name.value), stock = f.stock.value.trim(), price = f.price.value.trim().replace(/^\$\s*/, "").replace(/,/g, "");
  if (!name) return fail(f, "Give it a name.", f.name);
  if (name !== cleanName(f.dataset.nameWas)) body.name = name;   // sent only when changed, read the way the server reads it (src/admin.js cleanItemName)
  const lenIn = $("#oe-length", f), tick = $("#oe-checked", f);
  if (lenIn) { const len = lenIn.value.replace(/\s+/g, " ").trim(); if (len !== f.dataset.lengthWas) { if (!/^[\p{L}\p{N} .,'"\/-]{1,30}$/u.test(len)) return fail(f, "Length is up to 30 letters and numbers, like 60.5 inches.", lenIn); body.length = len; } }
  if (tick?.checked) body.checked = true;
  // no weight (owner, 2026-12-13): staff never enter weights; flat-rate shipping later, so nothing is sent for it
  // no colours here (owner, 2026-11-30): each colour is its own listing, so the panel never shows or sends colours
  if (stock !== "" && stock !== f.stock.dataset.was) { if (!/^\d{1,5}$/.test(stock)) return fail(f, "Stock is a whole number, like 4. Type 0 if there are none.", f.stock); body.stock = { counted: +stock, seen: +f.stock.dataset.seen }; }
  if (price !== "" && !f.price.hasAttribute("data-locked")) {   // a price the owner sets is shown, never sent by staff
    if (!/^\d{1,5}(\.\d{1,2})?$/.test(price) || !(+price > 0) || +price > 50000) return fail(f, "Enter the price in dollars, like 24.99.", f.price);
    const c = Math.round(+price * 100); if (String(c) !== f.dataset.priceWas) body.price_cents = c;
  }
  const go = () => { if (then === "next" && f.dataset.next) { store.set("open", f.dataset.next); location.assign("/p/" + f.dataset.next); } else location.reload(); };
  if (!Object.keys(body).length) { if (then === "next") return go(); return fail(f, "Nothing changed yet."); }
  const btns = $$("button[type=submit]", f), label = e.submitter; f.dataset.busy = "1"; btns.forEach(b => b.disabled = true);
  const was = label ? label.textContent : ""; if (label) label.textContent = "Saving...";
  const unlock = () => { f.dataset.busy = ""; btns.forEach(b => { b.disabled = false; b.classList.add("oe-rest"); }); if (label) label.textContent = was; };   // back to its own colour once the answer is in (a pointer still over it, or a touch screen's kept hover, no longer shows it pressed)   // a failed save: his typed values stay as they are
  try {
    const r = await fetch(API + sku, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok && INTERNAL && r.status === 401) { unlock(); if (d.reauth) return askAgain(f, e.submitter, d.error); return fail(f, "You are signed out. Sign in again in the back office, then come back to this page."); }
    if (!r.ok) {
      if (d.changed) { f.stock.dataset.seen = d.stock; f.stock.dataset.was = ""; f.stock.value = ""; $("#oe-stock-say", f).textContent = `On record now: ${d.stock}. Count again.`; }
      unlock(); return fail(f, d.error || "That did not save. Try again.", d.changed ? f.stock : null);
    }
    store.set("saved", { sku, msg: body.price_cents && d.price_cents > 0 ? `Saved: $${(d.price_cents / 100).toFixed(2)}.${d.on_sale ? " It is on sale now." : ""}` : "Saved. The page shows the change." });
    go();
  } catch { unlock(); fail(f, "No answer from the site (connection?). It may not have saved: check the price on the page, then save again if needed."); }
});

// back to a page the browser kept frozen mid-save (iOS Back after "Save and next"): load it fresh, never a stuck "Saving..."
addEventListener("pageshow", e => { if (e.persisted && document.querySelector("[data-oe-form][data-busy='1']")) location.reload(); });
// ---------- the staff portal ----------
// staff never type a price unless they are the owner (the server refuses it either way: 403)
function priceLocked(d) { return !!(d && d.staff && !d.owner); }
// A phone kept signed in for 30 days asks for the PIN (or the owner's passcode) again before a price change, after 12 hours. Signing in
// again here keeps the phone signed in, then the same save is sent again.
function askAgain(f, submitter, msg) {
  const box = $("[data-oe-reauth]", f), actor = f.dataset.actor || "", owner = !actor || actor === "owner", name = actor.replace(/\s+#\d+$/, "");
  box.innerHTML = `<p class="oe__help oe__help--strong">${esc(msg || "Type your PIN again to change a price.")}</p>
    <label class="field__label" for="oe-pin">${owner ? "Owner passcode" : `PIN for ${esc(name)}`}</label>
    <div class="oe__w"><input class="field num" id="oe-pin" type="password" ${owner ? "" : `inputmode="numeric" maxlength="6" pattern="[0-9]*"`} autocomplete="current-password">
    <button class="btn" type="button" data-oe-reauth-go>Confirm</button></div>`;
  box.hidden = false; box.dataset.then = submitter?.dataset.then || "stay"; $("#oe-pin", box).focus();
}
async function reauth(f) {
  const box = $("[data-oe-reauth]", f), pin = $("#oe-pin", box), go = $("[data-oe-reauth-go]", box), actor = f.dataset.actor || "", owner = !actor || actor === "owner";
  if (!pin.value) return fail(f, owner ? "Type the owner passcode." : "Type your PIN.", pin);
  go.disabled = true;
  try {
    const r = await fetch("/api/admin/login", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1" }, body: JSON.stringify(owner ? { passcode: pin.value, keep: true } : { name: actor.replace(/\s+#\d+$/, ""), pin: pin.value, keep: true }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { go.disabled = false; pin.value = ""; return fail(f, d.error || "That did not match. Try again.", pin); }
    box.hidden = true; box.innerHTML = ""; fail(f, "");
    f.requestSubmit($(`button[type=submit][data-then="${box.dataset.then || "stay"}"]`, f) || undefined);
  } catch { go.disabled = false; fail(f, "No answer from the site. Try again."); }
}
document.addEventListener("click", e => { const g = e.target.closest("[data-oe-reauth-go]"); if (g) { const f = g.closest("[data-oe-form]"); if (f) reauth(f); } });
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "oe-pin") { e.preventDefault(); const f = e.target.closest("[data-oe-form]"); if (f) reauth(f); } });
// the bar's switch: Staff view or Customer view, then the page again in the view picked
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-staff-view]"); if (!b || b.getAttribute("aria-pressed") === "true" || b.disabled) return;
  const bar = b.closest("[data-staff-bar]"), err = bar && $("[data-staff-err]", bar); $$("[data-staff-view]", bar || document).forEach(x => x.disabled = true);
  const say = m => { if (err) { err.textContent = m; err.hidden = !m; } $$("[data-staff-view]", bar || document).forEach(x => x.disabled = false); };
  try {
    const r = await fetch("/api/portal/view", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1" }, body: JSON.stringify({ view: b.dataset.staffView }) });
    if (r.status === 401) return say("You are signed out. Sign in again in the back office.");
    if (!r.ok) return say("That did not switch. Try again.");
    location.reload();
  } catch { say("No answer from the site. Try again."); }
});
if (SCOPE || INTERNAL) {
  const main = $("#main");
  if (main) { new MutationObserver(() => { ensureBar(); }).observe(main, { childList: true, subtree: true }); ensureBar(); }
}

// a button shown at rest after a failed save takes its pressed colour again only when it is pressed again
document.addEventListener("pointerdown", e => { const b = e.target.closest?.(".oe-rest"); if (b) b.classList.remove("oe-rest"); }, true);
document.addEventListener("input", e => { const f = e.target.closest?.("form"); if (f) $$("button.oe-wait", f).forEach(b => b.classList.toggle("oe-wait", false)); }, true);
