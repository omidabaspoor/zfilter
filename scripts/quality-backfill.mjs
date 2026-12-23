import { SOURCES, extractConfigs } from '../tgcloud/lib/parse.js';
import { validateShareLink } from '../tgcloud/lib/quality.js';

const WORKER_URL = process.env.WORKER_URL?.replace(/\/$/, '');
const TOKEN = process.env.WORKER_TEST_KEY;
const MAX_SOURCE_BYTES = 3 * 1024 * 1024;
const MAX_CONFIGS_PER_SOURCE = 300;
const SOURCE_CONCURRENCY = 8;

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await fn(items[i]);
    }
  }));
  return out;
}

async function readLimited(response) {
  if (Number(response.headers.get('content-length') || 0) > MAX_SOURCE_BYTES) throw new Error('too_large');
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_SOURCE_BYTES) { await reader.cancel().catch(() => {}); throw new Error('too_large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const data = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) { data.set(c, offset); offset += c.length; }
  return new TextDecoder().decode(data);
}

async function collect(source) {
  const url = source.type === 'txt' ? source.url : `https://t.me/s/${source.name}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { accept: 'text/html,text/plain;q=0.9,*/*;q=0.1' } });
    if (!res.ok) return { source: source.name, urls: [], error: `http_${res.status}` };
    const text = await readLimited(res);
    // Cap each feed so a giant static mirror cannot swamp D1 or the live Telegram feeds.
    const unique = [...new Set(extractConfigs(text))].slice(0, MAX_CONFIGS_PER_SOURCE);
    const urls = [];
    for (const link of unique) if (validateShareLink(link).ok) urls.push(link);
    return { source: source.name, urls };
  } catch (e) { return { source: source.name, urls: [], error: String(e?.message || 'source_error').slice(0,40) }; }
}

if (!WORKER_URL || !TOKEN) { console.error('Missing runner secrets.'); process.exit(2); }
const collected = await mapLimit(SOURCES, SOURCE_CONCURRENCY, collect);
const unique = new Set();
for (const source of collected) for (const link of source.urls) unique.add(link);
const urls = [...unique];
let inserted = 0, submitted = 0, rejected = 0;
for (let i = 0; i < urls.length; i += 40) {
  const batch = urls.slice(i, i + 40);
  let response;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await fetch(`${WORKER_URL}/quality/ingest`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls: batch }),
        signal: AbortSignal.timeout(30000),
      });
      if (response.ok) break;
      if (response.status < 500 && response.status !== 429) throw new Error(`ingest_${response.status}`);
    } catch (e) {
      if (attempt === 2) throw new Error(`ingest_failed_${String(e.message || 'network').slice(0,40)}`);
    }
    await new Promise(r => setTimeout(r, 800 * (attempt + 1)));
  }
  if (!response?.ok) throw new Error(`ingest_failed_${response?.status || 'network'}`);
  const result = await response.json();
  submitted += result.received || 0;
  rejected += result.rejected || 0;
  inserted += result.inserted || 0;
}
console.log(JSON.stringify({ sources: collected.map(s => ({ name: s.source, count: s.urls.length, error: s.error || undefined })), unique: urls.length, submitted, rejected, inserted }));
