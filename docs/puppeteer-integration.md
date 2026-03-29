# Integrating external clients with Puppeteer

This guide describes how an application outside this NestJS service can **open a Chrome instance** via the HTTP API and **attach Puppeteer** using the Chrome DevTools Protocol (CDP).

For the full contract (schemas, examples), use the bundled OpenAPI document:

| Resource        | Path        |
|----------------|-------------|
| Swagger UI     | `/api`      |
| OpenAPI (JSON) | `/api-json` |
| OpenAPI (YAML) | `/api-yaml` |

Default dev server URL: `http://localhost:3000` (see `src/main.ts`).

---

## How it works

1. Your client sends **`POST /sun-browser/browsers`** with a stable **`profileId`** and an optional **`proxy`** string.
2. The API ensures Chrome is running for that profile (or reuses it) and returns a **`debugUrl`**.
3. **`debugUrl`** is the **CDP HTTP endpoint** (`http://<host>:<port>`), suitable for **`puppeteer.connect({ browserURL })`** (or any tool that speaks CDP over HTTP).

Chrome is started with **`--remote-debugging-port`** on an allocated port (from **`SUN_BROWSER_FIRST_PORT`**, default **9222**, then 9223, …).

---

## Important: where Puppeteer must run

The API returns **`debugUrl` with host `localhost`** (see `BrowserInstance.getDebugUrl()`). That means **the Chrome debug port is bound on the machine where the API runs**, not on the caller’s laptop.

| Scenario | Can you `puppeteer.connect` from your laptop? |
|----------|-----------------------------------------------|
| API + Chrome on **same host** as your Node script | Yes — use `debugUrl` as returned (or `http://127.0.0.1:<port>`). |
| API on a **remote** VPS, script on your laptop | **Not directly** — `localhost` in the JSON is the **server’s** loopback. Use **SSH port forwarding**, a **VPN**, run Puppeteer **on the server**, or put a **secure reverse proxy** in front of the debug port (advanced). |

**Example — SSH local forward** (replace user, host, and port from `debugUrl`):

```bash
ssh -N -L 9222:127.0.0.1:9222 user@your-api-server
```

Then connect Puppeteer to `http://127.0.0.1:9222` on your machine. If the API allocated **9223**, forward that port instead.

Firewall: the process listening for CDP is **Chrome on the API host**; only open debug ports to trusted networks.

---

## Authentication and transport

This codebase does **not** implement API keys or JWT on the Sun Browser routes. For a public deployment, terminate **TLS** and enforce **authentication** (reverse proxy, API gateway, or Nest guards) in front of `POST /sun-browser/browsers`.

---

## `POST /sun-browser/browsers`

**Request** (`application/json`):

| Field        | Type   | Required | Description |
|-------------|--------|----------|-------------|
| `profileId` | string | Yes      | Stable id; maps to a directory under `SUN_BROWSER_PROFILES_DIR` (default `./data/profiles`). Allowed: letters, digits, `.`, `_`, `-` (not only `.` / `..`). Max practical length enforced by validation. |
| `proxy`     | string | No       | Passed to Chrome as `--proxy-server`. HTTP, HTTPS, SOCKS5; bare `host:port` is normalized to `http://host:port`. Vendor form `http://HOST:PORT:USER:PASS` is rewritten to `http://USER:PASS@HOST:PORT`. |

**Response** `200` (`application/json`):

| Field        | Type   | Description |
|-------------|--------|-------------|
| `profileId` | string | Echo of the requested id. |
| `debugUrl`  | string | CDP HTTP endpoint, e.g. `http://localhost:9222`. |

**Errors:**

- **400** — validation (bad `profileId`, unknown properties if whitelist is on, `proxy` too long, etc.).
- **500** — Chrome failed to start or internal error (body may contain a message).

**Semantics:**

