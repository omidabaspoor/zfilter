import { api, kv, getOrigin } from 'sdk';
import { adminsGet, adminsPut, poolIndex, readyGet, userGet, userPut, statGet, statPut, bumpReq, countersGet, countersPut } from '../lib/store.js';
import { OPERATORS, operatorKeyboard, startKeyboard, appsKeyboard, appPlatformKeyboard, guideKeyboard, opLabel, pickBatch, importKeyboard, verdictKeyboard } from '../lib/users.js';
import { rename, htmlEscape, fa, todayJalali, BATCH_SIZE, CHANNEL_USERNAME, CHAT_ID, allImportKeyboard } from '../lib/parse.js';
import { postToChannel } from '../lib/channel.js';
import { runHarvest } from '../lib/harvest.js';
import { panelText, panelKeyboard, statsText } from './message.js';

const OWNER = 'omid_abbaspoorr';
const EXTRA_ADMINS = ['yasinbeigy'];
function agoTxt(ts) {
  const sec = Math.floor(Date.now() / 1000) - (ts || 0);
  if (sec < 60) return 'همین الان';
  if (sec < 3600) return fa(Math.floor(sec / 60)) + ' دقیقه پیش';
  if (sec < 86400) return fa(Math.floor(sec / 3600)) + ' ساعت پیش';
  return fa(Math.floor(sec / 86400)) + ' روز پیش';
}
const K = (s) => 'zf:' + s;

async function isAdmin(u) {
  if (!u) return false;
  const uname = (u.username || '').toLowerCase();
  if (uname === OWNER || EXTRA_ADMINS.includes(uname)) return true;
  const list = await adminsGet();
  if (list[u.id]) return true;
  return false;
}

// ---------- عضویت کانال ----------
async function isMember(uid) {
  try {
    const m = await api.getChatMember({ chat_id: '@Zfilterng', user_id: uid });
    return ['member', 'administrator', 'creator'].includes(m.status);
  } catch (e) {
    console.warn('getChatMember', String(e));
    return true; // خطای عجیب = جلوی کاربر رو نگیر
  }
}

const GATE_TEXT = [
  '🔒 <b>یه قدم مونده تا کانفیگ‌ها!</b>',
  '',
  'کانفیگ‌های رایگان ما فقط برای',
  'اعضای کانال ارسال می‌شه 👇',
  '',
  'عضویت رایگانه و ثانیه‌ایه ⚡',
].join('\n');

async function gate(chatId, uid) {
  if (await isMember(uid)) return true;
  await api.sendMessage({
    chat_id: chatId,
    text: GATE_TEXT,
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [
        [{ text: '📢 عضویت در کانال Z Filter', url: 'https://t.me/Zfilterng' }],
        [{ text: '✅ عضو شدم، ادامه بده', callback_data: 'joined' }],
      ],
    },
  });
  return false;
}

async function showPicker(chatId) {
  await api.sendMessage({
    chat_id: chatId,
    text: '📶 <b>اپراتورت رو انتخاب کن</b>\n\nاین انتخاب کمک می‌کنه بازخورد اتصال هر شبکه رو بهتر مرتب کنیم. اگر مطمئن نیستی، «فرقی نداره» رو بزن.',
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: operatorKeyboard() },
  });
}

// ---------- انتخاب کانفیگ ----------
async function pickFor(userId, op) {
  // Never hand out unverified harvested rows. A missing/empty ready-list means
  // no active configs are available yet; poolCache is only a candidate pool.
  const cutoff = Date.now() - 8 * 60 * 60 * 1000;
  const rows = ((await readyGet()) || []).filter(r => Number.isFinite(r.testedAt) && r.testedAt >= cutoff);
  if (!rows.length) return [];
  const user = await userGet(userId);
  const userHs = new Set(user.keys || []);
  const stat = await statGet(op);
  const opStats = Object.entries(stat).map(([h, v]) => ({ h, ok: v.ok || 0, fail: v.fail || 0 }));
  return pickBatch(rows, userHs, opStats, BATCH_SIZE);
}

