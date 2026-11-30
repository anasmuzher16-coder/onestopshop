// The price page (/prices, owner 2026-11-30): the shop's prices typed in at the counter on a phone, one row per item.
// "Make sure the layout stays consistent so it's easy to keep track, also he needs indicators of what items he's done so far."
// - One fixed order from the server (src/admin.js openPriceList: section, then family, then item number). A save never moves a
//   row: rows are drawn once and only their state changes. "Only not done" hides what was done when it was switched on; a row
//   priced while it is on stays where it is until the switch is touched again, so nothing jumps under a thumb.
// - Each Save goes through the item panel's own save (PUT /api/open-edit/<sku>, src/admin.js itemInfo) with the price alone:
//   checked and logged like any item edit; nothing else on the item is sent.
// - Where he was (the row at the top of the screen and the switch) is kept on this phone, so a reload comes back to it.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SKU = /^OSS-\d{4,6}$/, WARN_ABOVE = 50000;   // cents: a price above $500 asks to be confirmed
const money = c => "$" + (c / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const KEEP = "oss:prices";
import { readPrice, MAX } from "./prices-core.js";
const keep = { get() { try { return JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem(KEEP, JSON.stringify({ ...keep.get(), ...v })); } catch {} } };

const TICK = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const root = $("#pp-root"), items = new Map();   // sku -> { d (the item), el (its row), saved (cents or null), busy, confirm }
let cats = [], onlyOpen = false;

function rowHtml(d) {
  const id = "p-" + d.sku;
  return `<li class="pr" data-sku="${esc(d.sku)}" id="row-${esc(d.sku)}">
    <div class="pr__ph">${d.photo && d.photo.startsWith("/") ? `<img src="${esc(d.photo)}" alt="" width="56" height="70" loading="lazy" decoding="async">` : `<span class="pr__noph">No photo</span>`}</div>
    <div class="pr__txt"><p class="pr__sku">${esc(d.sku)}</p><p class="pr__name">${esc(d.name)}</p>${d.variant ? `<p class="pr__var">${esc(d.variant)}</p>` : ""}</div>
    <span class="pr__tick" data-tick>${TICK}<span class="vh">Priced</span></span>
    <form class="pr__form" data-form novalidate>
      <label class="vh" for="${id}">Price for ${esc(d.name)}${d.variant ? ", " + esc(d.variant) : ""} (${esc(d.sku)})</label>
      <span class="pr__field"><span class="pr__cur" aria-hidden="true">$</span><input id="${id}" class="pr__in" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="10" placeholder="0.00" data-in></span>
      <button class="pr__save" type="submit" data-save>Save</button>
    </form>
    <div class="pr__said"><p class="pr__msg" role="status" data-msg></p><button class="pr__copy" type="button" data-copy hidden></button></div>
  </li>`;
}

function draw(data) {
  cats = data.categories;
  const byCat = new Map(cats.map(c => [c.id, []]));
  for (const d of data.items) if (SKU.test(d.sku) && byCat.has(d.cat)) byCat.get(d.cat).push(d);
  root.innerHTML = cats.map(c => `<section class="ps" id="sec-${esc(c.id)}" data-sec="${esc(c.id)}" aria-labelledby="h-${esc(c.id)}">
      <h2 class="ps__h" id="h-${esc(c.id)}"><span>${esc(c.name)}</span> <span class="ps__n" data-sec-n></span></h2>
      <p class="ps__done" data-sec-done hidden>Everything in ${esc(c.name)} is priced.</p>
      <ol class="ps__list">${byCat.get(c.id).map(rowHtml).join("")}</ol></section>`).join("");
  for (const c of cats) for (const d of byCat.get(c.id)) {
    const el = document.getElementById("row-" + d.sku);
    items.set(d.sku, { d, el, saved: d.price_cents, busy: false, confirm: null });
  }
  $("[data-pp-jump]").innerHTML = cats.map(c => `<a class="pj" href="#sec-${esc(c.id)}" data-jump="${esc(c.id)}"><span>${esc(c.name)}</span> <span class="pj__n" data-jump-n></span></a>`).join("");
  for (const it of items.values()) paint(it);
  counts();
}

// one row's look from its state; never its place
function paint(it, msg) {
  const { el, saved } = it, input = $("[data-in]", el), done = saved > 0;
  el.classList.toggle("is-done", done);
  if (msg === undefined && document.activeElement !== input && !it.confirm) input.value = done ? (saved / 100).toFixed(2) : "";
  const say = $("[data-msg]", el);
  if (msg !== undefined) { say.textContent = msg.text; say.dataset.kind = msg.kind || ""; }
  else if (!say.dataset.kind || say.dataset.kind === "done") { say.textContent = done ? "Priced " + money(saved) : "Not priced yet"; say.dataset.kind = done ? "done" : ""; }
  dirty(it);
  copyButton(it);
}
function dirty(it) {
  const v = $("[data-in]", it.el).value.trim(), r = v ? readPrice(v) : null;
  it.el.classList.toggle("is-dirty", !!v && !(r && r.cents === it.saved));
}
// the family's other colours that have no price yet (a copy never overwrites a price already typed)
const siblings = it => it.d.family ? [...items.values()].filter(o => o !== it && o.d.family === it.d.family && o.d.cat === it.d.cat && !(o.saved > 0)) : [];
function copyButton(it) {
  const b = $("[data-copy]", it.el), left = it.saved > 0 ? siblings(it) : [];
  b.hidden = !left.length;
  const word = it.d.cat === "shisha" ? "flavour" : "colour";
  if (left.length) b.textContent = `Same price for ${left.length} other ${word}${left.length > 1 ? "s" : ""}`;
}

function counts() {
  let all = 0, done = 0;
  for (const c of cats) {
    const list = [...items.values()].filter(it => it.d.cat === c.id), n = list.filter(it => it.saved > 0).length;
    all += list.length; done += n;
    const sec = document.getElementById("sec-" + c.id), label = `${n} of ${list.length}`;
    $("[data-sec-n]", sec).textContent = label;
    sec.classList.toggle("is-done", n === list.length);
    const j = $(`[data-jump="${c.id}"]`); $("[data-jump-n]", j).textContent = `${n}/${list.length}`; j.classList.toggle("is-done", n === list.length);
  }
  $("[data-pp-done]").textContent = done; $("[data-pp-all]").textContent = all;
  $("[data-pp-meter]").style.transform = `scaleX(${all ? done / all : 0})`;
  document.title = `${done} of ${all} priced | Shop prices`;
}

// "Only not done": decided when it is switched, row by row; rows priced afterwards stay until it is switched again
function applyOnly() {
  document.body.classList.toggle("only-open", onlyOpen);
  for (const it of items.values()) it.el.classList.toggle("is-hidden", onlyOpen && it.saved > 0);
  for (const sec of $$("[data-sec]")) {
    const any = $$(".pr", sec).some(r => !r.classList.contains("is-hidden"));
    $("[data-sec-done]", sec).hidden = !(onlyOpen && !any);
  }
}

async function put(sku, cents) {
  let r; try { r = await fetch("/api/open-edit/" + encodeURIComponent(sku), { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-OSS-Admin": "1", Accept: "application/json" }, body: JSON.stringify({ price_cents: cents }) }); }
  catch { throw new Error("No connection. Nothing was saved: tap Save again when you have signal."); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.ok) throw new Error(d.error || (r.status === 404 ? "This item cannot be priced here. Reload the page." : "Could not save. Check the connection and tap Save again."));
  return d;
}

async function save(it, { blur = false } = {}) {
  if (it.busy) return;
  const input = $("[data-in]", it.el), r = readPrice(input.value);
  if (r.error) { if (!(blur && !input.value.trim())) paint(it, { text: r.error, kind: "error" }); return; }
  if (r.cents === it.saved) { it.confirm = null; $("[data-save]", it.el).textContent = "Save"; paint(it, { text: "Priced " + money(it.saved), kind: "done" }); return; }
  // over $500: only ever saved by "Yes, save" after a Save; leaving the box never saves it (on an iPhone a tap on Save fires its
  // submit and the box's focusout together, so the focusout must not count as the second tap)
  if (r.cents > WARN_ABOVE && (blur || it.confirm !== r.cents)) {
    if (blur) { if (it.confirm !== r.cents) paint(it, { text: `${money(r.cents)} is over $500. Tap Save to check it.`, kind: "warn" }); return; }
    it.confirm = r.cents; $("[data-save]", it.el).textContent = "Yes, save";
    paint(it, { text: `${money(r.cents)} is over $500. Tap "Yes, save" if that is right.`, kind: "warn" }); return;
  }
  it.busy = true; it.el.classList.add("is-busy"); $("[data-save]", it.el).disabled = true;
  paint(it, { text: "Saving...", kind: "busy" });
  try {
    const d = await put(it.d.sku, r.cents);
    it.saved = d.price_cents > 0 ? d.price_cents : r.cents; it.confirm = null;
    $("[data-save]", it.el).textContent = "Save";
    if (document.activeElement !== input) input.value = (it.saved / 100).toFixed(2);
    paint(it, { text: "Saved " + money(it.saved), kind: "done" });
    for (const o of items.values()) if (o.d.family && o.d.family === it.d.family) copyButton(o);
    counts();
  } catch (e) { paint(it, { text: e.message, kind: "error" }); }
  finally { it.busy = false; it.el.classList.remove("is-busy"); $("[data-save]", it.el).disabled = false; dirty(it); }
}

async function copyToSiblings(it) {
  const left = siblings(it), b = $("[data-copy]", it.el);
  if (!left.length || !(it.saved > 0)) return;
  b.disabled = true; let ok = 0, bad = 0;
  for (const o of left) {
    // checked again at each one: a colour priced, or typed into, since the tap keeps its own price
    if (o.busy || o.saved > 0 || o.el.classList.contains("is-dirty") || o.el.contains(document.activeElement)) continue;
    o.busy = true; o.el.classList.add("is-busy"); paint(o, { text: "Saving...", kind: "busy" });
    try { const d = await put(o.d.sku, it.saved); o.saved = d.price_cents > 0 ? d.price_cents : it.saved; $("[data-in]", o.el).value = (o.saved / 100).toFixed(2); paint(o, { text: "Saved " + money(o.saved) + " (copied)", kind: "done" }); ok++; }
    catch (e) { paint(o, { text: e.message, kind: "error" }); bad++; }
    finally { o.busy = false; o.el.classList.remove("is-busy"); }
    counts();
  }
  b.disabled = false;
  for (const o of items.values()) if (o.d.family === it.d.family) copyButton(o);
  paint(it, { text: bad ? `Saved ${money(it.saved)}; ${ok} copied, ${bad} not saved (see below)` : `Saved ${money(it.saved)} and copied to ${ok}`, kind: bad ? "error" : "done" });
}

function wire() {
  root.addEventListener("submit", e => { const f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault(); const it = items.get(f.closest(".pr").dataset.sku); if (it) save(it); });
  root.addEventListener("input", e => { if (!e.target.matches("[data-in]")) return; const it = items.get(e.target.closest(".pr").dataset.sku); if (!it) return; if (it.confirm) { it.confirm = null; $("[data-save]", it.el).textContent = "Save"; } dirty(it); });
  // leaving the box saves a changed, valid price (the phone's number pad has no Enter key); never when the tap was on this row's
  // own Save (the submit does it) or the price needs the over-$500 check
  root.addEventListener("focusout", e => {
    if (!e.target.matches("[data-in]")) return;
    const row = e.target.closest(".pr"), it = items.get(row.dataset.sku); if (!it) return;
    if (!e.target.value.trim() && it.saved > 0) { e.target.value = (it.saved / 100).toFixed(2); dirty(it); return; }   // an emptied box on a priced row puts the price back
    if (e.relatedTarget && row.contains(e.relatedTarget) && e.relatedTarget.matches("[data-save]")) return;
    setTimeout(() => { if (!it.busy && row.classList.contains("is-dirty")) save(it, { blur: true }); }, 0);
  });
  root.addEventListener("click", e => { const b = e.target.closest("[data-copy]"); if (!b) return; const it = items.get(b.closest(".pr").dataset.sku); if (it) copyToSiblings(it); });
  const only = $("[data-pp-only]");
  only.addEventListener("change", () => { onlyOpen = only.checked; keep.set({ only: onlyOpen }); applyOnly(); });
  // where he was: the first row under the bar, kept as he scrolls
  let tick = 0;
  addEventListener("scroll", () => { if (tick) return; tick = requestAnimationFrame(() => { tick = 0; remember(); markJump(); }); }, { passive: true });
  addEventListener("pagehide", remember);
}
const barH = () => $("[data-pp-bar]").getBoundingClientRect().height;
function topRow() {
  const y = barH() + 4;
  for (const it of items.values()) { if (it.el.classList.contains("is-hidden")) continue; const r = it.el.getBoundingClientRect(); if (r.bottom > y) return { it, off: Math.round(r.top - y) }; }
  return null;
}
function remember() { const t = topRow(); if (t) keep.set({ sku: t.it.d.sku, off: t.off, sec: t.it.d.cat, at: scrollY }); }
let lastSec = null;
function markJump() {
  const t = topRow(), sec = t ? t.it.d.cat : null; if (sec === lastSec) return; lastSec = sec;
  for (const j of $$("[data-jump]")) { const on = j.dataset.jump === sec; j.classList.toggle("is-here", on); if (on) { j.setAttribute("aria-current", "true"); const box = j.parentElement, l = j.offsetLeft - 16; if (l < box.scrollLeft || j.offsetLeft + j.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollTo({ left: Math.max(0, l), behavior: "smooth" }); } else j.removeAttribute("aria-current"); }
}
function restore() {
  const k = keep.get();
  if (k.only === true) { onlyOpen = true; $("[data-pp-only]").checked = true; applyOnly(); }
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const it = typeof k.sku === "string" && items.get(k.sku);
  if (it && !it.el.classList.contains("is-hidden")) { const y = it.el.getBoundingClientRect().top + scrollY - barH() - 4 - (Number.isFinite(k.off) ? k.off : 0); scrollTo(0, Math.max(0, y)); }
  else if (typeof k.sec === "string" && document.getElementById("sec-" + k.sec)) document.getElementById("sec-" + k.sec).scrollIntoView();
  markJump();
}

(async () => {
  wire();
  let data = null;
  try { const r = await fetch("/api/open-edit/prices", { credentials: "same-origin", headers: { Accept: "application/json" } }); if (r.ok) data = await r.json(); } catch {}
  if (!data || !Array.isArray(data.items)) { root.innerHTML = `<p class="pp-note">Could not load the items. Check the connection, then reload the page.</p>`; return; }
  draw(data);
  const setBar = () => document.documentElement.style.setProperty("--pp-bar", Math.round(barH()) + "px");
  setBar(); addEventListener("resize", setBar);
  restore();
  document.body.classList.add("is-ready");
})();
