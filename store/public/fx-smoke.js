// 05 smoke. One canvas, three placements:
//   the hookah section's header: a wall of smoke rolls in from the left the moment the page opens, carrying
//     its texture with it, lit from behind, and settles into a deep bank piled round the hookah;
//   a product stage: one column rising behind the piece (heavier for hookahs, with smoke pooled along the floor;
//     none for cologne and misc);
//   the home hero: one column up the middle slab, behind the pieces, once the pieces have landed.
// Plus a short puff when a piece lands in the cart.
// A small fragment shader on a low-resolution canvas between the colour and the type or cut-out, so it never
// crosses a word or a price label. No library, no blend modes. Timed by the clock, so a phone that halves its
// frame rate shows the same motion. With motion turned off it is shown settled. Where the phone cannot draw it
// live (no context, no high precision, a lost context that does not come back) two drifting stills stand in.
import { afterSwap } from "./route.js";
const RM = matchMedia("(prefers-reduced-motion: reduce)");
const SIZE = { bank: [320, 72], stage: [176, 220], hero: [176, 220] }; // drawn small and scaled up: smoke is soft
const FRAG = `
#ifndef GL_FRAGMENT_PRECISION_HIGH
#error high precision needed
#endif
precision highp float;
uniform vec2 r; uniform float t; uniform vec2 src; uniform float mode; uniform float roll; uniform float asp; uniform float gain; uniform float grow;
float h(vec2 p){ p = mod(p, 256.0); p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1.0,0.0)), f.x), mix(h(i+vec2(0.0,1.0)), h(i+vec2(1.0,1.0)), f.x), f.y); }
float f2(vec2 p){ return 0.5 * n(p) + 0.25 * n(p * 2.03 + vec2(17.3, 9.1)); }            // two octaves, 0 .. 0.75
float o3(vec2 p){ return 0.125 * n(p * 4.1209 + vec2(52.419, 27.573)); }                  // the third
float o4(vec2 p){ return 0.0625 * n(p * 8.3654 + vec2(123.711, 65.073)); }                // the fourth
// BANK: thickness of a wall of smoke that rolls in and settles into a deep bank.
// q = warped noise position, w = the slow swirl (both centred on 0.5), xf = where the front is, st = 0 arriving .. 1 settled.
// In bank mode src.x = centre of the hookah drawing, src.y = where the title ends, both as fractions of the band width.
float bk(vec2 uv, vec2 q, vec2 w, float xf, float st, float fine){
  float d = f2(q) * 1.3333; if (fine > 0.5) d = (d * 0.75 + o3(q)) * 1.1429;              // centred on 0.5 either way
  float nose = 1.1 * (uv.y - 0.3) * (uv.y - 0.3);                                         // the front overhangs: it leads a third of the way up, the top swept back
  float s = (xf - uv.x) * asp + (d - 0.5) * 1.1 + (w.y - 0.5) * 1.3 - nose;               // band-heights behind the front, with lobes
  float head = 1.3 * smoothstep(-0.35, 0.75, s) * mix(1.0, 0.8, smoothstep(0.5, 2.2, s));  // a wall taller than the band, the body behind it filling the band
  float rest = (0.74 + (w.x - 0.5) * 0.45 + 0.2 * smoothstep(src.x - 0.36, src.x + 0.09, uv.x)) * smoothstep(-0.2, 0.4, s);   // settled: three quarters deep, piled round the hookah
  float top = mix(head, rest, st) + (d - 0.5) * 0.7 + (w.x - 0.5) * 0.45;                 // the billowing upper surface
  float T = smoothstep(0.0, 0.75, top - uv.y) * mix(0.42, 1.0, smoothstep(0.25, 0.75, w.y + (d - 0.5) * 0.6));   // thick and thin, never a hole
  T += 0.14 * smoothstep(0.35, 0.8, w.x) * smoothstep(-0.1, 0.5, s) * (1.0 - uv.y * 0.5); // a veil above the body
  return T * mix(1.15, 0.9 * mix(0.85, 1.0, smoothstep(src.y - 0.25, src.y + 0.2, uv.x)), st);   // dense while it rolls; thinner once settled, a little more under the title
}
// PLUME: thickness of one column rising from src. Shape and texture are both functions of (height - rise), so they travel together.
float pl(vec2 uv, float fine){
  vec2 q = vec2((uv.x - src.x) * asp, uv.y - src.y);
  float up = clamp(q.y / (1.0 - src.y), 0.0, 1.0);
  float turb = smoothstep(0.10, 0.35, up);                       // a smooth thread for the first tenth, then it breaks up
  float ph = q.y - t * 0.075;
  vec2 p = vec2(q.x * 4.5, ph * 2.7);
  vec2 w = vec2(f2(p * 0.8 + vec2(0.0, 3.0 + t * 0.03)), f2(p * 0.8 + vec2(5.2, 1.3 - t * 0.02)));
  vec2 g = p + w * turb;
  float d = f2(g); if (fine > 0.5) d += o3(g) + o4(g);
  float hk = clamp((gain - 1.0) * 1.6, 0.0, 1.0);                       // above 0 on hookah pages only
  float sway = (n(vec2(ph * 2.6, 3.1)) - 0.5) * up * (0.3 + 0.7 * turb);
  float width = mix(0.03, 0.2 + 0.12 * hk, pow(up, 1.3));        // a hookah's column opens wider
  float x = (q.x - sway - (w.x - 0.5) * 0.5 * turb * up) / width;
  float puff = mix(1.0, smoothstep(0.2, 0.75, n(vec2(ph * 1.5 + 7.0, 7.1))), 0.45 * turb);   // it leaves in slow breaths
  float body = mix(1.0, smoothstep(0.3, 0.7, d), 0.15 + 0.85 * turb);
  float thin = clamp(mix(1.0, 0.18 / width, 0.55), 0.0, 1.0);    // the same smoke over more width
  float fade = smoothstep(0.0, 0.035, q.y) * (1.0 - smoothstep(0.6 + 0.2 * hk, 1.0 + 0.2 * hk, up)) * (1.0 - smoothstep(grow - 0.3, grow, up));
  float T = exp(-x * x) * body * puff * thin * fade * gain;
  // hookahs only: smoke pooled over the floor of the tile, spreading out from the piece as the page opens, and a haze through the tile
  float cov = smoothstep(0.25, 0.75, d + (w.y - 0.5) * 0.5 + 0.12);
  float reach = smoothstep(0.0, 0.35, grow * 0.6 - abs(uv.x - src.x));
  T += hk * reach * (1.0 * (1.0 - smoothstep(0.0, 0.42 + (w.x - 0.4) * 0.6, uv.y)) * mix(0.3, 1.0, cov) + 0.16 * cov * (1.0 - uv.y));
  return T;
}
void main(){
  vec2 uv = gl_FragCoord.xy / r;
  float T, T2, k, amax;
  if (mode > 0.5) {
    float xf = 1.4 * (1.0 - exp(-roll / (0.6 + 0.1 * asp))) + 0.03;   // already at the edge when the page opens; fast in, slowing; a wider band takes a little longer
    float st = smoothstep(2.2, 6.5, roll);
    float in1 = 1.0 - exp(-roll * 0.8);
    // the smoke is carried with the front (0.8 of its travel); the top lags the bottom and the texture climbs as it comes, so the head rolls
    vec2 p = vec2((uv.x - xf * 0.8) * asp + 0.45 * uv.y * in1 - t * 0.035, uv.y - t * 0.012 - 0.5 * in1) * 1.45;
    vec2 w = vec2(f2(p * 0.7 + vec2(0.0, t * 0.045)), f2(p * 0.7 + vec2(5.2 - t * 0.035, 1.3))) * 1.3333;   // slow swirl, shared by both samples
    vec2 q = p + 0.75 * w;
    T = bk(uv, q, w, xf, st, 1.0) * gain; T2 = bk(uv + vec2(0.10 / asp, 0.14), q + vec2(0.145, 0.203), w, xf, st, 0.0) * gain;   // second sample: a step toward the light, up and right
    k = 2.4; amax = 0.92 * smoothstep(0.0, 0.05, uv.y + 0.03);
  } else {
    T = pl(uv, 1.0); T2 = pl(uv + vec2(0.05 / asp, 0.08), 0.0);
    k = 2.2; amax = 0.8;
  }
  float a = 1.0 - exp(-k * T);                                   // thickness to opacity: never a flat white slab
  float lit = clamp(0.5 + (T - T2) * 2.8, 0.0, 1.0);             // 1 where the smoke thins toward the light: a bright rim
  float kk = clamp(lit + (1.0 - smoothstep(0.3, 1.0, a)) * 0.25, 0.0, 1.0);
  // a hookah's own column: no shaded core in its lower half, which sits right behind the clear glass base and showed
  // through it as a grey patch (owner, 2026-11-28: "the bases are basically impossible to see"); the smoke there is its
  // warm white, so the glass reads on it by its own edges. Only behind and round the piece: about its base's width either
  // side of the column, widening on the floor below the base so the pool there has no grey core either; further out,
  // the haze, the bank and the hero keep their shading.
  if (mode < 0.5 && gain > 1.0) { float hw = mix(0.6, 0.32, smoothstep(-0.06, 0.08, uv.y - src.y));
    kk = max(kk, (1.0 - smoothstep(0.15, 0.55, (uv.y - src.y) / (1.0 - src.y))) * (1.0 - smoothstep(0.5 * hw, hw, abs(uv.x - src.x) * asp))); }
  vec3 c = mix(vec3(0.87, 0.80, 0.795), vec3(1.0, 0.985, 0.955), kk);   // shaded core .. warm white edge
  a = clamp(a * amax + (h(gl_FragCoord.xy) - 0.5) / 255.0, 0.0, 1.0) * step(0.004, a);   // one level of fixed grain so the upscale does not band
  gl_FragColor = vec4(c * a, a);                                  // premultiplied
}`;
const cv = document.createElement("canvas"); cv.width = 176; cv.height = 220; cv.className = "smoke"; cv.setAttribute("aria-hidden", "true");
let gl = null, U = {}, raf = 0, t0 = performance.now(), placedAt = performance.now(), seen = false, lost = false, conf = null, fixedRoll = null, lastDraw = 0;
function setup() {
  if (new URLSearchParams(location.search).has("still")) return false; // lets us look at the fallback on any device
  const g = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!g) return false;
  const hp = g.getShaderPrecisionFormat(g.FRAGMENT_SHADER, g.HIGH_FLOAT); if (!hp || hp.precision < 23) return false; // the noise needs real high precision
  const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return g.getShaderParameter(s, g.COMPILE_STATUS) ? s : null; };
  // the fragment shader refuses to compile without high precision (the noise needs it), which sends that phone to the stills
  const vs = sh(g.VERTEX_SHADER, "attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }"), fs = sh(g.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return false;
  const prog = g.createProgram(); g.attachShader(prog, vs); g.attachShader(prog, fs); g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) return false;
  g.useProgram(prog);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const a = g.getAttribLocation(prog, "a"); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  for (const k of ["r", "t", "src", "mode", "roll", "asp", "gain", "grow"]) U[k] = g.getUniformLocation(prog, k);
  g.clearColor(0, 0, 0, 0); gl = g;
  if (conf) apply();
  return true;
}
// size the canvas for where it is going, and tell the shader the real shape of that place
function apply() {
  const [w, h] = SIZE[conf.kind];
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  gl.viewport(0, 0, w, h);
  gl.uniform2f(U.r, w, h); gl.uniform2f(U.src, conf.src[0], conf.src[1]); gl.uniform1f(U.mode, conf.mode); gl.uniform1f(U.asp, conf.asp); gl.uniform1f(U.gain, conf.gain);
}
function draw(now) {
  raf = 0; if (!gl || lost || !cv.isConnected) return;
  const still = RM.matches, s = Math.max(0, (now - placedAt - conf.wait) / 1000); // seconds since this placement's act began
  // once the smoke has arrived it only drifts: half the frames are enough, and it costs half as much
  if (!still && s > (conf.kind === "bank" ? 7 : 5) && now - lastDraw < 30) { raf = requestAnimationFrame(draw); return; }
  lastDraw = now;
  gl.uniform1f(U.roll, fixedRoll !== null ? fixedRoll : still ? 9 : s);
  gl.uniform1f(U.grow, still || conf.kind === "bank" ? 1.3 : 1.3 * (1 - Math.exp(-1.5 * s))); // the column climbs from its source
  gl.uniform1f(U.t, still ? 40 : ((now - t0) / 1000) % 3600 + 40); // the clock wraps each hour, so the noise never loses its footing; with motion off it stands still
  gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (!still && seen && !document.hidden) raf = requestAnimationFrame(draw);
}
const kick = () => { if (!raf && gl && !lost && cv.isConnected) raf = requestAnimationFrame(draw); };
// The layer behind the piece: the live canvas, or two drifting stills where the phone cannot draw it.
let layer = cv;
function still() { layer = document.createElement("span"); layer.className = "smoke smoke--still"; layer.setAttribute("aria-hidden", "true"); layer.append(document.createElement("i"), document.createElement("i")); }
function toStills() { // the live canvas is not coming back: stand the stills in where it was
  const host = cv.parentNode; cv.remove(); gl = null; still();
  if (host) { key = ""; place(); }
}
let lostTimer = 0;
const giveUp = () => { if (!lost) return; if (document.hidden) { lostTimer = setTimeout(giveUp, 2000); return; } toStills(); }; // never judged while the tab is in the background
cv.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; clearTimeout(lostTimer); lostTimer = setTimeout(giveUp, 2000); });
cv.addEventListener("webglcontextrestored", () => {
  clearTimeout(lostTimer); lost = false; gl = null;
  if (!setup()) { if (layer === cv) toStills(); return; }
  if (layer !== cv) { const was = layer; layer = cv; if (was.isConnected) { was.remove(); key = ""; place(); } } // the stills stood in: the live canvas takes its place back
  kick();
});
const io = new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen) kick(); });
const ro = window.ResizeObserver ? new ResizeObserver(() => { if (!conf || !layer.isConnected) return; const tg = target(); if (tg && tg.el === conf.el) { conf.asp = tg.asp; conf.src = tg.src; if (gl) apply(); kick(); } }) : null;
let unseen = false; // this page was opened in a background tab: its act waits to be seen
document.addEventListener("visibilitychange", () => { if (!document.hidden && unseen) { unseen = false; placedAt = performance.now(); } kick(); });
RM.addEventListener("change", kick);
addEventListener("pageshow", e => { if (e.persisted) kick(); }); // back from the back/forward cache