function configText(row, i, total, op) {
  const link = rename(row.url, i, total);
  const place = htmlEscape(row.country || 'موقعیت نامشخص');
  const kind = htmlEscape(row.sec || 'سرور');
  return [
    `⚡ <b>سرور ${fa(i + 1)} از ${fa(total)} | Z Filter</b>`,
    `🌍 ${place}`,
    `🔐 ${kind}`,
    `📶 ${htmlEscape(opLabel(op))}`,
    `📅 ${todayJalali()}`,
    '',
    '👇 برای کپی، روی کانفیگ بزنید:',
    `<blockquote expandable><code>${htmlEscape(link)}</code></blockquote>`,
  ].join('\n');
}

function plainText(row, i, total, op) {
  const link = rename(row.url, i, total);
  const meta = [row.country, row.sec].filter(Boolean).join(' · ');
  return [`✨ کانفیگ ${fa(i + 1)} از ${fa(total)} — ${opLabel(op)}`, meta, '', link, '', '👆 روی لینک بزن و کپی کن'].filter(x => x !== '').join('\n');
}

// ارسال با زنجیرهٔ امن: کامل → بدون دکمه لینکی → متن ساده
async function sendOne(userId, row, i, total, op) {
  const batchId = Math.random().toString(36).slice(2, 10);
  const normalizedUrl = rename(row.url, i, total);
  await kv.set(K(`b:${batchId}`), { u: userId, o: op, h: row.h }, { ttl: 7 * 24 * 3600 }).catch(() => {});
  const attempts = [];
  let lastErr = null;
  // Build each variant independently: one malformed field must never leave the
  // attempts array empty (which used to surface to users as the meaningless '?').
  try { attempts.push({ text: configText(row, i, total, op), parse_mode: 'HTML', reply_markup: { inline_keyboard: importKeyboard(normalizedUrl, batchId) } }); }
  catch (e) { lastErr = 'build/import buttons: ' + String(e?.message || e); console.error(lastErr); }
  try { attempts.push({ text: configText(row, i, total, op), parse_mode: 'HTML', reply_markup: { inline_keyboard: verdictKeyboard(batchId) } }); }
  catch (e) { lastErr = 'build/html text: ' + String(e?.message || e); console.error(lastErr); }
  try { attempts.push({ text: plainText(row, i, total, op), reply_markup: { inline_keyboard: verdictKeyboard(batchId) } }); }
  catch (e) { lastErr = 'build/plain text: ' + String(e?.message || e); console.error(lastErr); }
  // Guaranteed last-resort message independent of formatting or keyboard helpers.
  if (normalizedUrl) attempts.push({ text: String(normalizedUrl) });
  if (!attempts.length) return { ok: false, err: lastErr || 'کانفیگ خالی یا فرمت نامعتبر' };
  for (let ai = 0; ai < attempts.length; ai++) {
    try {
      await api.sendMessage({ chat_id: userId, link_preview_options: { is_disabled: true }, ...attempts[ai] });
      if (ai > 0) console.warn('sent via fallback', ai, 'for', userId);
      return { ok: true, batchId };
    } catch (e) {
      lastErr = String((e && e.message) || e);
      console.error('send attempt', ai, 'failed:', lastErr);
    }
  }
  await kv.set(K('lastErr'), { t: Date.now(), uid: userId, stage: 'send', err: lastErr }).catch(() => {});
  return { ok: false, err: lastErr };
}

