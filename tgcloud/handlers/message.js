import { api, kv } from 'sdk';
import { adminsGet, adminsPut, poolIndex, countersGet, readyGet } from '../lib/store.js';
import { operatorKeyboard, startKeyboard } from '../lib/users.js';
import { postToChannel } from '../lib/channel.js';
import { runHarvest } from '../lib/harvest.js';
import { SOURCES, fa } from '../lib/parse.js';

const OWNER = 'omid_abbaspoorr';
const EXTRA_ADMINS = ['yasinbeigy']; // آیدی‌های ادمین اضافه (بدون نیاز به KV)
const ADMIN_CMDS = [
  { command: 'start', description: '🎁 شروع و دریافت کانفیگ رایگان' },
  { command: 'panel', description: '🎛 پنل مدیریت' },
  { command: 'postnow', description: '📤 پست فوری کانال' },
  { command: 'harvestnow', description: '📥 شارژ فوری مخزن' },
  { command: 'pool', description: '📊 آمار مخزن' },
  { command: 'admins', description: '👥 لیست مدیران' },
];

async function isAdmin(u) {
  if (!u) return false;
  const uname = (u.username || '').toLowerCase();
  if (uname === OWNER || EXTRA_ADMINS.includes(uname)) return true;
  const list = await adminsGet();
  if (list[u.id]) return true;
  return false;
}

// به ادمین‌ها، منوی فرمان اختصاصی خودش رو بده (کاربر عادی فقط /start)
async function ensureAdminCmds(u) {
  try {
    const done = await kv.get('zf:cmds:' + u.id);
    if (done) return;
    await api.setMyCommands({ commands: ADMIN_CMDS, scope: { type: 'chat', chat_id: u.id } });
    await kv.set('zf:cmds:' + u.id, 1).catch(() => {});
  } catch (e) { console.warn('cmds', String(e)); }
}

function ago(ts) {
  const sec = Math.floor(Date.now() / 1000) - (ts || 0);
  if (sec < 60) return 'همین الان';
  if (sec < 3600) return fa(Math.floor(sec / 60)) + ' دقیقه پیش';
  if (sec < 86400) return fa(Math.floor(sec / 3600)) + ' ساعت پیش';
  return fa(Math.floor(sec / 86400)) + ' روز پیش';
}

export async function panelText() {
  const idx = await poolIndex();
  const ready = await readyGet();
  const c = await countersGet();
  const last = await kv.get('zf:lastHarvest');
  const test = await kv.get('zf:lastTest');
  const admins = await adminsGet();
  const nAdmins = Object.keys(admins).length;
  const rate = c.ok + c.fail ? Math.round(100 * c.ok / (c.ok + c.fail)) : 0;
  const lastAt = last ? new Date(last.at * 1000).toISOString().slice(11, 16) + ' UTC' : '—';
  const testLine = test
    ? `${fa(test.active || 0)} فعال · ${fa(test.checked || 0)} بررسی‌شده در نوبت اخیر · ${ago(test.at)}`
    : '⏳ هنوز گزارش تستی ثبت نشده';
  return [
    '🎛 <b>پنل مدیریت Z Filter</b>',
    '━━━━━━━━━━━━━━',
    '',
    `📦 فهرست KV اخیر: <b>${fa(idx.length)}</b> (حداکثر ۵۰۰۰)`,
    `🧪 کانفیگ <b>فعال و تست‌شده:</b> <b>${fa(ready ? ready.length : 0)}</b>`,
    `🔬 آخرین تست: <i>${testLine}</i>`,
    '',
    `📤 پست‌های کانال: <b>${fa(c.posts || 0)}</b>`,
    `🎁 درخواست کاربران امروز: <b>${fa(c.reqs || 0)}</b>`,
    `📈 نرخ وصل: <b>${fa(rate)}٪</b> <i>(✅ ${fa(c.ok || 0)} / ❌ ${fa(c.fail || 0)})</i>`,
    `🕐 آخرین شارژ مخزن: <b>${lastAt}</b>`,
    `📡 منابع: <b>${fa(SOURCES.length)} منبع</b>`,
    `👥 مدیران: <b>${fa(nAdmins)}</b>`,
    '━━━━━━━━━━━━━━',
    '',
    '<i>برای تازه‌سازی آمار: 🔄 به‌روزرسانی</i>',
  ].join('\n');
}