- Same **`profileId`** + same **normalized** `proxy` → same running Chrome → same **`debugUrl`** (no second process).
- Same **`profileId`** + **different** `proxy` → previous Chrome for that profile is **terminated** and a new one is started.

---

## `POST /sun-browser/proxy/test` (optional diagnostic)

Use this to verify a proxy from the **API host** with **curl** (allowlisted targets only — not arbitrary URLs).

**Request:**

| Field    | Type   | Required | Description |
|----------|--------|----------|-------------|
| `proxy`  | string | Yes      | Same shape as `proxy` for open-browser. |
| `target` | string | No       | `"ipify"` (default) or `"google"`. |

**Response** `200`: includes `ok`, `stdout`, `stderr`, `summary`, etc. See `TestProxyResponseDto` in OpenAPI.

This does **not** replace attaching Puppeteer; it helps isolate proxy vs Chrome issues.

---

## Puppeteer example (Node.js)

Requires **`puppeteer`** or **`puppeteer-core`** (core if you do not need bundled Chromium — here you only connect to remote Chrome).

```bash
npm install puppeteer-core
```

```javascript
import puppeteer from 'puppeteer-core';

const API_BASE = process.env.API_BROWSER_MAESTRO_URL ?? 'http://localhost:3000';

async function openBrowserAndConnect({ profileId, proxy }) {
  const res = await fetch(`${API_BASE}/sun-browser/browsers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(
      proxy != null && proxy !== ''
        ? { profileId, proxy }
        : { profileId },
    ),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`open browser failed: ${res.status} ${text}`);
  }

  /** @type {{ profileId: string, debugUrl: string }} */
  const body = await res.json();

  // debugUrl must be reachable from this Node process (see "Important" above).
  const browser = await puppeteer.connect({ browserURL: body.debugUrl });

  return { browser, profileId: body.profileId, debugUrl: body.debugUrl };
}

async function main() {
  const { browser, debugUrl } = await openBrowserAndConnect({
    profileId: 'automation-worker-1',
    // proxy: 'http://user:pass@proxy.example.com:8080',
  });

  try {
    const pages = await browser.pages();
    const page = pages[0] ?? (await browser.newPage());
    await page.goto('https://example.com', { waitUntil: 'domcontentloaded' });
    // … your automation …
  } finally {
    await browser.disconnect();
    // disconnect() does not stop Chrome on the server; the API keeps the instance for reuse.
  }
}

main().catch(console.error);
```

### Notes for Puppeteer

- Use **`puppeteer.connect`** with **`browserURL`**, not **`executablePath`** — Chrome is already running.
- **`browser.disconnect()`** detaches your client; the server-side Chrome process typically **remains** for the same `profileId` until the process exits or the proxy changes.
- If you need a **new page** in an existing session, call **`browser.newPage()`** after connecting.
- Authenticated HTTP proxies: the API may use a **local proxy-chain bridge** so Chrome’s `--proxy-server` stays compatible; your client still only passes the **upstream** proxy string in JSON.

---

## Environment variables (server side)

Relevant to operators hosting the API:

| Variable | Purpose |
|----------|---------|
| `CHROME_PATH` | Chrome/Chromium binary. |
| `SUN_BROWSER_PROFILES_DIR` | Profile root (default `./data/profiles`). |
| `SUN_BROWSER_FIRST_PORT` | First debug port (default `9222`). |
| `SUN_BROWSER_CHROME_EXTRA_ARGS` | Extra Chrome flags when a proxy is set. |
| `SUN_BROWSER_SKIP_LOCAL_PROXY_BRIDGE` | Set to `1` / `true` to skip the local bridge (usually not recommended). |

---

## Quick checklist

1. API is reachable and returns **`200`** from **`POST /sun-browser/browsers`**.
2. **`debugUrl`’s host and port** are reachable from the process that calls **`puppeteer.connect`**.
3. **`profileId`** is stable for a long-lived session; change **`proxy`** only when you intend to recycle Chrome for that profile.
4. Lock down the API and debug ports in production.
