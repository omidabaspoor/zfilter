import { api, kv } from 'sdk';
import { adminsGet, adminsPut, poolIndex, countersGet, readyGet } from '../lib/store.js';
import { operatorKeyboard, startKeyboard } from '../lib/users.js';
import { postToChannel } from '../lib/channel.js';
import { runHarvest } from '../lib/harvest.js';
import { SOURCES, fa, htmlEscape } from '../lib/parse.js';
import { qualitySummary } from '../lib/quality_db.js';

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

export async function panelText(env = {}) {
  const idx = await poolIndex();
  const ready = await readyGet();
  const c = await countersGet();
  const last = await kv.get('zf:lastHarvest');
  const test = await kv.get('zf:lastTest');
  const admins = await adminsGet();
  const fixedAdmins = new Set(['omid_abbaspoorr', 'yasinbeigy']);
  const nAdmins = fixedAdmins.size + Object.values(admins).filter(a => !fixedAdmins.has(String(a?.username || '').replace(/^@/, '').toLowerCase())).length;
  const votes = (c.ok || 0) + (c.fail || 0);
  let quality = null;
  try { quality = await qualitySummary(env.QUALITY_DB); } catch { /* keep admin panel usable if D1 is briefly unavailable */ }

  const lines = [];
  lines.push('⚡ <b>Z FILTER · پنل عملیات</b>');
  lines.push('');
  lines.push('📦 <b>مخزن کانفیگ</b>');
  if (quality) {
    lines.push(`✅ فعال و آماده ارسال: <b>${fa(quality.active)}</b>`);
    lines.push(`🧪 در صف بررسی: <b>${fa(quality.candidate)}</b>`);
    lines.push(`💀 مرده: <b>${fa(quality.dead)}</b>`);
    lines.push(`🗄 کل رکوردهای D1: <b>${fa(quality.total)}</b>`);
    lines.push(`🔁 بررسی تجمعی موتورها: <b>${fa(quality.checks)}</b>`);
  } else {
    lines.push('⚠️ دیتابیس D1 در دسترس نیست');
    lines.push(`🗂 کش آماده ربات: <b>${fa(ready ? ready.length : 0)}</b>`);
  }
  lines.push(`🗂 شاخص KV قدیمی: ${fa(idx.length)} از سقف ۵۰۰۰`);
  lines.push('');
  lines.push('🧪 <b>آخرین دور تست کیفیت</b>');
  if (test) {
    lines.push(`• بررسی‌شده: <b>${fa(test.checked || 0)}</b>`);
    lines.push(`• تازه‌فعال: <b>${fa(test.activated || 0)}</b>`);
    lines.push(`• فعال بازتست‌شده: <b>${fa(test.activeRechecked || 0)}</b>`);
    lines.push(`• از فعال خارج‌شده: <b>${fa(test.deactivated || 0)}</b>`);
    lines.push(`• فعال آماده ارسال: <b>${fa(test.active || 0)}</b>`);
    lines.push(`• زمان آخرین تست: ${ago(test.at)}`);
  } else {
    lines.push('• هنوز گزارش تستی ثبت نشده');
  }
  lines.push('');
  lines.push('📡 <b>برداشت از منبع‌ها</b>');
  if (last) {
    lines.push(`• تازه: <b>${fa(last.fresh || 0)}</b>`);
    lines.push(`• وارد صف تست: <b>${fa(last.qualityInserted || 0)}</b>`);
    lines.push(`• باقی‌مانده این دور: <b>${fa(last.left || 0)}</b>`);
    lines.push(`• زمان آخرین برداشت: ${ago(last.at)}`);
    if (last.results?.length) {
      lines.push('');
      lines.push('<b>نتیجه هر منبع:</b>');
      for (const r of last.results.slice(0, 10)) lines.push(`• ${htmlEscape(String(r))}`);
    }
  } else {
    lines.push('• هنوز برداشتی انجام نشده');
  }
  lines.push('');
  lines.push('📊 <b>فعالیت</b>');
  lines.push(`• پست کانال: <b>${fa(c.posts || 0)}</b>`);
  lines.push(`• درخواست امروز: <b>${fa(c.reqs || 0)}</b>`);
  lines.push(`• بازخورد وصل‌شدن: ✅ <b>${fa(c.ok || 0)}</b> ❌ <b>${fa(c.fail || 0)}</b>`);
  lines.push(`• مجموع رأی‌ها: <b>${fa(votes)}</b> (نمونه کوچک؛ تضمین اتصال نیست)`);
  lines.push(`• مدیران ربات: <b>${fa(nAdmins)}</b>`);
  lines.push('');
  lines.push('<i>آمار زنده و جست‌وجوی کانفیگ‌ها در پنل وب:</i>');
  lines.push('<i>https://zfilter-bot.omidabaspor182.workers.dev/admin</i>');
  lines.push('<i>زمان‌بندی خودکار ممکن است چند دقیقه جابه‌جا شود.</i>');
  return lines.join('\n');
}

export function panelKeyboard() {
  return [
    [{ text: '📥 برداشت منابع', callback_data: 'admin:harvest' }, { text: '🧪 وضعیت تست', callback_data: 'admin:test' }],
    [{ text: '📤 پست کانال', callback_data: 'admin:post' }, { text: '📊 آمار دقیق', callback_data: 'admin:stats' }],
    [{ text: '👥 مدیران', callback_data: 'admin:admins' }, { text: '🔄 تازه‌سازی', callback_data: 'admin:refresh' }],
    [{ text: '👁 پیش‌نمایش کاربر', callback_data: 'admin:user' }],
  ];
}

