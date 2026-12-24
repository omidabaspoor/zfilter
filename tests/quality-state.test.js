import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateQualityState, knownQualityHashes, recordQualityResults, qualityReadyRows, claimQualityBatch } from '../tgcloud/lib/quality_db.js';

const base = {
  last_checked_at: 0, last_success_at: 0,
  singbox_state: 'unknown', xray_state: 'unknown',
  singbox_passes: 0, xray_passes: 0, consecutive_failures: 0,
};

test('requires two separated successful checks from every supported engine', () => {
  const first = evaluateQualityState(base, { singbox: 'pass', xray: 'pass', latency_ms: 75 }, 100_000);
  assert.equal(first.status, 'candidate');
  assert.equal(first.trusted, false);
  const second = evaluateQualityState({ ...base, last_checked_at: 100_000, last_success_at: first.lastSuccess, singbox_state: first.sb, xray_state: first.xr, singbox_passes: first.sbPasses, xray_passes: first.xrPasses }, { singbox: 'pass', xray: 'pass', latency_ms: 65 }, 100_100);
  assert.equal(second.status, 'active');
  assert.equal(second.trusted, true);
  assert.equal(second.latency, 65);
});

test('permits one engine only when the other explicitly reports unsupported', () => {
  const first = evaluateQualityState(base, { singbox: 'pass', xray: 'unsupported', latency_ms: 120 }, 100_000);
  assert.equal(first.status, 'candidate');
  const state = evaluateQualityState({ ...base, last_checked_at: 100_000, last_success_at: first.lastSuccess, singbox_state: first.sb, singbox_passes: first.sbPasses, xray_state: first.xr }, { singbox: 'pass', xray: 'unsupported', latency_ms: 110 }, 100_100);
  assert.equal(state.status, 'active');
  assert.equal(state.trusted, true);
  assert.equal(evaluateQualityState(base, { singbox: 'unsupported', xray: 'unsupported' }, 100_000).status, 'unsupported');
});

test('repeated failure in any supported engine marks candidate dead, but not on transient error', () => {
  let old = { ...base };
  let state;
  for (let i = 0; i < 3; i++) {
    const now = 100_000 + i * 100;
    state = evaluateQualityState(old, { singbox: 'pass', xray: 'fail', latency_ms: 44 }, now);
    old = { ...old, last_checked_at: now, last_success_at: state.lastSuccess, singbox_state: state.sb, xray_state: state.xr, singbox_passes: state.sbPasses, xray_passes: state.xrPasses, consecutive_failures: state.consecutiveFailures };
  }
  assert.equal(state.status, 'dead');
  const recovered = evaluateQualityState(old, { singbox: 'pass', xray: 'pass', latency_ms: 90 }, 100_400);
  assert.equal(recovered.status, 'candidate');
  assert.equal(recovered.consecutiveFailures, 0);
});

test('deduplicates D1 hash lookups and chunks them below SQLite bind limits', async () => {
  const batchSizes = [];
  const db = {
    prepare(sql) {
      return { bind(...values) { batchSizes.push(values.length); return { async all() { return { results: values.slice(0, 1).map(hash => ({ hash })) }; } }; } };
    },
  };
  const hashes = Array.from({ length: 205 }, (_, i) => `h${i}`);
  hashes.push('h0');
  const known = await knownQualityHashes(db, hashes);
  assert.deepEqual(batchSizes, [100, 100, 5]);
  assert.equal(known.size, 3);
  assert.equal(known.has('h0'), true);
});

test('loads reports with one D1 read, deduplicates hashes and batches writes', async () => {
  const hash = 'a'.repeat(32);
  const old = { hash, status:'candidate', last_success_at:0, last_checked_at:0, singbox_state:'unknown', xray_state:'unsupported', singbox_passes:0, xray_passes:0, consecutive_failures:0 };
  let selectCalls = 0, writeCount = 0;
  const db = {
    prepare(sql) {
      return { bind(...values) {
        if (sql.includes('SELECT hash,status')) return { async all() { selectCalls++; return { results: [old] }; } };
        return { sql, values };
      } };
    },
    async batch(items) { writeCount += items.length; return items.map(() => ({ meta: { changes: 1 } })); },
  };
  const report = { hash, singbox:'pass', xray:'unsupported', latency_ms:50 };
  const out = await recordQualityResults(db, [report, report], 100_000);
  assert.deepEqual(out, { received:1, updated:1, activated:0, activeRechecked:0, deactivated:0 });
  assert.equal(selectCalls, 1);
  assert.equal(writeCount, 1);
});

