import test from 'node:test';
import assert from 'node:assert/strict';
import { validateShareLink } from '../tgcloud/lib/quality.js';
import { SOURCES, extractConfigs, rename, countryFrom, secFrom, nameFor, formatPost, keyboard, allImportKeyboard } from '../tgcloud/lib/parse.js';

const uuid = '123e4567-e89b-12d3-a456-426614174000';
const enc = value => Buffer.from(value, 'utf8').toString('base64url');

test('accepts structurally valid VLESS, Trojan, Hysteria2, TUIC and SOCKS links', () => {
  const links = [
    `vless://${uuid}@example.com:443?type=ws&security=tls&sni=example.com#test`,
    'trojan://secret@example.com:443?sni=example.com#test',
    'hysteria2://secret@example.com:443?sni=example.com#test',
    `tuic://${uuid}:secret@example.com:443?sni=example.com#test`,
    'socks5://user:secret@example.com:1080#test',
  ];
  for (const link of links) assert.equal(validateShareLink(link).ok, true, link.split(':')[0]);
});

test('accepts VMess JSON only when endpoint and UUID are complete', () => {
  const json = JSON.stringify({ v: '2', add: 'example.com', port: '443', id: uuid, net: 'tcp' });
  assert.deepEqual(validateShareLink(`vmess://${enc(json)}`), { ok: true, protocol: 'vmess', reason: '' });
  const broken = JSON.stringify({ add: 'example.com', port: 443, id: 'not-a-uuid' });
  assert.equal(validateShareLink(`vmess://${enc(broken)}`).ok, false);
});

test('accepts common Shadowsocks URI forms and SSR payload', () => {
  assert.equal(validateShareLink('ss://YWVzLTEyOC1nY206cGFzcw@example.com:443#test').ok, true);
  assert.equal(validateShareLink('ss://YWVzLTEyOC1nY206cGFzcw').ok, false); // no endpoint
  const ssrPayload = 'example.com:443:origin:aes-128-cfb:plain:YWJj/';
  assert.equal(validateShareLink(`ssr://${enc(ssrPayload)}`).ok, true);
});

test('rejects malformed endpoints, credentials and unsupported schemes', () => {
  assert.equal(validateShareLink(`vless://${uuid}@example.com:70000?security=tls`).ok, false);
  assert.equal(validateShareLink('trojan://@example.com:443').ok, false);
  assert.equal(validateShareLink('hysteria2://example.com:443').ok, false);
  assert.equal(validateShareLink('wireguard://example.com:443').reason, 'unsupported');
  assert.equal(validateShareLink('vless://').ok, false);
});

test('personalizes display names without changing proxy endpoints or credentials', () => {
  const original = `vless://${uuid}@edge.example.com:443?type=ws&security=tls&sni=www.example.com&path=%2Fedge#🇩🇪 Germany`;
  const changed = rename(original, 0, 4);
  assert.ok(changed.includes('ZFilter'));
  assert.ok(changed.includes(encodeURIComponent('ZFilter · 🇩🇪')));
  for (const part of ['vless://', `${uuid}@edge.example.com:443`, 'sni=www.example.com', 'path=%2Fedge']) assert.ok(changed.includes(part));
  assert.equal(countryFrom(original).name, 'آلمان');
  assert.equal(secFrom(original), 'TLS·WS');
  assert.equal(nameFor(original, 1, 4).includes('۲'), true);

  const vmessJson = JSON.stringify({ v:'2', add:'edge.example.com', port:'443', id:uuid, aid:'0', net:'tcp', tls:'tls' });
  const vmess = `vmess://${enc(vmessJson)}#old-name`;
  const customized = rename(vmess, 1, 2);
  const payload = JSON.parse(Buffer.from(customized.slice(8), 'base64').toString('utf8'));
  assert.equal(payload.ps.includes('ZFilter'), true);
  assert.equal(payload.add, 'edge.example.com');
  assert.equal(payload.id, uuid);
});

test('includes verified high-yield Alpha and public config feeds', () => {
  const names = new Set(SOURCES.map(source => source.name));
  for (const name of ['V2ray_Alpha', 'ProxyMtAlpha', 'V2rayConfigList', 'v2ray_free_conf']) {
    assert.equal(names.has(name), true, name);
  }
});

