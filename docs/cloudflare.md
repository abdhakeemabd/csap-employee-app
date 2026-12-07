# Cloudflare setup

How to put the employee portal (this app) and the CSAP ERP API behind Cloudflare.
The code already sends the right headers; the steps below are done in the Cloudflare dashboard.

## 1. DNS and SSL

- Add the portal hostname and the API hostname (`csaperp.codesap.com`) as **proxied** records (orange cloud).
- **SSL/TLS → Overview:** choose **Full (strict)**. Install a Cloudflare Origin Certificate on the servers.
- **SSL/TLS → Edge Certificates:** turn on Always Use HTTPS, HTTP/3 and TLS 1.3. Set the minimum TLS version to 1.2.

## 2. Caching

The app already sets these headers (see `next.config.ts`):

| Path | Cache-Control | At the edge |
| --- | --- | --- |
| `/_next/static/*` | 1 year, immutable | cached |
| `/icons/*`, `/brand/*`, `/screenshots/*` | 7 days | cached |
| `/manifest.webmanifest`, `/offline.html` | 1 hour | cached |
| `/sw.js` | no-store | never cached, so app updates reach phones |
| `/backend/*` (the API) | private, no-store | never cached |
| Pages (`/dashboard` etc.) | Next.js default | not cached (HTML is bypassed by default) |

**Caching → Cache Rules**, in this order:

1. **Bypass the API:** if the URI path starts with `/backend/`, or the hostname is the API host, set Cache eligibility to **Bypass cache**.
2. **Never cache the service worker:** if the URI path equals `/sw.js`, set **Bypass cache**.
3. **Static build files:** if the URI path starts with `/_next/static/`, set **Eligible for cache** and set Edge TTL to "Use cache-control header if present".

Don't use "Cache Everything" on pages or the API, because responses contain personal salary and attendance data.

**Speed → Optimization:** turn **off** Rocket Loader. It rewrites scripts and breaks React and the service worker.

**Caching → Configuration:** after each deploy you don't need to purge anything. Build files have new hashed names, and `sw.js` is never cached.

## 3. Rate limiting (100 requests/min per visitor)

The Django login endpoints allow **100 requests per minute per visitor**.

- The limit is set in `user/throttling.py` and can be changed with `LOGIN_THROTTLE_RATE`, e.g. `LOGIN_THROTTLE_RATE=200/min`.
- The visitor is identified by `CF-Connecting-IP`, not the portal server's address, so employees aren't all counted as one. People behind one office network (same public IP) do share a count; 100/min leaves plenty of room for that.

To stop abuse before it reaches the server, add the same limit at the edge. Go to **Security → WAF → Rate limiting rules → Create rule**:

- If the URI path contains `/user/login/`, `/user/app-login/` or `/user/pre-login-check/` (this covers `/api/`, `/api/v1/` and the portal's `/backend/` paths)
- Counted by IP, **100 requests per 1 minute**
- Action: **Block** for 1 minute (or Managed Challenge)

Optionally add a looser rule for the whole API, for example 600 requests per minute per IP on `/backend/` and on the API host.

> Django's default cache is per process. With several gunicorn workers each worker counts separately.
> For an exact shared limit, configure a Redis `CACHES` backend.

## 4. Real visitor IP and locking the origin

- nginx (`dockernginx.conf` in the backend repo) trusts Cloudflare's IP ranges and takes the real IP from `CF-Connecting-IP`.
- The rate limit trusts `CF-Connecting-IP` and `X-Forwarded-For`. These headers can be faked by anyone who connects to the server directly. In production, **allow ports 80/443 only from Cloudflare's IPs** (https://www.cloudflare.com/ips/), or use a Cloudflare Tunnel so the origin has no public port.

## 5. Security extras (recommended)

- **Security → Bots:** turn on Bot Fight Mode.
- **Security → Settings:** set the security level to Medium and turn on Browser Integrity Check.
- **Rules → Transform rules:** not needed. The app already sends HSTS, nosniff, X-Frame-Options and Referrer-Policy.
