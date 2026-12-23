import { setKV, setBotToken, setOrigin, kv, api } from './shim/sdk.js';
import message from './tgcloud/handlers/message.js';
import callback from './tgcloud/handlers/callback_query.js';
import { runHarvest } from './tgcloud/lib/harvest.js';
import { claimQualityBatch, recordQualityResults, qualityReadyRows, insertQualityCandidates } from './tgcloud/lib/quality_db.js';
import { readySet, sha } from './tgcloud/lib/store.js';
import { postToChannel } from './tgcloud/lib/channel.js';
import { runSeed } from './tgcloud/lib/seed.js';
import { extractConfigs, formatPost, rename, keyOf, countryFrom, secFrom, CHAT_ID, CHANNEL_USERNAME } from './tgcloud/lib/parse.js';
import { validateShareLink } from './tgcloud/lib/quality.js';
import { CHANNEL_PROMO_TEXT, CHANNEL_PROMO_KEYBOARD, CHANNEL_EDUCATION_POSTS } from './tgcloud/lib/channel_content.js';

function boot(env, origin) { setKV(env.STORE); setBotToken(env.BOT_TOKEN || ''); if (origin) setOrigin(origin); }
function json(o, status = 200) { return new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }); }
async function readJsonLimited(req, maxBytes) {
  const announced = Number(req.headers.get('content-length') || 0);
  if (announced > maxBytes) return { error: 'too_large' };
  const reader = req.body?.getReader();
  if (!reader) return { error: 'invalid_json' };
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel().catch(() => {}); return { error: 'too_large' }; }
      chunks.push(value);
    }
  } catch { return { error: 'invalid_json' }; }
  finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return { value: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) }; }
  catch { return { error: 'invalid_json' }; }
}
function secretEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function qualityAuthorized(req, env) {
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  return secretEquals(token, env.QUALITY_RUNNER_KEY || '');
}

// Edit (never delete) the five newest channel posts that contain configs.
async function fixLastPosts() {
  const pages = [
    `https://t.me/s/${CHANNEL_USERNAME}`,
    `https://t.me/s/${CHANNEL_USERNAME}?before=28`,
  ];
  const posts = new Map();
  for (const url of pages) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`channel preview HTTP ${res.status}`);
    const html = await res.text();
    const parts = html.split('<div class="tgme_widget_message_wrap');
    for (const part of parts) {
      const m = part.match(/data-post="Zfilterng\/(\d+)"/);
      if (!m) continue;
      const id = Number(m[1]);
      const urls = extractConfigs(part);
      const plain = part.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
      const dateMatch = plain.match(/([۰-۹0-9]{1,2}\s+(?:فروردین|اردیبهشت|خرداد|تیر|مرداد|شهریور|مهر|آبان|آذر|دی|بهمن|اسفند)\s+[۰-۹0-9]{4})/);
      if (urls.length) posts.set(id, {urls, date:dateMatch?.[1]});
    }
  }
  const chosen = [...posts.entries()].sort((a,b)=>b[0]-a[0]).slice(0,20);
  const results = [];
  let edited = 0;
  for (const [message_id, post] of chosen) {
    if (edited >= 5) break;
    const {urls, date} = post;
    const normalized = urls.map((url, i) => rename(url, i, urls.length));
    const text = formatPost(normalized, message_id % 4, date);
    if (text.length > 4096) { results.push({message_id, ok:false, error:'over Telegram text limit'}); continue; }
    try {
      await api.editMessageText({chat_id:CHAT_ID,message_id,text,parse_mode:'HTML',link_preview_options:{is_disabled:true}});
      results.push({message_id, ok:true});
      edited++;
    } catch(e) {
      const error = String(e);
      if (error.includes('message is not modified')) { results.push({message_id,ok:true,unchanged:true}); edited++; }
      else results.push({message_id,ok:false,error});
    }
  }
  return {found:posts.size, edited, results};
}

async function handle(upd, env) {
  try {
    if (upd.message) await message(upd.message, { update: upd, env });
    else if (upd.callback_query) await callback(upd.callback_query, { update: upd, env });
  } catch (e) { console.error('handle', e); }
}

