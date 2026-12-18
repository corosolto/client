import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { criaProxy, WORKER } from '../proxy-api.mjs';

const CONTA = '0123456789abcdef0123456789abcdef';
const TOKEN = 'token-real-que-nao-pode-vazar';
const SCRIPT = fileURLToPath(new URL('../proxy-api.mjs', import.meta.url));
const W = `/client/v4/accounts/${CONTA}/workers/scripts/${WORKER}`;
const WW = `/client/v4/accounts/${CONTA}/workers/workers/${WORKER}`;

async function upstreamFalso({ atraso = 0, resultado = (req) => ({ ok: req.url }), status = 200, perde = false } = {}) {
  const pedidos = [];
  const server = http.createServer((req, res) => {
    const partes = [];
    req.on('data', (c) => partes.push(c));
    req.on('end', () => {
      pedidos.push({ metodo: req.method, url: req.url, auth: req.headers.authorization, corpo: Buffer.concat(partes).toString() });
      setTimeout(() => {
        if (perde) { req.socket.destroy(); return; }
        res.writeHead(status, { 'content-type': 'application/json', 'set-cookie': 'x=1' });
        res.end(JSON.stringify({ success: status < 300, result: resultado(req), errors: [], messages: [] }));
      }, atraso);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { pedidos, url: `http://127.0.0.1:${server.address().port}/client/v4`, fecha: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) };
}

function pede(porta, metodo, caminho, { auth, corpo } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: porta, method: metodo, path: caminho, headers: auth ? { authorization: auth } : {} }, (res) => {
      const partes = [];
      res.on('data', (c) => partes.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, corpo: Buffer.concat(partes).toString() }));
    });
    req.on('error', reject);
    req.end(corpo);
  });
}

async function cenario(t, { perfil = 'upload', atraso = 0, timeoutMs, estado, upstream = {} } = {}) {
  const up = await upstreamFalso({ atraso, ...upstream });
  const dir = mkdtempSync(path.join(os.tmpdir(), 'proxy-api-'));
  const linhas = [];
  const proxy = criaProxy({
    perfil, conta: CONTA, token: TOKEN, upstream: up.url,
    registro: path.join(dir, 'registro.log'), estado: estado || path.join(dir, 'estado'), timeoutMs, log: (l) => linhas.push(l),
  });
  const porta = await proxy.escuta();
  t.after(async () => { await proxy.fecha(); await up.fecha(); });
  const chave = `Bearer ${proxy.chave}`;
  return { up, proxy, porta, chave, linhas, dir, registro: () => readFileSync(path.join(dir, 'registro.log'), 'utf8') };
}

test('repassa chamada da lista com o token real e devolve a resposta', async (t) => {
  const c = await cenario(t);
  const r = await pede(c.porta, 'GET', `/client/v4/accounts/${CONTA}/workers/services/${WORKER}`, { auth: c.chave });
  assert.equal(r.status, 200);
  assert.equal(c.up.pedidos.length, 1);
  assert.equal(c.up.pedidos[0].auth, `Bearer ${TOKEN}`);
  assert.equal(c.up.pedidos[0].url, `/client/v4/accounts/${CONTA}/workers/services/${WORKER}`);
  assert.equal(r.headers['set-cookie'], undefined);
  for (const caminho of [`${WW}/versions/latest`, `${W}/deployments`, `${WW}/versions?page=1&per_page=100`]) {
    assert.equal((await pede(c.porta, 'GET', caminho, { auth: c.chave })).status, 200, caminho);
  }
  assert.equal(c.up.pedidos.length, 4);
  assert.deepEqual(c.proxy.recusas, []);
});

