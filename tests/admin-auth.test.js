import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAdminSession,
  verifyAdminSession,
  parseCookies,
  adminSessionCookie,
  clearAdminSessionCookie,
  loginThrottleStatus,
  loginThrottleRecordFailure,
  loginThrottleRecordSuccess,
  LOGIN_MAX_FAILURES,
} from '../tgcloud/lib/admin_auth.js';

test('admin session token round-trips and rejects tampering/expiry', async () => {
  const secret = 'test-admin-key-value';
  const now = 1_700_000_000_000;
  const token = await createAdminSession(secret, { now, ttlMs: 60_000 });
  assert.match(token, /^v1\.\d+\./);
  assert.equal(await verifyAdminSession(secret, token, { now: now + 1000 }), true);
  assert.equal(await verifyAdminSession(secret, token, { now: now + 61_000 }), false, 'expired token must fail');
  assert.equal(await verifyAdminSession('other-secret', token, { now: now + 1000 }), false);
  const tampered = token.slice(0, -2) + (token.endsWith('aa') ? 'bb' : 'aa');
  assert.equal(await verifyAdminSession(secret, tampered, { now: now + 1000 }), false);
  assert.equal(await verifyAdminSession(secret, 'garbage', { now }), false);
  assert.equal(await verifyAdminSession(secret, '', { now }), false);
  assert.equal(await verifyAdminSession('', token, { now }), false);
});

test('cookie helpers are HttpOnly, Secure, SameSite Strict and scoped to /admin', () => {
  const c = adminSessionCookie('v1.x.y');
  assert.match(c, /^zf_admin_session=v1\.x\.y; Path=\/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=\d+$/);
  assert.match(clearAdminSessionCookie(), /Max-Age=0$/);
  assert.deepEqual(parseCookies('a=1; zf_admin_session=v1.2.abc; b = two'), { a: '1', zf_admin_session: 'v1.2.abc', b: 'two' });
  assert.deepEqual(parseCookies(null), {});
  assert.deepEqual(parseCookies('noequals'), {});
});

function fakeKv() {
  const m = new Map();
  return {
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async set(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
    _map: m,
  };
}

test('login throttle blocks after repeated failures and clears on success', async () => {
  const kv = fakeKv();
  const ip = '203.0.113.7';
  const t0 = 1_700_000_000;
  assert.equal((await loginThrottleStatus(kv, ip, { nowSec: t0 })).blocked, false);
  let last;
  for (let i = 0; i < LOGIN_MAX_FAILURES; i++) {
    last = await loginThrottleRecordFailure(kv, ip, { nowSec: t0 + i });
  }
  assert.equal(last.blocked, true);
  assert.equal(last.attempts, LOGIN_MAX_FAILURES);
  const st = await loginThrottleStatus(kv, ip, { nowSec: t0 + LOGIN_MAX_FAILURES });
  assert.equal(st.blocked, true);
  assert.ok(st.retryAfterSec > 0);
  // A different IP is unaffected; the raw IP never appears as a stored key.
  assert.equal((await loginThrottleStatus(kv, '198.51.100.9', { nowSec: t0 })).blocked, false);
  for (const k of kv._map.keys()) assert.ok(!k.includes(ip), 'ip must be hashed in throttle key');
  await loginThrottleRecordSuccess(kv, ip);
  assert.equal((await loginThrottleStatus(kv, ip, { nowSec: t0 + LOGIN_MAX_FAILURES })).blocked, false);
});

test('login throttle prunes failures outside the window', async () => {
  const kv = fakeKv();
  const ip = '203.0.113.8';
  const t0 = 1_700_000_000;
  for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) await loginThrottleRecordFailure(kv, ip, { nowSec: t0 + i });
  const later = t0 + 20 * 60; // beyond the 15-minute window
  const r = await loginThrottleRecordFailure(kv, ip, { nowSec: later });
  assert.equal(r.attempts, 1);
  assert.equal(r.blocked, false);
});