// Where the smoke belongs on the page that is showing, and how strong it is there.
const SMOKY = { hookahs: 1.6 };   // every other section's piece has its own act (fx-sections.js, ACT)
function target() {
  const shape = e => e.clientWidth / Math.max(1, e.clientHeight);
  const head = document.querySelector('.shophead[data-cat="hookahs"]');
  if (head) { const o = head.querySelector(".fx-obj"), h1 = head.querySelector("h1"), a = head.getBoundingClientRect(), b = o && o.getBoundingClientRect(); let te = 0.5; // the bank gathers round the hookah drawing
    if (h1) { const rg = document.createRange(); rg.selectNodeContents(h1); te = (rg.getBoundingClientRect().right - a.left) / Math.max(1, a.width); }   // where the title ends: the settled bank is a little thinner under it
    return { el: head, kind: "bank", mode: 1, gain: 1, wait: 60, src: [b ? (b.left + b.width / 2 - a.left) / a.width : 0.86, te], asp: shape(head) }; }
  const stage = document.querySelector("[data-stage]:not(.tile--photo)"), cat = stage && stage.closest("[data-cat]")?.dataset.cat;
  if (stage && SMOKY[cat]) return { el: stage, kind: "stage", mode: 0, gain: SMOKY[cat], wait: 450, src: [0.5, 0.2], asp: shape(stage) };
  const hero = document.querySelector(".hero__stage");
  if (hero) return { el: hero, kind: "hero", mode: 0, gain: 1, wait: 500, src: [0.5, 0.04], asp: shape(hero), before: hero.querySelector(".hero__pieces") };
  return null;
}
// The page re-draws itself on every change, so the one layer is moved into whichever spot is on screen. A re-draw
// of the same page (add to cart, a quantity change) changes nothing a shopper can see: no fade, no restart.
let key = "", later = false, placing = false;
// Back to a shelf kept whole (app.js KEEP THE SHELF ALIVE, which stamps the band's ossBack): the band is at rest, so its smoke is too. The
// one smoke canvas served the piece's page meanwhile, so the bank is placed again in the frame after the shelf is shown and fades up
// on its own layer (600 ms opacity, without the 300 ms wait an arrival has: it never pops), already settled, never rolling in a second
// time. The shelf's own first frame carries none of its setup.
const keptBack = () => { const b = document.querySelector('.shophead[data-cat="hookahs"]'); return !!b && b.ossBack > 0 && performance.now() - b.ossBack < 600; };
function place() {
  // (Hookahs, fleet/hookahs-grid: placing it costs a canvas resize, 9 ms at 4x CPU, and right after the first frame it ran into the
  // second, the one that draws the shelf's cards; it waits for an idle moment, 200 ms at most, then fades up as before)
  if (!placing && keptBack()) { if (later) return; later = true; requestAnimationFrame(() => (window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 200 }) : f => setTimeout(f, 0))(() => { placing = true; try { place(); } finally { placing = false; later = false; } })); return; }   // a second call meanwhile waits for the same one
  // arrived by a wave: made once the wave and the page's act are over; a re-draw (a tap) while that wait runs leaves it to the wait
  const tg = target(); if (tg && !ready && !calming) { if (SLOW && window.__wave?.active) calm(late); else init(); }
  if (!tg) { if (layer.isConnected) { layer.remove(); layer.classList.remove("on"); } key = ""; conf = null; return; }
  if (layer.parentNode === tg.el) return;
  const k = tg.kind + "|" + location.pathname, fresh = k !== key; key = k; conf = tg;
  layer.classList.toggle("smoke--hero", tg.kind === "hero"); layer.classList.toggle("smoke--bank", tg.kind === "bank");
  if (fresh) layer.classList.remove("on");
  if (tg.before) tg.el.insertBefore(layer, tg.before); else tg.el.prepend(layer);
  if (gl) apply();
  if (fresh) { placedAt = performance.now(); unseen = document.hidden; } // a new page: the bank rolls in, the column climbs
  const back = fresh && tg.kind === "bank" && tg.el.ossBack > 0 && performance.now() - tg.el.ossBack < 1000;
  if (back) { placedAt = performance.now() - conf.wait - 9000; unseen = false; }   // Back to a kept shelf: already settled
  layer.style.transitionDelay = back ? "0ms" : "";
  seen = false; io.disconnect(); io.observe(layer); if (ro) { ro.disconnect(); ro.observe(tg.el); }
  if (fresh) requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add("on"))); else layer.classList.add("on"); // two frames, so the fade always has a starting value
  kick();
}
// The context and shader are made at once where this page has smoke. Made at once on every page, the shader's compile held the main
// thread through the first paint of pages with no smoke: 1.2-1.6 s in Safari's engine on /shop/heat, so that section's air and every
// other effect started that much late (final proof, 2026-11-28: e2e-nav "heat air is up", WebKit 390, failed 2 of 8 loads; with
// fx-smoke.js blocked the stall was gone). Elsewhere it is made in its own task once the air has started (fx-air.js sets window.__air;
// at most 1 s), never during a wave. It still has to be made before the first tap: made only when a smoke page opened, its compile
// ran inside the wave to Hookahs and held it (allwaves, WebKit: "stuck webkit hookahs", 2026-11-28).
let ready = false, calming = false, chain = 0;   // calming: a deferred make is waiting (calm, below)
// SLOW: Safari's engine (Safari, and every iPhone browser), where the compile holds the main thread 1.0-1.6 s. The act and wave waits
// below are for it alone: Chromium compiles this shader in 1-5 ms, and deferring it there moved the context's creation into the taps
// (allwaves, Chromium, final proof 2026-11-28: one wave stuck in each of 2 runs; the earlier timing passed). Elsewhere it keeps the
// earlier timing: at once on a smoke page, otherwise once the air has started, never during a wave.
// "Chrome/" is in every Chromium browser's agent (Edge, Opera, Samsung, Android WebView, headless) and in none on an iPhone: a bare
// "Edg" also matched Edge for iPhone (EdgiOS), which is Safari's engine (breaker, 2026-11-28).
const SLOW = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\//.test(navigator.userAgent);
function init() {
  if (ready) return; ready = true;
  if (!setup()) still();
  if (gl) window.__smoke = { canvas: cv, at: s => { t0 = performance.now() - (s - 40) * 1000; }, roll: v => { fixedRoll = v; } }; // for the frame-capture tool
}
new MutationObserver(afterSwap(place)).observe(document.getElementById("main"), { childList: true }); place();   // with the band act, whose hose gust is timed to this smoke front (route.js)
// "Started" is the air shown (window.__air.kind) and two frames painted after it, so its canvas has faded in before the compile holds
// the thread (breaker: __air alone is set before the canvas is shown); a background tab waits until it is seen.
// calm(): the compile never runs inside a wave, and (acts) never inside a section's opening act either: Safari's engine runs those
// SVG animations on the main thread, so the 1.2-1.6 s compile froze the Heat act mid-motion (breaker, 2026-11-28; measured in WebKit
// 390 on /shop/heat: a 1.8-2.7 s frame gap after the air showed, while the act's animations were still running, 4 of 4 loads).
// It waits while the act moves: running finite animations under .fx (a 7-14 s idle beat has not been made yet; infinite ones
// are skipped) or a particle canvas (.fx-spritz, removed when spent), and only takes two quiet polls in a row as calm, so a short gap
// before a timer-started beat is not mistaken for the end. At most 4 s, counted from when the tab is seen and no wave is playing.
// It polls (200 ms) rather than awaiting the animations, so a wave that starts mid-wait restarts the count (breaker: a parked wait
// resumed after a wave with its old start and compiled inside the next page's act). One wait at a time: a newer one replaces it.
// Function declarations (and calming/chain declared with ready), as place() above can call them before this line has run.
function acting() {
  if (document.querySelector(".fx .fx-spritz")) return true;
  return !!document.getAnimations && document.getAnimations().some(a => a.playState === "running" && a.effect?.target?.closest?.(".fx") && isFinite(a.effect.getComputedTiming().endTime));
}
function calm(fn, from = performance.now(), id = ++chain, quiet = 0) {
  if (ready || id !== chain) return; calming = true;
  const again = (f, q) => setTimeout(() => calm(fn, f, id, q), 0);
  if (document.hidden) { document.addEventListener("visibilitychange", () => again(performance.now(), 0), { once: true }); return; }
  if (window.__wave?.active) { setTimeout(() => again(performance.now(), 0), 300); return; }
  if (performance.now() - from < 4000) {
    if (acting()) { setTimeout(() => again(from, 0), 200); return; }
    if (quiet < 1) { setTimeout(() => again(from, quiet + 1), 200); return; }
  }
  calming = false; fn();
}
// The one deferred maker, for the warm-up and for a smoke page reached by a wave alike (breaker: the warm-up calling init() alone
// could win the race and leave a placed canvas never drawn, or the canvas orphaned beside no stills). Where the layer is already
// placed, the bank rolls in from its start; where the phone cannot draw it, the stills take the live layer's place.
function late() {
  if (ready) return; const old = layer; init();
  if (old !== layer) { if (old.isConnected) { old.remove(); key = ""; place(); } }
  else if (gl && conf && layer.isConnected) { placedAt = performance.now(); apply(); kick(); }
}
const warm = () => { if (SLOW) return calm(late); if (ready) return; if (document.hidden) { document.addEventListener("visibilitychange", warm, { once: true }); return; } if (window.__wave?.active) { setTimeout(warm, 300); return; } late(); };
const afterAir = (n = 0) => { if (ready) return; if (window.__air?.kind || document.documentElement.classList.contains("air-still") || n >= 20) requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(warm, 0))); else setTimeout(() => afterAir(n + 1), 50); };
if (!ready) afterAir();

