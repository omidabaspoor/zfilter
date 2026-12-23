import { getOrigin } from 'sdk';

// منطق انتخاب کانفیگ برای کاربر + دکمه‌ها و اپراتورها

export const OPERATORS = [
  { slug: 'mci',       label: '📱 همراه اول' },
  { slug: 'irancell',  label: '📲 ایرانسل' },
  { slug: 'rightel',   label: '📡 رایتل' },
  { slug: 'mtc',       label: '🏠 مخابرات و اینترنت ثابت' },
  { slug: 'any',       label: '🌍 فرقی نداره' },
];
export const opLabel = slug => (OPERATORS.find(o => o.slug === slug) || {}).label || slug;

export function operatorKeyboard() {
  return [
    [{ text: OPERATORS[0].label, callback_data: 'op:mci' }, { text: OPERATORS[1].label, callback_data: 'op:irancell' }],
    [{ text: OPERATORS[2].label, callback_data: 'op:rightel' }, { text: OPERATORS[3].label, callback_data: 'op:mtc' }],
    [{ text: OPERATORS[4].label, callback_data: 'op:any' }],
    [{ text: '🏠 منوی اصلی', callback_data: 'menu' }],
  ];
}

export function batchKeyboard(batchId) {
  return [[
    { text: '✅ وصل شدم', callback_data: `b:${batchId}:ok` },
    { text: '❌ نشد، بعدی‌ها', callback_data: `b:${batchId}:fail` },
  ]];
}

// دکمه‌های ورود خودکار به برنامه (دیپ‌لینک) + رأی کاربر
export function importKeyboard(url, batchId) {
  const u = b64url(url);
  const go = app => `${getOrigin()}/go?app=${app}&u=${u}`;
  return [
    [
      { text: '📲 v2rayNG', url: go('v2rayng') },
      { text: '📦 V2Box', url: go('v2box') },
      { text: '🛡 Hiddify', url: go('hiddify') },
    ],
    [
      { text: '✅ وصل شد', callback_data: `b:${batchId}:ok` },
      { text: '❌ وصل نشد', callback_data: `b:${batchId}:fail` },
      { text: '🎁 بعدی‌ها', callback_data: 'more' },
    ],
  ];
}

// فقط دکمه‌های رأی (اگه لینک‌ها مشکل داشتن)
export function verdictKeyboard(batchId) {
  return [
    [
      { text: '✅ وصل شد', callback_data: `b:${batchId}:ok` },
      { text: '❌ نشد', callback_data: `b:${batchId}:fail` },
    ],
    [{ text: '🎁 ۴ تای بعدی', callback_data: 'more' }],
  ];
}

function b64url(s) {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function startKeyboard() {
  return [
    [{ text: '🎁 گرفتن کانفیگ رایگان', callback_data: 'g' }],
    [
      { text: '📲 انتخاب برنامه', callback_data: 'apps' },
      { text: '📚 آموزش اتصال', callback_data: 'guides' },
    ],
    [
      { text: '📢 کانال', url: 'https://t.me/Zfilterng' },
      { text: '💬 پشتیبانی', url: 'https://t.me/Z_filterr' },
    ],
  ];
}

export function appsKeyboard() {
  return [
    [{ text: 'v2rayNG', callback_data: 'app:v2rayng' }, { text: 'V2Box', callback_data: 'app:v2box' }],
    [{ text: 'Hiddify', callback_data: 'app:hiddify' }],
    [{ text: '↩️ منوی اصلی', callback_data: 'menu' }],
  ];
}

export function appPlatformKeyboard(app) {
  const rows = [];
  if (app === 'v2rayng') rows.push([{ text: '🤖 اندروید', callback_data: `appos:${app}:android` }]);
  else if (app === 'v2box') rows.push([
    { text: '🤖 اندروید', callback_data: `appos:${app}:android` },
    { text: '🍎 آیفون', callback_data: `appos:${app}:ios` },
  ]);
  else rows.push([
    { text: '🤖 اندروید', callback_data: `appos:${app}:android` },
    { text: '🍎 آیفون', callback_data: `appos:${app}:ios` },
  ], [{ text: '🖥 دسکتاپ', callback_data: `appos:${app}:desktop` }]);
  rows.push([{ text: '↩️ برنامه‌ها', callback_data: 'apps' }]);
  return rows;
}

export function guideKeyboard() {
  return [
    [{ text: '🤖 اندروید', callback_data: 'guide:android' }, { text: '🍎 آیفون', callback_data: 'guide:ios' }],
    [{ text: '🖥 ویندوز', callback_data: 'guide:windows' }],
    [{ text: '↩️ منوی اصلی', callback_data: 'menu' }],
  ];
}

// انتخاب ۴ تا: اول بی‌سابقه‌ها، بعد بهترین امتیاز، همیشه تازه‌ترین‌ها
export function pickBatch(poolRows, userHs, opStats, n) {
  const stat = new Map();
  for (const s of opStats) stat.set(s.h, (s.ok || 0) * 3 - (s.fail || 0) * 2);
  const scored = poolRows.map(r => ({ r, s: stat.get(r.h) || 0 }));
  scored.sort((a, b) => (b.s - a.s) || ((b.r.t || 0) - (a.r.t || 0)));
  const never = scored.filter(x => !userHs.has(x.r.h));
  const list = never.length >= n ? never : scored;
  return list.slice(0, n).map(x => x.r);
}