async function sendFour(userId, op) {
  const picked = await pickFor(userId, op);
  if (!picked.length) {
    await api.sendMessage({
      chat_id: userId,
      text: '🧪 فعلاً کانفیگِ تست‌شده و قابل‌ارائه نداریم.\nداریم سرورها رو از نظر اتصال واقعی بررسی می‌کنیم؛ به‌محض آماده‌شدن، از همین دکمه دوباره بگیر 🙏',
      reply_markup: { inline_keyboard: startKeyboard() },
    });
    return;
  }
  const user = await userGet(userId);
  user.op = op;
  user.keys = [...picked.map(p => p.h), ...(user.keys || [])];
  // نوشتن‌ها best-effort — اگه سهمیه روزانه تموم بود، ارسال باز انجام میشه
  await userPut(userId, user).catch(() => {});
  await kv.set(K(`u:${userId}`), op, { ttl: 30 * 24 * 3600 }).catch(() => {});
  await bumpReq().catch(() => {});

  let sent = 0;
  let lastErr = '';
  for (let i = 0; i < picked.length; i++) {
    const r = await sendOne(userId, picked[i], i, picked.length, op);
    if (!r.ok) { lastErr = r.err || '؟'; break; }
    sent++;
  }
  if (sent) {
    const urls = picked.slice(0, sent).map((r, i) => rename(r.url, i, picked.length));
    await api.sendMessage({
      chat_id: userId,
      text: `📲 <b>هر ${fa(sent)} کانفیگ آماده‌ست</b>\nبا یک دکمه همه رو تو برنامه وارد کن:`,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: allImportKeyboard(urls, getOrigin()) },
    }).catch(() => {});
  }
  if (!sent) {
    await api.sendMessage({
      chat_id: userId,
      text: '⚠️ یه مشکل فنی پیش اومد، دوباره بزن «🎁 دریافت» یا بعداً بیا.\n\n🔎 دلیل: ' + String(lastErr).slice(0, 180),
      reply_markup: { inline_keyboard: startKeyboard() },
    }).catch((e) => console.error('err-msg failed', String(e)));
  }
}

