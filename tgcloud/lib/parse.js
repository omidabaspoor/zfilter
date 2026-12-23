// توابع خالص: بدون sdk تا با node معمولی هم قابل تست باشن

// منابع مخزن: کانال‌های تلگرام + یه لیست متنی گیت‌هاب (هر ۲ ساعت آپدیت)
export const SOURCES = [
  // Source order matters: harvest gives the first 200 fresh rows priority.
  // Prefer Telegram channels first; public text mirrors are only a last resort.
  { name: 'V2ray_Alpha',        type: 'tg' },
  { name: 'ProxyMtAlpha',       type: 'tg' },
  { name: 'V2rayConfigList',    type: 'tg' },
  { name: 'v2ray_free_conf',    type: 'tg' },
  { name: 'ConfigV2rayNG',      type: 'tg' },
  { name: 'v2ray_configs_pool', type: 'tg' },
  { name: 'V2rayProtocol',      type: 'tg' },
  { name: 'VmessProtocol',      type: 'tg' },
  { name: 'v2rayngvpn',         type: 'tg' },
  { name: 'PrivateVPNs',        type: 'tg' },
  { name: 'meli_proxyy',        type: 'tg' },
  { name: 'DukeMehdiList',      type: 'txt',
    url: 'https://raw.githubusercontent.com/DukeMehdi/FreeList-V2ray-Configs/refs/heads/main/Configs/All-DukeMehdi-Configs.txt' },
];
export const CHAT_ID = -1005955979221; // @Zfilterng
export const CHANNEL_USERNAME = 'Zfilterng';
export const BOT_USERNAME = 'zfilterngbot';
export const BATCH_SIZE = 4;   // تعداد کانفیگ هر بار برای کاربر
export const POST_SIZE = 6;    // تعداد کانفیگ هر پست کانال

const ZW = /[\u200b-\u200d\u200e\u200f\u202a-\u202e\u2060\ufeff]/g;

function unescapeHtml(s) {
  return s
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
}

// استخراج لینک‌های کانفیگ از HTML کانال یا متن خام
export function extractConfigs(html) {
  const text = unescapeHtml(html.replace(/<[^>]+>/g, '')).replace(ZW, '');
  const starts = [...text.matchAll(/(?:vless|vmess|trojan|ssr|ss|hysteria2|hysteria|hy2|tuic|socks5|socks):\/\//gi)].map(m => m.index);
  const out = [];
  // A source often glues a decorative emoji directly after a URI. Stop there
  // so the suffix cannot break a shared tap-to-copy code entity later.
  const stop = /[\s<>"'`]|[\p{Extended_Pictographic}\p{Regional_Indicator}]/u;
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i];
    let end = text.length;
    const nextScheme = starts[i + 1];
    if (nextScheme !== undefined) end = Math.min(end, nextScheme);
    const delim = text.slice(start).search(stop);
    if (delim >= 0) end = Math.min(end, start + delim);
    const u = text.slice(start, end).replace(/[.,;:)\]}'"]+$/, '');
    if (u.length > 40) out.push(u);
  }
  return [...new Set(out)];
}