export function panelKeyboard() {
  return [
    [{ text: '📤 پست فوری', callback_data: 'admin:post' }, { text: '📥 شارژ مخزن', callback_data: 'admin:harvest' }],
    [{ text: '📊 آمار کامل', callback_data: 'admin:stats' }, { text: '🧪 وضعیت تست', callback_data: 'admin:test' }],
    [{ text: '👥 مدیران', callback_data: 'admin:admins' }, { text: '🔄 به‌روزرسانی', callback_data: 'admin:refresh' }],
    [{ text: '🎁 تجربه جریان کاربر', callback_data: 'admin:user' }],
  ];
}

export async function statsText() {
  const idx = await poolIndex();
  const ready = await readyGet();
  const c = await countersGet();
  const test = await kv.get('zf:lastTest');
  const rate = c.ok + c.fail ? Math.round(100 * c.ok / (c.ok + c.fail)) : 0;

  return [
    '📊 <b>آمار کامل Z Filter</b>',
    '━━━━━━━━━━━━━━',
    '',
    '📦 <b>مخزن</b>',
    `   فهرست KV اخیر (حداکثر ۵۰۰۰): ${fa(idx.length)}`,
    `   فعال و تست‌شده: ${fa(ready ? ready.length : 0)}`,
    test ? `   بررسی‌شده در آخرین نوبت: ${fa(test.checked || 0)} · تأییدشده: ${fa(test.activated || 0)}` : '   تست: هنوز گزارش نشده',
    '',
    '📈 <b>عملکرد</b>',
    `   نرخ وصل کاربران: ${fa(rate)}٪`,
    `   وصل: ${fa(c.ok || 0)} · ناموفق: ${fa(c.fail || 0)}`,
    `   درخواست امروز: ${fa(c.reqs || 0)}`,
    `   پست‌های کانال: ${fa(c.posts || 0)}`,
    '',
    '📡 <b>زیرساخت</b>',
    `   منابع: ${fa(SOURCES.length)} کانال`,
    `   پست‌ها: روزی ۲ بار (۱۳:۰۰ و ۲۱:۰۰ تهران)`,
    `   جست‌وجو: هر ۱۰ دقیقه برنامه‌ریزی‌شده · تست صف: حدود هر ۱۵ دقیقه · بازآزمایی فعال‌ها: حدود هر ۶ ساعت`,
    '━━━━━━━━━━━━━━',
  ].filter(x => x !== '').join('\n');
}

export function testText() {
  return null; // در callback از kv خونده میشه
}

const WELCOME_USER = (name) => [
  `سلام ${name} 👋`,
  '',
  '<b>Z Filter</b> · کانفیگ رایگان، برنامه‌ها و آموزش اتصال.',
  '',
  'از منوی پایین یکی رو انتخاب کن.',
].join('\n');

