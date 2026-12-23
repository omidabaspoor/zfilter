import { spawn } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { once } from 'node:events';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import net from 'node:net';

const TIMEOUT_MS = 11000;
const CANARIES = [
  { url: 'https://www.gstatic.com/generate_204', expected: [204] },
  { url: 'https://www.cloudflare.com/cdn-cgi/trace', expected: [200] },
];
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function b64decode(s) {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/=]/g, '');
  const pad = s.replace(/=+$/, '');
  const input = pad + '='.repeat((4 - pad.length % 4) % 4);
  const out = [];
  for (let i = 0; i < input.length; i += 4) {
    const a = B64.indexOf(input[i]), b = B64.indexOf(input[i + 1]);
    const c = input[i + 2] === '=' ? 0 : B64.indexOf(input[i + 2]);
    const d = input[i + 3] === '=' ? 0 : B64.indexOf(input[i + 3]);
    if (a < 0 || b < 0 || c < 0 || d < 0) throw new Error('encoding');
    out.push((a << 2) | (b >> 4));
    if (input[i + 2] !== '=') out.push(((b & 15) << 4) | (c >> 2));
    if (input[i + 3] !== '=') out.push(((c & 3) << 6) | d);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(out));
}
function dec(s) { try { return decodeURIComponent(s || ''); } catch { return ''; } }
function parseVmess(link) { return JSON.parse(b64decode(link.slice(8).split('#')[0])); }
function parseSs(link) {
  let body = link.slice(5).split('#')[0];
  let user, server;
  const at = body.lastIndexOf('@');
  if (at >= 0) {
    user = body.slice(0, at); server = body.slice(at + 1).replace(/^\/\//, '');
    if (!user.includes(':')) user = b64decode(user);
  } else {
    const decoded = b64decode(body);
    const i = decoded.lastIndexOf('@');
    if (i < 0) throw new Error('ss_format');
    user = decoded.slice(0, i); server = decoded.slice(i + 1);
  }
  const colon = user.indexOf(':');
  if (colon <= 0) {
    user = b64decode(user);
  }
  const split = user.indexOf(':');
  if (split <= 0 || !server) throw new Error('ss_format');
  const ep = new URL(`ss://${server}`);
  return { method: dec(user.slice(0, split)), password: dec(user.slice(split + 1)), host: ep.hostname, port: Number(ep.port) };
}
function endpoint(link) {
  const scheme = link.slice(0, link.indexOf(':')).toLowerCase();
  if (scheme === 'vmess') {
    const j = parseVmess(link);
    return { scheme, host: String(j.add || j.address || ''), port: Number(j.port), raw: j };
  }
  if (scheme === 'ss') return { scheme, ...parseSs(link) };
  const u = new URL(link);
  return { scheme, host: u.hostname.replace(/^\[|\]$/g, ''), port: Number(u.port), raw: u };
}

export function isPublicIPv4(ip) {
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some(x => !Number.isInteger(x) || x < 0 || x > 255)) return false;
  const [a,b,c] = p;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || (b === 0 && c === 0) || (b === 0 && c === 2) || (b === 88 && c === 99) || (b === 168))) return false;
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  if (a === 255) return false;
  return true;
}

