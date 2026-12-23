// شیم سازگار با SDK تلگرام سرورلس — روی Cloudflare Workers با KV اجرا میشه
let KV = null;
let BOT_TOKEN = '';

export function setKV(kv) { KV = kv; }
export function setBotToken(t) { BOT_TOKEN = t; }

export class BotApiError extends Error {
  constructor(description, code) { super(description); this.description = description; this.code = code; }
}

// api.sendMessage / api.getChat / ... → Bot API واقعی
export const api = new Proxy({}, {
  get: (_, method) => async (params) => {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!data.ok) throw new BotApiError(data.description || 'api error', data.error_code);
    return data.result;
  },
});

// kv سازگار با SDK: get/set/delete — مقدارها JSON، ttl به ثانیه
export const kv = {
  async get(key) {
    const s = await KV.get(key);
    if (s == null) return null;
    try { return JSON.parse(s); } catch { return null; }
  },
  async set(key, value, opts = {}) {
    const put = { value: JSON.stringify(value) };
    if (opts.ttl) put.expirationTtl = Math.max(60, Math.ceil(opts.ttl));
    await KV.put(key, put.value, opts.ttl ? { expirationTtl: put.expirationTtl } : undefined);
    return true;
  },
  async delete(key) { return (await KV.delete(key)) !== undefined; },
};

// در Workers کرون خودِ پلتفرمه؛ enqueue لازم نیست
export const tasks = {
  async enqueue() { throw new Error('tasks not available on workers'); },
};
export class TaskError extends Error {}
export class EndpointError extends Error {}
export class CacheError extends Error {}
export const cache = kv;
export class InputFile { constructor(b, n) { this.b = b; this.n = n; } }

// fetch سراسری Workers — فقط برای سازگاری با ایمپورت 'sdk'
export const fetch = (...args) => globalThis.fetch(...args);

// آدرس عمومی سرور (برای دکمه‌های https)
let ORIGIN = 'https://zfilter-bot.omidabaspor182.workers.dev';
export function setOrigin(o) { if (o && /^https:/.test(o)) ORIGIN = o; }
export function getOrigin() { return ORIGIN; }