export default async function (message, ctx) {
  const from = message.from;
  const text = (message.text || '').trim();
  const cmd = text.split(/\s+/)[0].toLowerCase().split('@')[0];

  if (cmd === '/start') {
    const payload = text.split(/\s+/)[1] || '';
    if (await isAdmin(from)) {
      await ensureAdminCmds(from);
      try {
        await api.sendMessage({ chat_id: message.chat.id, text: await panelText(), parse_mode: 'HTML', reply_markup: { inline_keyboard: panelKeyboard() } });
      } catch (e) {
        console.error('panel send', String(e));
        await api.sendMessage({ chat_id: message.chat.id, text: '🎛 پنل مدیریت Z Filter\n\nدکمه‌ها: /panel\nخطا در آمار: ' + String(e).slice(0, 100) }).catch(() => {});
      }
      return;
    }
    if (payload === 'free') {
      await api.sendMessage({
        chat_id: message.chat.id,
        text: 'اینترنتت چیه؟ 📶\n(بر اساس تجربه کاربرها بهترین‌ها رو برات میفرستیم)',
        reply_markup: { inline_keyboard: operatorKeyboard() },
      });
      return;
    }
    await api.sendMessage({
      chat_id: message.chat.id,
      text: WELCOME_USER(from?.first_name || 'دوست من'),
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: startKeyboard() },
    });
    return;
  }

  if (await isAdmin(from)) {
    await ensureAdminCmds(from);
    if (cmd === '/panel') {
      await api.sendMessage({ chat_id: message.chat.id, text: await panelText(), parse_mode: 'HTML', reply_markup: { inline_keyboard: panelKeyboard() } });
      return;
    }
    if (cmd === '/postnow') {
      let r;
      try { r = await postToChannel(); }
      catch (e) { r = { ok: false, why: 'سهمیه روزانه تمومه — تا ~۳ بامداد دوباره بیا ⏳' }; }
      await api.sendMessage({ chat_id: message.chat.id, text: r.ok ? `✅ ${fa(r.n)} کانفیگ پست شد` : `❌ ${r.why}` });
      return;
    }
    if (cmd === '/harvestnow') {
      await api.sendMessage({ chat_id: message.chat.id, text: '⏳ دارم شارژ میکنم…' });
      const r = await runHarvest(ctx?.env || {});
      await kv.set('zf:lastHarvest', { at: Math.floor(Date.now() / 1000), total: r.total, fresh: r.fresh });
      await api.sendMessage({ chat_id: message.chat.id, text: `✅ مخزن: ${fa(r.total)} کانفیگ (${fa(r.fresh)} تازه)\n${r.results.join('\n')}` });
      return;
    }
    if (cmd === '/pool') {
      const idx = await poolIndex();
      const c = await countersGet();
      await api.sendMessage({
        chat_id: message.chat.id,
        text: `📊 <b>آمار مخزن</b>\n\n📦 کل: ${fa(idx.length)}\n✅ وصل شده: ${fa(c.ok || 0)}\n❌ ناموفق: ${fa(c.fail || 0)}\n📤 پست کانال: ${fa(c.posts || 0)}\n🎁 درخواست (امروز): ${fa(c.reqs || 0)}`,
        parse_mode: 'HTML',
      });
      return;
    }
    if (cmd === '/admins') {
      const list = await adminsGet();
      const lines = Object.entries(list).map(([id, a], i) => `${fa(i + 1)}. @${a.username || '?'} (<code>${id}</code>)`);
      await api.sendMessage({ chat_id: message.chat.id, text: `👥 <b>مدیران ربات</b>\n\n${lines.join('\n')}\n\nافزودن: <code>/addadmin @username</code>\nحذف: <code>/deladmin @username</code>`, parse_mode: 'HTML' });
      return;
    }
    if (cmd === '/addadmin' || cmd === '/deladmin') {
      const arg = (text.split(/\s+/)[1] || '').replace('@', '');
      if (!arg) { await api.sendMessage({ chat_id: message.chat.id, text: 'مثال: /addadmin @username' }); return; }
      const list = await adminsGet();
      if (cmd === '/addadmin') {
        let id = /^\d+$/.test(arg) ? Number(arg) : null;
        if (!id) {
          try { const c = await api.getChat({ chat_id: '@' + arg }); id = c.id; } catch { /* نشد */ }
        }
        if (!id) { await api.sendMessage({ chat_id: message.chat.id, text: '❌ پیدا نشد. باید اول به ربات پیام بده یا آیدی عددیش رو بده.' }); return; }
        list[id] = { username: arg };
        await adminsPut(list);
        await api.sendMessage({ chat_id: message.chat.id, text: `✅ @${arg} مدیر شد` });
      } else {
        const hit = Object.entries(list).find(([, a]) => a.username === arg);
        if (hit) { delete list[hit[0]]; await adminsPut(list); }
        await api.sendMessage({ chat_id: message.chat.id, text: hit ? `❌ @${arg} از مدیرها حذف شد` : 'پیدا نشد' });
      }
      return;
    }
  }

  await api.sendMessage({
    chat_id: message.chat.id,
    text: '🎁 برای دریافت کانفیگ رایگان بزن رو دکمه زیر:',
    reply_markup: { inline_keyboard: startKeyboard() },
  });
}
