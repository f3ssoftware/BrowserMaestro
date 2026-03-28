/**
 * Chrome's --proxy-server expects URIs with a supported scheme (http, https, socks4, socks5, ...).
 * Bare `host:port` is often rejected with net::ERR_NO_SUPPORTED_PROXIES — default to HTTP proxy.
 *
 * Many proxy vendors use non-URL form `http://HOST:PORT:USERNAME:PASSWORD` (extra colons after the port).
 * That is invalid for curl/Chrome; we rewrite to `http://USERNAME:PASSWORD@HOST:PORT`.
 *
 * @see https://www.chromium.org/developers/design-documents/network-settings/
 */

/** Chrome-supported proxy URI schemes (avoid treating `hhttp` as valid). */
const KNOWN_PROXY_SCHEME = /^(https?|socks5h?|socks4|direct):\/\//i;

/** Standard URL after optional vendor-style rewrite (for logging / diagnostics). */
export function normalizeChromeProxyServer(value: string): string {
  return value
    .split(',')
    .map((part) => normalizeSingleProxyPart(part.trim()))
    .filter(Boolean)
    .join(',');
}

/**
 * Fixes accidental leading `h` before `http://` / `https://` (e.g. `hhttp://host` → `http://host`).
 * Without this, `hhttp` is misread as the scheme and Chrome returns ERR_NO_SUPPORTED_PROXIES.
 * Handles stacked typos (`hhhttp://` …) by stripping every redundant `h` before the real scheme.
 */
export function fixDuplicateHBeforeHttpScheme(value: string): string {
  let s = value.trim();
  for (let i = 0; i < 16; i++) {
    const next = s
      .replace(/^h+(?=https:\/\/)/i, '')
      .replace(/^h+(?=http:\/\/)/i, '');
    if (next === s) {
      break;
    }
    s = next;
  }
  return s;
}

function normalizeSingleProxyPart(part: string): string {
  if (!part) {
    return '';
  }
  let p = part.trim();
  for (let i = 0; i < 6; i++) {
    p = fixDuplicateHBeforeHttpScheme(p);
    const vendorFixed = convertVendorHostPortUserPassFormat(p);
    p = vendorFixed ?? p;
    if (KNOWN_PROXY_SCHEME.test(p)) {
      return p;
    }
  }
  if (!p.includes('://')) {
    return `http://${p}`;
  }
  return p;
}

/**
 * Detects `scheme://HOST:PORT:USER:PASS` (no `@` yet) and returns a proper proxy URL.
 * Password may contain colons; everything after the third colon joins into the password.
 * Skips IPv6 hosts and strings that already contain `@` (standard userinfo).
 */
export function convertVendorHostPortUserPassFormat(input: string): string | null {
  const trimmed = input.trim();
  let scheme: 'http' | 'https' = 'http';
  let body: string;

  if (/^https:\/\//i.test(trimmed)) {
    scheme = 'https';
    body = trimmed.slice('https://'.length);
  } else if (/^http:\/\//i.test(trimmed)) {
    body = trimmed.slice('http://'.length);
  } else {
    body = trimmed;
  }

  if (body.includes('@')) {
    return null;
  }
  if (body.startsWith('[')) {
    return null;
  }

  const parts = body.split(':');
  if (parts.length < 4) {
    return null;
  }

  const host = parts[0];
  const port = parts[1];
  const username = parts[2];
  const password = parts.slice(3).join(':');

  if (!host || !/^\d{1,5}$/.test(port) || !username) {
    return null;
  }
  const pnum = parseInt(port, 10);
  if (pnum < 1 || pnum > 65535) {
    return null;
  }

  return `${scheme}://${encodeProxyUserinfoPart(username)}:${encodeProxyUserinfoPart(password)}@${host}:${port}`;
}

/** Prefer minimal encoding (some Chrome builds are picky with % escapes in proxy userinfo). */
export function encodeProxyUserinfoPart(value: string): string {
  if (value === '') {
    return value;
  }
  if (/^[a-zA-Z0-9._~-]+$/.test(value)) {
    return value;
  }
  return encodeURIComponent(value);
}
