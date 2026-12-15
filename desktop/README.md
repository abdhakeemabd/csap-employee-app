# CSAP Timer (desktop)

A small always-on-top attendance timer for employees. It runs on its own, so it stays on screen after the
browser or the CSAP website is closed, and goes away only with its own close button (or **Quit** in the tray menu).

- Bar: name, IN/OUT, break time today, live worked-time clock, refresh, details, close.
- Details (chevron): first check-in, last check-out, when the required hours are reached, and
  **Request check-in/out now**. The ERP has no direct punch from apps, so this files a punch request for
  the current time (same as the website's *Punch Request*); an admin approves it.
- Tray menu: show, refresh, *Start when I sign in to my computer* (Windows/macOS), sign out, quit.
- Signs in with the employee username and password; the token is stored encrypted with the OS keychain
  (Electron `safeStorage`) in the app's user-data folder. Position on screen is remembered.

## Run and build

Use Node 20+ on the platform you are building for (build the Windows installer on Windows).

```bash
cd desktop
npm install
npm start            # run from source
npm run dist:win     # dist/CSAP Timer Setup x.y.z.exe
npm run dist:mac     # dist/*.dmg (on a Mac)
npm run dist:linux   # dist/*.AppImage
```

Backend: `https://app.csapsuite.com` by default; set `CSAP_API_ORIGIN` (e.g. `http://127.0.0.1:8000`) before
`npm start` to point at another one. On WSL, Electron needs extra system libraries (`libasound2`, `libnss3`, …),
so running it from Windows is simpler.
