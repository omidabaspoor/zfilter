import { fetch } from 'sdk';
import { SOURCES, extractConfigs, keyOf, countryFrom, secFrom } from './parse.js';
import { validateShareLink } from './quality.js';
import { poolIndex, poolSetIndex, poolCache, poolSetCache, readyGet, sha } from './store.js';
import { insertQualityCandidates, knownQualityHashes } from './quality_db.js';

const SOURCE_TIMEOUT_MS = 8000;
const SOURCE_MAX_BYTES = 2 * 1024 * 1024;
const MAX_CONFIGS_PER_SOURCE = 300;
// Fetch public feeds in parallel so harvest latency is bounded by the slowest
// source batch, not several sequential groups of three.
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

async function readTextLimited(response) {
  const size = Number(response.headers.get('content-length') || 0);
  if (size > SOURCE_MAX_BYTES) throw new Error('source_too_large');
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > SOURCE_MAX_BYTES) {
        await reader.cancel().catch(() => {});
        throw new Error('source_too_large');
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const all = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(all);
}

// شارژ مخزن از همه منابع (همزمان)
export async function runHarvest(env = {}) {
  const settled = await mapLimit(SOURCES, SOURCE_CONCURRENCY, async (s) => {
    try {
      const res = await fetch(s.type === 'txt' ? s.url : `https://t.me/s/${s.name}`, {
        signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS),
        headers: { 'accept': 'text/html,text/plain;q=0.9,*/*;q=0.1' },
      });
      if (!res.ok) return { src: s.name, urls: [], err: `http_${res.status}` };
      const text = await readTextLimited(res);
      const allExtracted = [...new Set(extractConfigs(text))];
      // Public mirrors can contain many thousands of old rows. Keep a fresh,
      // bounded sample per source so one giant list cannot starve Telegram feeds.
      const sample = allExtracted.slice(0, MAX_CONFIGS_PER_SOURCE);
      const accepted = [];
      const rejected = {};
      for (const url of sample) {
        const q = validateShareLink(url);
        if (q.ok) accepted.push({ url, protocol: q.protocol });
        else rejected[q.reason] = (rejected[q.reason] || 0) + 1;
      }
      return { src: s.name, urls: accepted, extracted: allExtracted.length, sampled: sample.length, rejected };
    } catch (e) {
      return { src: s.name, urls: [], err: String(e) };
    }
  });

  const seen = new Set(await poolIndex());
  const candidates = [];
  const results = [];
  const rejected = {};
  for (const r of settled) {
    results.push(`${r.src}:${r.urls?.length || 0}/${r.extracted || 0}`);
    for (const [reason, count] of Object.entries(r.rejected || {})) rejected[reason] = (rejected[reason] || 0) + count;
    for (const item of r.urls || []) candidates.push({ ...item, src: r.src });
  }
  // Hash in bounded chunks: avoid thousands of serial awaits and cap memory churn.
  const hashed = [];
  for (let offset = 0; offset < candidates.length; offset += 500) {
    const chunk = candidates.slice(offset, offset + 500);
    const hashes = await Promise.all(chunk.map(x => sha(keyOf(x.url))));
    for (let i = 0; i < chunk.length; i++) hashed.push({ ...chunk[i], h: hashes[i] });
  }
  const knownInDb = env?.QUALITY_DB ? await knownQualityHashes(env.QUALITY_DB, hashed.map(r => r.h)) : new Set();
  const newRows = [];
  for (const { url, src, protocol, h } of hashed) {
    if (seen.has(h) || knownInDb.has(h)) continue;
    seen.add(h);
    const c = countryFrom(url);
    newRows.push({ h, url, src, protocol, country: (c.flag + ' ' + c.name).trim(), sec: secFrom(url), t: Date.now() });
  }

  // سقف نوشتن در هر اجرا (سهمیه روزانه KV) — بقیه در اجراهای بعدی میان
  const toWrite = newRows.slice(0, 200);
  if (toWrite.length) {
    // فقط ایندکس + کش — دیگه cfg: جدا نمی‌نویسیم (سهمیه روزانه KV)
    const idx = await poolIndex();
    const idxSet = new Set(idx);
    for (const r of toWrite) if (!idxSet.has(r.h)) idx.push(r.h);
    await poolSetIndex(idx);
    const cache = await poolCache();
    const merged = [...toWrite, ...cache];
    merged.sort((a, b) => (b.t || 0) - (a.t || 0));
    await poolSetCache(merged);
  }

  // Seed the durable quality table from the current shortlist once it is bound;
  // future harvested rows are appended there even when they leave the small KV cache.
  let qualityInserted = 0;
  if (env?.QUALITY_DB) {
    const bootstrap = [...((await poolCache()) || []), ...((await readyGet()) || []), ...toWrite];
    const unique = new Map();
    for (const row of bootstrap) if (row?.url && row?.h) unique.set(row.h, row);
    qualityInserted = await insertQualityCandidates(env.QUALITY_DB, [...unique.values()]);
  }
  const total = (await poolIndex()).length;
  return { total, fresh: toWrite.length, left: newRows.length - toWrite.length, extracted: candidates.length + Object.values(rejected).reduce((a, b) => a + b, 0), qualityInserted, rejected, results };
}
