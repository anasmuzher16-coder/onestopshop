// The owner's one-time sign-up (src/setup.js): one short question per screen, big tap answers with the likely one picked, then
// everything read back on one slip and sent once. Nothing is kept in the browser: the PIN lives only in this page's memory until
// "That’s right" sends it.
const token = (location.pathname.match(/^\/setup\/([A-Za-z0-9_-]{43})\/?$/) || [])[1];
const api = "/api/setup/" + token;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const screen = $("[data-screen]"), stepEl = $("[data-step]"), back = $("[data-back]");
const still = matchMedia("(prefers-reduced-motion: reduce)");

// the same rules the server keeps (src/staff.js pinProblem, cleanName; src/shopapp.js VALID)
const pinProblem = p => !/^\d{6}$/.test(p) ? "Your PIN is 6 numbers." : (/^(\d)\1{5}$/.test(p) || "0123456789".includes(p) || "9876543210".includes(p) || ["123123", "121212", "112233", "696969", "007007"].includes(p)) ? "That PIN is too easy to guess. Pick another." : "";
const nameOk = v => /^[\p{L}\p{M}][\p{L}\p{M} .'-]{0,29}$/u.test(v.trim());
const phoneOk = v => /^\+?[\d\s().-]{10,20}$/.test(v) && v.replace(/\D/g, "").length >= 10;
const emailOk = v => /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,24}$/.test(v) && v.length <= 120;
const legalOk = v => /^[\p{L}\p{N}][\p{L}\p{N} .,'&()-]{1,79}$/u.test(v);
const hstOk = v => /^\d{9}( ?RT ?\d{4})?$/.test(v);

const DAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]], dayName = d => DAYS.find(x => x[0] === d)[1];
const HOURS = Array.from({ length: 14 }, (_, i) => i + 9);   // 9 am to 10 pm
const h12 = h => (h % 12 || 12), ap = h => h < 12 ? "am" : "pm";
const windowWords = (a, b) => `${h12(a)}${ap(a) === ap(b) ? "" : " " + ap(a)} to ${h12(b)} ${ap(b)}`;
function parseWindow(s) {
  const m = String(s).match(/^(\d{1,2})(?:\s*(am|pm))?\s+to\s+(\d{1,2})\s*(am|pm)$/i); if (!m) return [16, 20];
  const to = (+m[3] % 12) + (m[4].toLowerCase() === "pm" ? 12 : 0), fromAp = (m[2] || m[4]).toLowerCase(), from = (+m[1] % 12) + (fromAp === "pm" ? 12 : 0);
  return [HOURS.includes(from) ? from : 16, HOURS.includes(to) ? to : 20];
}
// days in words, runs joined: "Mon to Sat", "Mon, Wed and Fri"
const runsOf = list => { const order = DAYS.map(d => d[0]).filter(d => list.includes(d)), out = [];
  for (const d of order) { const i = DAYS.findIndex(x => x[0] === d), last = out[out.length - 1]; if (last && last.end === i - 1) { last.end = i; last.days.push(d); } else out.push({ start: i, end: i, days: [d] }); }
  return out.map(r => r.days.length > 2 ? `${dayName(r.days[0])} to ${dayName(r.days[r.days.length - 1])}` : r.days.map(dayName).join(" and ")); };
const joinWords = parts => parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] : parts[0] || "";
const daysWords = list => list.length === 7 ? "Every day" : joinWords(runsOf(list));
const dollars = c => "$" + (c % 100 ? (c / 100).toFixed(2) : String(c / 100));
const sortedDays = () => DAYS.map(d => d[0]).filter(d => a.days.includes(d));

const a = { name: "", phone: "", pin: "", pin2: "", etransfer_email: "", alerts: "no", shop_email: "", autodeposit: "no", days: [1, 2, 3, 4, 5, 6], from: 16, to: 20,
  drive: "me", driver: "", perDay: {}, float: "yes", floatAmt: 100, till: "driver_till", min: 2500, cap: 3, shisha: "0", backup: "none", helper: "",
  legal: "later", legal_name: "", hst_number: "", pickup_hours: "", shop_phone: "" };