test('recusa tudo fora da lista sem tocar o upstream', async (t) => {
  const c = await cenario(t);
  const fora = [
    ['PATCH', `${W}/script-settings`],
    ['GET', `${W}/script-settings`],
    ['PUT', W],
    ['DELETE', W],
    ['POST', `${W}/deployments`],
    ['GET', `${W}/deployments?page=2`],
    ['GET', `${WW}/versions/latest?include=modules`],
    ['PATCH', `${WW}/versions/latest`],
    ['GET', `${WW}/versions/${'a'.repeat(8)}`],
    ['GET', `${WW}/deployments`],
    ['PUT', `${W}/schedules`],
    ['PUT', `${W}/subdomain`],
    ['POST', `/client/v4/accounts/${CONTA}/workers/domains/records`],
    ['GET', `/client/v4/zones/abc/workers/routes`],
    ['PATCH', `/client/v4/accounts/${CONTA}/workers/services/${WORKER}`],
    ['GET', `/client/v4/accounts/${CONTA}/workers/scripts/csb-prod/versions`],
    ['GET', `${W}/versions?page=1&per_page=25`],
    ['GET', `${W}/versions?deployable=true`],
    ['GET', `/client/v4/accounts/${CONTA}/workers/workers/csb-prod/versions`],
    ['POST', `${WW}/versions`],
    ['POST', `/client/v4/accounts/${CONTA}/r2/buckets`],
    ['GET', `/client/v4/accounts/${CONTA}/r2/buckets/corosolto-private/objects/x`],
    ['GET', `/client/v4/accounts/ffffffffffffffffffffffffffffffff/workers/services/${WORKER}`],
    ['GET', `${W}/../../csb-prod/versions`],
    ['GET', `${W}/%2e%2e/versions`],
    ['GET', `/accounts/${CONTA}/workers/services/${WORKER}`],
  ];
  for (const [m, p] of fora) {
    const r = await pede(c.porta, m, p, { auth: c.chave, corpo: m === 'GET' ? undefined : '{}' });
    assert.equal(r.status, 403, `${m} ${p}`);
    assert.equal(JSON.parse(r.corpo).success, false);
  }
  assert.equal(c.up.pedidos.length, 0);
  assert.equal(c.proxy.recusas.length, fora.length);
  assert.equal(c.registro().split('\n').filter((l) => l.includes('RECUSADO')).length, fora.length);
});

test('recusa query fora da lista e chave ausente ou errada', async (t) => {
  const c = await cenario(t);
  assert.equal((await pede(c.porta, 'GET', `${WW}/versions?page=1&force=true`, { auth: c.chave })).status, 403);
  assert.equal((await pede(c.porta, 'GET', `${WW}/versions?page=1&page=2`, { auth: c.chave })).status, 403);
  assert.equal((await pede(c.porta, 'GET', `${WW}/versions?page=1`)).status, 403);
  assert.equal((await pede(c.porta, 'GET', `${WW}/versions?page=1`, { auth: `Bearer ${TOKEN}` })).status, 403);
  assert.equal((await pede(c.porta, 'GET', `${WW}/versions?page=2&per_page=100`, { auth: c.chave })).status, 200);
  assert.equal(c.up.pedidos.length, 1);
  assert.equal(c.proxy.recusas.length, 4);
});

test('rota sem query recusa qualquer `?`, e rota com query recusa separador ou par vazio', async (t) => {
  const c = await cenario(t);
  const vazias = [
    `${WW}/versions/latest?`, `${W}/deployments?&`, `${W}/deployments?`, `${W}/secrets?=`,
    `/client/v4/accounts/${CONTA}/workers/services/${WORKER}?&&`, `${WW}/versions/latest#x`,
    `${WW}/versions?`, `${WW}/versions?&page=1&per_page=100`, `${WW}/versions?page=1&&per_page=100`,
    `${WW}/versions?page=1&per_page=100&`, `${WW}/versions?page`, `${WW}/versions?=1&page=1`, `${WW}/versions?page=1=2`,
    `${W}/versions?bindings_inherit=strict&`, `${WW}/versions?page=1&per_page=100#x`,
  ];
  for (const caminho of vazias) {
    const r = await pede(c.porta, caminho.startsWith(`${W}/versions`) ? 'POST' : 'GET', caminho, { auth: c.chave, corpo: '' });
    assert.equal(r.status, 403, caminho);
  }
  assert.equal(c.up.pedidos.length, 0);
  assert.equal(c.proxy.recusas.length, vazias.length);
  assert.equal((await pede(c.porta, 'GET', `${WW}/versions/latest`, { auth: c.chave })).status, 200);
  assert.equal((await pede(c.porta, 'GET', `${WW}/versions?page=1&per_page=100`, { auth: c.chave })).status, 200);
  assert.equal(c.up.pedidos.length, 2);
});

