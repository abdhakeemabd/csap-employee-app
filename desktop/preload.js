// The only surface the widget page gets: named calls into the main process, no Node or Electron objects.
const { contextBridge, ipcRenderer } = require("electron");

// ipcRenderer.invoke wraps thrown errors as "Error invoking remote method 'x': Error: message".
const invoke = (channel, arg) =>
  ipcRenderer.invoke(channel, arg).catch((err) => {
    const msg = String(err?.message || err).replace(/^Error invoking remote method '[^']+': (?:\w*Error: )?/, "");
    throw new Error(msg);
  });

contextBridge.exposeInMainWorld("csap", {
  session: () => invoke("session:get"),
  login: (username, password) => invoke("auth:login", { username, password }),
  logout: () => invoke("auth:logout"),
  today: () => invoke("data:today"),
  punchMeta: () => invoke("punch:meta"),
  punch: (category, note, isRemote) => invoke("punch:submit", { category, note, isRemote }),
  setHeight: (h) => ipcRenderer.send("win:height", h),
  close: () => ipcRenderer.send("win:close"),
  onSignedOut: (fn) => ipcRenderer.on("auth:signed-out", (_e, msg) => fn(msg)),
  onRefresh: (fn) => ipcRenderer.on("data:refresh", () => fn()),
});