export async function resolvePublicIPv4(host) {
  if (!host || host.length > 253 || /[\s/@?#]/.test(host)) throw new Error('invalid_host');
  const addrs = await lookup(host, { all: true, verbatim: true });
  const public4 = addrs.filter(a => a.family === 4 && isPublicIPv4(a.address));
  if (!public4.length) throw new Error('no_public_ipv4');
  // Pin the connection to a public IPv4 so a malicious source cannot use DNS
  // rebinding to reach loopback, private, link-local or cloud metadata ranges.
  return public4[Math.floor(Math.random() * public4.length)].address;
}

function tlsFor(host, q, reality = false) {
  const name = dec(q.get('sni') || q.get('servername') || host);
  const tls = { enabled: true, server_name: name };
  const alpn = dec(q.get('alpn') || '');
  if (alpn) tls.alpn = alpn.split(',').map(x => x.trim()).filter(Boolean);
  const fp = dec(q.get('fp') || q.get('fingerprint') || (reality ? 'chrome' : ''));
  if (fp) tls.utls = { enabled: true, fingerprint: fp };
  if (reality) {
    const publicKey = dec(q.get('pbk') || q.get('publickey') || '');
    const shortId = dec(q.get('sid') || q.get('shortid') || '');
    if (!publicKey) throw new Error('missing_reality_key');
    tls.reality = { enabled: true, public_key: publicKey, short_id: shortId };
  }
  return tls;
}
function transportFor(type, path, host, q, engine) {
  const t = (type || 'tcp').toLowerCase();
  if (t === 'tcp' || t === 'raw') return undefined;
  if (engine === 'xray') {
    if (t === 'ws') return { network: 'ws', wsSettings: { path: path || '/', headers: host ? { Host: host } : {} } };
    if (t === 'grpc') return { network: 'grpc', grpcSettings: { serviceName: q.get('serviceName') || q.get('servicename') || '' } };
    if (t === 'httpupgrade') return { network: 'httpupgrade', httpupgradeSettings: { host, path: path || '/' } };
    if (t === 'http' || t === 'h2') return { network: 'http', httpSettings: { host: host ? [host] : [], path: path || '/' } };
    if (t === 'xhttp') return { network: 'xhttp', xhttpSettings: { path: path || '/', host, mode: q.get('mode') || 'auto' } };
    throw new Error('unsupported_transport');
  }
  if (t === 'ws') return { type: 'ws', path: path || '/', headers: host ? { Host: host } : undefined };
  if (t === 'grpc') return { type: 'grpc', service_name: q.get('serviceName') || q.get('servicename') || '' };
  if (t === 'httpupgrade') return { type: 'httpupgrade', host: host ? [host] : undefined, path: path || '/' };
  if (t === 'http' || t === 'h2' || t === 'xhttp') return { type: 'http', host: host ? [host] : undefined, path: path || '/' };
  throw new Error('unsupported_transport');
}

export function buildSingBoxConfig(link, pinnedIp, socksPort) {
  const ep = endpoint(link);
  const { scheme, host, port, raw } = ep;
  const outbound = { tag: 'proxy', server: pinnedIp, server_port: port };
  if (scheme === 'vless') {
    outbound.type = 'vless'; outbound.uuid = dec(raw.username);
    if (raw.searchParams.get('flow')) outbound.flow = raw.searchParams.get('flow');
    const security = (raw.searchParams.get('security') || 'none').toLowerCase();
    if (security === 'tls' || security === 'reality') outbound.tls = tlsFor(host, raw.searchParams, security === 'reality');
    outbound.transport = transportFor(raw.searchParams.get('type'), dec(raw.searchParams.get('path')), dec(raw.searchParams.get('host')), raw.searchParams, 'singbox');
  } else if (scheme === 'vmess') {
    outbound.type = 'vmess'; outbound.uuid = String(raw.id); outbound.alter_id = Number(raw.aid || 0); outbound.security = String(raw.scy || 'auto');
    const q = new URLSearchParams();
    for (const k of ['sni','alpn','fp','path','host','serviceName','servicename']) if (raw[k]) q.set(k === 'serviceName' ? 'serviceName' : k, raw[k]);
    if (String(raw.tls || '').toLowerCase() === 'tls') outbound.tls = tlsFor(host, q);
    outbound.transport = transportFor(raw.net, String(raw.path || ''), String(raw.host || ''), q, 'singbox');
  } else if (scheme === 'trojan') {
    outbound.type = 'trojan'; outbound.password = dec(raw.password || raw.username);
    outbound.tls = tlsFor(host, raw.searchParams);
    outbound.transport = transportFor(raw.searchParams.get('type'), dec(raw.searchParams.get('path')), dec(raw.searchParams.get('host')), raw.searchParams, 'singbox');
  } else if (scheme === 'ss') {
    const ss = parseSs(link); outbound.type = 'shadowsocks'; outbound.method = ss.method; outbound.password = ss.password;
  } else if (['hysteria2','hy2'].includes(scheme)) {
    outbound.type = 'hysteria2'; outbound.password = dec(raw.username || raw.password); outbound.tls = tlsFor(host, raw.searchParams);
    const obfs = raw.searchParams.get('obfs');
    if (obfs) outbound.obfs = { type: obfs, password: dec(raw.searchParams.get('obfs-password') || raw.searchParams.get('obfs_password') || '') };
  } else if (scheme === 'tuic') {
    outbound.type = 'tuic'; outbound.uuid = dec(raw.username); outbound.password = dec(raw.password);
    outbound.congestion_control = raw.searchParams.get('congestion_control') || raw.searchParams.get('congestion') || 'bbr';
    outbound.udp_relay_mode = raw.searchParams.get('udp_relay_mode') || 'native'; outbound.tls = tlsFor(host, raw.searchParams);
  } else if (['socks','socks5'].includes(scheme)) {
    outbound.type = 'socks'; outbound.version = '5';
    if (raw.username) { outbound.username = dec(raw.username); outbound.password = dec(raw.password); }
  } else throw new Error('unsupported_protocol');
  for (const k of Object.keys(outbound)) if (outbound[k] === undefined || outbound[k] === '') delete outbound[k];
  return {
    log: { level: 'panic' },
    inbounds: [{ type: 'socks', tag: 'local', listen: '127.0.0.1', listen_port: socksPort }],
    outbounds: [outbound, { type: 'direct', tag: 'direct' }],
    route: { final: 'proxy' },
  };
}

export function buildXrayConfig(link, pinnedIp, socksPort) {
  const ep = endpoint(link);
  const { scheme, host, port, raw } = ep;
  const outbound = { tag: 'proxy', protocol: '', settings: {} };
  let network = 'tcp', stream = {};
  if (scheme === 'vless') {
    outbound.protocol = 'vless';
    const user = { id: dec(raw.username), encryption: 'none' };
    if (raw.searchParams.get('flow')) user.flow = raw.searchParams.get('flow');
    outbound.settings = { address: pinnedIp, port, ...user };
    network = raw.searchParams.get('type') || 'tcp';
    const transport = transportFor(network, dec(raw.searchParams.get('path')), dec(raw.searchParams.get('host')), raw.searchParams, 'xray');
    if (transport) { stream = { ...transport }; network = transport.network; delete stream.network; }
    const security = (raw.searchParams.get('security') || 'none').toLowerCase();
    if (security === 'tls') stream.security = 'tls', stream.tlsSettings = { serverName: dec(raw.searchParams.get('sni') || host), alpn: (raw.searchParams.get('alpn') || '').split(',').filter(Boolean), fingerprint: raw.searchParams.get('fp') || undefined, allowInsecure: false };
    else if (security === 'reality') {
      if (!['tcp','raw','xhttp','grpc'].includes(network.toLowerCase())) throw new Error('unsupported_transport');
      stream.security = 'reality'; stream.realitySettings = { serverName: dec(raw.searchParams.get('sni') || host), fingerprint: raw.searchParams.get('fp') || 'chrome', publicKey: raw.searchParams.get('pbk') || '', shortId: raw.searchParams.get('sid') || '', spiderX: raw.searchParams.get('spx') || '/' };
    }
  } else if (scheme === 'vmess') {
    outbound.protocol = 'vmess';
    outbound.settings = { address: pinnedIp, port, id: String(raw.id), alterId: Number(raw.aid || 0), security: String(raw.scy || 'auto') };
    network = raw.net || 'tcp';
    const q = new URLSearchParams();
    if (raw.host) q.set('host', raw.host); if (raw.path) q.set('path', raw.path); if (raw.sni) q.set('sni', raw.sni); if (raw.fp) q.set('fp', raw.fp); if (raw.alpn) q.set('alpn', raw.alpn);
    const transport = transportFor(network, String(raw.path || ''), String(raw.host || ''), q, 'xray');
    if (transport) { stream = { ...transport }; network = transport.network; delete stream.network; }
    if (String(raw.tls || '').toLowerCase() === 'tls') stream.security = 'tls', stream.tlsSettings = { serverName: String(raw.sni || host), alpn: String(raw.alpn || '').split(',').filter(Boolean), fingerprint: raw.fp || undefined, allowInsecure: false };
  } else if (scheme === 'trojan') {
    outbound.protocol = 'trojan'; outbound.settings = { address: pinnedIp, port, password: dec(raw.password || raw.username) };
    network = raw.searchParams.get('type') || 'tcp';
    const transport = transportFor(network, dec(raw.searchParams.get('path')), dec(raw.searchParams.get('host')), raw.searchParams, 'xray');
    if (transport) { stream = { ...transport }; network = transport.network; delete stream.network; }
    stream.security = 'tls'; stream.tlsSettings = { serverName: dec(raw.searchParams.get('sni') || host), alpn: (raw.searchParams.get('alpn') || '').split(',').filter(Boolean), fingerprint: raw.searchParams.get('fp') || undefined, allowInsecure: false };
  } else if (scheme === 'ss') {
    const ss = parseSs(link); outbound.protocol = 'shadowsocks'; outbound.settings = { address: pinnedIp, port, method: ss.method, password: ss.password };
  } else if (['socks','socks5'].includes(scheme)) {
    outbound.protocol = 'socks'; outbound.settings = { address: pinnedIp, port, ...(raw.username ? { user: dec(raw.username), pass: dec(raw.password) } : {}) };
  } else throw new Error('unsupported_protocol');
  stream.network = network;
  outbound.streamSettings = stream;
  return {
    log: { loglevel: 'none' },
    inbounds: [{ listen: '127.0.0.1', port: socksPort, protocol: 'socks', tag: 'local', settings: { auth: 'noauth', udp: false } }],
    outbounds: [outbound, { protocol: 'freedom', tag: 'direct' }],
    routing: { rules: [{ type: 'field', inboundTag: ['local'], outboundTag: 'proxy' }] },
  };
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
async function waitForPort(port, proc, ms = 2500) {
  const end = Date.now() + ms;
  while (Date.now() < end && proc.exitCode === null) {
    const ok = await new Promise(resolve => {
      const s = net.connect({ host: '127.0.0.1', port });
      s.once('connect', () => { s.destroy(); resolve(true); });
      s.once('error', () => resolve(false));
      s.setTimeout(100, () => { s.destroy(); resolve(false); });
    });
    if (ok) return true;
    await sleep(50);
  }
  return false;
}
async function tryCanaries(port) {
  const started = Date.now();
  return new Promise(resolve => {
    let pending = CANARIES.length;
    let settled = false;
    const children = [];
    const timers = [];
    const finish = result => {
      if (settled) return;
      settled = true;
      for (const timer of timers) clearTimeout(timer);
      for (const child of children) if (child.exitCode === null) child.kill('SIGKILL');
      resolve(result);
    };
    CANARIES.forEach(({ url, expected }, index) => {
      let output = '';
      let completed = false;
      const complete = code => {
        if (completed || settled) return;
        completed = true;
        clearTimeout(timers[index]);
        if (expected.includes(code)) return finish({ code, latency_ms: Date.now() - started });
        pending--;
        if (!pending) finish(null);
      };
      const child = spawn('curl', ['--silent','--show-error','--max-time','7','--connect-timeout','4','--socks5-hostname',`127.0.0.1:${port}`,'--output','/dev/null','--write-out','%{http_code}',url], { stdio: ['ignore','pipe','ignore'] });
      children.push(child);
      child.stdout.on('data', data => { output += data.toString(); });
      timers[index] = setTimeout(() => { child.kill('SIGKILL'); complete(0); }, 8000);
      child.once('close', rc => complete(rc === 0 ? Number(output) : 0));
      child.once('error', () => complete(0));
    });
  });
}

async function runCore(binary, args, config, port) {
  const dir = await mkdtemp(join(tmpdir(), 'zf-probe-'));
  const file = join(dir, 'config.json');
  await writeFile(file, JSON.stringify(config));
  let proc;
  const timer = setTimeout(() => proc?.kill('SIGKILL'), TIMEOUT_MS);
  try {
    proc = spawn(binary, [...args, file], { stdio: 'ignore', env: { ...process.env, GODEBUG: 'netdns=go' } });
    proc.on('error', () => {});
    const started = await waitForPort(port, proc);
    if (!started) return { status: 'fail', reason: 'core_start' };
    const probe = await tryCanaries(port);
    return probe ? { status: 'pass', latency_ms: probe.latency_ms } : { status: 'fail', reason: 'probe_timeout' };
  } catch { return { status: 'error', reason: 'runner_error' }; }
  finally {
    clearTimeout(timer);
    if (proc && proc.exitCode === null) { proc.kill('SIGTERM'); await Promise.race([once(proc, 'close').catch(() => {}), sleep(300)]); if (proc.exitCode === null) proc.kill('SIGKILL'); }
    await rm(dir, { recursive: true, force: true });
  }
}

export async function testCandidate(row, i = 0) {
  let ep;
  try { ep = endpoint(row.url); }
  catch { return { hash: row.hash, singbox: 'error', xray: 'unsupported', reason: 'parse' }; }
  let pinned;
  try { pinned = await resolvePublicIPv4(ep.host); }
  catch (e) { return { hash: row.hash, singbox: 'fail', xray: 'fail', reason: String(e.message || 'dns').slice(0,80) }; }
  const sbPort = 24000 + (i % 1000) * 2;
  const xrPort = sbPort + 1;
  const runEngine = async (binary, args, buildConfig, port) => {
    try { return await runCore(binary, args, buildConfig(row.url, pinned, port), port); }
    catch (e) {
      const message = String(e?.message || 'engine_error');
      if (message.includes('unsupported_protocol') || message.includes('unsupported_transport')) return { status: 'unsupported', reason: 'unsupported' };
      return { status: 'error', reason: message.slice(0, 80) };
    }
  };
  // Both cores test the same pinned endpoint independently and concurrently;
  // their local SOCKS listeners use distinct per-row ports.
  const [sb, xr] = await Promise.all([
    runEngine('sing-box', ['run', '-c'], buildSingBoxConfig, sbPort),
    runEngine('xray', ['run', '-c'], buildXrayConfig, xrPort),
  ]);
  return {
    hash: row.hash,
    singbox: sb.status,
    xray: xr.status,
    latency_ms: Math.min(...[sb, xr].filter(r => r.status === 'pass' && Number.isFinite(r.latency_ms)).map(r => r.latency_ms), 120000),
    reason: sb.status === 'fail' ? sb.reason : xr.status === 'fail' ? xr.reason : '',
  };
}

export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const base = process.env.WORKER_URL?.replace(/\/$/, '');
  const token = process.env.WORKER_TEST_KEY;
  if (!base || !token) { console.error('Missing runner secrets.'); process.exit(2); }
  const headers = { Authorization: `Bearer ${token}` };
  let rows;
  try {
    const res = await fetch(`${base}/quality/next?limit=40`, { headers, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`candidate_api_${res.status}`);
    ({ rows } = await res.json());
  } catch (e) { console.error('Could not get test batch:', e.message); process.exit(1); }
  if (!rows?.length) { console.log('No due candidates.'); process.exit(0); }
  const reports = await mapLimit(rows, 4, testCandidate);
  try {
    const res = await fetch(`${base}/quality/report`, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ results: reports }), signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`report_api_${res.status}`);
    const summary = await res.json();
    const outcomes = {};
    const reasons = {};
    for (const report of reports) {
      const pair = `${report.singbox}/${report.xray}`;
      outcomes[pair] = (outcomes[pair] || 0) + 1;
      if (report.reason) reasons[report.reason] = (reasons[report.reason] || 0) + 1;
    }
    console.log(JSON.stringify({
      checked: summary.updated,
      activated: summary.activated,
      active: summary.active,
      outcomes,
      reasons,
    }));
  } catch (e) { console.error('Could not submit test results:', e.message); process.exit(1); }
}