test('aceita um único POST de versão por execução, mesmo entre instâncias', async (t) => {
  const estado = mkdtempSync(path.join(os.tmpdir(), 'proxy-estado-'));
  const a = await cenario(t, { estado });
  const r1 = await pede(a.porta, 'POST', `${W}/versions?bindings_inherit=strict`, { auth: a.chave, corpo: 'bundle' });
  assert.equal(r1.status, 200);
  const r2 = await pede(a.porta, 'POST', `${W}/versions?bindings_inherit=strict`, { auth: a.chave, corpo: 'bundle' });
  assert.equal(r2.status, 403);
  assert.match(r2.corpo, /segundo POST/);
  const b = await cenario(t, { estado });
  const r3 = await pede(b.porta, 'POST', `${W}/versions?bindings_inherit=strict`, { auth: b.chave, corpo: 'bundle' });
  assert.equal(r3.status, 403);
  assert.equal(a.up.pedidos.length + b.up.pedidos.length, 1);
  assert.ok(existsSync(path.join(estado, 'post-versao')));
});

test('POST que estoura o tempo conta como o único; a nova tentativa é recusada', async (t) => {
  const c = await cenario(t, { atraso: 400, timeoutMs: 100 });
  const r1 = await pede(c.porta, 'POST', `${W}/versions?bindings_inherit=strict`, { auth: c.chave, corpo: 'bundle' });
  assert.equal(r1.status, 504);
  const r2 = await pede(c.porta, 'POST', `${W}/versions?bindings_inherit=strict`, { auth: c.chave, corpo: 'bundle' });
  assert.equal(r2.status, 403);
  assert.equal(c.up.pedidos.length, 1);
});

test('grava o ID da versão quando o POST volta 2xx, mesmo que o cliente perca a resposta', async (t) => {
  const id = 'aabbccdd-0000-4000-8000-0123456789ab';
  const c = await cenario(t, { atraso: 150, upstream: { resultado: () => ({ id, metadata: { has_preview: true } }) } });
  const arquivo = path.join(c.dir, 'estado', 'versao-enviada');
  // O cliente desiste antes da resposta, como um wrangler que perde a conexão.
  const req = http.request({ host: '127.0.0.1', port: c.porta, method: 'POST', path: `${W}/versions?bindings_inherit=strict`, headers: { authorization: c.chave } });
  req.on('error', () => {});
  req.end('bundle');
  await new Promise((r) => setTimeout(r, 50));
  req.destroy();
  for (let i = 0; i < 50 && !existsSync(arquivo); i += 1) await new Promise((r) => setTimeout(r, 20));
  assert.equal(c.up.pedidos.length, 1);
  assert.equal(readFileSync(arquivo, 'utf8'), `${id}\n`);
  assert.equal(statSync(arquivo).mode & 0o777, 0o600);
  assert.match(c.registro(), new RegExp(`POST \\S+/versions\\?bindings_inherit=strict -> 200 versão ${id}`));
  assert.ok(!readFileSync(arquivo, 'utf8').includes(TOKEN));
});

