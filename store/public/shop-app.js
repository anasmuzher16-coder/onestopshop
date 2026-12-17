// The owner app (dashboard-council/PLAN.md, design.md): one phone screen of what needs someone, one question at a time.
// Order cards (Send it / Ask the shop to look / Something's missing), the money check, the run, then "All clear".
// Every tap carries its own key, so a double tap counts once; customer texts wait out a 10-second Undo (src/shopapp.js).
// Mounted by public/admin.js as the first screen after sign-in; the old back office sits behind "More".
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = c => "$" + (c / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const key = () => crypto.randomUUID();
const TZ = "America/Toronto";
const at = iso => new Date(String(iso).replace(/Z?$/, "Z"));
const time = iso => at(iso).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", timeZone: TZ }).replace(/\./g, "").toUpperCase();
const dayOf = d => d.toLocaleDateString("en-CA", { timeZone: TZ });
const placed = iso => { const d = at(iso), now = new Date(), diff = (new Date(dayOf(now)) - new Date(dayOf(d))) / 864e5;
  return diff === 0 ? time(iso) : diff === 1 ? "yesterday " + time(iso) : d.toLocaleDateString("en-CA", { weekday: "short", timeZone: TZ }) + " " + time(iso); };
const pic = (src, alt = "") => src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" width="44" height="52">` : `<span class="ph" aria-hidden="true"></span>`;
const words = { no_id: "No ID", no_answer: "No answer", pay_other: "Wants to pay another way" };

// The new-order chime (roadmap 1.3): two soft notes when an order appears that this screen has not seen, so a counter tablet or
// a laptop left on /admin is heard. Browsers only allow sound after a tap on the page, so the first tap anywhere unlocks it.
let audio = null;
const unlockSound = () => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume(); } catch { audio = null; } };
function chime() {
  try { navigator.vibrate?.([120, 80, 120]); } catch {}
  if (!audio || audio.state !== "running") return false;
  const t0 = audio.currentTime;
  [[880, 0], [1318.5, 0.16]].forEach(([f, at]) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(0.25, t0 + at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.45);
    o.connect(g).connect(audio.destination); o.start(t0 + at); o.stop(t0 + at + 0.5); });
  return true;
}