export function keyOf(url) {
  const i = url.indexOf('#');
  return i === -1 ? url : url.slice(0, i);
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
export function fa(n) {
  return String(n).replace(/\d/g, d => FA_DIGITS[+d]);
}

// ---------- اطلاعات هوشمند کانفیگ ----------
function decodeFrag(url) {
  const i = url.indexOf('#');
  if (i === -1) return '';
  try { return decodeURIComponent(url.slice(i + 1)); } catch { return url.slice(i + 1); }
}

const EN2FA = {
  germany: 'آلمان', german: 'آلمان', france: 'فرانسه', french: 'فرانسه',
  usa: 'آمریکا', america: 'آمریکا', 'united states': 'آمریکا', uk: 'بریتانیا',
  england: 'بریتانیا', britain: 'بریتانیا', netherlands: 'هلند', holland: 'هلند',
  canada: 'کانادا', finland: 'فنلاند', sweden: 'سوئد', poland: 'لهستان',
  russia: 'روسیه', turkey: 'ترکیه', iran: 'ایران', swiss: 'سوئیس',
  switzerland: 'سوئیس', estonia: 'استونی', latvia: 'لتونی', lithuania: 'لیتوانی',
  bulgaria: 'بلغارستان', romania: 'رومانی', moldova: 'مولداوی', denmark: 'دانمارک',
  norway: 'نروژ', ireland: 'ایرلند', portugal: 'پرتغال', spain: 'اسپانیا',
  italy: 'ایتالیا', austria: 'اتریش', belgium: 'بلژیک', japan: 'ژاپن',
  korea: 'کره', singapore: 'سنگاپور', australia: 'استرالیا', india: 'هند',
  uae: 'امارات', qatar: 'قطر', 'saudi': 'عربستان', egypt: 'مصر',
};

// کشور از fragment اصلی: فلگ + کلمه فارسی، یا کلمه انگلیسی رایج
export function countryFrom(url) {
  const f = decodeFrag(url);
  const m = f.match(/([\u{1F1E6}-\u{1F1FF}]{2})\s*([\u0600-\u06FF]{2,}(?:\s+[\u0600-\u06FF]+)*)/u);
  if (m) return { flag: m[1], name: m[2].trim() };
  const fl = f.match(/([\u{1F1E6}-\u{1F1FF}]{2})/u);
  const en = f.toLowerCase().match(/[a-z ]+/g);
  let name = '';
  if (en) for (const w of en) { const t = w.trim(); if (EN2FA[t]) { name = EN2FA[t]; break; } }
  if (!name) {
    const fa2 = f.match(/[\u0600-\u06FF]{3,}/);
    if (fa2) name = fa2[0];
  }
  return { flag: fl ? fl[1] : '', name };
}

// نوع امنیت/شبکه: Reality، TLS، gRPC، WS، ...
export function secFrom(url) {
  if (url.startsWith('ss://')) return 'Shadowsocks';
  if (url.startsWith('trojan://')) return 'Trojan';
  if (url.startsWith('vmess://')) {
    try {
      const j = JSON.parse(fromUtf8(b64decode(url.slice(8))));
      if (j.tls === 'tls') return j.net === 'grpc' ? 'TLS·gRPC' : (j.net && j.net !== 'tcp' ? 'TLS·' + j.net.toUpperCase() : 'TLS');
      return j.net && j.net !== 'tcp' ? j.net.toUpperCase() : 'TCP';
    } catch { return 'VMess'; }
  }
  const q = url.split('#')[0];
  const g = p => { const m = q.match(new RegExp('[?&]' + p + '=([^&]*)')); return m ? m[1] : ''; };
  const sec = g('security');
  const type = g('type');
  if (sec === 'reality') return type === 'grpc' ? 'Reality·gRPC' : 'Reality';
  if (sec === 'tls') return type === 'grpc' ? 'TLS·gRPC' : (type === 'ws' ? 'TLS·WS' : (type === 'h2' ? 'TLS·H2' : 'TLS'));
  if (type === 'grpc') return 'gRPC';
  if (type === 'ws') return 'WS';
  return 'TCP';
}

// ---------- base64 خالص برای vmess ----------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function b64encode(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)] + (i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '=') + (i + 2 < bytes.length ? B64[c & 63] : '=');
  }
  return out;
}
function b64decode(str) {
  // Accept both standard and URL-safe Base64; public VMess lists often omit
  // padding and use '-'/'_' characters.
  str = str.replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, '');
  const bytes = [];
  for (let i = 0; i < str.length; i += 4) {
    const idx = c => B64.indexOf(c);
    const a = idx(str[i]), b = idx(str[i + 1]), c = idx(str[i + 2]), d = idx(str[i + 3]);
    bytes.push((a << 2) | (b >> 4));
    if (str[i + 2] !== undefined) bytes.push(((b & 15) << 4) | (c >> 2));
    if (str[i + 3] !== undefined) bytes.push(((c & 3) << 6) | d);
  }
  return new Uint8Array(bytes);
}
function utf8(str) { return new TextEncoder().encode(str); }
function fromUtf8(bytes) { return new TextDecoder().decode(bytes); }

// ---------- اسم‌گذاری متنوع و هوشمند ----------
// هر کانفیگ یه اسم یکتا با الگوی متفاوت میگیره
export function nameFor(url, i, total) {
  const { flag, name } = countryFrom(url);
  const generic = /^(?:سرور|server|config|proxy)$/i.test(name || '');
  const location = flag || (!generic && name ? name : 'Server');
  return `ZFilter · ${location} ${fa(i + 1)} · @Zfilterng`;
}