test('sem 2xx, sem resposta ou sem id, nada é gravado como versão', async (t) => {
  const casos = [
    { upstream: { status: 500, resultado: () => ({ id: 'aabbccdd-0000-4000-8000-0123456789ab' }) }, status: 500 },
    { upstream: { perde: true }, status: 502 },
    { upstream: { resultado: () => ({ id: 'id com espaço\n' }) }, status: 200, nota: /versão sem id na resposta/ },
    { upstream: { resultado: () => ({}) }, status: 200, nota: /versão sem id na resposta/ },
  ];
  for (const caso of casos) {
    const c = await cenario(t, { upstream: caso.upstream });
    const r = await pede(c.porta, 'POST', `${W}/versions?bindings_inherit=strict`, { auth: c.chave, corpo: 'bundle' });
    assert.equal(r.status, caso.status);
    assert.ok(!existsSync(path.join(c.dir, 'estado', 'versao-enviada')));
    assert.ok(existsSync(path.join(c.dir, 'estado', 'post-versao')));
    if (caso.nota) assert.match(c.registro(), caso.nota);
  }
  const c = await cenario(t, { upstream: { resultado: () => ({ id: 'x' }) } });
  await pede(c.porta, 'GET', `${WW}/versions?page=1&per_page=100`, { auth: c.chave });
  assert.ok(!existsSync(path.join(c.dir, 'estado', 'versao-enviada')));
});

test('upload de asset leva o JWT da sessão, nunca o token real', async (t) => {
  const c = await cenario(t);
  const ok = await pede(c.porta, 'POST', `/client/v4/accounts/${CONTA}/workers/assets/upload?base64=true`, { auth: 'Bearer jwt-da-sessao', corpo: 'x' });
  assert.equal(ok.status, 200);
  assert.equal(c.up.pedidos[0].auth, 'Bearer jwt-da-sessao');
  assert.equal((await pede(c.porta, 'POST', `/client/v4/accounts/${CONTA}/workers/assets/upload?base64=true`, { corpo: 'x' })).status, 403);
  assert.equal((await pede(c.porta, 'POST', `/client/v4/accounts/${CONTA}/workers/assets/upload?base64=true`, { auth: c.chave, corpo: 'x' })).status, 403);
  const hash = '0123456789abcdef0123456789abcdef';
  assert.equal((await pede(c.porta, 'POST', `/client/v4/accounts/${CONTA}/workers/assets/upload/${hash}`, { auth: 'Bearer jwt-da-sessao', corpo: 'x' })).status, 200);
  assert.equal((await pede(c.porta, 'POST', `/client/v4/accounts/${CONTA}/workers/assets/upload/${hash}/x`, { auth: 'Bearer jwt-da-sessao', corpo: 'x' })).status, 403);
  assert.equal((await pede(c.porta, 'POST', `/client/v4/accounts/${CONTA}/workers/assets/upload/${hash}`, { auth: c.chave, corpo: 'x' })).status, 403);
  assert.equal(c.up.pedidos.length, 2);
  assert.ok(!c.up.pedidos.some((p) => p.auth === `Bearer ${TOKEN}`));
});

test('registro tem método e caminho, sem cabeçalhos, token, chave ou conta', async (t) => {
  const c = await cenario(t);
  await pede(c.porta, 'GET', `/client/v4/accounts/${CONTA}/workers/services/${WORKER}`, { auth: c.chave });
  await pede(c.porta, 'PATCH', `${W}/script-settings`, { auth: c.chave, corpo: '{"tags":[]}' });
  await pede(c.porta, 'POST', `/client/v4/accounts/${CONTA}/workers/assets/upload?base64=true`, { auth: 'Bearer jwt-da-sessao', corpo: 'x' });
  const tudo = `${c.registro()}\n${c.linhas.join('\n')}`;
  assert.match(tudo, /GET \/client\/v4\/accounts\/<conta>\/workers\/services\/csb-staging -> 200/);
  assert.match(tudo, /PATCH \/client\/v4\/accounts\/<conta>\/workers\/scripts\/csb-staging\/script-settings -> 403 RECUSADO/);
  for (const proibido of [TOKEN, c.proxy.chave, CONTA, 'jwt-da-sessao', 'authorization', 'Authorization', 'Bearer', 'tags']) {
    assert.ok(!tudo.includes(proibido), `registro contém ${proibido}`);
  }
});

