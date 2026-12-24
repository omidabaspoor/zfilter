// Admin session (signed HttpOnly cookie) and login throttling helpers.
// No sdk imports: the KV-like store is passed in ({ get, set, delete }),
// which matches the shim `kv` used by the Worker entrypoint.

const enc = new TextEncoder();

function b64urlEncode(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function timingEqStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
  return new Uint8Array(sig);
}

export async function createAdminSession(secret, { now = Date.now(), ttlMs = 12 * 60 * 60 * 1000 } = {}) {
  const exp = String(Math.floor(now + ttlMs));
  const sig = b64urlEncode(await hmac(secret, 'v1.' + exp));
  return 'v1.' + exp + '.' + sig;
}

export async function verifyAdminSession(secret, token, { now = Date.now() } = {}) {
  if (!secret || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < now) return false;
  const expected = b64urlEncode(await hmac(secret, 'v1.' + parts[1]));
  return timingEqStr(expected, parts[2]);
}

function decodeSafe(v) {
  try { return decodeURIComponent(v); } catch { return v; }
}

export function parseCookies(header) {
  const out = {};
  if (typeof header !== 'string') return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 1) continue;
    const k = part.slice(0, i).trim();
    if (k) out[k] = decodeSafe(part.slice(i + 1).trim());
  }
  return out;
}

export function adminSessionCookie(token, maxAgeSec = 12 * 60 * 60) {
  return 'zf_admin_session=' + encodeURIComponent(token) + '; Path=/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=' + Math.max(0, Math.floor(maxAgeSec));
}

export function clearAdminSessionCookie() {
  return 'zf_admin_session=; Path=/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0';
}

// --- Login throttling: block an IP after repeated failures ---

export const LOGIN_MAX_FAILURES = 10;
export const LOGIN_WINDOW_SEC = 15 * 60;
export const LOGIN_BLOCK_SEC = 15 * 60;

async function hashIp(ip) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(String(ip || 'unknown')));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

async function throttleKey(ip) {
  return 'zf:admin:login:' + (await hashIp(ip));
}

export async function loginThrottleStatus(kvLike, ip, { nowSec = Math.floor(Date.now() / 1000) } = {}) {
  if (!kvLike) return { blocked: false };
  const rec = await kvLike.get(await throttleKey(ip));
  if (rec && rec.blockedUntil && rec.blockedUntil > nowSec) {
    return { blocked: true, retryAfterSec: rec.blockedUntil - nowSec };
  }
  return { blocked: false };
}

export async function loginThrottleRecordFailure(kvLike, ip, { nowSec = Math.floor(Date.now() / 1000) } = {}) {
  if (!kvLike) return { blocked: false, attempts: 0 };
  const key = await throttleKey(ip);
  const rec = (await kvLike.get(key)) || { fails: [] };
  const fails = (Array.isArray(rec.fails) ? rec.fails : []).filter(t => nowSec - t < LOGIN_WINDOW_SEC);
  fails.push(nowSec);
  const blocked = fails.length >= LOGIN_MAX_FAILURES;
  const data = { fails, blockedUntil: blocked ? nowSec + LOGIN_BLOCK_SEC : 0 };
  await kvLike.set(key, data, { ttl: LOGIN_BLOCK_SEC + 120 });
  return { blocked, retryAfterSec: blocked ? LOGIN_BLOCK_SEC : 0, attempts: fails.length };
}

export async function loginThrottleRecordSuccess(kvLike, ip) {
  if (!kvLike) return;
  try { await kvLike.delete(await throttleKey(ip)); } catch { /* best effort */ }
}
