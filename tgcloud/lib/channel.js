import { api, getOrigin } from 'sdk';
import { poolCache, readyGet, postedGet, postedAdd, countersGet, countersPut } from './store.js';
import { rename, formatPost, keyboard, POST_SIZE, CHAT_ID } from './parse.js';

// پست کانال: ۶ تا کانفیگ تازه با همون قالب تأییدشده
export async function postToChannel() {
  const cache = (await readyGet()) || (await poolCache());
  if (!cache.length) return { ok: false, why: 'pool empty' };

  const posted = new Set(await postedGet());
  const fresh = [...cache]
    .sort((a, b) => (b.t || 0) - (a.t || 0))
    .filter(r => !posted.has(r.h))
    .slice(0, POST_SIZE);
  if (!fresh.length) return { ok: false, why: 'nothing new' };

  const c = await countersGet();
  // Rename once so the post text and the per-config import buttons use the
  // exact same links the user copies/imports.
  const configs = fresh.map((r, i) => rename(r.url, i, fresh.length));
  const text = formatPost(configs, (c.posts || 0) % 4);

  await api.sendMessage({
    chat_id: CHAT_ID,
    text,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: keyboard(configs, getOrigin()) },
  });

  await postedAdd(fresh.map(r => r.h));
  c.posts = (c.posts || 0) + 1;
  await countersPut(c);
  return { ok: true, n: fresh.length };
}