export function mountApp({ api, main, onMore, onSignOut, onOrder }) {
  const st = { data: null, picking: null, lessFor: null, cantFor: null, stripT: null, poll: null, sold: null, offline: false, focus: new URLSearchParams(location.search).get("o") };
  document.documentElement.classList.add("app-on");

  // ---- the undo strip ----
  const strip = (msg, undo, secs = 10, error = false) => {
    let el = document.querySelector("[data-strip]"); clearTimeout(st.stripT);
    const host = document.querySelector("[data-asheet][open]") || document.body;
    if (!el) { el = document.createElement("div"); el.className = "strip"; el.setAttribute("data-strip", ""); el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); }
    if (el.parentNode !== host) host.append(el);
    el.classList.toggle("strip--sheet", host !== document.body);
    el.toggleAttribute("data-error", error);
    el.innerHTML = `<div class="strip__in"><span class="strip__msg">${esc(msg)}</span>${undo ? `<button class="strip__btn" type="button" data-undo>Undo</button>` : error ? `<button class="strip__btn" type="button" data-retry>Try again</button>` : ""}</div>`;
    el.hidden = false; st.undo = undo || null;
    st.stripT = setTimeout(() => { el.hidden = true; st.undo = null; if (st.sold) st.sold = null; }, secs * 1000);
  };
  const hideStrip = () => { const el = document.querySelector("[data-strip]"); if (el) el.hidden = true; st.undo = null; };

  // ---- talking to the shop ----
  async function call(path, body) {
    try { const r = await api("/app" + path, body ? { method: "POST", body } : {}); st.offline = false; return r; }
    catch (e) {
      if (e.message === "signed out") throw e;
      if (!e.status) { st.offline = true; paintClock(); strip("Offline. That didn't save.", null, 8, true); st.retry = () => call(path, body).then(load); throw e; }
      if (e.data && e.data.already) { strip(e.message, null, 6); await load(); throw e; }
      strip(e.message, null, 7, true); throw e;
    }
  }
  async function load(quiet) {
    if (!quiet) paintClock("Checking");
    try { st.data = await api("/app/home" + (st.focus ? "?focus=" + encodeURIComponent(st.focus) : "")); st.offline = false; heard(st.data); }
    catch (e) { if (e.message === "signed out") return; if (e.status === 503 && e.data && e.data.needs_migration) { st.data = { needs_migration: true }; } else { st.offline = !e.status; if (!st.data) { main.innerHTML = `<div class="app"><p class="app__sub">That didn't load. <button class="slip__alt" type="button" data-a="reload">Try again</button></p></div>`; return; } } }
    if (st.focus && onOrder && st.data && st.data.focus && st.data.focus.pickup) { const id = st.focus; st.focus = null; history.replaceState(history.state, "", location.pathname); stop(); onOrder(id); return; }
    paint();
  }
  // a new order since the last look: chime, and say it in the tab title until the screen is looked at
  function heard(d) {
    const ids = (d.orders || []).map(o => o.id), fresh = st.seen ? ids.filter(id => !st.seen.has(id)) : [];
    st.seen = new Set([...(st.seen || []), ...ids]);
    if (fresh.length) { chime(); if (document.visibilityState !== "visible") st.unseen = (st.unseen || 0) + fresh.length; document.documentElement.dataset.chimed = String(+(document.documentElement.dataset.chimed || 0) + 1); }
  }
  const clockText = () => new Date().toLocaleString("en-CA", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: TZ }).replace(/\./g, "").replace(",", "");
  function paintClock(say) { const c = main.querySelector("[data-clock]"); if (!c) return; c.toggleAttribute("data-off", st.offline); c.textContent = st.offline ? "Offline" : say ? say + "..." : clockText(); }

  // ---- what to show: the first block that has something, in the plan's order ----
  function current() {
    const d = st.data;
    if (d.orders.length) {
      const list = d.me.can_confirm ? d.orders : d.orders.filter(o => !o.set_aside);
      const order = list.slice().sort((a, b) => (b.id === st.focus) - (a.id === st.focus))[0];
      if (order) return { kind: d.me.can_confirm ? "send" : "look", order, n: list.length };
    }
    if (d.money.length) return { kind: "money" };
    if (d.run.length) return { kind: "run" };
    if (d.refunds.length) return { kind: "money" };
    return { kind: "clear" };
  }
  function paint() {
    const d = st.data;
    if (d.needs_migration) { main.innerHTML = shell(`<header class="app__head"><h1 class="app__h">Orders are not showing right now.</h1><p class="app__sub">Try again in a few minutes. The back office still works under More.</p></header>`, ""); return; }
    const c = current(); st.cur = c;
    const n = d.orders.length + (d.money.length ? 1 : 0) + (d.refunds.length ? 1 : 0) + (d.run.length ? 1 : 0);
    const t = (d.texts || []).length;
    document.title = (n + t ? `(${n + t}) ` : "") + (st.unseen ? (st.unseen === 1 ? "New order · " : `${st.unseen} new orders · `) : "") + "One Stop Shop";
    const view = c.kind === "send" ? sendView(c.order) : c.kind === "look" ? lookView(c.order) : c.kind === "money" ? moneyView() : c.kind === "run" ? runView() : clearView();
    const card = c.kind + ":" + (c.order ? c.order.id : c.kind === "run" ? d.run[0].id : "");
    const tx = textsBlock();   // texts to send sit under the heading, above whatever card is next, never in its way
    // shisha waiting at the counter (roadmap 1.5) is the shop's list, not the driver's: it sits under the card, never above the run
    main.innerHTML = shell((tx ? (view.body.includes("</header>") ? view.body.replace("</header>", () => "</header>" + tx) : tx + view.body) : view.body) + counterBlock(), view.dock);
    if (card === st.lastCard) main.querySelectorAll("[data-enter]").forEach(e => e.removeAttribute("data-enter"));
    st.lastCard = card; fitBar(); watchBar(); paintClock();
  }
  // the fixed bottom panel's height, so the page and the Undo strip always clear it
  const fitBar = () => { const bar = main.querySelector("[data-appbar]"); if (bar) document.documentElement.style.setProperty("--appbar-h", bar.offsetHeight + "px"); };
  addEventListener("resize", fitBar);
  const barObs = typeof ResizeObserver === "function" ? new ResizeObserver(fitBar) : null;
  const watchBar = () => { const bar = main.querySelector("[data-appbar]"); if (barObs && bar) { barObs.disconnect(); barObs.observe(bar); } };
  const shell = (body, dock) => `<div class="app" data-app>
    <div class="app__top"><a class="app__mark" href="/admin">ONE STOP <b>SHOP</b></a><span class="app__clock num" data-clock></span></div>
    ${body}
    <details class="more"><summary>More</summary><nav>
      <button type="button" data-a="more" data-to="orders">All orders</button><button type="button" data-a="more" data-to="stock">Stock and prices</button>
      ${st.data && st.data.me && st.data.me.owner ? `<button type="button" data-a="settings">App settings</button><button type="button" data-a="more" data-to="office">Office</button>` : ""}
      <button type="button" data-a="more" data-to="home">Shop numbers</button><a href="/" target="_blank" rel="noopener">View the store</a><button type="button" data-a="signout">Sign out${st.data && st.data.me ? " " + esc(st.data.me.name) : ""}</button></nav></details>
  </div>
  <div class="appbar" data-appbar>${dock ? `<div class="dock-ans${dock.one ? " dock-ans--one" : ""}">${dock.html}</div>` : ""}<div class="appbar__in"><button class="tap tap--bone" type="button" data-a="sold">Sold one</button><button class="tap tap--line" type="button" data-a="lookup">Look up</button></div></div>`;

  // ---- an order to send (the owner, or a can_confirm person) ----
  function lineHtml(o, l, mode) {
    const off = mode === "pick" && st.picking.has(l.sku);
    const note = l.missing ? `<span class="slip__note">□ Not here</span>` : l.held ? `<span class="slip__note">■ Set aside</span>` : l.last ? `<span class="slip__note slip__note--gilt">▲ ${l.stock <= 0 ? "None on the count" : "Last one"}</span>` : "";
    const look = mode === "look" && !l.held && !l.missing ? `<div class="slip__look"><button class="tap tap--line tap--sm" type="button" data-a="line" data-sku="${esc(l.sku)}" data-found="0">Not here</button><button class="tap tap--bone tap--sm" type="button" data-a="line" data-sku="${esc(l.sku)}" data-found="1">Got it, set aside</button></div>` : "";
    return `<li class="slip__line" ${mode === "pick" ? `data-pick="${esc(l.sku)}" role="checkbox" tabindex="0" aria-checked="${off}"` : ""} ${off ? "data-off" : ""}>${pic(l.img)}<span><span class="slip__iname">${esc(l.name)}</span>${off ? `<span class="slip__note">Not here: comes off</span>` : note}</span><span class="slip__qty num">&times;${l.qty}</span>${look}</li>`;
  }
  // shisha on a delivery order (roadmap 1.5) stays at the counter: listed under its own label, never in the driver's bag
  const linesHtml = (o, mode) => { const go = o.lines.filter(l => !l.pickup), stay = o.lines.filter(l => l.pickup);
    return `<ul class="slip__lines">${go.map(l => lineHtml(o, l, mode)).join("")}</ul>${stay.length ? `<p class="slip__stay" data-stay>Stays at the counter</p><ul class="slip__lines slip__lines--stay">${stay.map(l => lineHtml(o, l, mode)).join("")}</ul>` : ""}`; };
  const late = o => Date.now() - at(o.created_at) > 24 * 36e5;
  const metaOf = o => `${late(o) ? `<span class="late">Waiting since ${esc(placed(o.created_at))}</span>` : `New, ${esc(placed(o.created_at))}`} &middot; ${o.pay_choice === "etransfer" ? "Paying by e-transfer" : "Cash at the door"}`;
  const whereOf = o => [o.city, o.postal ? o.postal.slice(0, 3) : "", o.km !== null && o.km !== undefined ? o.km + " km" : ""].filter(Boolean).join(" · ");
  function sendView(o) {
    const picking = st.picking && st.picking.id === o.id ? st.picking : null, n = st.cur.n;
    const missingNow = o.lines.filter(l => l.missing).map(l => l.sku);
    const head = picking ? ["What’s not there?", "Tap each one that's missing."] : o.any_missing ? ["Something’s missing.", "The shop couldn’t find everything."] : [n > 1 ? `${n} orders to send.` : "One order to send.", o.set_aside ? `${o.set_aside_by || "The shop"} set it aside.` : o.look_asked_at ? `You asked the shop to look at ${time(o.look_asked_at)}.` : "Nobody has looked at the shelf yet."];
    const body = `<header class="app__head"><h1 class="app__h">${esc(head[0])}</h1><p class="app__sub">${esc(head[1])}</p></header>
      <article class="slip" data-enter data-slip="${esc(o.id)}"><p class="slip__meta">${metaOf(o)}</p><h2 class="slip__name">${esc(o.name)}</h2><p class="slip__where">${esc(whereOf(o))}</p>
        ${linesHtml(o, picking ? "pick" : "show")}
        ${o.deal_cents > 0 ? `<p class="slip__total slip__total--stay"><span>Deal, already taken off</span><span class="num">&minus;${money(o.deal_cents)}</span></p>` : ""}
        <p class="slip__total"><span>${o.counter_cents > 0 ? "Delivery total" : "Total"}</span><span class="num">${money(o.total_cents)}</span></p>
        ${o.counter_cents > 0 ? `<p class="slip__total slip__total--stay"><span>Shisha at the counter, paid at pickup</span><span class="num">${money(o.counter_cents)}</span></p>` : ""}
        <p class="slip__when">Goes out on the next run, ${esc(st.data.window)}.</p>
        ${picking ? "" : `<button class="slip__alt" type="button" data-a="missing">Something's missing</button>`}</article>`;
    if (picking) {
      const k = picking.size, all = o.lines.every(l => l.pickup || picking.has(l.sku));   // shisha left at the counter alone is nothing to send
      return { body, dock: { html: `<button class="tap tap--line" type="button" data-a="cancel-ask">Cancel and text them</button><button class="tap tap--yes" type="button" data-a="send-rest" ${!k || all ? "disabled" : ""}>${all ? "Nothing left to send" : k ? "Text them the rest" : "Tap what's missing"}</button>` } };
    }
    if (missingNow.length) return { body, dock: { html: `<button class="tap tap--line" type="button" data-a="cancel-ask">Cancel and text them</button><button class="tap tap--yes" type="button" data-a="send" data-drop="${esc(missingNow.join(","))}">Send the rest</button>` } };
    const yes = o.set_aside ? `${esc(o.set_aside_by || "The shop")} set it aside. Send it.` : "Send it";
    const ask = o.set_aside ? "" : o.look_asked_at ? `<button class="tap tap--line" type="button" disabled>Asked the shop</button>` : `<button class="tap tap--line" type="button" data-a="ask">Ask the shop to look</button>`;
    return { body, dock: { one: !ask, html: `${ask}<button class="tap tap--yes" type="button" data-a="send">${yes}</button>` } };
  }
  // ---- the shop's look at the shelf (anyone in the shop) ----
  function lookView(o) {
    const n = st.cur.n;
    const body = `<header class="app__head"><h1 class="app__h">${n > 1 ? `Look for ${n} orders.` : "Look for this one."}</h1><p class="app__sub">Find each piece and put it in a bag with ${esc(o.id)} on it.</p></header>
      <article class="slip" data-enter data-slip="${esc(o.id)}"><p class="slip__meta">${metaOf(o)}</p><h2 class="slip__name">${esc(o.first)} &middot; ${esc(o.id)}</h2>
        ${linesHtml(o, "look")}</article>`;
    return { body, dock: null };
  }
  // ---- texts to send from the shop's phone: no text service will take a tobacco shop, so a person sends them ----
  const kinds = { order_placed: "Order in", order_confirmed: "Confirmed", delivered: "Handed over", missed: "Missed them", cancelled: "Cancelled" };
  function textsBlock() {
    const d = st.data, n = (d.texts || []).length; if (!n) return "";
    const rows = d.texts.map(x => `<li data-text="${x.id}"><span><span class="ledger__who">${esc(x.first)}<span class="ledger__sub num">${esc(x.order_id || "")} &middot; ${esc(kinds[x.kind] || "Text")}</span></span><span class="textbody">${esc(x.body)}</span></span>
      <span class="ledger__acts"><a class="tap tap--yes tap--sm" href="${esc(x.sms)}" data-texted="${x.id}" data-who="${esc(x.first)}">Text ${esc(x.first)}</a><button class="tap tap--line tap--sm" type="button" data-a="told" data-id="${x.id}" data-who="${esc(x.first)}">Already told them</button></span></li>`).join("");
    return `<section class="slip slip--texts" aria-label="Texts to send" data-texts><p class="slip__meta">${n > 1 ? `${n} texts to send` : "A text to send"} from the shop's phone</p><p class="app__sub">Each button opens Messages with the words filled in. Press send there. Skip anyone who replied STOP.</p><ul class="ledger texts">${rows}</ul></section>`;
  }
  // ---- shisha held at the counter for orders already sent (roadmap 1.5): picked up and paid, or back on the shelf ----
  function counterBlock() {
    const d = st.data, list = d.counter || []; if (!list.length) return "";
    const rows = list.map(x => `<li data-counter="${esc(x.id)}"><span><span class="ledger__who">${esc(x.first)}<span class="ledger__sub num">${esc(x.id)}${x.delivered ? " &middot; the rest is delivered" : ""}</span></span><span class="ledger__sub">${esc(x.items.map(i => `${i.qty} × ${i.name}`).join(", "))}</span></span><span class="ledger__amt num">${money(x.counter_cents)}</span>
      <span class="ledger__acts"><button class="tap tap--line tap--sm" type="button" data-a="counter" data-id="${esc(x.id)}" data-outcome="paid" data-who="${esc(x.first)}">Picked up</button>${d.me.can_confirm ? `<button class="slip__alt" type="button" data-a="counter" data-id="${esc(x.id)}" data-outcome="back" data-who="${esc(x.first)}">Not coming: back on the shelf</button>` : ""}</span></li>`).join("");
    return `<section class="slip slip--texts" aria-label="Shisha at the counter" data-counter-list><p class="slip__stay slip__stay--head">Stays at the counter${list.length > 1 ? ` &middot; ${list.length}` : ""}</p><ul class="ledger">${rows}</ul></section>`;
  }
  // ---- the money check: e-transfers that should have landed, and money owed back ----
  function moneyView() {
    const d = st.data, n = d.money.length;
    const rows = d.money.map(o => `<li data-row="${esc(o.id)}"><span><span class="ledger__who">${esc(o.first)}</span><span class="ledger__sub num">${esc(o.id)}${o.paid_cents ? ` &middot; ${money(o.paid_cents)} in so far` : ""}</span></span><span class="ledger__amt num">${money(o.owed_cents)}</span>
      ${st.lessFor === o.id ? `<form class="ledger__less" data-less="${esc(o.id)}"><input class="input num" name="amt" inputmode="decimal" placeholder="Amount that came in" aria-label="Amount that came in for ${esc(o.first)}" required><button class="tap tap--bone tap--sm" type="submit">Save</button></form>`
        : `<span class="ledger__acts"><button class="tap tap--yes tap--sm" type="button" data-a="money" data-id="${esc(o.id)}">It’s in</button><button class="slip__alt" type="button" data-a="less" data-id="${esc(o.id)}">Less came in</button></span>`}</li>`).join("");
    const back = d.refunds.map(o => `<li><span><span class="ledger__who">Send back to ${esc(o.first)}</span><span class="ledger__sub num">${esc(o.id)} was cancelled</span></span><span class="ledger__amt num">${money(o.refund_owed_cents)}</span>
      <span class="ledger__acts"><button class="tap tap--bone tap--sm" type="button" data-a="refund-sent" data-id="${esc(o.id)}">Sent it back</button></span></li>`).join("");
    const body = `<header class="app__head"><h1 class="app__h">${n ? "Is the money in?" : "Money to send back."}</h1><p class="app__sub">${n ? "Open your bank app. Tap each e-transfer that landed." : "Send it from your bank app, then tick it here."}</p></header>
      ${n ? `<article class="slip" data-enter><p class="slip__meta">Match the order code in the e-transfer message</p><ul class="ledger">${rows}</ul></article>` : ""}
      ${back ? `<article class="slip"><p class="slip__meta">Refunds owed</p><ul class="ledger">${back}</ul></article>` : ""}`;
    return { body, dock: null };
  }
  // ---- the run: one stop at a time, the rest as quiet rows ----
  function runView() {
    const d = st.data, s = d.run[0], rest = d.run.slice(1), cash = s.collect_cents > 0;
    const unpaidEt = cash && s.pay_choice === "etransfer";
    const say = unpaidEt ? `Not paid. Collect ${money(s.collect_cents)} cash, or don't hand it over.` : cash ? `Collect ${money(s.collect_cents)} cash.` : "Paid. Nothing to collect.";
    const maps = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([s.street, s.city, s.postal].filter(Boolean).join(", "));
    const body = `<header class="app__head"><h1 class="app__h">${d.run.length > 1 ? `${d.run.length} stops today.` : "One stop today."}</h1><p class="app__sub">In postal-code order. ${esc(d.window)}.${d.driver ? ` ${esc(d.driver)} ${d.driver === "You" ? "drive" : "drives"}.` : ""}${d.float_cents ? ` Take ${money(d.float_cents)} in change.` : ""}</p></header>
      <article class="slip" data-enter data-stop="${esc(s.id)}"><p class="slip__meta">Stop 1 of ${d.run.length} &middot; ${s.units} item${s.units === 1 ? "" : "s"}${s.handover_fail ? ` &middot; last time: ${esc(words[s.handover_fail] || "")}` : ""}</p>
        <h2 class="slip__name">${esc(s.name)}</h2><p class="slip__where">${esc([s.street, s.city, s.postal].filter(Boolean).join(", "))}</p>
        ${s.stays && s.stays.length ? `<p class="slip__stay" data-stay>Stays at the counter</p><p class="slip__stayline">${esc(s.stays.map(i => `${i.qty} × ${i.name}`).join(", "))}</p>` : ""}
        <p class="slip__total"><span>${esc(say)}</span><span class="num">${cash ? money(s.collect_cents) : ""}</span></p>
        <div class="callrow">${s.phone ? `<a class="tap tap--line tap--sm" href="tel:${esc(String(s.phone).replace(/[^\d+]/g, ""))}">Call</a>` : ""}<a class="tap tap--line tap--sm" href="${esc(maps)}" target="_blank" rel="noopener">Maps</a></div>
        ${st.cantFor === s.id ? `<div class="callrow">${Object.entries(words).map(([k, w]) => `<button class="tap tap--line tap--sm" type="button" data-a="cant" data-id="${esc(s.id)}" data-why="${k}">${esc(w)}</button>`).join("")}<button class="slip__alt" type="button" data-a="cant-close">Back</button></div>` : ""}</article>
      ${rest.length ? `<ul class="ledger">${rest.map(r => `<li><span><span class="ledger__who">${esc(r.name)}</span><span class="ledger__sub">${esc([r.street, r.city].filter(Boolean).join(", "))}</span></span><span class="ledger__amt num">${r.collect_cents ? "Collect " + money(r.collect_cents) : "Paid"}</span></li>`).join("")}</ul>` : ""}`;
    const yes = cash ? `Checked ID, got ${money(s.collect_cents)}` : "Checked ID, handed over";
    return { body, dock: { html: `<button class="tap tap--line" type="button" data-a="cant-open" data-id="${esc(s.id)}">Can't hand over</button><button class="tap tap--yes" type="button" data-a="handover" data-id="${esc(s.id)}" data-got="${s.collect_cents}">${yes}</button>` } };
  }
  function clearView() {
    const d = st.data, q = d.quiet, f = d.focus;
    const note = f ? (f.status === "cancelled" ? `${f.first}'s order ${f.id} was cancelled${f.cancelled_by ? " by " + f.cancelled_by : ""}.` : f.delivered_by ? `${f.delivered_by} handed ${f.id} over at ${time(f.delivered_at)}.` : f.confirmed_by ? `${f.confirmed_by} sent ${f.id} at ${time(f.confirmed_at)}.` : "") : "";
    const body = `<header class="app__head"><h1 class="app__h app__h--clear">All clear.</h1><p class="app__sub">${note ? esc(note) + " " : ""}${d.delivery_on ? "We text you when an order comes in." : d.me && d.me.owner ? "Delivery orders are off. Turn them on in App settings." : "Delivery orders are off. Ask the owner to turn them on."}</p></header>
      <ul class="quiet"><li><span>Online today</span><b class="num">${q.online_n} ${q.online_n === 1 ? "order" : "orders"}${q.online_n ? ", " + money(q.online_cents) : ""}</b></li>
        <li><span>Sold in the shop</span><b class="num">${q.shop_sold}</b></li>
        <li><span>Going out ${esc(q.next_words || "next")}</span><b class="num">${q.next_n}</b></li></ul>
      ${(d.flags || []).includes("legal") ? `<p class="also">The terms page still needs the business name and HST number. Add them in App settings.</p>` : ""}
      ${d.pickups ? `<p class="also">${d.pickups} pickup request${d.pickups === 1 ? "" : "s"} to check. <button class="slip__alt" type="button" data-a="more" data-to="orders">Open orders</button></p>` : ""}`;
    return { body, dock: null };
  }

  // ---- Sold one, and Look up ----
  function sheet(html) {
    let dlg = document.querySelector("[data-asheet]");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.className = "asheet"; dlg.setAttribute("data-asheet", ""); document.body.append(dlg); dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); }); }
    dlg.innerHTML = `<div class="asheet__in">${html}</div>`; dlg.tabIndex = -1; if (!dlg.open) dlg.showModal(); dlg.focus(); return dlg;
  }
  const tileHtml = t => `<button class="tile" type="button" data-a="sell" data-sku="${esc(t.sku)}">${pic(t.img, "")}<span><span class="tile__name">${esc(t.name)}</span><span class="tile__left num" data-left="${esc(t.sku)}">${t.stock} on the count</span></span></button>`;
  async function soldSheet() {
    const dlg = sheet(`<button class="asheet__x" type="button" data-a="close">Close</button><h2 class="asheet__h">What did you sell?</h2><div class="tiles" data-tiles><p class="app__sub">Checking...</p></div>
      <label class="field"><span>Something else</span><input class="input" type="search" data-find="sell" placeholder="Type a name" autocomplete="off"></label><ul class="found" data-found></ul>`);
    try { const r = await api("/app/tiles"); dlg.querySelector("[data-tiles]").innerHTML = r.tiles.map(tileHtml).join("") || `<p class="app__sub">Nothing on sale has a count yet.</p>`; } catch { dlg.querySelector("[data-tiles]").innerHTML = `<p class="app__sub">That didn't load.</p>`; }
  }
  async function sell(sku, btn) {
    const op = key(); btn && (btn.disabled = true);
    try {
      const r = await call("/sold", { sku, op });
      if (r.was_zero) { strip(`The count for ${r.name} was already 0. Nothing changed.`, null, 6); return; }
      if (!st.sold || st.sold.sku !== sku) st.sold = { sku, name: r.name, ops: [] };
      st.sold.ops.push(op);
      const n = st.sold.ops.length, left = document.querySelector(`[data-left="${CSS.escape(sku)}"]`); if (left) left.textContent = `${r.stock} on the count`;
      strip(`Sold ${n}: ${r.name}. ${r.stock === 0 ? "That was the last one; it's off the site now." : r.stock + " left."}`, async () => { const ops = st.sold ? st.sold.ops : [op]; st.sold = null; await call("/sold/undo", { ops }); strip("Taken back.", null, 3); }, 10);
      load(true);
    } catch {} finally { btn && (btn.disabled = false); }
  }
  function lookSheet() {
    sheet(`<button class="asheet__x" type="button" data-a="close">Close</button><h2 class="asheet__h">Look up</h2>
      <label class="field"><span>Name of the item</span><input class="input" type="search" data-find="look" placeholder="Like blue Khalil Mamoon" autocomplete="off"></label><ul class="found" data-found></ul>`);
    setTimeout(() => document.querySelector('[data-find="look"]')?.focus(), 50);
  }
  let findT;
  async function find(input) {
    clearTimeout(findT); findT = setTimeout(async () => {
      const box = input.closest(".asheet__in").querySelector("[data-found]"), q = input.value.trim();
      if (q.length < 2) { box.innerHTML = ""; return; }
      try { const r = await api("/app/find?q=" + encodeURIComponent(q));
        box.innerHTML = r.items.map(p => `<li><div class="found__row">${pic(p.img)}<span><span class="slip__iname">${esc(p.name)}</span><span class="slip__note num">${p.stock} on the count${p.on_sale ? "" : " · not on the site"}</span></span></div>
          <div class="found__acts"><button class="tap tap--line tap--sm" type="button" data-a="gone" data-sku="${esc(p.sku)}" data-name="${esc(p.name)}">Gone / can't find it</button><button class="tap tap--bone tap--sm" type="button" data-a="sell" data-sku="${esc(p.sku)}">Sold one</button></div></li>`).join("") || `<li class="app__sub">Nothing by that name.</li>`;
      } catch {}
    }, 220);
  }

  // ---- settings (owner) ----
  async function settingsView() {
    let r; try { r = await api("/app/settings"); } catch (e) { strip(e.message, null, 6, true); return; }
    const s = r.settings, days = new Set(s.delivery_days.split(",")), D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    // who drives each delivery day ("me" is the owner, else an active staff id; the server hands back only active ids); who else can
    // send orders comes from the team (not an owner: they send already)
    let drv = {}; try { drv = JSON.parse(s.delivery_drivers || "{}") || {}; } catch {}
    const team = r.staff.filter(p => p.role !== "owner"), backup = s.orders_backup || "";
    const onTeam = team.find(p => p.name.toLowerCase() === backup.toLowerCase()), backupCur = onTeam ? onTeam.name : backup;
    const opt = (v, t, cur) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(t)}</option>`;
    clearInterval(st.poll);
    main.innerHTML = `<div class="app" data-app><div class="app__top"><a class="app__mark" href="/admin">ONE STOP <b>SHOP</b></a><button class="slip__alt" type="button" data-a="home">Back</button></div>
      <header class="app__head"><h1 class="app__h">App settings</h1><p class="app__sub">Each one is a default. Change what's wrong for the shop.</p></header>
      <form class="set" data-settings>
        <fieldset><legend>Delivery orders</legend>
          <label class="switch"><span>Take delivery orders on the site</span><input type="checkbox" name="delivery_requests" ${s.delivery_requests === "1" ? "checked" : ""}></label>
          <label class="field"><span>E-transfer email</span><input class="input" name="etransfer_email" type="email" value="${esc(s.etransfer_email)}" placeholder="Empty: cash only"></label>
          ${s.etransfer_email ? "" : `<p class="hint">Until this is filled in, customers can only pick cash at the door.</p>`}
          <label class="field"><span>Is e-transfer Autodeposit on?</span><select class="input" name="etransfer_autodeposit">${opt("", "Not sure yet", s.etransfer_autodeposit)}${opt("yes", "Yes, it's on", s.etransfer_autodeposit)}${opt("no", "Not yet", s.etransfer_autodeposit)}</select></label>
          <p class="hint">With Autodeposit on, e-transfers land by themselves, so an email asking you to accept a payment is fake.</p>
          <div><p class="field"><span>Delivery days</span></p><div class="days">${D.map((n, i) => `<label><input type="checkbox" name="day" value="${i}" ${days.has(String(i)) ? "checked" : ""}><span>${n}</span></label>`).join("")}</div></div>
          <div class="drivers"><p class="field"><span>Who drives deliveries</span></p>${D.map((n, i) => driverPick(n, i, drv[i] || "", days.has(String(i)), r.staff, opt)).join("")}
            <p class="hint">Anyone on the team can drive, with their own sign-in. The run card says who has the car that day.</p></div>
          <label class="field"><span>Delivery window</span><input class="input" name="delivery_window" value="${esc(s.delivery_window)}"></label>
          <label class="switch"><span>Shisha can go by delivery</span><input type="checkbox" name="shisha_delivery" ${s.shisha_delivery === "1" ? "checked" : ""}></label>
          <p class="hint">On: shisha can go in a local delivery. Off: shisha is pickup only, paid in the shop.</p>
          <label class="field"><span>Change the driver carries ($)</span><input class="input num" name="cash_float" inputmode="decimal" value="${s.cash_float_cents === "" ? "" : (+s.cash_float_cents / 100).toFixed(2)}"></label>
          <label class="field"><span>Who puts door cash in the till</span><select class="input" name="till_cash">${opt("", "Not sure yet", s.till_cash)}${opt("driver_till", "The driver, after the run", s.till_cash)}${opt("ring_in", "I do", s.till_cash)}</select></label>
          <label class="field"><span>Smallest order, before tax ($)</span><input class="input num" name="min_order" inputmode="decimal" value="${(+s.min_order_cents / 100).toFixed(2)}"></label>
          <label class="field"><span>Bowls shown online, at most</span><input class="input num" name="cap_bowls" inputmode="numeric" value="${esc(s.cap_bowls)}"></label></fieldset>
        <fieldset><legend>The shop</legend>
          <label class="field"><span>Who else can send orders when you are out</span><select class="input" name="orders_backup">${opt("", "Not sure yet", backupCur)}${opt("none", "Only me: orders wait for me", backupCur)}${team.map(p => opt(p.name, p.name, backupCur)).join("")}${backup && backup !== "none" && !onTeam ? opt(backup, backup + " (no longer on the team)", backupCur) : ""}</select></label>
          <p class="hint">They send orders from their own sign-in. Add people under More, Office.</p>
          <label class="field"><span>Legal business name</span><input class="input" name="legal_name" value="${esc(s.legal_name)}" placeholder="For the terms page"></label>
          <label class="field"><span>HST number</span><input class="input num" name="hst_number" value="${esc(s.hst_number)}" placeholder="e.g. 123456789 RT0001"></label>
          <label class="field"><span>Pickup hours</span><input class="input" name="pickup_hours" value="${esc(s.pickup_hours)}"></label>
          <label class="field"><span>Shop phone</span><input class="input num" name="shop_phone" type="tel" value="${esc(s.shop_phone)}"></label></fieldset>
        <fieldset><legend>Texts</legend>
          <label class="switch"><span>Alert my phone about new orders</span><input type="checkbox" name="alerts_on" ${s.alerts_on === "1" ? "checked" : ""}></label>
          <label class="field"><span>Your phone</span><input class="input num" name="owner_phone" type="tel" value="${esc(s.owner_phone)}" placeholder="519-555-0144"></label>
          <label class="field"><span>Shop email for every order</span><input class="input" name="shop_email" type="email" value="${esc(s.shop_email)}"></label>
          <label class="switch"><span>Morning push: one section to count</span><input type="checkbox" name="count_reminders" ${s.count_reminders === "1" ? "checked" : ""}></label>
          <label class="field"><span>Store name in pushes</span><input class="input" name="store_location" value="${esc(s.store_location || "Wyandotte")}"></label>
          <label class="field"><span>Orders after this hour hear back next morning</span><input class="input num" name="text_cutoff_hour" inputmode="numeric" value="${esc(s.text_cutoff_hour)}"></label>
          <p class="hint">${r.push_live ? "New orders ring your phone through the Pushover app until you open them." : "Phone alerts start once the Pushover app is set up. Until then, keep this screen open: it chimes for every new order."}${r.mail_live ? " If an alert can't reach your phone, the shop email gets it." : ""} Texts to customers go from the shop's phone: the app gives you a button for each.</p>
          <button class="tap tap--line" type="button" data-a="test-push">Send a test push</button><p class="hint" role="status" data-test-push-out></p></fieldset>
        <p class="err" role="alert" data-set-err></p>
        <button class="tap tap--yes" type="submit">Save</button>
      </form>
      <section class="set"><fieldset><legend>People</legend><ul class="ledger people">${r.staff.map(p => `<li><span class="ledger__who">${esc(p.name)}<span class="ledger__sub">${p.role === "owner" ? "Owner" : p.can_confirm ? "Can send orders" : "Shop"}</span></span>
          <span class="ledger__acts">${p.role === "owner" ? "" : `<button class="tap tap--line tap--sm" type="button" data-a="can" data-id="${p.id}" data-on="${p.can_confirm ? 0 : 1}">${p.can_confirm ? "Stop sending" : "Let them send orders"}</button>`}</span></li>`).join("") || `<li class="app__sub">Add people under More, Office.</li>`}</ul>
        <p class="hint">${r.long_sessions} phone${r.long_sessions === 1 ? "" : "s"} kept signed in.</p><button class="tap tap--line" type="button" data-a="revoke">Sign out every kept phone</button></fieldset>
        <fieldset><legend>Outbox</legend><ul class="ledger outbox">${r.outbox.map(a => `<li><span>${esc(a.body)}<small>${esc(a.audience)} &middot; ${esc(outboxSays(a))} &middot; ${esc(placed(a.at))}</small></span></li>`).join("") || `<li class="app__sub">Nothing yet.</li>`}</ul></fieldset></section>
      <div class="more"><button class="slip__alt" type="button" data-a="home">Back to the app</button></div></div>`;
  }
  // one delivery day's "who drives": Not set, Me (the owner), or anyone active on the team, by their staff id (a removed person's day
  // comes back from the server as not set)
  function driverPick(day, i, cur, shown, staff, opt) {
    const val = cur === "me" ? "me" : staff.some(p => p.id === +cur) ? String(+cur) : "";
    return `<label class="drivers__row" data-drv="${i}"${shown ? "" : " hidden"}><span>${day}</span><select class="input" name="drv${i}">${opt("", "Not set", val)}${opt("me", "Me", val)}${staff.map(p => opt(String(p.id), p.name, val)).join("")}</select></label>`;
  }
  function outboxSays(a) {
    if (a.status === "dry_run") return "not sent (dry run)";
    if (a.status === "waiting") return a.audience === "customer" ? "to text from the shop's phone" : /^try \d+:/.test(a.detail || "") ? "trying again soon" : "waiting for the alert app";
    if (a.status === "sent") return /^texted by hand/.test(a.detail || "") ? a.detail : /email/.test(a.detail || "") ? "sent by email" : "sent";
    if (a.status === "failed") return /: sending$/.test(a.detail || "") ? "sending" : "failed" + (a.detail ? ": " + a.detail : "");
    return a.status;
  }
  async function saveSettings(f) {
    const v = n => f.elements[n].value.trim(), min = Math.round(parseFloat(v("min_order").replace(/[$,\s]/g, "")) * 100);
    const days = [...f.querySelectorAll('input[name="day"]:checked')].map(i => i.value).join(",");
    const err = f.querySelector("[data-set-err]"); err.textContent = "";
    // who drives: picked from the team (a staff id) or Me for each day ticked above; a day left on Not set is not saved
    const drivers = {}; for (const d of days ? days.split(",") : []) { const n = f.elements["drv" + d].value; if (n) drivers[d] = n === "me" ? "me" : +n; }
    const body = { delivery_requests: f.delivery_requests.checked ? "1" : "0", alerts_on: f.alerts_on.checked ? "1" : "0", etransfer_email: v("etransfer_email"), delivery_days: days, delivery_window: v("delivery_window"),
      min_order_cents: Number.isFinite(min) ? String(min) : "x", cap_bowls: v("cap_bowls"), owner_phone: v("owner_phone"), shop_email: v("shop_email"), text_cutoff_hour: v("text_cutoff_hour"),
      shisha_delivery: f.shisha_delivery.checked ? "1" : "0", cash_float_cents: v("cash_float") === "" ? "" : (c => Number.isFinite(c) ? String(c) : "x")(Math.round(parseFloat(v("cash_float").replace(/[$,\s]/g, "")) * 100)),
      legal_name: v("legal_name"), hst_number: v("hst_number").toUpperCase(), pickup_hours: v("pickup_hours"), shop_phone: v("shop_phone"),
      count_reminders: f.count_reminders.checked ? "1" : "0", store_location: v("store_location"),
      delivery_drivers: Object.keys(drivers).length ? JSON.stringify(drivers) : "", till_cash: f.till_cash.value, orders_backup: f.orders_backup.value,
      // Autodeposit only means something for an e-transfer email; without one it is kept as not sure
      etransfer_autodeposit: v("etransfer_email") ? f.etransfer_autodeposit.value : "" };
    try { await api("/app/settings", { method: "PUT", body }); strip("Saved.", null, 3); } catch (e) { if (e.message !== "signed out") err.textContent = e.message; }
  }

  // ---- taps ----
  async function act(a, el) {
    const d = st.data, o = st.cur && st.cur.order;
    if (a === "reload") return load();
    if (a === "home") { start(); return; }
    if (a === "more") { stop(); onMore(el.dataset.to); return; }
    if (a === "signout") { stop(); return onSignOut(); }
    if (a === "settings") return settingsView();
    if (a === "sold") return soldSheet();
    if (a === "lookup") return lookSheet();
    if (a === "close") return document.querySelector("[data-asheet]")?.close();
    if (a === "sell") return sell(el.dataset.sku, el);
    if (a === "gone") {
      el.disabled = true;
      try { await call("/gone", { sku: el.dataset.sku, op: key() }); el.closest("li").querySelector(".slip__note").textContent = "0 on the count · marked gone"; strip(`${el.dataset.name}: marked gone. The count is 0.`, null, 5); } catch { el.disabled = false; }
      return;
    }
    if (a === "missing") { st.picking = Object.assign(new Set(), { id: o.id }); return paint(); }
    if (a === "send" || a === "send-rest") {
      const drop = a === "send-rest" ? [...st.picking] : el.dataset.drop ? el.dataset.drop.split(",") : [];
      const op = key(); el.disabled = true;
      try {
        const r = await call(`/orders/${o.id}/send`, { op, ...(drop.length ? { drop } : {}) });
        st.picking = null; if (st.focus === o.id) st.focus = null;
        strip(`Sent. ${r.to} gets a text in 10 seconds: it comes ${r.day}.`, async () => { try { await call(`/orders/${o.id}/unsend`, { op }); strip("Taken back. Nothing was sent.", null, 4); } catch {} load(true); }, 10);
      } catch {} return load(true);
    }
    if (a === "cancel-ask") {
      const dlg = sheet(`<h2 class="asheet__h">Cancel ${esc(o.first)}'s order?</h2><p class="app__sub">${esc(o.first)} gets a text saying we had to cancel. Anything set aside goes back on the shelf count.</p>
        <button class="tap tap--yes" type="button" data-a="cancel-do">Cancel ${esc(o.first)}'s order and text them</button><button class="tap tap--line" type="button" data-a="close">Keep the order</button>`);
      return dlg;
    }
    if (a === "cancel-do") {
      el.disabled = true;
      try { await api(`/orders/${o.id}/cancel`, { method: "POST", body: { reason: "other", note: "Not in the shop", op: key() } }); document.querySelector("[data-asheet]")?.close(); st.picking = null; strip(`Cancelled. ${o.first} gets a text.`, null, 5); }
      catch (e) { if (e.message !== "signed out") strip(e.message, null, 6, true); el.disabled = false; }
      return load(true);
    }
    if (a === "ask") { el.disabled = true; try { await call(`/orders/${o.id}/ask`, { op: key() }); strip("Asked. The shop's screen shows it now.", null, 4); } catch {} return load(true); }
    if (a === "line") { el.disabled = true; try { await call(`/orders/${o.id}/line`, { sku: el.dataset.sku, found: el.dataset.found === "1", op: key() }); } catch {} return load(true); }
    if (a === "money") {
      const id = el.dataset.id, row = d.money.find(x => x.id === id), op = key(); el.disabled = true;
      try { const r = await call(`/orders/${id}/money`, { op }); strip(`${row.first}'s ${money(r.amount_cents)} is in.`, async () => { await call(`/orders/${id}/unmoney`, { op: key(), amount_cents: r.amount_cents }); strip("Taken back.", null, 3); load(true); }, 10); } catch {}
      return load(true);
    }
    if (a === "less") { st.lessFor = el.dataset.id; paint(); main.querySelector(`[data-less="${CSS.escape(el.dataset.id)}"] input`)?.focus(); return; }
    if (a === "told") { el.disabled = true; return texted(el.dataset.id, el.dataset.who); }
    if (a === "counter") { el.disabled = true; try { const r = await call(`/orders/${el.dataset.id}/counter`, { outcome: el.dataset.outcome, op: key() }); strip(el.dataset.outcome === "paid" ? `${el.dataset.who} picked it up. ${money(r.cents)} at the counter.` : `${el.dataset.who}'s shisha is back on the shelf.`, null, 5); } catch {} return load(true); }
    if (a === "refund-sent") { el.disabled = true; try { await call(`/orders/${el.dataset.id}/refund-sent`, { op: key() }); strip("Ticked as sent back.", null, 4); } catch {} return load(true); }
    if (a === "handover") {
      const id = el.dataset.id, got = +el.dataset.got, op = key(); el.disabled = true;
      try { await call(`/orders/${id}/handover`, { op, got_cents: got }); strip(got ? `Handed over. ${money(got)} cash.` : "Handed over.", async () => { await call(`/orders/${id}/unhandover`, { op }); strip("Taken back.", null, 3); load(true); }, 10); } catch {}
      return load(true);
    }
    if (a === "cant-open") { st.cantFor = el.dataset.id; return paint(); }
    if (a === "cant-close") { st.cantFor = null; return paint(); }
    if (a === "cant") { el.disabled = true; try { const r = await call(`/orders/${el.dataset.id}/cant`, { why: el.dataset.why, op: key() }); st.cantFor = null; strip(`Kept for the next run, ${r.day}. They get a text.`, null, 5); } catch {} return load(true); }
    // signed out (a kept phone past its fresh window): the sign-in is showing, so nothing is painted over it
    if (a === "can") { el.disabled = true; try { await api(`/app/staff/${el.dataset.id}`, { method: "PUT", body: { can_confirm: el.dataset.on === "1" } }); } catch (e) { if (e.message === "signed out") return; strip(e.message, null, 5, true); } return settingsView(); }
    // the owner's test push: sent straight through Pushover; the answer (sent, Pushover's error, or no keys) shows under the button
    if (a === "test-push") { const out = document.querySelector("[data-test-push-out]"); el.disabled = true; if (out) out.textContent = "Sending...";
      try { const r = await api("/app/settings/test-push", { method: "POST", body: { op: key() } }); if (out) out.textContent = r.message || "Sent."; } catch (e) { if (out && e.message !== "signed out") out.textContent = e.message; }
      el.disabled = false; return; }
    if (a === "revoke") { el.disabled = true; try { const r = await api("/app/sessions/revoke-all", { method: "POST", body: { op: key() } }); strip(`Signed out ${r.ended} phone${r.ended === 1 ? "" : "s"}.`, null, 5); } catch (e) { if (e.message !== "signed out") strip(e.message, null, 5, true); } return; }
  }
  // "Text them": the link itself opens Messages (never stopped here); the tap also ticks the text as sent, with Undo
  async function texted(id, name) {
    try { await call(`/alerts/${id}/texted`, { op: key() }); strip(`Ticked: ${name} texted.`, async () => { try { await call(`/alerts/${id}/untexted`, { op: key() }); strip("Back on the list.", null, 3); } catch {} load(true); }, 10); } catch {}
    load(true);
  }
  const onClick = async e => {
    unlockSound();
    if (!document.documentElement.classList.contains("app-on")) return;
    // the link always opens Messages where the device can. A phone ticks the text at once (with Undo); a computer or tablet with a
    // mouse may not send at all, so there it is left on the list and "Already told them" ticks it once it has really gone
    const sms = e.target.closest("[data-texted]"); if (sms) { if (matchMedia("(pointer: coarse)").matches) texted(sms.dataset.texted, sms.dataset.who); else strip("Sent it? Tap Already told them once it has gone.", null, 8); return; }
    const u = e.target.closest("[data-undo]"); if (u && st.undo) { const f = st.undo; hideStrip(); return f(); }
    if (e.target.closest("[data-retry]") && st.retry) { const f = st.retry; st.retry = null; hideStrip(); return f().catch(() => {}); }
    const pick = e.target.closest("[data-pick]"); if (pick && st.picking) { const s = pick.dataset.pick; st.picking.has(s) ? st.picking.delete(s) : st.picking.add(s); return paint(); }
    const el = e.target.closest("[data-a]"); if (!el) return;
    if (el.closest("[data-app]") || el.closest("[data-asheet]") || el.closest(".appbar")) { e.preventDefault(); await act(el.dataset.a, el); }
  };
  const onKey = e => { const pick = e.target.closest && e.target.closest("[data-pick]"); if (pick && (e.key === " " || e.key === "Enter")) { e.preventDefault(); pick.click(); } };
  const onInput = e => { const i = e.target.closest && e.target.closest("[data-find]"); if (i) find(i);
    // ticking a delivery day shows its "who drives" line; unticking hides it (and it is not saved)
    if (e.target.name === "day" && e.target.closest("[data-settings]")) { const row = main.querySelector(`[data-drv="${e.target.value}"]`); if (row) row.hidden = !e.target.checked; } };
  const onSubmit = async e => {
    const less = e.target.closest("[data-less]"), set = e.target.closest("[data-settings]"); if (!less && !set) return; e.preventDefault();
    if (set) return saveSettings(set);
    const id = less.dataset.less, raw = String(less.amt.value).replace(/[$,\s]/g, ""), cents = /^\d{1,5}(\.\d{1,2})?$/.test(raw) ? Math.round(+raw * 100) : NaN, op = key();
    if (!(cents > 0)) { strip("Type the amount that came in, like 20 or 20.50.", null, 5, true); less.amt.focus(); return; }
    try { const r = await call(`/orders/${id}/money`, { op, amount_cents: cents }); st.lessFor = null; strip(`${money(r.amount_cents)} in. ${money(r.short_cents)} still to collect: the run says so.`, async () => { await call(`/orders/${id}/unmoney`, { op: key(), amount_cents: r.amount_cents }); load(true); }, 10); } catch {}
    load(true);
  };
  // a hidden tab still looks every 30 s (browsers may slow it to once a minute), so the title count and the chime keep up
  const tick = () => { if (!document.querySelector("[data-asheet][open]") && !st.picking && !st.lessFor && !main.querySelector("[data-settings]")) load(true); else paintClock(); };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && st.unseen) { st.unseen = 0; if (st.data && !st.data.needs_migration) paint(); } });
  document.addEventListener("keydown", unlockSound, { once: true });
  function start() { document.documentElement.classList.add("app-on"); clearInterval(st.poll); st.poll = setInterval(tick, 30000); load(); }
  function stop() { clearInterval(st.poll); hideStrip(); document.documentElement.classList.remove("app-on"); }
  document.addEventListener("click", onClick); document.addEventListener("keydown", onKey); document.addEventListener("input", onInput); document.addEventListener("submit", onSubmit, true);
  addEventListener("online", () => { st.offline = false; load(true); }); addEventListener("offline", () => { st.offline = true; paintClock(); });
  start();
  return { start, stop };
}