test('the regular candidate queue excludes active rows after separation', async () => {
  const captured = [];
  const db = { prepare(sql) { return { bind(...values) { captured.push({ sql, values }); return { async all() { return { results: [] }; } }; } }; } };
  assert.deepEqual(await claimQualityBatch(db, { now:1_800_000_000, limit:40 }), []);
  assert.match(captured[0].sql, /WHERE status IN \(\?,\?\)/);
  assert.deepEqual(captured[0].values, ['candidate', 'dead', 1_800_000_000, 1_800_000_000, 120]);
});

test('claims only the requested status group for dedicated active rechecks', async () => {
  const now = 1_800_000_000;
  const row = { hash:'c'.repeat(32), url:'vless://x', status:'active', last_checked_at:now - 21_600 };
  const captured = [];
  const db = {
    prepare(sql) {
      return { bind(...values) {
        captured.push({ sql, values });
        return { async all() { return { results: [row] }; } };
      } };
    },
    async batch() { return []; },
  };
  const rows = await claimQualityBatch(db, { now, limit:40, statuses:['active'] });
  assert.equal(rows.length, 1);
  assert.match(captured[0].sql, /WHERE status IN \(\?\)/);
  assert.deepEqual(captured[0].values, ['active', now, now, 120]);
});

test('counts active rechecks and reports a failed active row as deactivated', async () => {
  const hash = 'b'.repeat(32);
  const now = 1_800_000_000;
  const old = { hash, status:'active', last_success_at:now - 21_600, last_checked_at:now - 21_600,
    singbox_state:'pass', xray_state:'pass', singbox_passes:2, xray_passes:2, consecutive_failures:0 };
  const db = {
    prepare(sql) {
      return { bind() {
        if (sql.includes('SELECT hash,status')) return { async all() { return { results: [old] }; } };
        return { sql };
      } };
    },
    async batch(items) { return items.map(() => ({ meta: { changes: 1 } })); },
  };
  const out = await recordQualityResults(db, [{ hash, singbox:'pass', xray:'fail', latency_ms:60 }], now);
  assert.deepEqual(out, { received:1, updated:1, activated:0, activeRechecked:1, deactivated:1 });
});

test('clamps untrusted latency and strips unsafe diagnostic text', () => {
  const result = evaluateQualityState(base, { singbox: 'error', xray: 'unsupported', latency_ms: 1e9, reason: '<script>alert(1)</script>' }, 100_000);
  assert.equal(result.latency, 120_000);
  assert.equal(result.reason.includes('<'), false);
});

test('summarizes D1 quality states for the admin dashboard', async () => {
  const { qualitySummary } = await import('../tgcloud/lib/quality_db.js');
  const db = { prepare() { return { async all() { return { results: [
    { status: 'candidate', count: 17, checks: 40 },
    { status: 'active', count: 3, checks: 12 },
    { status: 'dead', count: 2, checks: 9 },
  ] }; } }; } };
  assert.deepEqual(await qualitySummary(db), {
    total: 22, checks: 61, candidate: 17, active: 3, dead: 2, unsupported: 0,
  });
});

test('makes a newly active row available to the bot immediately', async () => {
  const now = 1_800_000_000;
  let sql = '';
  const rows = [{ h: 'a'.repeat(32), url: 'vless://example', testedAt: now * 1000 }];
  const db = {
    prepare(query) {
      sql = query;
      return { bind(...values) { assert.deepEqual(values, [now - 8 * 60 * 60, now, 300]); return { async all() { return { results: rows }; } }; } };
    },
  };
  assert.deepEqual(await qualityReadyRows(db, now), rows);
  assert.equal(sql.includes('last_checked_at'), false);
});
