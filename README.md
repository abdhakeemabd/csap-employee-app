# CSAP Suite — Employee Portal

The web version of the CSAP ERP employee app. Built with Next.js 16 (App Router), TypeScript, Tailwind v4, shadcn/ui (Base UI), Motion and TanStack Query. It uses the same `/api/v1/` endpoints as the mobile app, so the Django backend needs no changes.

## Run

```bash
cp .env.example .env.local   # set CSAP_API_ORIGIN (staging by default)
npm install
npm run dev                  # http://localhost:3000
```

Sign in with an **employee** username and password (`user/app-login/`). Company admin accounts are turned away, because they use the administrator website.

## How it talks to Django

- The backend sends no CORS headers, so the browser calls `/backend/...` on this server. `next.config.ts` rewrites those calls to `CSAP_API_ORIGIN`, keeping the trailing slash because Django 301s URLs without it.
- Auth uses the opaque DB token from `app-login`. It is kept in the `csap_token` cookie and sent as `Authorization: Token …`. A 401, or a 403 "not authorized", logs the user out. The backend expires tokens after 24 hours of inactivity.
- Business errors come back as HTTP 200 with `{status:false, reason}`. `src/lib/api/client.ts` turns them into thrown `ApiError`s.
- Feature flags (`employee_config` from login, refreshed from `manager/app/app-config/`) show or hide punch, delete-punch, leave, cancel, advance and remote-work actions.

## Layout

| Path | What |
|---|---|
| `src/app/(app)/*` | Authenticated pages: dashboard, attendance, leave, salary (+ payslip), requests, holidays, notifications, profile (+ security), privacy |
| `src/app/login` | Sign-in page |
| `src/proxy.ts` | Route guard (redirects based on the token cookie) |
| `src/lib/api/` | HTTP client, types, React Query hooks, PDF download |
| `src/components/` | Layout shell (sidebar / bottom nav / top bar), feature views, request dialogs, shared UI |