export async function statsText(env = {}) {
  const idx = await poolIndex();
  const ready = await readyGet();
  const c = await countersGet();
  const test = await kv.get('zf:lastTest');
  const votes = (c.ok || 0) + (c.fail || 0);
  let quality = null;
  try { quality = await qualitySummary(env.QUALITY_DB); } catch { /* report the KV fallback */ }

  const lines = [];
  lines.push('📊 <b>گزارش دقیق Z Filter</b>');
  lines.push('');
  lines.push('🧺 <b>مخزن</b>');
  lines.push(`• شاخص KV: ${fa(idx.length)} از سقف ۵۰۰۰ (آمار کل نیست)`);
  if (quality) {
    lines.push(`• کل رکورد D1: <b>${fa(quality.total)}</b>`);
    lines.push(`• فعال آماده ارسال: <b>${fa(quality.active)}</b>`);
    lines.push(`• در صف بررسی: <b>${fa(quality.candidate)}</b>`);
    lines.push(`• مرده: <b>${fa(quality.dead)}</b>`);
    lines.push(`• بررسی تجمعی موتورها: <b>${fa(quality.checks)}</b>`);
  } else {
    lines.push(`• D1 در دسترس نیست؛ کش فعال ربات: <b>${fa(ready ? ready.length : 0)}</b>`);
  }
  lines.push('');
  lines.push('🧪 <b>آخرین نوبت تست</b>');
  if (test) {
    lines.push(`• بررسی‌شده: <b>${fa(test.checked || 0)}</b>`);
    lines.push(`• تازه‌فعال: <b>${fa(test.activated || 0)}</b>`);
    lines.push(`• فعال بازتست‌شده: <b>${fa(test.activeRechecked || 0)}</b>`);
    lines.push(`• از فعال خارج‌شده: <b>${fa(test.deactivated || 0)}</b>`);
    lines.push(`• فعال آماده ارسال: <b>${fa(test.active || 0)}</b>`);
    lines.push(`• زمان: ${ago(test.at)}`);
  } else {
    lines.push('• هنوز گزارش تستی ثبت نشده');
  }
  lines.push('');
  lines.push('👥 <b>بازخورد کاربران</b>');
  lines.push(`• ✅ وصل‌شده: <b>${fa(c.ok || 0)}</b>`);
  lines.push(`• ❌ ناموفق: <b>${fa(c.fail || 0)}</b>`);
  lines.push(`• مجموع رأی‌ها: <b>${fa(votes)}</b> (نمونه کوچک؛ تضمین نیست)`);
  lines.push(`• درخواست امروز: <b>${fa(c.reqs || 0)}</b>`);
  lines.push(`• پست‌های کانال: <b>${fa(c.posts || 0)}</b>`);
  lines.push('');
  lines.push('⚙️ <b>زمان‌بندی</b>');
  lines.push(`• منبع‌ها: ${fa(SOURCES.length)} کانال/فید`);
  lines.push('• برداشت از منبع‌ها: هر ۱۰ دقیقه');
  lines.push('• تست کاندیدها: حدود هر ۵ دقیقه');
  lines.push('• بازآزمایی فعال‌ها: هر ساعت اجرا می‌شود؛ هر کانفیگ فعال حدود هر ۶ ساعت یک‌بار');
  lines.push('• فعال‌شدن کانفیگ نیازمند دو بررسی موفق جدا از هم است');
  return lines.join('\n');
}

export function testText() {
  return null; // در callback از kv خونده میشه
}

const WELCOME_USER = (name) => [
  `سلام ${htmlEscape(name)} 👋`,
  '',
  'به <b>Z Filter</b> خوش اومدی ⚡',
  'کانفیگ‌های عمومی، راهنمای نصب و دریافت مرحله‌به‌مرحله.',
  '',
  '🎁 دریافت کانفیگ: اپراتورت رو انتخاب کن؛ اگر گزینهٔ تست‌شده‌ای موجود باشه می‌فرستیم.',
  '📲 انتخاب برنامه: لینک‌های دانلود رسمی.',
  '📚 آموزش اتصال: مراحل ساده برای دستگاهت.',
  '',
  '⚠️ سرور عمومی ممکنه موقت یا برای بعضی اپراتورها نامناسب باشه؛ برای بانک، پرداخت و اطلاعات حساس ازش استفاده نکن.',
  '',
  'از دکمه‌های پایین شروع کن 👇',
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
        await api.sendMessage({ chat_id: message.chat.id, text: await panelText(ctx?.env || {}), parse_mode: 'HTML', reply_markup: { inline_keyboard: panelKeyboard() } });
      } catch (e) {
        console.error('panel send', String(e));
        await api.sendMessage({ chat_id: message.chat.id, text: '🎛 پنل مدیریت Z Filter\n\nدکمه‌ها: /panel\nخطا در آمار: ' + String(e).slice(0, 100) }).catch(() => {});
      }
      return;
    }
    if (payload === 'free') {
      await api.sendMessage({
        chat_id: message.chat.id,
        text: '📶 اپراتورت رو انتخاب کن\n\nاین انتخاب کمک می‌کنه بازخورد اتصال هر شبکه رو بهتر مرتب کنیم. اگر مطمئن نیستی، «فرقی نداره» رو بزن.',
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
      await api.sendMessage({ chat_id: message.chat.id, text: await panelText(ctx?.env || {}), parse_mode: 'HTML', reply_markup: { inline_keyboard: panelKeyboard() } });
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
      await kv.set('zf:lastHarvest', { at: Math.floor(Date.now() / 1000), total: r.total, fresh: r.fresh, left: r.left, extracted: r.extracted, qualityInserted: r.qualityInserted, results: r.results });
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