export default async function (cb, ctx) {
  const data = cb.data || '';
  console.log('CB', data, 'from', cb.from?.id, cb.from?.username || '');
  const user = cb.from;
  const chatId = cb.message?.chat?.id || user.id;
  const answer = async (text, show = true) => {
    try { await api.answerCallbackQuery({ callback_query_id: cb.id, text: show ? text : undefined, show_alert: false }); } catch { /* قبلاً جواب داده */ }
  };

  // ---------- مدیر ----------
  if (data.startsWith('admin:')) {
    if (!(await isAdmin(user))) { await answer('❌ دسترسی نداری'); return; }
    const what = data.slice(6);

    const edit = async (text) => {
      try {
        await api.editMessageText({
          chat_id: chatId,
          message_id: cb.message?.message_id,
          text,
          parse_mode: 'HTML',
          reply_markup: { inline_keyboard: panelKeyboard() },
        });
      } catch (e) { console.warn('edit', String(e)); }
    };

    if (what === 'refresh' || what === 'panel') {
      await answer('🔄');
      await edit(await panelText(ctx?.env || {}));
      return;
    }
    if (what === 'stats') {
      await answer('📊');
      try {
        await api.editMessageText({
          chat_id: chatId,
          message_id: cb.message?.message_id,
          text: await statsText(ctx?.env || {}),
          parse_mode: 'HTML',
          reply_markup: { inline_keyboard: [[{ text: '↩️ بازگشت به پنل', callback_data: 'admin:panel' }]] },
        });
      } catch (e) { console.warn('edit', String(e)); }
      return;
    }
    if (what === 'test') {
      const t = await kv.get('zf:lastTest');
      if (!t) { await answer('⏳ هنوز تستی ثبت نشده'); return; }
      const txt = [
        '🧪 <b>وضعیت موتورهای کیفیت</b>',
        '━━━━━━━━━━━━━━',
        '',
        `📦 بررسی‌شده در آخرین نوبت: <b>${fa(t.checked || 0)}</b>`,
        `✅ فعال پس از تأیید چندباره: <b>${fa(t.active || 0)}</b>`,
        `🆕 تأییدشده در این نوبت: <b>${fa(t.activated || 0)}</b>`,
        `♻️ فعال بازتست‌شده در این نوبت: <b>${fa(t.activeRechecked || 0)}</b>`,
        `🚫 از فعال خارج‌شده در این نوبت: <b>${fa(t.deactivated || 0)}</b>`,
        `⚙️ موتورهای ارزیابی: <b>${htmlEscape(t.engine || 'sing-box + Xray')}</b>`,
        `🕘 آخرین گزارش: ${agoTxt(t.at)}`,
        '',
        '<i>برداشت منابع هر ۱۰ دقیقه؛ تست صف تقریباً هر ۵ دقیقه؛ هر کانفیگ برای تأیید به دو بررسی جدا نیاز دارد. زمان‌بندی ممکن است کمی تأخیر داشته باشد.</i>',
        '━━━━━━━━━━━━━━',
      ].join('\n');
      try {
        await api.editMessageText({
          chat_id: chatId,
          message_id: cb.message?.message_id,
          text: txt,
          parse_mode: 'HTML',
          reply_markup: { inline_keyboard: [[{ text: '↩️ بازگشت به پنل', callback_data: 'admin:panel' }]] },
        });
      } catch (e) { console.warn('edit', String(e)); }
      await answer('🧪');
      return;
    }
    if (what === 'user') {
      await answer('🎁');
      if (!(await gate(chatId, user.id))) return;
      await showPicker(chatId).catch(() => {});
      return;
    }
    if (what === 'post') {
      let r;
      try { r = await postToChannel(); }
      catch (e) { r = { ok: false, why: 'سهمیه روزانه تمومه — تا ~۳ بامداد ⏳' }; }
      await answer(r.ok ? `✅ ${fa(r.n)} کانفیگ پست شد` : `❌ ${r.why}`);
      if (r.ok) await edit(await panelText(ctx?.env || {})).catch(() => {});
      return;
    }
    if (what === 'harvest') {
      await answer('⏳ دارم شارژ میکنم…');
      let r;
      try { r = await runHarvest(ctx?.env || {}); }
      catch (e) { await answer('⏳ سهمیه روزانه تمومه — تا ~۳ بامداد دوباره بیا'); return; }
      await kv.set('zf:lastHarvest', { at: Math.floor(Date.now() / 1000), total: r.total, fresh: r.fresh, left: r.left, extracted: r.extracted, qualityInserted: r.qualityInserted, results: r.results });
      await edit(await panelText(ctx?.env || {})).catch(() => {});
      return;
    }
    if (what === 'pool') {
      await answer(`📊 مخزن: ${fa((await poolIndex()).length)} کانفیگ`);
      return;
    }
    if (what === 'admins') {
      const list = await adminsGet();
      const fixed = ['omid_abbaspoorr', 'yasinbeigy'];
      const dynamic = Object.entries(list).filter(([, a]) => !fixed.includes(String(a?.username || '').replace(/^@/, '').toLowerCase()));
      const lines = [
        ...fixed.map((name, i) => `${fa(i + 1)}. @${name} — <i>مدیر ثابت</i>`),
        ...dynamic.map(([id, a], i) => `${fa(fixed.length + i + 1)}. @${a.username || '?'} — <code>${id}</code>`),
      ];
      const txt = `👥 <b>مدیران ربات</b>\n━━━━━━━━━━━━━━\n\n${lines.join('\n')}\n\n➕ افزودن: <code>/addadmin @username</code>\n➖ حذف: <code>/deladmin @username</code>`;
      try {
        await api.editMessageText({
          chat_id: chatId,
          message_id: cb.message?.message_id,
          text: txt,
          parse_mode: 'HTML',
          reply_markup: { inline_keyboard: [[{ text: '↩️ بازگشت به پنل', callback_data: 'admin:panel' }]] },
        });
      } catch (e) { console.warn('edit', String(e)); }
      await answer('👥');
      return;
    }
    await answer('؟');
    return;
  }

  // ---------- منوهای دانلود و آموزش (مرحله‌ای) ----------
  const stage = async (text, keyboard) => {
    try {
      await api.editMessageText({
        chat_id: chatId,
        message_id: cb.message?.message_id,
        text,
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: keyboard },
      });
    } catch (e) {
      if (!String(e).includes('message is not modified')) console.warn('stage edit', String(e));
    }
  };
  if (data === 'menu') {
    await answer();
    await stage('⚡ <b>Z Filter</b>\n\nکانفیگ رایگان، برنامه‌ها و آموزش اتصال.', startKeyboard());
    return;
  }
  if (data === 'apps') {
    await answer();
    await stage('📲 <b>انتخاب برنامه</b>\n\nبرنامه‌ای که می‌خوای نصب کنی رو انتخاب کن:', appsKeyboard());
    return;
  }
  if (data === 'guides') {
    await answer();
    await stage('📚 <b>آموزش اتصال</b>\n\nدستگاهت رو انتخاب کن:', guideKeyboard());
    return;
  }
  if (data.startsWith('app:')) {
    const app = data.slice(4);
    const titles = { v2rayng: 'v2rayNG', v2box: 'V2Box', hiddify: 'Hiddify' };
    if (!titles[app]) { await answer('برنامه پیدا نشد'); return; }
    await answer();
    await stage(`📲 <b>${titles[app]}</b>\n\nسیستم‌عاملت رو انتخاب کن:`, appPlatformKeyboard(app));
    return;
  }
  if (data.startsWith('appos:')) {
    const [, app, os] = data.split(':');
    const names = { v2rayng: 'v2rayNG', v2box: 'V2Box', hiddify: 'Hiddify' };
    const links = {
      v2rayng: {
        android: [[{ text: '⬇️ نسخه رسمی v2rayNG', url: 'https://github.com/2dust/v2rayNG/releases/latest' }]],
      },
      v2box: {
        android: [[{ text: '⬇️ V2Box در Google Play', url: 'https://play.google.com/store/apps/details?id=dev.hexasoftware.v2box' }]],
        ios: [[{ text: '⬇️ V2Box در App Store', url: 'https://apps.apple.com/app/v2box/id6446814690' }]],
      },
      hiddify: {
        android: [
          [{ text: '⬇️ Google Play', url: 'https://play.google.com/store/apps/details?id=app.hiddify.com' }],
          [{ text: '⬇️ APK رسمی', url: 'https://github.com/hiddify/hiddify-app/releases/latest/download/Hiddify-Android-universal.apk' }],
        ],
        ios: [[{ text: '⬇️ Hiddify در App Store', url: 'https://apps.apple.com/us/app/hiddify-proxy-vpn/id6596777532' }]],
        desktop: [[{ text: '⬇️ دریافت نسخه دسکتاپ', url: 'https://hiddify.com/app/How-to-install-Hiddify-app/' }]],
      },
    };
    const osName = { android: 'اندروید', ios: 'آیفون', desktop: 'دسکتاپ' }[os];
    if (!links[app] || !osName) { await answer('این نسخه پیدا نشد'); return; }
    await answer();
    if (!links[app][os]) {
      const msg = app === 'v2rayng' && os === 'ios'
        ? 'v2rayNG نسخه آیفون نداره. برای iPhone، V2Box یا Hiddify رو انتخاب کن.'
        : `${names[app]} برای این دستگاه نسخه رسمی نداره.`;
      await stage(`ℹ️ ${msg}`, [[{ text: '↩️ انتخاب برنامه', callback_data: 'apps' }], [{ text: '🏠 منوی اصلی', callback_data: 'menu' }]]);
      return;
    }
    await stage(`⬇️ <b>دانلود ${names[app]} · ${osName}</b>`, [...links[app][os], [{ text: '↩️ انتخاب برنامه', callback_data: 'apps' }]]);
    return;
  }
  if (data.startsWith('guide:')) {
    const os = data.slice(6);
    const guides = {
      android: ['📱 <b>آموزش اندروید</b>\n\nنصب برنامه، افزودن کانفیگ و اتصال.', 'https://t.me/Zfilterng/7'],
      ios: ['🍎 <b>آموزش آیفون</b>\n\nنصب برنامه، افزودن کانفیگ و اتصال.', 'https://t.me/Zfilterng/9'],
      windows: ['🖥 <b>آموزش ویندوز</b>\n\nنصب برنامه و افزودن کانفیگ.', 'https://t.me/Zfilterng/11'],
    };
    if (!guides[os]) { await answer('راهنما پیدا نشد'); return; }
    await answer();
    await stage(guides[os][0], [[{ text: '📖 بازکردن آموزش', url: guides[os][1] }], [{ text: '↩️ آموزش‌ها', callback_data: 'guides' }], [{ text: '🏠 منوی اصلی', callback_data: 'menu' }]]);
    return;
  }

  // ---------- عضویت ----------
  if (data === 'joined') {
    if (await isMember(user.id)) {
      await answer('خوش اومدی! 🎉');
      await showPicker(chatId).catch(() => {});
    } else {
      await answer('هنوز عضو نشدی 😅 اول بزن «عضویت در کانال»', true);
    }
    return;
  }

  // ---------- شروع دریافت ----------
  if (data === 'g') {
    await answer();
    if (!(await gate(chatId, user.id))) return;
    await showPicker(chatId).catch(() => {});
    return;
  }

  // ---------- انتخاب اینترنت ----------
  if (data.startsWith('op:')) {
    const op = data.slice(3);
    if (!OPERATORS.some(o => o.slug === op)) { await answer('؟'); return; }
    await answer();
    if (!(await gate(chatId, user.id))) return;
    await sendFour(user.id, op);
    return;
  }

  // ---------- ۴ تای بعدی ----------
  if (data === 'more') {
    const op = (await kv.get(K(`u:${user.id}`))) || 'any';
    await answer('دارم برات میفرستم…');
    if (!(await gate(chatId, user.id))) return;
    await sendFour(user.id, op);
    return;
  }

  // ---------- وصل شد / نشد ----------
  if (data.startsWith('b:')) {
    const [, batchId, verdict] = data.split(':');
    const rec = await kv.get(K(`b:${batchId}`));
    if (!rec || rec.u !== user.id) { await answer('این دکمه مال یه درخواست دیگه‌ست، دوباره بگیر 🎁'); return; }

    const status = verdict === 'ok' ? 'ok' : 'fail';
    try {
      const stat = await statGet(rec.o);
      const cell = stat[rec.h] || { ok: 0, fail: 0 };
      cell[status] = (cell[status] || 0) + 1;
      stat[rec.h] = cell;
      await statPut(rec.o, stat);
      const c = await countersGet();
      c[status] = (c[status] || 0) + 1;
      await countersPut(c);
    } catch (e) { console.warn('stat write', String(e)); }
    await kv.delete(K(`b:${batchId}`)).catch(() => {});

    if (status === 'ok') {
      await answer('آفرین! 🎉');
      try {
        await api.sendMessage({
          chat_id: chatId,
          text: '🎉 <b>وصل شدی، آفرین!</b>\n\nکانفیگ‌های تازه و آموزش‌ها همینجوری تو کاناله.\nخواستی ۴ تای دیگه، بزن «🎁 ۴ تای بعدی».',
          parse_mode: 'HTML',
          reply_markup: {
            inline_keyboard: [
              [{ text: '📢 کانال Z Filter', url: `https://t.me/${CHANNEL_USERNAME}` }],
              [{ text: '🎁 دریافت کانفیگ دوباره', callback_data: 'g' }],
            ],
          },
        });
      } catch { /* بسته */ }
      return;
    }

    await answer('ثبت شد ✅ بقیه رو امتحان کن');
    return;
  }

  await answer();
}