let at = 0, toCheck = false, sending = false, showPin = false;

const field = (id, label, input, hint = "", quiet = false) => `<div class="su__field"><label class="${quiet ? "sr" : "su__label"}" for="${id}">${label}</label>${input}${hint ? `<p class="su__hint" id="${id}-hint">${hint}</p>` : ""}<p class="su__err" id="${id}-err" role="alert"></p></div>`;
// big tap answers: a radio group, the likely one picked; a choice's own field opens after the whole group, only while it is picked
const choices = (name, list, value, legend) => `<fieldset class="su__choices" aria-describedby="${name}-err"><legend class="sr">${esc(legend)}</legend>${list.map(c => `<label class="su__choice"><input type="radio" name="${name}" value="${c.v}"${c.v === value ? " checked" : ""}><span class="su__ct">${esc(c.t)}${c.sub ? `<small>${esc(c.sub)}</small>` : ""}</span></label>`).join("")}</fieldset><p class="su__err" id="${name}-err" role="alert"></p>`
  + list.filter(c => c.more).map(c => `<div class="su__more" data-for="${name}:${c.v}"${c.v === value ? "" : " hidden"}>${c.more}</div>`).join("");
const picked = name => (document.querySelector(`input[name="${name}"]:checked`) || {}).value;
const driverOf = d => a.drive === "me" ? "me" : a.drive === "other" ? a.driver : (a.perDay[d] === "them" ? a.driver : "me");
// "You", "Sam", or "Mon to Thu you, Fri and Sat Sam"
const drivesWords = () => { if (a.drive === "me") return "You"; if (a.drive === "other") return a.driver;
  const mine = sortedDays().filter(d => driverOf(d) === "me"), theirs = sortedDays().filter(d => driverOf(d) !== "me");
  return [mine.length ? `${daysWords(mine)}: you` : "", theirs.length ? `${daysWords(theirs)}: ${a.driver}` : ""].filter(Boolean).join(". "); };

