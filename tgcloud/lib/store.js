// لایه‌ی داده روی Cloudflare KV — پیشوند zf: تا با بقیه اپ‌ها قاطی نشه
import { kv } from 'sdk';

const P = 'zf:';

async function gj(k) { return kv.get(P + k); }
async function sj(k, v) { return kv.set(P + k, v); }

export async function poolIndex() { return (await gj('pool:index')) || []; }
// KV entries are a bounded legacy dedupe index, not the durable quality database.
// Capping the serialized value avoids eventual KV size/write failures; D1's primary
// key remains the authoritative deduplicator after quality mode is enabled.
export async function poolSetIndex(a) { await sj('pool:index', [...new Set(a)].slice(-5000)); }
export async function poolCache() { return (await gj('pool:cache')) || []; }
export async function poolSetCache(a) { await sj('pool:cache', a.slice(0, 300)); }
export async function cfgPut(hashes, rows) {
  await Promise.all(hashes.map((h, i) => sj('cfg:' + h, rows[i])));
}

export async function userGet(uid) { return (await gj('user:' + uid)) || { keys: [], op: '' }; }
export async function userPut(uid, u) {
  if (u.keys.length > 400) u.keys = u.keys.slice(0, 400);
  await sj('user:' + uid, u);
}

export async function statGet(op) { return (await gj('stat:' + op)) || {}; }
export async function statPut(op, s) { await sj('stat:' + op, s); }

export async function postedGet() { return (await gj('posted')) || []; }
export async function postedAdd(hashes) {
  const cur = await postedGet();
  const set = new Set(hashes);
  await sj('posted', [...hashes, ...cur.filter(h => !set.has(h))].slice(0, 1500));
}

export async function countersGet() {
  return (await gj('counters')) || { posts: 0, ok: 0, fail: 0, reqDay: '', reqs: 0 };
}
export async function countersPut(c) { await sj('counters', c); }

export async function adminsGet() { return (await gj('admins')) || {}; }
export async function adminsPut(a) { await sj('admins', a); }

export async function bumpReq() {
  const day = new Date(Date.now() + 3.5 * 3600 * 1000).toISOString().slice(0, 10);
  const c = await countersGet();
  if (c.reqDay !== day) { c.reqDay = day; c.reqs = 0; }
  c.reqs = (c.reqs || 0) + 1;
  await countersPut(c);
}

// کانفیگ‌های تست‌شده و فعال — ربات فقط از این‌ها میفرسته
export async function readyGet() { return (await gj('ready')) || null; }
export async function readySet(rows) { await sj('ready', rows.slice(0, 300)); }

export async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
