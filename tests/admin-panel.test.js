import test from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN_PAGE } from '../tgcloud/lib/admin_page.js';
import {
  normalizeAdminConfigQuery,
  listQualityConfigs,
  setQualityConfigStatus,
  deleteQualityConfig,
} from '../tgcloud/lib/quality_db.js';

test('admin page exposes live dashboard and configs explorer', () => {
  for (const marker of ['cfgList', 'donutSvg', 'donutLegend', 'autoSel', 'feedRows', 'protoRows', 'latBuckets', 'srcTopRows', 'mReady', '/admin/api/configs', '/admin/api/status', '/admin/api/workflows', '/admin/api/login', '/admin/api/logout', 'config_status', 'config_delete', 'active-recheck.yml', 'panel-dashboard', 'panel-configs', 'panel-ops', 'panel-workflows', 'panel-security', 'data-tab="workflows"', 'wfStrip', 'dashAlerts', 'auditRows', 'GITHUB_READ_TOKEN']) {
    assert.ok(ADMIN_PAGE.includes(marker), 'missing marker: ' + marker);
  }
  // The page is embedded in a String.raw template literal upstream; a stray
  // backtick would have broken the module import already, assert anyway.
  assert.equal(ADMIN_PAGE.includes('`'), false);
  assert.ok(Buffer.byteLength(ADMIN_PAGE) > 20000, 'page should be the rich dashboard, not the old stub');
  // The panel key must never be persisted in browser storage by the page;
  // login uses an HttpOnly cookie session instead.
  assert.equal(ADMIN_PAGE.includes("setItem('zf_admin_key'"), false);
  assert.ok(ADMIN_PAGE.includes('HttpOnly'), 'security notes should mention the HttpOnly session');
});

test('normalizeAdminConfigQuery sanitizes filters', () => {
  assert.deepEqual(
    normalizeAdminConfigQuery({ status: 'active', protocol: 'VLESS', q: '  ir ', sort: 'latency', limit: '999', offset: '-5' }),
    { status: 'active', protocol: 'vless', q: 'ir', sort: 'latency', limit: 50, offset: 0 },
  );
  assert.deepEqual(normalizeAdminConfigQuery({}), { status: 'all', protocol: 'all', q: '', sort: 'recent', limit: 20, offset: 0 });
  const evil = normalizeAdminConfigQuery({ status: 'DROP', sort: '1;DROP', protocol: 'x y', q: 'a'.repeat(200) });
  assert.equal(evil.status, 'all');
  assert.equal(evil.sort, 'recent');
  assert.equal(evil.protocol, 'all');
  assert.equal(evil.q.length, 80);
});

function fakeDb(calls) {
  return {
    prepare(sql) {
      return {
        bind(...args) {
          if (calls) calls.push({ sql, args });
          return {
            async all() { return { results: sql.includes('COUNT(*)') ? [{ c: 2 }] : [{ hash: 'x'.repeat(32) }] }; },
            async run() { return { meta: { changes: 1 } }; },
          };
        },
      };
    },
  };
}

test('listQualityConfigs binds filters, search pattern and pagination', async () => {
  const calls = [];
  const r = await listQualityConfigs(fakeDb(calls), { status: 'active', protocol: 'vless', q: 'ir', sort: 'latency', limit: '10', offset: '20' });
  assert.equal(r.total, 2);
  assert.equal(r.rows.length, 1);
  assert.match(calls[0].sql, /status = \?/);
  assert.deepEqual(calls[0].args, ['active', 'vless', '%ir%', '%ir%', '%ir%', '%ir%']);
  assert.match(calls[1].sql, /ORDER BY COALESCE\(last_latency_ms/);
  assert.deepEqual(calls[1].args.slice(-2), [10, 20]);
});

test('listQualityConfigs escapes LIKE wildcards in search', async () => {
  const calls = [];
  await listQualityConfigs(fakeDb(calls), { q: 'a%b_c' });
  assert.equal(calls[0].args[0], '%a\\%b\\_c%');
});

test('admin config mutations validate hash and target status', async () => {
  const db = fakeDb();
  assert.equal(await setQualityConfigStatus(db, 'a'.repeat(32), 'dead', 1000), true);
  assert.equal(await setQualityConfigStatus(db, 'b'.repeat(32), 'candidate', 1000), true);
  assert.equal(await deleteQualityConfig(db, 'c'.repeat(32)), true);
  await assert.rejects(() => setQualityConfigStatus(db, 'nope', 'dead'), /معتبر نیست/);
  await assert.rejects(() => setQualityConfigStatus(db, 'a'.repeat(32), 'active'), /معتبر نیست/);
  await assert.rejects(() => deleteQualityConfig(db, ''), /معتبر نیست/);
});