const STEPS = [
  { id: "hello",
    html: () => `<h1 class="su__h su__h--big" tabindex="-1">Set up your shop app.</h1><p class="su__sub">Short questions, one at a time, about five minutes. You can change any answer later in the app.</p><p class="su__sub">Deliveries stay off until we switch them on together.</p>`,
    go: "Start" },
  { id: "you", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">What’s your first name?</h1>
      <div class="su__form">${field("name", "Your first name", `<input class="su__in" id="name" name="name" autocomplete="given-name" autocapitalize="words" maxlength="30" value="${esc(a.name)}">`, "You sign in to the app with it.", true)}</div>`,
    read() { a.name = $("#name").value.trim().replace(/\s+/g, " "); return !nameOk(a.name) ? ["name", "Type your first name, letters only."] : null; } },
  { id: "mobile", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Which number gets order texts?</h1>
      <div class="su__form">${field("phone", "Your mobile number", `<input class="su__in" id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${esc(a.phone)}">`, "When an order comes in, the shop texts this number.", true)}</div>`,
    read() { a.phone = $("#phone").value.trim(); return !phoneOk(a.phone) ? ["phone", "Type your mobile number with the area code."] : null; } },
  { id: "pin", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Pick your PIN.</h1><p class="su__sub">Six numbers you type to sign in. Only you know it. We never see it.</p>
      <div class="su__form">${field("pin", "Your PIN", `<input class="su__in su__in--pin" id="pin" name="pin" type="${showPin ? "text" : "password"}" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" maxlength="6">`)}
      ${field("pin2", "The same PIN again", `<input class="su__in su__in--pin" id="pin2" name="pin2" type="${showPin ? "text" : "password"}" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" maxlength="6">`)}
      <button class="su__toggle" type="button" data-show aria-pressed="${showPin}">${showPin ? "Hide the numbers" : "Show the numbers"}</button></div>`,
    fill() { $("#pin").value = a.pin; $("#pin2").value = a.pin2; },   // set as properties, never written into the page's markup
    read() { a.pin = $("#pin").value.trim(); a.pin2 = $("#pin2").value.trim(); const bad = pinProblem(a.pin);
      return bad ? ["pin", bad] : a.pin2 !== a.pin ? ["pin2", "The two PINs don’t match. Type the second one again."] : null; } },
  { id: "money", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Where do e‑transfers go?</h1><p class="su__sub">Customers who pay ahead send an e‑transfer to this email.</p>
      <div class="su__form">${field("etransfer_email", "E‑transfer email", `<input class="su__in" id="etransfer_email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="120" value="${esc(a.etransfer_email)}">`, "Leave it empty and customers pay cash at the door until you add one.")}</div>`,
    read() { a.etransfer_email = $("#etransfer_email").value.trim(); return a.etransfer_email && !emailOk(a.etransfer_email) ? ["etransfer_email", "Check the e‑transfer email."] : null; } },
  { id: "autodeposit", n: true, when: () => !!a.etransfer_email,
    html: () => `<h1 class="su__h" tabindex="-1">Is Autodeposit on?</h1><p class="su__sub">For <b class="su__mail">${esc(a.etransfer_email)}</b>. With it on, e‑transfers land in your account by themselves, so any email asking you to “accept this payment” is fake.</p>
      <div class="su__form">${choices("autodeposit", [{ v: "yes", t: "Yes, it’s on" }, { v: "no", t: "Not yet", sub: "Turn it on in your bank app when you can." }], a.autodeposit, "Autodeposit")}</div>`,
    read() { a.autodeposit = picked("autodeposit") || "no"; return null; } },
  { id: "alerts", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Email you a copy of each order?</h1><p class="su__sub">As well as the text.</p>
      <div class="su__form">${choices("alerts", [{ v: "no", t: "No, the text is enough" }, { v: "yes", t: "Yes, email me", more: field("shop_email", "Which email", `<input class="su__in" id="shop_email" type="email" inputmode="email" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="120" value="${esc(a.shop_email)}">`) }], a.alerts, "Order emails")}</div>`,
    read() { a.alerts = picked("alerts") || "no"; if (a.alerts === "yes") { a.shop_email = $("#shop_email").value.trim(); if (!emailOk(a.shop_email)) return ["shop_email", "Check the email."]; } return null; } },
  { id: "days", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">When do you deliver?</h1><p class="su__sub">Orders go out on the next delivery day.</p>
      <div class="su__form"><div class="su__field"><fieldset class="su__days" aria-describedby="days-err"><legend class="su__label">Days</legend>${DAYS.map(([v, l]) => `<label><input type="checkbox" name="day" value="${v}"${a.days.includes(v) ? " checked" : ""}><span>${l}</span></label>`).join("")}</fieldset><p class="su__err" id="days-err" role="alert"></p></div>
      <div class="su__field"><span class="su__label" id="hours-l">Between</span><div class="su__hours" role="group" aria-labelledby="hours-l">
        <select class="su__in" id="from" aria-label="From">${HOURS.slice(0, -1).map(h => `<option value="${h}"${h === a.from ? " selected" : ""}>${h12(h)} ${ap(h)}</option>`).join("")}</select><span>and</span>
        <select class="su__in" id="to" aria-label="To">${HOURS.slice(1).map(h => `<option value="${h}"${h === a.to ? " selected" : ""}>${h12(h)} ${ap(h)}</option>`).join("")}</select></div><p class="su__err" id="to-err" role="alert"></p></div></div>`,
    read() { a.days = [...document.querySelectorAll('input[name="day"]:checked')].map(i => +i.value); a.from = +$("#from").value; a.to = +$("#to").value;
      return !a.days.length ? ["days", "Pick at least one day."] : a.to <= a.from ? ["to", "The end has to be after the start."] : null; } },
  { id: "drivers", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Who drives?</h1><p class="su__sub">The run list says who has the car each day.</p>
      <div class="su__form">${choices("drive", [
        { v: "me", t: "I do" },
        { v: "other", t: "Someone else", more: field("driver", "Their first name", `<input class="su__in" id="driver" autocapitalize="words" maxlength="30" value="${esc(a.driver)}">`) },
        { v: "byday", t: "We take turns", more: field("driver2", "Who else drives", `<input class="su__in" id="driver2" autocapitalize="words" maxlength="30" value="${esc(a.driver)}">`)
          + `<div class="su__perday" role="group" aria-label="Who drives each day">${sortedDays().map(d => `<div class="su__dayrow"><span>${dayName(d)}</span><div class="su__seg"><label><input type="radio" name="d${d}" value="me"${a.perDay[d] !== "them" ? " checked" : ""}><span>Me</span></label><label><input type="radio" name="d${d}" value="them"${a.perDay[d] === "them" ? " checked" : ""}><span data-them>${esc(a.driver || "Them")}</span></label></div></div>`).join("")}</div>` },
      ], a.drive, "Who drives")}</div>`,
    read() { a.drive = picked("drive") || "me";
      if (a.drive === "other") { a.driver = $("#driver").value.trim().replace(/\s+/g, " "); if (!nameOk(a.driver)) return ["driver", "Type their first name, letters only."]; if (a.driver.toLowerCase() === a.name.toLowerCase()) a.drive = "me"; }
      if (a.drive === "byday") { a.driver = $("#driver2").value.trim().replace(/\s+/g, " "); if (!nameOk(a.driver)) return ["driver2", "Type their first name, letters only."];
        a.perDay = {}; for (const d of sortedDays()) a.perDay[d] = picked("d" + d) || "me"; }
      return null; } },
  { id: "float", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Does the driver carry change?</h1><p class="su__sub">For customers paying cash at the door.</p>
      <div class="su__form">${choices("float", [
        { v: "yes", t: "Yes", more: field("floatAmt", "How much", `<div class="su__money"><input class="su__in" id="floatAmt" inputmode="decimal" maxlength="6" value="${esc(String(a.floatAmt))}"></div>`, "In 5s and 10s.") },
        { v: "no", t: "No change" }, { v: "unsure", t: "Not sure yet" }], a.float, "Change")}</div>`,
    read() { a.float = picked("float") || "unsure";
      if (a.float === "yes") { const v = $("#floatAmt").value.trim().replace(/^\$/, ""); if (!/^\d{1,4}(\.\d{1,2})?$/.test(v) || +v <= 0 || +v > 1000) return ["floatAmt", "Type an amount, like 100."]; a.floatAmt = +v; }
      return null; } },
  { id: "till", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Who puts door cash in the till?</h1><p class="su__sub">Just for our records, so the money always matches.</p>
      <div class="su__form">${choices("till", [{ v: "driver_till", t: "The driver, after the run" }, { v: "ring_in", t: "I do" }, { v: "", t: "Not sure yet" }], a.till, "The till")}</div>`,
    read() { a.till = picked("till") ?? ""; return null; } },
  { id: "min", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">What’s the smallest order you deliver?</h1>
      <div class="su__form">${field("min", "Before tax", `<div class="su__money"><input class="su__in" id="min" inputmode="decimal" maxlength="7" value="${esc(String(a.min / 100))}" aria-describedby="min-hint"></div>`, "Smaller orders can still be picked up.")}</div>`,
    read() { const v = $("#min").value.trim().replace(/^\$/, ""); const c = Math.round(parseFloat(v) * 100);
      if (!/^\d{1,4}(\.\d{1,2})?$/.test(v) || !(c >= 0) || c > 100000) return ["min", "Type an amount, like 25."]; a.min = c; return null; } },
  { id: "bowls", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">How many of each bowl should the website show?</h1><p class="su__sub">You keep the real count in the app. The website never shows more than this, so you’re never caught short.</p>
      <div class="su__form"><div class="su__step-in" role="group" aria-label="Bowls shown, at most"><button type="button" data-cap="-1" aria-label="One fewer">&minus;</button><output id="cap" aria-live="polite">${a.cap}</output><button type="button" data-cap="1" aria-label="One more">+</button></div></div>` },
  { id: "shisha", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Shisha on deliveries?</h1><p class="su__sub">The driver checks ID at every door either way.</p>
      <div class="su__form">${choices("shisha", [{ v: "0", t: "Pickup only", sub: "Customers pick shisha up at the counter." }, { v: "1", t: "Yes, deliver it", sub: "Shisha goes on the run with everything else." }], a.shisha, "Shisha")}</div>`,
    read() { a.shisha = picked("shisha") || "0"; return null; } },
  { id: "backup", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Who says yes to orders when you’re away?</h1>
      <div class="su__form">${choices("backup", [
        { v: "none", t: "Only me", more: `<p class="su__quote"><span>Customers see</span>“If we’re away, your order waits and we text you when we’re back.”</p>` },
        { v: "someone", t: "Someone else can", sub: "They pick their own PIN later in the app.", more: field("helper", "Their first name", `<input class="su__in" id="helper" autocomplete="off" autocapitalize="words" maxlength="30" value="${esc(a.helper)}">`) }], a.backup, "Backup")}</div>`,
    read() { a.backup = picked("backup") || "none";
      if (a.backup === "someone") { a.helper = $("#helper").value.trim().replace(/\s+/g, " "); if (!nameOk(a.helper)) return ["helper", "Type their first name, letters only."]; if (a.helper.toLowerCase() === a.name.toLowerCase()) return ["helper", "That’s your own name. Type theirs, or pick Only me."]; }
      return null; } },
  { id: "legal", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Your business name and HST number?</h1><p class="su__sub">They go on the terms page and receipts.</p>
      <div class="su__form">${choices("legal", [{ v: "later", t: "I’ll add them later", sub: "The terms page says “to be confirmed” until then." }, { v: "now", t: "Type them now", more:
        field("legal_name", "Legal business name", `<input class="su__in" id="legal_name" autocapitalize="words" maxlength="80" value="${esc(a.legal_name)}">`)
        + field("hst_number", "HST number <small>(if you have it)</small>", `<input class="su__in" id="hst_number" autocapitalize="characters" spellcheck="false" maxlength="16" value="${esc(a.hst_number)}">`, "Nine numbers, then RT and four numbers.") }], a.legal, "Business name")}</div>`,
    read() { a.legal = picked("legal") || "later"; if (a.legal === "later") { a.legal_name = ""; a.hst_number = ""; return null; }
      a.legal_name = $("#legal_name").value.trim().replace(/\s+/g, " "); a.hst_number = $("#hst_number").value.trim().toUpperCase().replace(/\s+/g, " ");
      return a.legal_name && !legalOk(a.legal_name) ? ["legal_name", "Use letters, numbers and . , ’ & ( ) - only."] : a.hst_number && !hstOk(a.hst_number) ? ["hst_number", "That doesn’t look like an HST number. Check it, or leave it empty."] : null; } },
  { id: "hours", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Are these your pickup hours?</h1><p class="su__sub">What the website says now. Fix anything that’s wrong.</p>
      <div class="su__form">${field("pickup_hours", "Pickup hours", `<textarea class="su__in su__in--area" id="pickup_hours" rows="2" maxlength="120">${esc(a.pickup_hours)}</textarea>`)}</div>`,
    read() { a.pickup_hours = $("#pickup_hours").value.trim().replace(/\s+/g, " "); return !/^[\p{L}\p{N} :.,;-]{3,120}$/u.test(a.pickup_hours) ? ["pickup_hours", "Check the hours, like Mon to Sat 10 am to 9 pm."] : null; } },
  { id: "phone", n: true,
    html: () => `<h1 class="su__h" tabindex="-1">Is this the number customers call?</h1>
      <div class="su__form">${field("shop_phone", "The shop’s phone", `<input class="su__in" id="shop_phone" type="tel" inputmode="tel" maxlength="20" value="${esc(a.shop_phone)}">`, "It’s on the website now. Fix it if it’s wrong.", true)}</div>`,
    read() { a.shop_phone = $("#shop_phone").value.trim(); return !phoneOk(a.shop_phone) ? ["shop_phone", "Type the number with the area code."] : null; } },
  { id: "check",
    html: () => { const row = (k, v, to) => `<button class="slip__row" type="button" data-to="${to}" aria-label="${esc(k)}: ${v.replace(/<[^>]+>/g, "")}. Change"><span class="slip__k">${k}</span><span class="slip__v">${v}</span><span class="slip__go" aria-hidden="true">›</span></button>`;
      const group = (h, rows) => `<section class="slip__g"><h2 class="slip__h">${h}</h2>${rows}</section>`;
      return `<h1 class="su__h" tabindex="-1">Is this right?</h1><p class="su__sub">Tap a line to change it.</p><div class="slip">
        ${group("You", row("Name", esc(a.name), "you") + row("Order texts", esc(a.phone), "mobile") + row("PIN", "Set. Only you know it.", "pin"))}
        ${group("Money", row("E‑transfers", a.etransfer_email ? esc(a.etransfer_email) + (a.autodeposit === "yes" ? ", Autodeposit on" : ", Autodeposit not yet") : "Not yet. Cash at the door only.", "money")
          + row("Order emails", a.alerts === "yes" ? esc(a.shop_email) : "No, texts only", "alerts") + row("Door cash", a.till === "driver_till" ? "The driver puts it in the till" : a.till === "ring_in" ? "You put it in the till" : "Not sure yet", "till"))}
        ${group("Deliveries", row("When", `${esc(daysWords(a.days))}, ${esc(windowWords(a.from, a.to))}`, "days") + row("Driver", esc(drivesWords()), "drivers")
          + row("Change to carry", a.float === "yes" ? dollars(Math.round(a.floatAmt * 100)) : a.float === "no" ? "None" : "Not sure yet", "float") + row("Smallest order", dollars(a.min), "min")
          + row("Shisha", a.shisha === "1" ? "Delivered too" : "Pickup only", "shisha"))}
        ${group("The website", row("Bowls shown, at most", String(a.cap), "bowls") + row("When you’re away", a.backup === "someone" ? `${esc(a.helper)} can say yes to orders` : "Orders wait for you", "backup")
          + row("Business name", a.legal_name ? esc(a.legal_name) : "Later", "legal") + row("HST number", a.hst_number ? esc(a.hst_number) : "Later", "legal")
          + row("Pickup hours", esc(a.pickup_hours), "hours") + row("Shop phone", esc(a.shop_phone), "phone"))}</div>
        <p class="su__off">Deliveries stay off for now. We switch them on together.</p><p class="su__err" id="send-err" role="alert"></p>`; },
    go: "That’s right" },
];
// the count stays steady: Autodeposit counts until he has passed the e‑transfer screen with no email
const numbered = () => STEPS.filter(s => s.n && (!s.when || s.when() || (s.id === "autodeposit" && at <= STEPS.findIndex(x => x.id === "money"))));

let swapping = 0;
function show(i, dir = "fwd") {
  const draw = () => {
    at = i; const s = STEPS[i], nums = numbered(), k = nums.indexOf(s);
    screen.innerHTML = s.html() + `<div class="su__go"><button class="su__btn" type="button" data-next>${esc(typeof s.go === "function" ? s.go() : s.go || (toCheck ? "Save" : "Next"))}</button></div>`;
    if (s.fill) s.fill();
    stepEl.textContent = k >= 0 ? `${k + 1} of ${nums.length}` : s.id === "check" ? "Last look" : "";
    back.hidden = i === 0;
    delete screen.dataset.leave; screen.dataset.enter = dir; screen.addEventListener("animationend", () => delete screen.dataset.enter, { once: true });
    const h = $(".su__h", screen); if (h) h.focus({ preventScroll: true }); window.scrollTo(0, 0);
  };
  // the old screen goes out (140 ms) before the new one comes in, so nothing vanishes in a cut
  if (still.matches || !screen.querySelector("[data-next]")) return draw();
  const me = ++swapping; screen.dataset.leave = ""; setTimeout(() => { if (me === swapping) draw(); }, 140);
}
function fail(id, msg) {
  const err = $(`#${id}-err`), inp = $(`#${id}`); if (err) err.textContent = msg;
  if (inp && inp.matches("input,select,textarea")) { inp.setAttribute("aria-invalid", "true"); inp.setAttribute("aria-describedby", `${id}-err`); inp.focus(); }
}
const nextIndex = i => { for (let j = i + 1; j < STEPS.length; j++) if (!STEPS[j].when || STEPS[j].when()) return j; return i; };
const prevIndex = i => { for (let j = i - 1; j >= 0; j--) if (!STEPS[j].when || STEPS[j].when()) return j; return 0; };
function clearErrors() { screen.querySelectorAll(".su__err").forEach(e => e.textContent = ""); screen.querySelectorAll("[aria-invalid]").forEach(e => e.removeAttribute("aria-invalid")); }
async function next() {
  const s = STEPS[at]; clearErrors();
  const bad = s.read && s.read(); if (bad) return fail(...bad);
  if (s.id === "check") return send();
  // a new e‑transfer email asks about Autodeposit even when coming back from the slip
  if (toCheck && !(s.id === "money" && a.etransfer_email && STEPS[nextIndex(at)].id === "autodeposit")) { toCheck = false; return show(STEPS.findIndex(x => x.id === "check")); }
  show(nextIndex(at));
}
function payload() {
  const drivers = {}; for (const d of sortedDays()) drivers[d] = driverOf(d);
  return { name: a.name, phone: a.phone, pin: a.pin, pin2: a.pin2, etransfer_email: a.etransfer_email, shop_email: a.alerts === "yes" ? a.shop_email : "", etransfer_autodeposit: a.etransfer_email ? a.autodeposit : "",
    delivery_days: [...a.days].sort((x, y) => x - y).join(","), delivery_window: windowWords(a.from, a.to), delivery_drivers: drivers,
    cash_float_cents: a.float === "yes" ? String(Math.round(a.floatAmt * 100)) : a.float === "no" ? "0" : "", till_cash: a.till,
    min_order_cents: String(a.min), cap_bowls: String(a.cap), shisha_delivery: a.shisha, helper: a.backup === "someone" ? a.helper : null,
    legal_name: a.legal_name, hst_number: a.hst_number, pickup_hours: a.pickup_hours, shop_phone: a.shop_phone };
}
const WHERE = { name: "you", phone: "mobile", pin: "pin", pin2: "pin", etransfer_email: "money", shop_email: "alerts", etransfer_autodeposit: "autodeposit", delivery_days: "days", delivery_window: "days", delivery_drivers: "drivers",
  cash_float_cents: "float", till_cash: "till", min_order_cents: "min", cap_bowls: "bowls", shisha_delivery: "shisha", helper: "backup", orders_backup: "backup", legal_name: "legal", hst_number: "legal", pickup_hours: "hours", shop_phone: "phone" };
const FIELD = { delivery_days: "days", delivery_window: "to", cap_bowls: "cap", delivery_drivers: "drive", cash_float_cents: "float", till_cash: "till", shisha_delivery: "shisha", etransfer_autodeposit: "autodeposit", orders_backup: "backup", min_order_cents: "min" };
async function send() {
  if (sending) return; sending = true; const btn = $("[data-next]"); btn.disabled = true; btn.textContent = "Saving…";
  let r, d = {};
  try { r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json", "X-OSS-Setup": "1" }, body: JSON.stringify(payload()), cache: "no-store" }); d = await r.json().catch(() => ({})); }
  catch { sending = false; btn.disabled = false; btn.textContent = "That’s right"; $("#send-err").textContent = "That didn’t send. Check the signal and tap again."; return; }
  if (r.ok && d.ok) { a.pin = a.pin2 = ""; return done(d.name); }
  sending = false;
  const where = WHERE[d.field];
  if (where) { toCheck = true; show(STEPS.findIndex(x => x.id === where), "back"); setTimeout(() => fail(FIELD[d.field] || d.field, d.error || "Check this one."), still.matches ? 0 : 200); return; }
  if (d.why) return closed(d.error);
  btn.disabled = false; btn.textContent = "That’s right"; $("#send-err").textContent = d.error || "That didn’t save. Tap to try again.";
}
function done(name) {
  back.hidden = true; stepEl.textContent = "";
  screen.innerHTML = `<h1 class="su__h su__h--big" tabindex="-1">All set, ${esc(name)}.</h1><p class="su__sub">When we switch the shop app on together, sign in here with your name and PIN:</p><p class="su__url">theonestopshop.ca/admin</p><p class="su__sub">This page is closed now. You can shut it.</p>`;
  screen.dataset.enter = "fwd"; $(".su__h", screen).focus({ preventScroll: true }); window.scrollTo(0, 0);
}
function closed(msg) {
  back.hidden = true; stepEl.textContent = "";
  const [h, ...rest] = String(msg || "This link has been used.").split(". ");
  screen.innerHTML = `<h1 class="su__h" tabindex="-1">${esc(h.replace(/\.$/, ""))}.</h1>${rest.length ? `<p class="su__sub">${esc(rest.join(". "))}</p>` : ""}`;
}

document.addEventListener("click", e => {
  const t = e.target;
  if (t.closest("[data-next]")) return void next();
  // Back keeps what was typed on this screen (read, not checked)
  if (t.closest("[data-back]")) { if (at > 0) { try { STEPS[at].read && STEPS[at].read(); } catch {} toCheck = false; show(prevIndex(at), "back"); } return; }
  const ch = t.closest("[data-to]"); if (ch) { toCheck = true; return void show(STEPS.findIndex(x => x.id === ch.dataset.to), "back"); }
  const cap = t.closest("[data-cap]"); if (cap) { a.cap = Math.max(1, Math.min(99, a.cap + +cap.dataset.cap)); $("#cap").textContent = a.cap; return; }
  const sh = t.closest("[data-show]"); if (sh) { showPin = !showPin; document.querySelectorAll(".su__in--pin").forEach(el => el.type = showPin ? "text" : "password"); sh.textContent = showPin ? "Hide the numbers" : "Show the numbers"; sh.setAttribute("aria-pressed", String(showPin)); return; }
});
// a picked answer shows its own field (and only its own); typing clears that field's old error
document.addEventListener("change", e => {
  const r = e.target; if (!r.matches('.su__choices input[type="radio"]')) return;
  document.querySelectorAll(`[data-for^="${r.name}:"]`).forEach(m => { m.hidden = m.dataset.for !== `${r.name}:${r.value}`; });
});
document.addEventListener("input", e => {
  const el = e.target; if (!el.id) return; el.removeAttribute("aria-invalid"); const er = $(`#${el.id}-err`); if (er) er.textContent = "";
  if (el.id === "driver2") document.querySelectorAll("[data-them]").forEach(s => s.textContent = el.value.trim() || "Them");
});
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input:not([type=radio]):not([type=checkbox])")) { e.preventDefault(); next(); } });

(async () => {
  if (!token) return closed("This link does not work. Check that the whole link was copied, or ask us for a new one.");
  try {
    const r = await fetch(api, { cache: "no-store" }), d = await r.json();
    if (!r.ok) return closed(d.error);
    const s = d.settings || {};
    a.phone = s.owner_phone || ""; a.etransfer_email = s.etransfer_email || ""; a.shop_email = s.shop_email || ""; if (a.shop_email) a.alerts = "yes";
    if (s.etransfer_autodeposit === "yes") a.autodeposit = "yes";
    a.days = String(s.delivery_days || "1,2,3,4,5,6").split(",").filter(Boolean).map(Number); [a.from, a.to] = parseWindow(s.delivery_window || "4 to 8 pm");
    a.min = +s.min_order_cents >= 0 && s.min_order_cents !== "" ? +s.min_order_cents : 2500; a.cap = Math.min(99, +s.cap_bowls >= 1 && s.cap_bowls !== "" ? +s.cap_bowls : 3);
    if (s.cash_float_cents === "0") a.float = "no"; else if (+s.cash_float_cents > 0) a.floatAmt = +s.cash_float_cents / 100;
    if (s.till_cash === "ring_in") a.till = "ring_in";
    a.shisha = s.shisha_delivery === "1" ? "1" : "0"; a.legal_name = s.legal_name || ""; a.hst_number = s.hst_number || ""; if (a.legal_name || a.hst_number) a.legal = "now";
    a.pickup_hours = s.pickup_hours || ""; a.shop_phone = s.shop_phone || "";
  } catch { return closed("That didn’t load. Check the signal and open the link again."); }
  show(0);
})();
