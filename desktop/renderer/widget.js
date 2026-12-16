// Widget page. All server access goes through window.csap (preload); this file only renders.
"use strict";

const $ = (id) => document.getElementById(id);
const api = window.csap;

const DEFAULT_REQUIRED = 8 * 3600;
const REFRESH_MS = 60_000;
const FALLBACK_CATEGORIES = [
  { value: "MISSING_SWIPE", label: "Missing Swipe" },
  { value: "WRONG_PUNCH", label: "Wrong Punch" },
  { value: "DEVICE_ERROR", label: "Device Error" },
  { value: "ON_DUTY", label: "On Duty" },
  { value: "OTHER", label: "Other" },
];

let data = null; // { home, today, entries, fetchedAt }
let sessionName = "";
let refreshTimer = null;
let tickTimer = null;
let meta = null;

/* ---------------- formatting ---------------- */

const pad = (n) => String(n).padStart(2, "0");
const hms = (s) => {
  s = Math.max(0, Math.floor(s));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};
const hm = (s) => {
  s = Math.max(0, Math.floor(s));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}`;
};
const dur = (s) => {
  s = Math.max(0, Math.floor(s / 60) * 60);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return !h ? `${m}m` : m ? `${h}h ${m}m` : `${h}h`;
};
// Always 12-hour "9:05 AM", whatever the computer's locale (some default to 24-hour or "9:05 am").
const t12 = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
const toDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

/* ---------------- numbers for "now" ---------------- */

/** Today's punches (oldest first) from the attendance log, else the home API's last two. */
function todaysPunches() {
  const day = data.today?.date;
  const entry = day ? data.entries.find((e) => e.date === day) : null;
  const rows = [];
  if (entry?.punches?.length) {
    for (const p of entry.punches) {
      const a = toDate(p.clock_in_iso);
      const b = toDate(p.clock_out_iso);
      if (a) rows.push({ type: "IN", at: a });
      if (b) rows.push({ type: "OUT", at: b });
    }
  } else {
    for (const p of data.home.punches || []) {
      const at = toDate(p.time_iso);
      if (at) rows.push({ type: p.type, at });
    }
  }
  return rows.sort((a, b) => a.at - b.at);
}

/** "09:30 AM" / "09:30" → minutes after midnight. */
function minutesOf(v) {
  const m = String(v || "").match(/(\d{1,2}):(\d{2})\s*([AP]M)?/i);
  if (!m) return null;
  let h = Number(m[1]) % (m[3] ? 12 : 24);
  if (m[3] && m[3].toUpperCase() === "PM") h += 12;
  return h * 60 + Number(m[2]);
}

/** Work needed today: the shift's Min Working Hours, else the shift span minus a 1h break (8h, 9h, … per shift). */
function requiredSeconds(home, today) {
  if (home.shift?.min_working_seconds) return home.shift.min_working_seconds;
  const a = minutesOf(home.shift?.start ?? today?.shift_start);
  const b = minutesOf(home.shift?.end ?? today?.shift_end);
  if (a == null || b == null) return DEFAULT_REQUIRED;
  let span = (b - a) * 60;
  if (span <= 0) span += 24 * 3600;
  return span > 3600 ? span - 3600 : DEFAULT_REQUIRED;
}

function compute(now) {
  const home = data.home;
  const running = !!home.is_currently_in;
  const worked = (home.total_worked_seconds || 0) + (running ? Math.max(0, (now - data.fetchedAt) / 1000) : 0);
  const required = requiredSeconds(home, data.today);
  const punches = todaysPunches();
  const firstIn = toDate(data.today?.check_in_iso) || punches.find((p) => p.type === "IN")?.at || null;
  const lastOut = [...punches].reverse().find((p) => p.type === "OUT")?.at
    || (!running && home.latest_punch?.type === "OUT" ? toDate(home.latest_punch.time_iso) : null);
  const remaining = Math.max(0, required - worked);
  const done = !!firstIn && remaining <= 0;
  // Break = time since the first check-in that wasn't worked; once the day's hours are done and
  // you've left, it stops at the last check-out instead of growing all evening.
  const end = !running && done && lastOut ? lastOut.getTime() : now;
  const breakTaken = firstIn ? Math.max(0, (end - firstIn.getTime()) / 1000 - worked) : 0;
  // Leave by: when the shift's required hours are (or were) reached; breaks push it later.
  const target = !firstIn ? null
    : remaining > 0 ? new Date(now + remaining * 1000)
      : running ? new Date(now - (worked - required) * 1000)
        : lastOut ? new Date(lastOut.getTime() - (worked - required) * 1000) : null;
  return { running, worked, required, firstIn, lastOut, remaining, done, breakTaken, target };
}

/* ---------------- render ---------------- */

function render() {
  if (!data) return;
  const now = Date.now();
  const c = compute(now);
  const started = !!c.firstIn || c.running;

  $("dot").className = `dot ${c.running ? "in" : started ? "out" : ""}`;
  const badge = $("badge");
  badge.hidden = false;
  badge.textContent = c.running ? "IN" : "OUT";
  badge.className = `badge ${c.running ? "in" : "out"}`;

  const sub = $("sub");
  if (!started) {
    sub.textContent = "Not checked in yet";
    sub.className = "sub muted";
  } else if (c.done && !c.running) {
    sub.textContent = `Day complete · ${dur(c.worked)}`;
    sub.className = "sub muted";
  } else {
    sub.textContent = `Break: ${hm(c.breakTaken)}`;
    sub.className = "sub";
  }

  const clock = $("clock");
  clock.textContent = hms(c.worked);
  clock.className = `clock${c.running ? " live" : ""}`;
  clock.setAttribute("aria-label", `Worked ${dur(c.worked)} today`);
  $("bar").style.width = `${Math.min(100, (c.worked / Math.max(1, c.required)) * 100)}%`;

  $("in").textContent = c.firstIn ? t12(c.firstIn) : "—";
  $("out").textContent = c.lastOut ? t12(c.lastOut) : "—";
  $("target").textContent = c.target ? t12(c.target) : "—";
  $("status").textContent = !started
    ? "Your timer starts at your first check-in."
    : c.done
      ? c.running ? `Hours complete. ${dur(c.worked - c.required)} overtime.` : "Hours complete for today."
      : c.running ? `${dur(c.remaining)} left today.` : `On a break · ${dur(c.remaining)} left when you're back.`;
  $("punchOpen").textContent = c.running ? "Request check-out now" : "Request check-in now";
  $("punchTime").textContent = t12(new Date(now));
  $("updated").textContent = `Updated ${t12(new Date(data.fetchedAt))}`;
}

