import { CHANNEL_USERNAME, BOT_USERNAME } from './parse.js';

const channelUrl = `https://t.me/${CHANNEL_USERNAME}`;
const botUrl = `https://t.me/${BOT_USERNAME}?start=free`;
const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(channelUrl)}&text=${encodeURIComponent('Z Filter | کانفیگ رایگان و آموزش اتصال')}`;

export const CHANNEL_PROMO_TEXT = [
  '⚡ <b>کانفیگ رایگان؛ با راهنمای ساده</b>',
  '',
  'با ربات Z Filter می‌تونی:',
  '• از منوی ربات، اپراتورت رو انتخاب کنی',
  '• کانفیگ رایگان بگیری و به برنامه‌ات واردش کنی',
  '• آموزش کوتاه اندروید، آیفون و ویندوز رو ببینی',
  '',
  '📌 سرورها عمومی‌اند؛ ممکنه روی بعضی اپراتورها یا در بعضی زمان‌ها وصل نشن. اگر یکی جواب نداد، کانفیگ بعدی رو امتحان کن.',
  '🔐 برای بانکداری، پرداخت یا اطلاعات حساس از سرور عمومی استفاده نکن.',
  '',
  'برای شروع، دکمه‌ی دریافت رو بزن 👇',
  '',
  '@Zfilterng  #ZFilter #کانفیگ_رایگان',
].join('\n');

export const CHANNEL_PROMO_KEYBOARD = {
  inline_keyboard: [
    [{ text: '🎁 دریافت از ربات', url: botUrl }],
    [
      { text: '🤖 آموزش اندروید', url: `${channelUrl}/7` },
      { text: '🍎 آموزش آیفون', url: `${channelUrl}/9` },
      { text: '🖥 آموزش ویندوز', url: `${channelUrl}/11` },
    ],
    [{ text: '↗️ ارسال برای دوست', url: shareUrl }],
  ],
};

export const CHANNEL_EDUCATION_POSTS = [
  {
    message_id: 5,
    text: [
      '⚡ <b>به Z Filter خوش اومدی</b>',
      '',
      'اینجا کانفیگ رایگان و راهنمای اتصال پیدا می‌کنی.',
      '',
      '۱) آموزش مناسب دستگاهت رو باز کن.',
      '۲) برای دریافت، وارد ربات شو و اپراتورت رو انتخاب کن.',
      '۳) کانفیگ رو در برنامه اضافه کن و اتصال رو امتحان کن.',
      '',
      'سرورها عمومی‌اند و ممکنه همیشه یا برای همه‌ی اپراتورها کار نکنن. برای اطلاعات بانکی و حساس استفاده نکن.',
      '',
      '@Zfilterng  #ZFilter',
    ].join('\n'),
    keyboard: CHANNEL_PROMO_KEYBOARD,
  },
  {
    message_id: 7,
    text: [
      '🤖 <b>آموزش اتصال اندروید</b>',
      '',
      '۱) Hiddify رو از Google Play یا دکمه‌ی دانلود رسمی نصب کن.',
      '۲) از ربات یک کانفیگ بگیر؛ روی لینک بزن تا کپی بشه.',
      '۳) Hiddify رو باز کن، دکمه‌ی «+» رو بزن و «Clipboard» رو انتخاب کن.',
      '۴) پروفایل رو اضافه کن و «Connect» رو بزن.',
      '۵) اجازه‌ی اتصال VPN رو تأیید کن.',
      '',
      'وصل نشد؟ یک کانفیگ دیگه رو امتحان کن؛ وضعیت سرورهای عمومی تغییر می‌کنه.',
    ].join('\n'),
    keyboard: {
      inline_keyboard: [
        [
          { text: '⬇️ Hiddify · Google Play', url: 'https://play.google.com/store/apps/details?id=app.hiddify.com' },
          { text: '⬇️ Hiddify · APK رسمی', url: 'https://github.com/hiddify/hiddify-app/releases/latest' },
        ],
        [{ text: '🎁 دریافت کانفیگ', url: botUrl }],
        [
          { text: '🍎 آیفون', url: `${channelUrl}/9` },
          { text: '🖥 ویندوز', url: `${channelUrl}/11` },
        ],
      ],
    },
  },
  {
    message_id: 9,
    text: [
      '🍎 <b>آموزش اتصال آیفون</b>',
      '',
      '۱) Hiddify یا V2Box رو از App Store نصب کن.',
      '۲) از ربات یک کانفیگ بگیر و روی لینک بزن تا کپی بشه.',
      '۳) برنامه رو باز کن؛ «+» و سپس «Clipboard» رو بزن.',
      '۴) پروفایل رو اضافه کن و اتصال رو روشن کن.',
      '۵) پیام iOS برای افزودن VPN Configuration رو با «Allow» تأیید کن.',
      '',
      'اگر برنامه در منطقه‌ی App Store تو در دسترس نبود، از گزینه‌ی جایگزین زیر استفاده کن.',
    ].join('\n'),
    keyboard: {
      inline_keyboard: [
        [
          { text: '⬇️ Hiddify · App Store', url: 'https://apps.apple.com/us/app/hiddify-proxy-vpn/id6596777532' },
          { text: '⬇️ V2Box · App Store', url: 'https://apps.apple.com/app/v2box/id6446814690' },
        ],
        [{ text: '⬇️ Streisand · App Store', url: 'https://apps.apple.com/us/app/streisand/id6450534064' }],
        [{ text: '🎁 دریافت کانفیگ', url: botUrl }],
        [
          { text: '🤖 اندروید', url: `${channelUrl}/7` },
          { text: '🖥 ویندوز', url: `${channelUrl}/11` },
        ],
      ],
    },
  },
  {
    message_id: 11,
    text: [
      '🖥 <b>آموزش اتصال ویندوز</b>',
      '',
      '۱) Hiddify رو فقط از Microsoft Store، winget یا صفحه‌ی رسمی GitHub بگیر.',
      '۲) برنامه رو باز کن و از ربات یک کانفیگ کپی کن.',
      '۳) در Hiddify روی «+» بزن، «Clipboard» رو انتخاب و پروفایل رو اضافه کن.',
      '۴) «Connect» رو بزن و درخواست دسترسی VPN ویندوز رو تأیید کن.',
      '',
      'اگر SmartScreen هشدار داد، اول مطمئن شو فایل را از منبع رسمی گرفته‌ای؛ فایل ناشناس را اجرا نکن.',
      'وصل نشد؟ یک کانفیگ دیگر را امتحان کن و VPNهای هم‌زمان دیگر را خاموش کن.',
    ].join('\n'),
    keyboard: {
      inline_keyboard: [
        [
          { text: '⬇️ Hiddify · GitHub رسمی', url: 'https://github.com/hiddify/hiddify-app/releases/latest' },
          { text: '📖 راهنمای نصب رسمی', url: 'https://hiddify.com/app/How-to-install-Hiddify-app/' },
        ],
        [{ text: '🎁 دریافت کانفیگ', url: botUrl }],
        [
          { text: '🤖 اندروید', url: `${channelUrl}/7` },
          { text: '🍎 آیفون', url: `${channelUrl}/9` },
        ],
      ],
    },
  },
];