export default {
  async fetch(req, env, ctx) {
    boot(env, new URL(req.url).origin);
    const u = new URL(req.url);
    try {
      if (req.method === 'GET' && u.pathname === '/') return json({ ok: true, svc: 'zfilter-bot' });
      if (req.method === 'GET' && u.pathname === '/go') {
        const raw = u.searchParams.get('u') || '';
        const app = u.searchParams.get('app') || 'v2rayng';
        let target = '';
        try {
          const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
          const padded = b64 + '='.repeat((4 - b64.length % 4) % 4);
          target = new TextDecoder().decode(Uint8Array.from(atob(padded), c => c.charCodeAt(0)));
        } catch { /* خراب */ }
        if (!/^(vless|vmess|trojan|ss|ssr|hysteria2?|hy2|tuic|warp|anytls):/.test(target)) return new Response('bad link', { status: 400 });
        const enc = encodeURIComponent(target);
        const destinations = {
          v2rayng: 'v2rayng://install-config/?url=' + enc,
          v2box: 'v2box://install-config?url=' + enc,
          hiddify: 'hiddify://install-config?url=' + enc,
        };
        const dest = destinations[app];
        if (!dest) return new Response('unknown app', { status: 400 });
        const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
        const page = '<!doctype html><html lang="fa"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Z Filter</title></head><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0d1117;color:#e6edf3;font-family:system-ui,sans-serif;text-align:center"><div><div style="font-size:44px">⚡️</div><p style="font-size:17px">داریم وصلت می‌کنیم به برنامه…</p><p><a id="go" href="' + esc(dest) + '" style="color:#7aa2ff;font-size:15px">اگه باز نشد، بزن اینجا</a></p></div><script>var d=' + JSON.stringify(dest) + ';var a=document.getElementById("go");a.href=d;setTimeout(function(){location.replace(d)},50);</script></body></html>';
        return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
      if (u.pathname === '/quality/ingest' && req.method === 'POST') {
        if (!qualityAuthorized(req, env)) return json({ error: 'unauthorized' }, 401);
        if (!env.QUALITY_DB) return json({ error: 'quality_db_not_configured' }, 503);
        const parsed = await readJsonLimited(req, 350 * 1024);
        if (parsed.error) return json({ error: parsed.error }, parsed.error === 'too_large' ? 413 : 400);
        const body = parsed.value;
        if (!body || !Array.isArray(body.urls) || body.urls.length < 1 || body.urls.length > 40) return json({ error: 'invalid_batch' }, 400);
        const valid = [];
        let rejected = 0;
        for (const url of body.urls) {
          if (typeof url !== 'string' || url.length > 8192) { rejected++; continue; }
          const q = validateShareLink(url);
          if (!q.ok) { rejected++; continue; }
          const h = await sha(keyOf(url));
          const c = countryFrom(url);
          valid.push({ h, url, protocol: q.protocol, src: 'backfill', country: (c.flag + ' ' + c.name).trim(), sec: secFrom(url), t: Date.now() });
        }
        const inserted = await insertQualityCandidates(env.QUALITY_DB, valid);
        return json({ ok: true, received: body.urls.length, valid: valid.length, rejected, inserted });
      }
      if (u.pathname === '/quality/next' && req.method === 'GET') {
        if (!qualityAuthorized(req, env)) return json({ error: 'unauthorized' }, 401);
        if (!env.QUALITY_DB) return json({ error: 'quality_db_not_configured' }, 503);
        const rows = await claimQualityBatch(env.QUALITY_DB, {
          limit: Math.min(40, Math.max(1, Number(u.searchParams.get('limit')) || 20)),
        });
        return json({ rows });
      }
      if (u.pathname === '/quality/report' && req.method === 'POST') {
        if (!qualityAuthorized(req, env)) return json({ error: 'unauthorized' }, 401);
        if (!env.QUALITY_DB) return json({ error: 'quality_db_not_configured' }, 503);
        const parsed = await readJsonLimited(req, 64 * 1024);
        if (parsed.error) return json({ error: parsed.error }, parsed.error === 'too_large' ? 413 : 400);
        const body = parsed.value;
        if (!body || !Array.isArray(body.results) || body.results.length > 40) return json({ error: 'invalid_report' }, 400);
        const result = await recordQualityResults(env.QUALITY_DB, body.results);
        const ready = await qualityReadyRows(env.QUALITY_DB);
        await readySet(ready);
        await kv.set('zf:lastTest', {
          at: Math.floor(Date.now() / 1000),
          checked: result.updated,
          activated: result.activated,
          active: ready.length,
          engine: 'sing-box+xray',
        }).catch(() => {});
        return json({ ok: true, ...result, active: ready.length });
      }
      if (req.method === 'POST' && u.pathname === '/telegram') {
        const upd = await req.json().catch(() => ({}));
        ctx.waitUntil(handle(upd, env));    // جواب سریع به تلگرام
        return new Response('ok');
      }
      if (u.pathname === '/run') {
        if (u.searchParams.get('k') !== env.TEST_KEY) return new Response('no', { status: 403 });
        const job = u.searchParams.get('job');
        let r;
        if (job === 'harvest') { r = await runHarvest(env); await kv.set('zf:lastHarvest', { at: Math.floor(Date.now() / 1000), total: r.total, fresh: r.fresh, left: r.left, extracted: r.extracted, qualityInserted: r.qualityInserted, results: r.results }); }
        else if (job === 'post') r = await postToChannel();
        else if (job === 'seed') r = await runSeed();
        else if (job === 'fixlast') r = await fixLastPosts();
        else if (job === 'promopreview') r = { text: CHANNEL_PROMO_TEXT, keyboard: CHANNEL_PROMO_KEYBOARD };
        else if (job === 'promopost') {
          const sent = await api.sendMessage({ chat_id: CHAT_ID, text: CHANNEL_PROMO_TEXT, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: CHANNEL_PROMO_KEYBOARD });
          r = { ok: true, message_id: sent?.message_id };
        }
        else if (job === 'refreshguides') {
          const results = [];
          for (const post of CHANNEL_EDUCATION_POSTS) {
            try {
              await api.editMessageText({ chat_id: CHAT_ID, message_id: post.message_id, text: post.text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: post.keyboard });
              results.push({ message_id: post.message_id, ok: true });
            } catch (e) { results.push({ message_id: post.message_id, ok: false, error: String(e) }); }
          }
          r = { results };
        }
        else r = { err: 'unknown job' };
        return json(r);
      }
      return new Response('zfilter-bot', { status: 404 });
    } catch (e) {
      console.error(e);
      return new Response('err', { status: 500 });
    }
  },

  async scheduled(event, env, ctx) {
    boot(env, null);
    ctx.waitUntil((async () => {
      try {
        if (event.cron.indexOf('*/10') !== -1) {
          const r = await runHarvest(env);
          await kv.set('zf:lastHarvest', { at: Math.floor(Date.now() / 1000), total: r.total, fresh: r.fresh, left: r.left, extracted: r.extracted, qualityInserted: r.qualityInserted, results: r.results });
          console.log('harvest', r.total, r.fresh);
        } else {
          const r = await postToChannel();
          console.log('post', JSON.stringify(r));
        }
      } catch (e) { console.error('cron', e); }
    })());
  },
};
