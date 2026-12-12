import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { apiFalsa, CONTA, ID, TOKEN_FALSO, WRANGLER_FALSO } from './api-falsa.mjs';
import { passo, roda } from './passos.mjs';

const SHA = '0123456789abcdef0123456789abcdef01234567';
const REVISAO = 'https://github.com/corosolto/client/pull/1565';
const entradas = (extra) => ({
  PATH: process.env.PATH, SHA, REVISAO, SHA_APROVADO: SHA, REVISAO_APROVADA: REVISAO, TENTATIVA: '1', ...extra,
});

test('a primeira tentativa do commit aprovado passa nas entradas', async () => {
  const r = await roda(passo('Confere as entradas'), { cwd: process.cwd(), env: entradas() });
  assert.equal(r.codigo, 0, r.saida);
});

test('reexecução do run é recusada antes de qualquer outra conferência', async () => {
  for (const tentativa of ['2', '3', '']) {
    const r = await roda(passo('Confere as entradas'), { cwd: process.cwd(), env: entradas({ TENTATIVA: tentativa }) });
    assert.equal(r.codigo, 1, r.saida);
    assert.match(r.saida, /reexecução \(tentativa \d*\) recusada.*dispare um run novo/);
  }
});

test('sem os pins gravados, nada passa', async () => {
  const r = await roda(passo('Confere as entradas'), { cwd: process.cwd(), env: entradas({ SHA_APROVADO: '', REVISAO_APROVADA: '' }) });
  assert.equal(r.codigo, 1);
  assert.match(r.saida, /nenhum commit aprovado/);
});

const AQUI = path.dirname(fileURLToPath(import.meta.url));

// Roda o passo real de envio com o proxy apontado para a API falsa e o wrangler falso.
async function ensaioEnvio(t, api) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'cf-envio-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const ferr = path.join(dir, 'ferramentas');
  mkdirSync(path.join(ferr, 'tools/cf'), { recursive: true });
  cpSync(path.resolve(AQUI, '..'), path.join(ferr, 'tools/cf/versao-staging'), { recursive: true });
  mkdirSync(path.join(ferr, 'node_modules/wrangler/bin'), { recursive: true });
  writeFileSync(path.join(ferr, 'node_modules/wrangler/bin/wrangler.js'), WRANGLER_FALSO);
  const obra = path.join(dir, 'obra');
  mkdirSync(obra);
  const temp = path.join(dir, 'temp');
  mkdirSync(temp);
  const hash = execFileSync('bash', [path.join(ferr, 'tools/cf/versao-staging/hash-ferramentas.sh'), ferr], { encoding: 'utf8' }).trim();
  const real = passo('upload');
  const script = real.replaceAll('--perfil=upload', `--perfil=upload --upstream=${api.url}`);
  assert.ok(script.split('--perfil=').length > 1 && script.split('--perfil=').slice(1).every((p) => p.startsWith(`upload --upstream=${api.url}`)));
  const env = {
    PATH: process.env.PATH, HOME: dir, RUNNER_TEMP: temp, FERRAMENTAS: ferr, HASH_FERRAMENTAS: hash,
    GITHUB_STEP_SUMMARY: path.join(temp, 'resumo'), GITHUB_OUTPUT: path.join(temp, 'saida'),
    WRANGLER_OUTPUT_FILE_PATH: path.join(temp, 'wrangler-saida.ndjson'),
    PROXY_CF_TOKEN: TOKEN_FALSO, CLOUDFLARE_ACCOUNT_ID: CONTA, SHA, REVISAO,
  };
  const r = await roda(script, { cwd: obra, env });
  const le = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '');
  const resultado = { ...r, resumo: le(env.GITHUB_STEP_SUMMARY), saidas: le(env.GITHUB_OUTPUT) };
  assert.ok(!JSON.stringify(resultado).includes(TOKEN_FALSO));
  return resultado;
}

test('envio normal: o resumo traz o ID da resposta do POST, e o ID confere com wrangler e lista', async (t) => {
  const api = await apiFalsa();
  t.after(api.fecha);
  const r = await ensaioEnvio(t, api);
  assert.equal(r.codigo, 0, r.saida);
  assert.equal(api.estado.posts, 1);
  assert.match(r.resumo, new RegExp(`Versão criada \\(resposta do POST\\): ${ID}\\n`));
  assert.match(r.saidas, new RegExp(`version_id=${ID}\\n`));
});

test('POST 200 com subdomínio e lista falhando: o resumo ainda traz o ID', async (t) => {
  const api = await apiFalsa({ modo: 'sem-preview-e-lista' });
  t.after(api.fecha);
  const r = await ensaioEnvio(t, api);
  assert.notEqual(r.codigo, 0);
  assert.equal(api.estado.posts, 1);
  assert.match(r.resumo, new RegExp(`Versão criada \\(resposta do POST\\): ${ID}\\n`));
  assert.ok(r.resumo.indexOf(ID) < r.resumo.indexOf('Versão segundo o wrangler'));
});

test('POST sem resposta: o resumo marca inconclusivo e o run falha sem segundo POST', async (t) => {
  const api = await apiFalsa({ modo: 'resposta-perdida' });
  t.after(api.fecha);
  const r = await ensaioEnvio(t, api);
  assert.notEqual(r.codigo, 0);
  assert.equal(api.estado.posts, 1);
  assert.match(r.resumo, /POST enviado sem resposta com ID; inconclusivo/);
});
