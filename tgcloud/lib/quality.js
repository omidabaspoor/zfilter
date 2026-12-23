// Structural candidate validation only. A passing result is NOT a live connection test.
// Never write credentials/URLs into logs; return codes only.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decode64(input) {
  const s = String(input || '').replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/=]/g, '');
  if (!s || s.length % 4 === 1) throw new Error('base64');
  const padded = s.replace(/=+$/, '') + '='.repeat((4 - s.replace(/=+$/, '').length % 4) % 4);
  const out = [];
  for (let i = 0; i < padded.length; i += 4) {
    const a = B64.indexOf(padded[i]), b = B64.indexOf(padded[i + 1]);
    const c = padded[i + 2] === '=' ? 0 : B64.indexOf(padded[i + 2]);
    const d = padded[i + 3] === '=' ? 0 : B64.indexOf(padded[i + 3]);
    if (a < 0 || b < 0 || c < 0 || d < 0) throw new Error('base64');
    out.push((a << 2) | (b >> 4));
    if (padded[i + 2] !== '=') out.push(((b & 15) << 4) | (c >> 2));
    if (padded[i + 3] !== '=') out.push(((c & 3) << 6) | d);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(out));
}

function parsePort(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : 0;
}
function validHost(host) {
  if (!host || host.length > 253 || /[\s/@?#]/.test(host)) return false;
  if (host.startsWith('[') && host.endsWith(']')) return host.length > 2;
  return /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(host) && !host.includes('..');
}
function decodeUser(v) { try { return decodeURIComponent(v); } catch { return ''; } }
function result(ok, protocol, reason = '') { return { ok, protocol, reason }; }

function parseVmess(raw) {
  const payload = raw.slice(raw.indexOf('://') + 3).split('#')[0];
  const j = JSON.parse(decode64(payload));
  const host = String(j.add || j.address || '').trim();
  const port = parsePort(j.port);
  if (!validHost(host) || !port || !UUID.test(String(j.id || ''))) return result(false, 'vmess', 'vmess_fields');
  const net = String(j.net || 'tcp').toLowerCase();
  if (!['tcp', 'ws', 'grpc', 'h2', 'http', 'kcp', 'quic', 'httpupgrade', 'xhttp'].includes(net)) return result(false, 'vmess', 'transport');
  return result(true, 'vmess');
}

function parseSs(raw) {
  const body = raw.slice(5).split('#')[0];
  if (!body) return result(false, 'ss', 'empty');
  // SIP002: method:password@host:port; also accept base64(method:password@host:port).
  let decoded = body;
  if (!body.includes('@')) {
    try { decoded = decode64(body.replace(/\/$/, '')); }
    catch { return result(false, 'ss', 'base64'); }
  }
  const at = decoded.lastIndexOf('@');
  if (at < 1) return result(false, 'ss', 'userinfo');
  const auth = decoded.slice(0, at);
  const server = decoded.slice(at + 1).replace(/^\/\//, '');
  let method = '', password = '';
  const colon = auth.indexOf(':');
  if (colon > 0) { method = decodeUser(auth.slice(0, colon)); password = decodeUser(auth.slice(colon + 1)); }
  else {
    try {
      const pair = decode64(auth).split(':');
      method = pair.shift() || '';
      password = pair.join(':');
    } catch { return result(false, 'ss', 'userinfo'); }
  }
  try {
    const u = new URL('ss://' + server);
    if (!method || !password || !validHost(u.hostname) || !parsePort(u.port)) return result(false, 'ss', 'fields');
    return result(true, 'ss');
  } catch { return result(false, 'ss', 'url'); }
}

function parseSsr(raw) {
  try {
    const body = decode64(raw.slice(6).split('#')[0]);
    const m = body.match(/^(.+?):(\d+):([^:]+):([^:]+):([^:]+):([^/]+)\//);
    if (!m || !validHost(m[1]) || !parsePort(m[2])) return result(false, 'ssr', 'fields');
    const params = new URLSearchParams(body.slice(m[0].length));
    const password = params.get('remarks') || params.get('protoparam') || params.get('obfsparam');
    // SSR password is base64 before /?; strict decode to catch truncated payloads.
    const passPart = m[6].replace(/\/$/, '');
    if (!passPart) return result(false, 'ssr', 'password');
    decode64(passPart);
    return result(true, 'ssr');
  } catch { return result(false, 'ssr', 'encoding'); }
}

function parseUrl(raw, scheme) {
  try {
    const u = new URL(raw);
    const host = u.hostname;
    const port = parsePort(u.port);
    if (!validHost(host) || !port) return result(false, scheme, 'endpoint');
    const username = decodeUser(u.username);
    const password = decodeUser(u.password);
    if (scheme === 'vless' && !UUID.test(username)) return result(false, scheme, 'uuid');
    if (scheme === 'tuic' && !UUID.test(username)) return result(false, scheme, 'uuid');
    if (scheme === 'trojan' && !password && !username) return result(false, scheme, 'credential');
    if ((scheme === 'hysteria2' || scheme === 'hy2') && !username && !password) return result(false, scheme, 'credential');
    if (scheme === 'hysteria' && !username && !password && !u.searchParams.get('auth') && !u.searchParams.get('auth_str')) return result(false, scheme, 'credential');
    const security = (u.searchParams.get('security') || '').toLowerCase();
    if (scheme === 'vless' && security && !['none', 'tls', 'reality'].includes(security)) return result(false, scheme, 'security');
    return result(true, scheme === 'hy2' ? 'hysteria2' : scheme);
  } catch { return result(false, scheme, 'url'); }
}

const SUPPORTED = new Set(['vless', 'vmess', 'trojan', 'ss', 'ssr', 'hysteria', 'hysteria2', 'hy2', 'tuic', 'socks', 'socks5']);

export function validateShareLink(raw) {
  if (typeof raw !== 'string' || raw.length < 12 || raw.length > 8192) return result(false, 'unknown', 'length');
  const cleaned = raw.trim();
  const scheme = (cleaned.match(/^([a-z0-9+.-]+):\/\//i) || [])[1]?.toLowerCase();
  if (!scheme || !SUPPORTED.has(scheme)) return result(false, scheme || 'unknown', 'unsupported');
  if (scheme === 'vmess') {
    try { return parseVmess(cleaned); } catch { return result(false, 'vmess', 'encoding'); }
  }
  if (scheme === 'ss') return parseSs(cleaned);
  if (scheme === 'ssr') return parseSsr(cleaned);
  return parseUrl(cleaned, scheme);
}

export function supportedShareSchemes() { return [...SUPPORTED]; }