export function rename(url, i, total) {
  const hash = url.indexOf('#');
  const base = hash === -1 ? url : url.slice(0, hash);
  const name = nameFor(url, i, total);
  if (base.startsWith('vmess://')) {
    try {
      const j = JSON.parse(fromUtf8(b64decode(base.slice(8))));
      // Public lists often publish non-client-safe JSON (nulls, numeric port,
      // missing VMess v/type). Mihomo tolerated it, while V2Ray clients reject it.
      for (const [k, v] of Object.entries(j)) if (v == null) delete j[k];
      j.v = String(j.v || '2');
      j.ps = name;
      j.add = String(j.add || '');
      j.port = String(j.port || '443');
      j.id = String(j.id || '');
      j.aid = String(j.aid ?? '0');
      j.scy = String(j.scy || 'auto');
      j.net = String(j.net || 'tcp');
      j.type = String(j.type || 'none');
      j.host = String(j.host || '');
      j.path = String(j.path || '');
      j.tls = String(j.tls || '');
      j.sni = String(j.sni || '');
      j.alpn = String(j.alpn || '');
      if (typeof j.fp !== 'string') delete j.fp;
      delete j.name;
      if (!j.add || !j.id || !/^\d+$/.test(j.port)) return base + '#' + encodeURIComponent(name);
      return 'vmess://' + b64encode(utf8(JSON.stringify(j)));
    } catch { /* رد نشه */ }
  }
  return base + '#' + encodeURIComponent(name);
}

// ---------- تقویم جلالی ----------
function div(a, b) { return Math.trunc(a / b); }
function mod(a, b) { return a - Math.trunc(a / b) * b; }
function jalCal(jy) {
  const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  const bl = breaks.length, gy = jy + 621;
  let leapJ = -14, jp = breaks[0], jm, jump, n, i;
  if (jy < jp || jy >= breaks[bl - 1]) throw new Error('bad jy');
  for (i = 1; i < bl; i += 1) {
    jm = breaks[i]; jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}
function g2d(gy, gm, gd) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}
function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}
function d2j(jdn) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f, jm, jd;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1; k += 179;
    if (r.leap === 1) k += 1;
  }
  jm = 7 + div(k, 30);
  jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}
export function toJalaali(gy, gm, gd) { return d2j(g2d(gy, gm, gd)); }

const MONTHS = ['', 'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
export function todayJalali() {
  const d = new Date(Date.now() + 3.5 * 3600 * 1000); // تهران
  const j = toJalaali(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  return `${fa(j.jd)} ${MONTHS[j.jm]} ${fa(j.jy)}`;
}

// ---------- قالب پست کانال ----------
const EM = ['🔐', '🌍', '⚡️', '🔑'];
export function htmlEscape(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function formatPost(configs, rotation, dateLabel = todayJalali()) {
  const em = EM[rotation % EM.length];
  const places = [...new Set(configs.map(url => {
    const c = countryFrom(url);
    const n = /^(?:سرور|server|config|proxy)$/i.test(c.name || '') ? '' : (c.name || '');
    return [c.flag, n].filter(Boolean).join(' ');
  }).filter(Boolean))];
  const placeLine = places.length ? `🌍 ${places.slice(0, 4).join(' · ')}${places.length > 4 ? ' · …' : ''}` : '';
  // A single uninterrupted code entity makes Telegram copy the entire batch
  // on a tap. Newlines get split into separate code entities by Telegram, so
  // separate links with spaces instead.
  const quoteBody = `<code>${configs.map(url => htmlEscape(url)).join('   ')}</code>`;
  const parts = [
    `<b>${em} Z FILTER · ${fa(configs.length)} کانفیگ</b>  ·  ${dateLabel}`,
    placeLine,
    '🔹 سرورها عمومی‌اند؛ کیفیت اتصال در هر اپراتور فرق می‌کند.',
    `<blockquote expandable>${quoteBody}</blockquote>`,
    '@Zfilterng  #ZFilter  #کانفیگ_رایگان',
  ].filter(Boolean);
  return parts.join('\n\n');
}

export function keyboard() {
  return [[
    { text: '🎁 دریافت کانفیگ رایگان', url: `https://t.me/${BOT_USERNAME}?start=free` },
    { text: 'ارسال به دوستان', url: 'https://t.me/share/url?url=https%3A%2F%2Ft.me%2FZfilterng&text=Z%20Filter%20%7C%20%DA%A9%D8%A7%D9%86%D9%81%DB%8C%AF%20%D8%B1%D8%A7%DB%8C%DA%AF%D8%A7%D9%86%D8%8C%20%D9%87%D8%B1%20%D8%B1%D9%88%D8%B2' },
  ]];
}
