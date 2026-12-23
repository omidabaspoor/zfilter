import { fetch } from 'sdk';
import { extractConfigs, keyOf } from './parse.js';
import { postedAdd, sha } from './store.js';

// یک بار اجرا کن: کانفیگ‌های فعلی کانال رو ثبت میکنه تا دوباره پست نشن
export async function runSeed() {
  const res = await fetch('https://t.me/s/Zfilterng');
  if (!res.ok) return { ok: false, why: res.status };
  const html = await res.text();
  const hashes = [];
  const seen = new Set();
  for (const u of extractConfigs(html)) {
    const h = await sha(keyOf(u));
    if (seen.has(h)) continue;
    seen.add(h);
    hashes.push(h);
  }
  if (!hashes.length) return { ok: true, seeded: 0 };
  await postedAdd(hashes);
  return { ok: true, seeded: hashes.length };
}