test('perfil r2 só lê objetos do bucket privado', async (t) => {
  const c = await cenario(t, { perfil: 'r2' });
  const base = `/client/v4/accounts/${CONTA}/r2/buckets/corosolto-private/objects`;
  assert.equal((await pede(c.porta, 'GET', `${base}/viewmodels/abc123.glb`, { auth: c.chave })).status, 200);
  assert.equal((await pede(c.porta, 'GET', `${base}/audio/pack.zip`, { auth: c.chave })).status, 200);
  assert.equal((await pede(c.porta, 'PUT', `${base}/audio/pack.zip`, { auth: c.chave, corpo: 'x' })).status, 403);
  assert.equal((await pede(c.porta, 'DELETE', `${base}/audio/pack.zip`, { auth: c.chave })).status, 403);
  assert.equal((await pede(c.porta, 'GET', `${base}/../objects/x`, { auth: c.chave })).status, 403);
  assert.equal((await pede(c.porta, 'GET', `${base}/.hidden`, { auth: c.chave })).status, 403);
  assert.equal((await pede(c.porta, 'GET', `/client/v4/accounts/${CONTA}/r2/buckets/outro/objects/x`, { auth: c.chave })).status, 403);
  assert.equal((await pede(c.porta, 'GET', `/client/v4/accounts/${CONTA}/workers/services/${WORKER}`, { auth: c.chave })).status, 403);
  assert.equal(c.up.pedidos.length, 2);
});

test('o comando recebe a chave e a base do proxy, nunca o token real; recusa vira código 3', async (t) => {
  const up = await upstreamFalso();
  t.after(() => up.fecha());
  const dir = mkdtempSync(path.join(os.tmpdir(), 'proxy-main-'));
  const filho = `
    const e = process.env;
    const ok = !JSON.stringify(e).includes(${JSON.stringify(TOKEN)}) && !e.PROXY_CF_TOKEN && !e.CF_API_TOKEN
      && /^http:\\/\\/127\\.0\\.0\\.1:\\d+\\/client\\/v4$/.test(e.CLOUDFLARE_API_BASE_URL) && /^[0-9a-f]{64}$/.test(e.CLOUDFLARE_API_TOKEN);
    if (!ok) process.exit(9);
    const u = e.CLOUDFLARE_API_BASE_URL + '/accounts/' + e.CLOUDFLARE_ACCOUNT_ID + '/workers/scripts/${WORKER}/' + (process.argv[1] || 'secrets');
    fetch(u, { method: process.argv[2] || 'GET', headers: { authorization: 'Bearer ' + e.CLOUDFLARE_API_TOKEN } })
      .then((r) => process.exit(r.status === 200 || r.status === 403 ? 0 : 8));`;
  const roda = (...extra) => new Promise((resolve) => {
    const p = spawn(process.execPath, [SCRIPT, '--perfil=upload', `--registro=${dir}/r.log`, `--estado=${dir}/e`, `--upstream=${up.url}`, '--', process.execPath, '-e', filho, ...extra], {
      env: { ...process.env, PROXY_CF_TOKEN: TOKEN, CF_API_TOKEN: TOKEN, CLOUDFLARE_ACCOUNT_ID: CONTA },
    });
    let stderr = '';
    p.stderr.on('data', (c) => { stderr += c; });
    p.on('close', (status) => resolve({ status, stderr }));
  });
  const ok = await roda();
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(up.pedidos.at(-1).auth, `Bearer ${TOKEN}`);
  const recusado = await roda('script-settings', 'PATCH');
  assert.equal(recusado.status, 3, recusado.stderr);
  assert.match(recusado.stderr, /::error::proxy da API recusou PATCH/);
  assert.ok(!recusado.stderr.includes(TOKEN) && !ok.stderr.includes(TOKEN));
});
