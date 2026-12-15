// CSAP Timer: a small always-on-top attendance widget that keeps running when the browser is closed.
// The main process holds the token and calls the ERP directly (Django sends no CORS headers, so the
// renderer can't); the renderer only talks to it through the preload bridge.

const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, powerMonitor, safeStorage, screen } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const ORIGIN = (process.env.CSAP_API_ORIGIN || "https://app.csapsuite.com").replace(/\/$/, "");
const API = `${ORIGIN}/api/v1`;
const WIDTH = 420;
const SESSION_EXPIRED = "Your session expired. Please sign in again.";

if (!app.requestSingleInstanceLock()) app.quit();

/* ---------------- persisted state (window position, session) ---------------- */

const file = (name) => path.join(app.getPath("userData"), name);

function readJson(name) {
  try {
    return JSON.parse(fs.readFileSync(file(name), "utf8"));
  } catch {
    return null;
  }
}

function writeJson(name, value) {
  try {
    fs.mkdirSync(app.getPath("userData"), { recursive: true });
    fs.writeFileSync(file(name), JSON.stringify(value), { mode: 0o600 });
  } catch {
    /* disk full or read-only: keep going, it just won't be remembered */
  }
}

let session = null; // { token, name, employeeId }

function loadSession() {
  const raw = readJson("session.json");
  if (!raw?.token) return null;
  try {
    const token = raw.encrypted ? safeStorage.decryptString(Buffer.from(raw.token, "base64")) : raw.token;
    return { token, name: raw.name, employeeId: raw.employeeId };
  } catch {
    return null;
  }
}

function saveSession(s) {
  session = s;
  if (!s) {
    try {
      fs.rmSync(file("session.json"), { force: true });
    } catch {
      /* already gone */
    }
    return;
  }
  const encrypted = safeStorage.isEncryptionAvailable();
  writeJson("session.json", {
    encrypted,
    token: encrypted ? safeStorage.encryptString(s.token).toString("base64") : s.token,
    name: s.name,
    employeeId: s.employeeId,
  });
}

/* ---------------- ERP calls ---------------- */

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function call(method, url, { params, body } = {}) {
  const u = new URL(API + url);
  for (const [k, v] of Object.entries(params || {})) u.searchParams.set(k, String(v));
  const headers = { Accept: "application/json" };
  if (session?.token) headers.Authorization = `Token ${session.token}`;
  if (body) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(u, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection.");
  }
  const data = await res.json().catch(() => null);
  const reason = data && (data.reason || data.message || data.detail);
  // Not for the login call itself: a wrong password must show its own message.
  if (!url.startsWith("/user/app-login/") && (res.status === 401 || (data && data.logout === true))) {
    if (session) signOutLocal(SESSION_EXPIRED);
    // Never DRF's "Authentication credentials were not provided." / "Invalid token."
    throw new ApiError(SESSION_EXPIRED, res.status);
  }
  if (res.status === 429) throw new ApiError("Too many attempts. Please wait a minute and try again.", 429);
  if (!res.ok) throw new ApiError(reason || (res.status >= 500 ? "Server error. Please try again later." : "Request failed"), res.status);
  if (!data || typeof data !== "object") throw new ApiError("Unexpected response from server", res.status);
  if (data.status === false || data.success === false) throw new ApiError(reason || "Request failed", res.status);
  return data;
}

const pad = (n) => String(n).padStart(2, "0");
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/* ---------------- window ---------------- */

let win = null;
let tray = null;

function placement() {
  const saved = readJson("window.json");
  const area = screen.getPrimaryDisplay().workArea;
  if (saved && screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return saved.x >= a.x - 50 && saved.y >= a.y - 20 && saved.x < a.x + a.width - 50 && saved.y < a.y + a.height - 40;
  })) return { x: saved.x, y: saved.y };
  return { x: area.x + area.width - WIDTH - 24, y: area.y + 24 };
}

function createWindow() {
  const { x, y } = placement();
  win = new BrowserWindow({
    x, y,
    width: WIDTH,
    height: 84,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    show: false,
    title: "CSAP Timer",
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  // Above full-screen apps and on every desktop/space, like a meeting timer.
  win.setAlwaysOnTop(true, "screen-saver");
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile(path.join(__dirname, "renderer", "index.html"));
  win.once("ready-to-show", () => win.showInactive());

  let moveTimer;
  win.on("moved", () => {
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      if (!win) return;
      const [bx, by] = win.getPosition();
      writeJson("window.json", { x: bx, y: by });
    }, 300);
  });
  win.on("closed", () => {
    win = null;
  });
  // Links (none today) never open inside the widget.
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
}