// Cart puff: it bursts outward in a fan where the piece lands, then lifts and thins. Transform and opacity only.
addEventListener("cartlanded", e => {
  if (RM.matches) return;
  const r = e.detail && e.detail.rect; if (!r) return;
  for (let i = 0; i < 7; i++) {
    const d = document.createElement("span"); d.className = "puff"; d.setAttribute("aria-hidden", "true"); const size = 16 + Math.random() * 26;
    d.style.cssText = `left:${r.left + r.width / 2 - size / 2}px;top:${r.top + r.height / 2 - size / 2}px;width:${size}px;height:${size}px`;
    document.body.append(d);
    const a = -Math.PI / 2 + (i - 3) * 0.42 + (Math.random() - 0.5) * 0.3, out = 14 + Math.random() * 16; // a fan of about 145 degrees, centred straight up
    const mx = Math.cos(a) * out, my = Math.sin(a) * out, dx = mx * 1.6 + (Math.random() - 0.5) * 14, dy = my - (30 + Math.random() * 36);
    d.animate([{ transform: "translate(0,0) scale(.3)", opacity: 0 }, { transform: `translate(${mx}px,${my}px) scale(1)`, opacity: .6, offset: .22 }, { transform: `translate(${dx}px,${dy}px) scale(2.1)`, opacity: 0 }],
      { duration: 700 + Math.random() * 300, delay: i * 30, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" }).onfinish = () => d.remove();
  }
});