test('extracts supported families without truncating scheme prefixes', () => {
  const ssr = enc('example.com:443:origin:aes-128-cfb:plain:YWJj/');
  const text = `vless://${uuid}@example.com:443?security=tls&type=ws&path=%2Fsuperlongpathname trojan://long-password@example.net:443?sni=example.net&security=tls ssr://${ssr} ss://YWVzLTEyOC1nY206cGFzc3dvcmQ@example.org:443#some-long-remark hysteria2://long-password@example.io:443?sni=example.io tuic://${uuid}:long-password@example.co:443?sni=example.co`;
  const found = extractConfigs(text);
  assert.equal(found.length, 6);
  assert.ok(found[2].startsWith('ssr://'));
  assert.ok(found[4].startsWith('hysteria2://'));
});

test('rename makes bare VLESS parseable by v2rayNG and stringifies VMess fields', () => {
  const bare = rename(`vless://${uuid}@edge.example.com:443#old`, 0, 1);
  assert.ok(bare.includes(`vless://${uuid}@edge.example.com:443?encryption=none#`));
  assert.equal(validateShareLink(bare).ok, true);

  const vmessJson = JSON.stringify({ v: '2', add: 'edge.example.com', port: 443, id: uuid, aid: 0, net: 'tcp', tls: 'tls', insecure: true, alpn: ['h2', 'http/1.1'] });
  const customized = rename(`vmess://${enc(vmessJson)}`, 0, 1);
  const payload = JSON.parse(Buffer.from(customized.slice(8), 'base64').toString('utf8'));
  assert.equal(payload.port, '443');
  assert.equal(payload.insecure, '1');
  assert.equal(payload.alpn, 'h2,http/1.1');
});

test('channel post: clean header, newline copy block and per-config import buttons', () => {
  const a = `vless://${uuid}@a.example.com:443?type=tcp&security=tls#one`;
  const b = `vless://${uuid}@b.example.com:443?type=tcp&security=tls#two`;
  const post = formatPost([a, b], 2, '۴ دی ۱۴۰۵');
  const lines = post.split('\n');
  assert.equal(lines[0], '<b>⚡️ Z Filter | ۲ کانفیگ رایگان</b>');
  assert.equal(lines[1], '📅 ۴ دی ۱۴۰۵');
  assert.ok(post.includes('برای کپی، روی کانفیگ‌ها بزنید؛ همه با هم کپی می‌شوند'));
  const ea = a.replace(/&/g, '&amp;'), eb = b.replace(/&/g, '&amp;');
  assert.ok(post.includes(`<blockquote expandable><code>${ea}\n${eb}</code></blockquote>`));
  assert.ok(post.includes('href="https://t.me/zfilterngbot"'));
  assert.ok(post.includes('ربات Z Filter'));
  // Simulate v2rayNG clipboard import, which splits the clipboard by lines.
  const code = post.match(/<code>([\s\S]*?)<\/code>/)[1].replace(/&amp;/g, '&');
  assert.deepEqual(code.split('\n'), [a, b]);

  const kb = keyboard([a, b], 'https://worker.example');
  assert.equal(kb.length, 2);
  assert.equal(kb[0][0].text, '📲 ایمپورت همه · v2rayNG');
  assert.equal(kb[0][1].text, '📦 ایمپورت همه · V2Box');
  assert.ok(kb[0][0].url.startsWith('https://worker.example/go?app=v2rayng&u='));
  assert.ok(kb[0][1].url.startsWith('https://worker.example/go?app=v2box&u='));
  const decoded = Buffer.from(new URL(kb[0][0].url).searchParams.get('u'), 'base64url').toString('utf8');
  assert.equal(decoded, `${a}\n${b}`);
  assert.equal(kb[1][0].url, 'https://t.me/zfilterngbot?start=free');
  assert.ok(kb[1][1].url.startsWith('https://t.me/share/url?'));
});

test('bot batch keyboard imports every config with one button per app', () => {
  const a = `vless://${uuid}@a.example.com:443?type=tcp&security=tls#one`;
  const b = `vless://${uuid}@b.example.com:443?type=tcp&security=tls#two`;
  const kb = allImportKeyboard([a, b], 'https://worker.example');
  assert.equal(kb.length, 2);
  assert.equal(kb[0][0].text, '📲 ایمپورت همه · v2rayNG');
  assert.equal(kb[0][1].text, '📦 ایمپورت همه · V2Box');
  const decoded = Buffer.from(new URL(kb[0][0].url).searchParams.get('u'), 'base64url').toString('utf8');
  assert.equal(decoded, `${a}\n${b}`);
  assert.equal(kb[1][0].callback_data, 'more');
  assert.deepEqual(allImportKeyboard([], 'https://worker.example'), [[{ text: '🎁 کانفیگ بعدی', callback_data: 'more' }]]);
});
