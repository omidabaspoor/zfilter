import { testCandidate, mapLimit } from './core-probe.mjs';

const WORKER_URL = process.env.WORKER_URL?.replace(/\/$/, '');
const TOKEN = process.env.WORKER_TEST_KEY;
const BATCH_SIZE = 40;
const MAX_BATCHES = 40; // hard stop: never process more than 1,600 active rows in one dispatch

if (!WORKER_URL || !TOKEN) {
  console.error('Missing runner secrets.');
  process.exit(2);
}

const headers = { Authorization: `Bearer ${TOKEN}` };
let checked = 0;
let removed = 0;
let batches = 0;

for (; batches < MAX_BATCHES; batches++) {
  const next = await fetch(`${WORKER_URL}/quality/next?limit=${BATCH_SIZE}&status=active`, {
    headers,
    signal: AbortSignal.timeout(20000),
  });
  if (!next.ok) throw new Error(`active_candidates_${next.status}`);
  const { rows } = await next.json();
  if (!rows?.length) break;
  // Fail closed if an old Worker ignores status=active; never consume candidate rows here.
  if (rows.some(row => row.status !== 'active')) throw new Error('active_endpoint_not_deployed');

  const results = await mapLimit(rows, 4, testCandidate);
  const report = await fetch(`${WORKER_URL}/quality/report`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ results }),
    signal: AbortSignal.timeout(20000),
  });
  if (!report.ok) throw new Error(`active_report_${report.status}`);
  const result = await report.json();
  checked += result.activeRechecked || result.updated || 0;
  removed += result.deactivated || 0;
}

if (batches >= MAX_BATCHES) throw new Error('active_recheck_batch_limit_reached');
console.log(JSON.stringify({ active_rechecked: checked, removed_from_active: removed, batches }));
