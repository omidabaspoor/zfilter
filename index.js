import { setKV, setBotToken, setOrigin, kv, api } from './shim/sdk.js';
import message from './tgcloud/handlers/message.js';
import callback from './tgcloud/handlers/callback_query.js';
import { runHarvest } from './tgcloud/lib/harvest.js';
import { claimQualityBatch, recordQualityResults, qualityReadyRows, insertQualityCandidates, qualitySummary } from './tgcloud/lib/quality_db.js';
import { readySet, sha, poolIndex, poolCache, readyGet, countersGet, adminsGet, adminsPut } from './tgcloud/lib/store.js';
import { postToChannel } from './tgcloud/lib/channel.js';
import { runSeed } from './tgcloud/lib/seed.js';
import { extractConfigs, formatPost, rename, keyOf, countryFrom, secFrom, CHAT_ID, CHANNEL_USERNAME } from './tgcloud/lib/parse.js';
import { validateShareLink } from './tgcloud/lib/quality.js';
import { CHANNEL_PROMO_TEXT, CHANNEL_PROMO_KEYBOARD, CHANNEL_EDUCATION_POSTS } from './tgcloud/lib/channel_content.js';
import { ADMIN_PAGE } from './tgcloud/lib/admin_page.js';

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
function adminAuthorized(req, env) {
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  return secretEquals(token, env.ADMIN_WEB_KEY || '');
}
function ageLabel(ts) {
  if (!ts) return 'ثبت‌نشده';
  const sec = Math.max(0, Math.floor(Date.now() / 1000) - ts);
  if (sec < 60) return 'همین الان';
  if (sec < 3600) return `${Math.floor(sec / 60)} دقیقه پیش`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} ساعت پیش`;
  return `${Math.floor(sec / 86400)} روز پیش`;
}
async function adminStatus(env) {
  const [idx, cache, ready, counters, lastHarvest, lastTest, admins] = await Promise.all([
    poolIndex(), poolCache(), readyGet(), countersGet(), kv.get('zf:lastHarvest'), kv.get('zf:lastTest'), adminsGet(),
  ]);
  let quality = { total: 0, checks: 0, candidate: 0, active: 0, dead: 0, unsupported: 0 };
  if (env.QUALITY_DB) quality = await qualitySummary(env.QUALITY_DB);
  const sources = (lastHarvest?.results || []).map(line => {
    const m = String(line).match(/^(.+?):(\d+)\/(\d+)$/);
    return m ? { name: m[1], valid: Number(m[2]), extracted: Number(m[3]) } : { name: String(line), valid: 0, extracted: 0 };
  });
  const fixedAdmins = ['omid_abbaspoorr', 'yasinbeigy'];
  const dynamic = Object.entries(admins || {})
    .filter(([, a]) => !fixedAdmins.includes(String(a?.username || '').replace(/^@/, '').toLowerCase()))
    .map(([id, a]) => ({ id: String(id), label: a?.username ? '@' + a.username : 'شناسه ' + id, fixed: false }));
  const fixed = fixedAdmins.map(username => ({ id: '', label: '@' + username, fixed: true }));
  return {
    worker: 'Z Filter · ' + CHANNEL_USERNAME,
    fixedAdmins,
    admins: [...fixed, ...dynamic],
    stats: {
      kvIndex: idx.length,
      cache: cache.length,
      ready: ready?.length || 0,
      quality,
      counters,
      sources,
      lastHarvest: lastHarvest ? { ...lastHarvest, age: ageLabel(lastHarvest.at), sourceText: sources.map(x => `${x.name} ${x.valid}/${x.extracted}`).join(' · ') } : null,
      lastTest: lastTest ? { ...lastTest, age: ageLabel(lastTest.at) } : null,
    },
  };
}
async function adminAction(body, env) {
  const action = body?.action;
  if (action === 'sync_ready') {
    if (!env.QUALITY_DB) throw new Error('D1 در دسترس نیست');
    const rows = await qualityReadyRows(env.QUALITY_DB);
    await readySet(rows);
    return { message: `${rows.length} کانفیگ فعال با موفقیت برای ربات آماده شد`, result: { ready: rows.length } };
  }
  if (action === 'harvest') {
    const r = await runHarvest(env);
    const at = Math.floor(Date.now() / 1000);
    await kv.set('zf:lastHarvest', { at, total: r.total, fresh: r.fresh, left: r.left, extracted: r.extracted, qualityInserted: r.qualityInserted, results: r.results });
    return { message: `برداشت تمام شد: ${r.fresh} تازه، ${r.qualityInserted} وارد صف D1، ${r.left} باقی‌مانده`, result: { total: r.total, fresh: r.fresh, qualityInserted: r.qualityInserted, left: r.left, results: r.results } };
  }
  if (action === 'post') {
    const r = await postToChannel();
    if (!r.ok) throw new Error(r.why || 'پستی برای انتشار پیدا نشد');
    return { message: `${r.n} کانفیگ در کانال منتشر شد`, result: r };
  }
  if (action === 'refresh_guides') {
    const results = [];
    for (const post of CHANNEL_EDUCATION_POSTS) {
      try {
        await api.editMessageText({ chat_id: CHAT_ID, message_id: post.message_id, text: post.text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: post.keyboard });
        results.push({ message_id: post.message_id, ok: true });
      } catch (e) { results.push({ message_id: post.message_id, ok: false, error: String(e).slice(0, 160) }); }
    }
    const ok = results.filter(x => x.ok).length;
    return { message: `راهنماها: ${ok} از ${results.length} پست به‌روزرسانی شد`, result: { results } };
  }
  if (action === 'promo') {
    const previous = await kv.get('zf:admin:lastPromo');
    if (previous?.at && Date.now() - previous.at < 7 * 24 * 3600 * 1000) throw new Error('برای جلوگیری از پست تکراری، تا ۷ روز پس از معرفی قبلی دوباره منتشر نکن.');
    const sent = await api.sendMessage({ chat_id: CHAT_ID, text: CHANNEL_PROMO_TEXT, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: CHANNEL_PROMO_KEYBOARD });
    await kv.set('zf:admin:lastPromo', { at: Date.now(), message_id: sent?.message_id });
    return { message: `پست معرفی منتشر شد (شناسه ${sent?.message_id || 'نامشخص'})`, result: { message_id: sent?.message_id } };
  }
  if (action === 'seed') {
    const r = await runSeed();
    if (!r.ok) throw new Error(r.why || 'ثبت پست‌ها ناموفق بود');
    return { message: `${r.seeded} پست فعلی برای جلوگیری از تکرار ثبت شد`, result: r };
  }
  if (action === 'add_admin') {
    const raw = String(body.username || '').trim().replace(/^@/, '');
    if (!raw || raw.length > 64) throw new Error('نام کاربری یا شناسه معتبر نیست');
    const list = await adminsGet();
    let id = /^\d+$/.test(raw) ? raw : null;
    let username = raw;
    if (!id) {
      try { const chat = await api.getChat({ chat_id: '@' + raw }); id = String(chat.id); username = (chat.username || raw).toLowerCase(); }
      catch { throw new Error('ربات هنوز به این کاربر دسترسی ندارد؛ کاربر ابتدا به ربات پیام بدهد، یا شناسهٔ عددی او را وارد کن.'); }
    }
    list[id] = { username };
    await adminsPut(list);
    return { message: `@${username} به مدیران اضافه شد` };
  }
  if (action === 'remove_admin') {
    const id = String(body.id || '');
    if (!id || !/^\d+$/.test(id)) throw new Error('شناسه مدیر نامعتبر است');
    const list = await adminsGet();
    if (!list[id]) throw new Error('این مدیر در فهرست قابل‌ویرایش نیست');
    delete list[id];
    await adminsPut(list);
    return { message: 'دسترسی مدیر حذف شد' };
  }
  throw new Error('عملیات ناشناخته است');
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
        // v2rayNG's handler calls Uri.getQueryParameter (decodes once) and then
        // URLDecoder.decode again. Double-encode only that app's payload so the
        // exact original share URI reaches importBatchConfig; other apps decode once.
        const enc = encodeURIComponent(target);
        const v2rayngEnc = encodeURIComponent(enc);
        const destinations = {
          v2rayng: 'v2rayng://install-config/?url=' + v2rayngEnc,
          v2box: 'v2box://install-config?url=' + enc,
          // Hiddify LinkParser.deep: the import/ form rebuilds the nested link
          // from Uri.path + "?" + Uri.query, so the target must stay unencoded.
          hiddify: 'hiddify://import/' + target,
        };
        const dest = destinations[app];
        if (!dest) return new Response('unknown app', { status: 400 });
        const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
        const page = '<!doctype html><html lang="fa"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Z Filter</title></head><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0d1117;color:#e6edf3;font-family:system-ui,sans-serif;text-align:center"><div><div style="font-size:44px">⚡️</div><p style="font-size:17px">داریم وصلت می‌کنیم به برنامه…</p><p><a id="go" href="' + esc(dest) + '" style="color:#7aa2ff;font-size:15px">اگه باز نشد، بزن اینجا</a></p></div><script>var d=' + JSON.stringify(dest) + ';var a=document.getElementById("go");a.href=d;setTimeout(function(){location.replace(d)},50);</script></body></html>';
        return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
      if (req.method === 'GET' && u.pathname === '/admin') {
        return new Response(ADMIN_PAGE, { headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'Referrer-Policy': 'no-referrer',
          'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        } });
      }
      if (u.pathname.startsWith('/admin/api/')) {
        if (!adminAuthorized(req, env)) return json({ error: 'unauthorized' }, 401);
        if (u.pathname === '/admin/api/status' && req.method === 'GET') return json(await adminStatus(env));
        if (u.pathname === '/admin/api/action' && req.method === 'POST') {
          if (!(req.headers.get('content-type') || '').toLowerCase().includes('application/json')) return json({ error: 'json_required' }, 415);
          const parsed = await readJsonLimited(req, 4096);
          if (parsed.error) return json({ error: parsed.error }, parsed.error === 'too_large' ? 413 : 400);
          try { return json(await adminAction(parsed.value, env)); }
          catch (e) { return json({ error: String(e?.message || 'action_failed').slice(0, 220) }, 400); }
        }
        return json({ error: 'not_found' }, 404);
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
        const status = u.searchParams.get('status') === 'active' ? ['active'] : ['candidate', 'dead'];
        const rows = await claimQualityBatch(env.QUALITY_DB, {
          limit: Math.min(40, Math.max(1, Number(u.searchParams.get('limit')) || 20)),
          statuses: status,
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
          activeRechecked: result.activeRechecked,
          deactivated: result.deactivated,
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
