// 01 label stick: each price label is stuck on as its tile comes into view (spring settle, transform + opacity only).
// Labels already on screen at first paint are left alone; labels on screen after a route change stick on in sequence.
// Positions come from the IntersectionObserver alone, after the browser's own layout: nothing here asks for a position during the page
// swap, which used to force the whole new page to lay out inside the swap and stall the transition (wave-perf PROFILE=1, 2026-11-26,
// live build, 4x CPU: fx-stick 39 ms on Hookahs, 93 ms on Everything).
const main = document.getElementById("main"), RM = matchMedia("(prefers-reduced-motion: reduce)");
let painted = false; requestAnimationFrame(() => requestAnimationFrame(() => { painted = true; }));
document.addEventListener("touchstart", () => {}, { passive: true }); // iOS Safari only applies :active with a touch listener
// a label that has stuck on stays stuck: Back to a held shelf (app.js KEEP THE SHELF ALIVE) brings the same tiles back, and their labels
// are already on, so they are left as they are (nothing on a page you return to arrives a second time)
const stuckOn = new WeakSet();
// once its stick-on has played the tile drops the "go" state, so nothing can start it again (the same final look: the animation only fills backwards)
const done = e => { const t = e.currentTarget; if (t.dataset.stick === "go") delete t.dataset.stick; };
const go = (t, d) => { stuckOn.add(t); t.style.setProperty("--stick-d", d + "ms"); t.dataset.stick = "go"; t.addEventListener("animationend", done, { once: true }); };
const show = t => { stuckOn.add(t); delete t.dataset.stick; };
// a tile's first report says whether it was on screen when it arrived: those stick on in sequence, or simply show on a first paint and
// on Misc (whose entrance stamps them); the rest wait below the fold and stick on as they scroll in. Nothing is ever left hidden on screen.
const first = new WeakMap();
// the tiles being watched; a held shelf's keep their watch while its piece is open, so Back has nothing to set up again
const observed = new Set(), obs = t => { observed.add(t); io.observe(t); }, unobs = t => { observed.delete(t); io.unobserve(t); };
const io = window.IntersectionObserver && new IntersectionObserver(es => {
  let k = 0, j = 0;
  for (const e of es) {
    const t = e.target, f = first.get(t);
    if (f) {
      first.delete(t);
      if (e.isIntersecting) { unobs(t); if (f.animate) go(t, 140 + Math.min(j++, 6) * 55); else show(t); }
      else if (e.boundingClientRect.top >= (e.rootBounds ? e.rootBounds.bottom : innerHeight) || e.boundingClientRect.bottom <= 0) t.dataset.stick = "wait";
      else { unobs(t); show(t); }   // reported off screen but sitting inside it (a card not drawn yet): shown, never blanked
      continue;
    }
    if (e.isIntersecting) { unobs(t); if (flinging()) show(t); else go(t, Math.min(k++, 4) * 55); }
  }
}, { threshold: 0.35 });
// a fast fling shows the labels as they are: at that speed the stick-on cannot be followed, and four springs per row on top of the scroll
// were half of the slow frames measured on a scrolling shelf (fps probe 2026-12-08, GTX 1650: 30% -> 13% with the stick-on off)
let lastY = scrollY, lastT = 0, speed = 0;
addEventListener("scroll", () => { const n = performance.now(), dt = n - lastT; speed = dt > 0 && dt < 200 ? Math.abs(scrollY - lastY) / dt : 0; lastY = scrollY; lastT = n; }, { passive: true });
const FINE = matchMedia("(pointer: fine)");   // mouse and trackpad only: a phone flick keeps its stick-on
const flinging = () => FINE.matches && speed > 1.5 && performance.now() - lastT < 150;   // over 1500 px a second, still moving
// held back from the first frame when it will stick on, so it never shows then jumps
const watch = (t, animate) => { first.set(t, { animate }); if (animate) t.dataset.stick = "wait"; obs(t); };
const isMisc = () => !!main.querySelector('.shophead[data-cat="misc"]');   // on misc the section entrance stamps the first screen
let stuck = "";
function scan() {
  if (!io) return;
  const tiles = [...main.querySelectorAll(":scope > :not([data-shelf-held]) .card .tile")].filter(t => t.querySelector(".sticker")), live = new Set(tiles);
  for (const t of [...observed]) if (!live.has(t) && !t.closest("[data-shelf-held]")) { unobs(t); first.delete(t); }   // gone with its page (a held shelf's tiles keep their watch)
  const again = stuck === location.pathname; stuck = location.pathname;
  if (RM.matches) { tiles.forEach(show); return; }
  // the same page re-drawn (add to cart, a quantity change): labels stay where they are, and any still waiting keep waiting
  if (again) { for (const t of tiles) if (t.dataset.stick === "wait" && !observed.has(t)) obs(t); return; }
  const animate = painted && !isMisc();
  for (const t of tiles) {
    if (observed.has(t)) continue;   // a held shelf's tile, back again and still waiting to scroll in
    if (stuckOn.has(t)) { if (t.dataset.stick === "go") delete t.dataset.stick; continue; }   // its label is on: it stays on, and its stick-on never plays again
    if (t.querySelector(".sticker").style.viewTransitionName) { show(t); continue; }   // the label travelling in the view transition is never hidden
    watch(t, animate);
  }
}
// a change that only took nodes away (Back to a kept shelf takes the piece's page out) brings no new label: the watch list is tidied, no scan
new MutationObserver(ms => {
  if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1))) { scan(); return; }
  for (const t of [...observed]) if (!t.isConnected) { unobs(t); first.delete(t); }
  stuck = location.pathname;
}).observe(main, { childList: true });
// cards drawn after the first screen (app.js draws long sections in idle moments) wait for their label like every other card;
// the first screen's cards arrive one task after the swap and stick on in sequence exactly as scan() does
addEventListener("oss:cards", e => {
  if (!io || RM.matches) return; const animate = painted && !isMisc();
  for (const c of e.detail.cards) { const t = c.querySelector(".tile"); if (t && t.querySelector(".sticker") && !t.dataset.stick) { if (e.detail.first) watch(t, animate); else { t.dataset.stick = "wait"; obs(t); } } }
});
scan();
addEventListener("beforeprint", () => main.querySelectorAll("[data-stick=wait]").forEach(t => t.dataset.stick = "go"));