function send(channel, payload) {
  win?.webContents.send(channel, payload);
}

function signOutLocal(message) {
  saveSession(null);
  send("auth:signed-out", message || null);
  buildTray();
}

function buildTray() {
  if (!tray) {
    const img = nativeImage.createFromPath(path.join(__dirname, "build", "icon.png")).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip("CSAP Timer");
    tray.on("click", () => win?.showInactive());
  }
  const login = app.getLoginItemSettings().openAtLogin;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Show timer", click: () => win?.showInactive() },
    { label: "Refresh", click: () => send("data:refresh") },
    { type: "separator" },
    {
      label: "Start when I sign in to my computer",
      type: "checkbox",
      checked: login,
      enabled: process.platform !== "linux",
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }),
    },
    ...(session ? [{ label: `Sign out (${session.name})`, click: () => signOut() }] : []),
    { type: "separator" },
    { label: "Quit", click: () => app.quit() },
  ]));
}

async function signOut() {
  await call("GET", "/user/logout/").catch(() => undefined);
  signOutLocal();
}

/* ---------------- IPC ---------------- */

ipcMain.handle("session:get", () => (session ? { name: session.name } : null));

ipcMain.handle("auth:login", async (_e, { username, password }) => {
  session = null;
  const s = await call("POST", "/user/app-login/", { body: { username: String(username || "").trim(), password: String(password || "") } });
  const employeeId = s.session_data?.employee_id;
  if (!s.token || s.active_role !== "EMPLOYEE" || !employeeId) {
    throw new ApiError("The timer is for employee accounts. Sign in with your employee login.");
  }
  const name = s.session_data.employee_name || s.session_data.name || s.session_data.username;
  saveSession({ token: s.token, name, employeeId });
  buildTray();
  return { name };
});

ipcMain.handle("auth:logout", () => signOut());

ipcMain.handle("data:today", async () => {
  if (!session) throw new ApiError("Not signed in", 401);
  const now = new Date();
  const m = now.getMonth() + 1;
  const y = now.getFullYear();
  const [home, log] = await Promise.all([
    call("GET", "/employee/home/"),
    call("GET", "/attendances/app/attendance-log/", { params: { month: m, year: y, log_month: m, log_year: y, data_count: 62 } }).catch(() => null),
  ]);
  return { home, today: log?.today ?? null, entries: log?.attendance_log?.entries ?? [], fetchedAt: Date.now() };
});

ipcMain.handle("punch:meta", async () => {
  if (!session) throw new ApiError("Not signed in", 401);
  const r = await call("GET", `/attendances/app/single-punch-request/${session.employeeId}/`);
  return { categories: r.categorys || [], hasRemote: !!r.has_remote_request };
});

// The ERP has no direct punch from apps: this files a punch request for now, which an admin approves.
ipcMain.handle("punch:submit", async (_e, { category, note, isRemote }) => {
  if (!session) throw new ApiError("Not signed in", 401);
  const now = new Date();
  const r = await call("POST", `/attendances/app/single-punch-request/${session.employeeId}/`, {
    body: { date: localDate(now), punch_time: `${pad(now.getHours())}:${pad(now.getMinutes())}`, category, note: String(note || "").trim(), is_remote: !!isRemote },
  });
  return { message: r.message || "Punch request submitted." };
});

ipcMain.on("win:height", (_e, h) => {
  if (!win) return;
  const height = Math.max(60, Math.min(600, Math.ceil(Number(h) || 0)));
  const [w] = win.getSize();
  win.setBounds({ width: w, height });
});

ipcMain.on("win:close", () => app.quit());

/* ---------------- lifecycle ---------------- */

app.on("second-instance", () => win?.showInactive());

app.whenReady().then(() => {
  if (process.platform === "darwin") app.dock?.hide();
  session = loadSession();
  createWindow();
  buildTray();
  // Waking from sleep: the cached numbers are stale.
  powerMonitor.on("resume", () => send("data:refresh"));
  powerMonitor.on("unlock-screen", () => send("data:refresh"));
});

app.on("window-all-closed", () => app.quit());
