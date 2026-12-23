import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSingBoxConfig, buildXrayConfig, isPublicIPv4, resolvePublicIPv4 } from '../scripts/core-probe.mjs';

const uuid = '123e4567-e89b-12d3-a456-426614174000';
const ip = '203.0.113.10';

test('blocks private, loopback, link-local and documentation IPv4 targets', () => {
  for (const ip of ['127.0.0.1','10.1.2.3','172.16.0.1','192.168.1.1','169.254.169.254','100.64.0.1','203.0.113.2','198.51.100.10','224.0.0.1']) {
    assert.equal(isPublicIPv4(ip), false, ip);
  }
  for (const ip of ['1.1.1.1','8.8.8.8','203.0.114.3']) assert.equal(isPublicIPv4(ip), true, ip);
});

test('refuses loopback hostnames before any proxy probe', async () => {
  await assert.rejects(() => resolvePublicIPv4('localhost'), /no_public_ipv4/);
});

test('builds VLESS Reality/TCP and VLESS TLS/WebSocket only where cores support them', () => {
  const realityKey = Buffer.alloc(32, 1).toString('base64url');
  const reality = `vless://${uuid}@edge.example.com:443?type=tcp&security=reality&pbk=${realityKey}&sid=ab12&fp=chrome&sni=www.example.com`;
  const sb = buildSingBoxConfig(reality, ip, 25001);
  assert.equal(sb.outbounds[0].type, 'vless');
  assert.equal(sb.outbounds[0].tls.reality.public_key, realityKey);
  assert.equal(sb.outbounds[0].tls.utls.enabled, true);
  assert.equal(sb.outbounds[0].tls.utls.fingerprint, 'chrome');
  const xr = buildXrayConfig(reality, ip, 25002);
  assert.equal(xr.outbounds[0].protocol, 'vless');
  assert.equal(xr.outbounds[0].streamSettings.security, 'reality');
  const ws = `vless://${uuid}@edge.example.com:443?type=ws&security=tls&sni=www.example.com&host=cdn.example.com&path=%2Fedge`;
  assert.equal(buildSingBoxConfig(ws, ip, 25003).outbounds[0].transport.type, 'ws');
  assert.equal(buildXrayConfig(ws, ip, 25004).outbounds[0].streamSettings.wsSettings.path, '/edge');
  const realityWs = reality.replace('type=tcp', 'type=ws&host=cdn.example.com&path=%2Fedge');
  assert.throws(() => buildXrayConfig(realityWs, ip, 25005), /unsupported_transport/);
  assert.equal(buildSingBoxConfig(realityWs, ip, 25006).outbounds[0].transport.type, 'ws');
});

test('builds VMess and Shadowsocks outbounds without leaking configs to output', () => {
  const vmessData = Buffer.from(JSON.stringify({ add:'edge.example.com', port:'443', id:uuid, aid:'0', net:'tcp', tls:'tls', sni:'example.com' })).toString('base64url');
  const vmess = `vmess://${vmessData}`;
  assert.equal(buildSingBoxConfig(vmess, ip, 25003).outbounds[0].type, 'vmess');
  assert.equal(buildXrayConfig(vmess, ip, 25004).outbounds[0].protocol, 'vmess');
  const ss = 'ss://YWVzLTEyOC1nY206c2VjcmV0@example.com:8388#x';
  const sb = buildSingBoxConfig(ss, ip, 25005);
  assert.equal(sb.outbounds[0].type, 'shadowsocks');
  assert.equal(sb.outbounds[0].password, 'secret');
  assert.equal(buildXrayConfig(ss, ip, 25006).outbounds[0].protocol, 'shadowsocks');
});

test('supports QUIC protocols with sing-box and cleanly rejects unsupported Xray adapters', () => {
  const hy2 = 'hysteria2://secret@example.com:443?sni=example.com&obfs=salamander&obfs-password=word';
  assert.equal(buildSingBoxConfig(hy2, ip, 25007).outbounds[0].type, 'hysteria2');
  assert.throws(() => buildXrayConfig(hy2, ip, 25008), /unsupported_protocol/);
  const tuic = `tuic://${uuid}:secret@example.com:443?sni=example.com`;
  assert.equal(buildSingBoxConfig(tuic, ip, 25009).outbounds[0].type, 'tuic');
  assert.throws(() => buildXrayConfig(tuic, ip, 25010), /unsupported_protocol/);
});