/** Re-render exactly when the worked-seconds counter rolls over (anchored at fetch time). */
function tick() {
  clearTimeout(tickTimer);
  render();
  const anchor = data ? data.fetchedAt : 0;
  const phase = (((Date.now() - anchor) % 1000) + 1000) % 1000;
  tickTimer = setTimeout(tick, 1000 - phase + 8);
}

let toastTimer = null;
function toast(msg, bad = false) {
  const el = $("toast");
  el.textContent = msg;
  el.className = `toast${bad ? " bad" : ""}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 5000);
}

/* ---------------- data ---------------- */

async function refresh() {
  if (!sessionName) return;
  $("refresh").classList.add("spin");
  try {
    data = await api.today();
    const full = data.home.employee?.employee_name || sessionName;
    $("name").textContent = full.split(/\s+/)[0] || full;
    $("name").title = full;
    tick();
  } catch (err) {
    // Expired session: showSignedOut (via onSignedOut) already shows the toast.
    if (sessionName && !/session expired/i.test(err.message)) toast(err.message, true);
  } finally {
    $("refresh").classList.remove("spin");
  }
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refresh, REFRESH_MS);
}

function showSignedIn(name) {
  sessionName = name;
  $("login").hidden = true;
  $("clock").hidden = false;
  $("refresh").hidden = false;
  $("toggle").hidden = false;
  $("name").textContent = name.split(/\s+/)[0] || name;
  $("sub").textContent = "Loading…";
  $("sub").className = "sub muted";
  refresh();
}

function showSignedOut(message) {
  sessionName = "";
  data = null;
  meta = null;
  clearTimeout(refreshTimer);
  clearTimeout(tickTimer);
  $("details").hidden = true;
  $("toggle").setAttribute("aria-expanded", "false");
  $("refresh").hidden = true;
  $("toggle").hidden = true;
  $("dot").className = "dot";
  $("badge").hidden = true;
  $("name").textContent = "CSAP Timer";
  $("sub").textContent = "Sign in with your employee account";
  $("sub").className = "sub muted";
  $("clock").textContent = "00:00:00";
  $("clock").className = "clock";
  $("clock").hidden = true;
  $("bar").style.width = "0";
  $("login").hidden = false;
  $("loginError").textContent = "";
  if (message) toast(message, true);
  $("username").focus();
}

/* ---------------- events ---------------- */

$("close").addEventListener("click", () => api.close());
$("refresh").addEventListener("click", () => refresh());
$("toggle").addEventListener("click", () => {
  const open = $("details").hidden;
  $("details").hidden = !open;
  $("toggle").setAttribute("aria-expanded", String(open));
  $("toggle").setAttribute("aria-label", open ? "Hide details" : "Show details");
});

$("login").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("loginBtn");
  btn.disabled = true;
  btn.textContent = "Signing in…";
  $("loginError").textContent = "";
  try {
    const s = await api.login($("username").value, $("password").value);
    $("password").value = "";
    showSignedIn(s.name);
  } catch (err) {
    $("loginError").textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Sign in";
  }
});

$("signout").addEventListener("click", async () => {
  await api.logout().catch(() => undefined);
  showSignedOut();
});

$("punchOpen").addEventListener("click", async () => {
  $("punchOpen").hidden = true;
  $("punchForm").hidden = false;
  if (!meta) {
    meta = await api.punchMeta().catch(() => ({ categories: [], hasRemote: false }));
    const select = $("category");
    for (const c of meta.categories.length ? meta.categories : FALLBACK_CATEGORIES) {
      const o = document.createElement("option");
      o.value = c.value;
      o.textContent = c.label;
      select.append(o);
    }
    $("remoteRow").hidden = !meta.hasRemote;
  }
  $("category").focus();
});

function closePunchForm() {
  $("punchForm").hidden = true;
  $("punchOpen").hidden = false;
  $("note").value = "";
  $("remote").checked = false;
}
$("punchCancel").addEventListener("click", closePunchForm);

$("punchForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!$("category").value) return toast("Select a category.", true);
  const btn = $("punchSend");
  btn.disabled = true;
  btn.textContent = "Sending…";
  try {
    const r = await api.punch($("category").value, $("note").value, $("remote").checked);
    closePunchForm();
    toast(r.message);
    refresh();
  } catch (err) {
    if (!/session expired/i.test(err.message)) toast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Send request";
  }
});

api.onSignedOut((msg) => showSignedOut(msg));
api.onRefresh(() => refresh());

// Keep the frameless window exactly as tall as the card.
new ResizeObserver(() => api.setHeight(document.getElementById("app").offsetHeight + 8)).observe(document.getElementById("app"));

api.session().then((s) => (s ? showSignedIn(s.name) : showSignedOut()));
