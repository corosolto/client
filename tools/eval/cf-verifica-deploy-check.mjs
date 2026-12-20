import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { verificarDeploy } from '../cf/verifica-deploy.mjs';

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const raiz = mkdtempSync(path.join(tmpdir(), 'cs-cf-deploy-'));
const dist = path.join(raiz, 'dist');
const manifestPath = path.join(raiz, 'viewmodels.json');
const commit = 'a'.repeat(40);
const audio = Buffer.from('{"audio":true}\n');
const correto = Buffer.from('GLB-CORRETO');
const corrupto = Buffer.from('GLB-CORRUPT');
assert.equal(corrupto.length, correto.length, 'fixture corrupta precisa preservar o tamanho');
const digest = sha256(correto);

mkdirSync(path.join(dist, 'audio'), { recursive: true });
writeFileSync(path.join(dist, 'audio/manifest.json'), audio);
writeFileSync(manifestPath, JSON.stringify({ files: [{ path: 'arma.glb', bytes: correto.length, sha256: digest }] }));

const executar = async (body, { status = [], retryHttp500 = false, sha = commit, audioRemoto = audio } = {}) => {
  const metodos = [];
  const chamadas = new Map();
  const esperas = [];
  const fetchImpl = async (url, init = {}) => {
    const tentativa = chamadas.get(url) || 0;
    chamadas.set(url, tentativa + 1);
    const httpStatus = status[tentativa] ?? 200;
    if (url.endsWith('/')) return new Response(`GIT_SHA = "${sha}"`, { status: httpStatus });
    if (url.endsWith('/audio/manifest.json')) return new Response(audioRemoto, { status: httpStatus });
    if (url.includes('/private-assets/viewmodels/')) {
      metodos.push(init.method || 'GET');
      return new Response(body, {
        status: httpStatus,
        headers: { 'content-length': String(correto.length), etag: `"${digest}"` },
      });
    }
    throw new Error(`URL inesperada: ${url}`);
  };
  const resultado = await verificarDeploy({
    base: 'https://fixture.invalid', sha: commit, dist, manifestPath, fetchImpl, retryHttp500,
    esperar: async (ms) => { esperas.push(ms); }, log: () => {},
  });
  return { ...resultado, metodos, chamadas: [...chamadas.values()], esperas };
};

try {
  const ruim = await executar(corrupto);
  assert.deepEqual(ruim.falhas, ['D3'], 'D3 precisa rejeitar corpo corrupto com tamanho e ETag forjados');
  assert.deepEqual(ruim.metodos, ['GET'], 'D3 precisa baixar o corpo, não confiar em HEAD');

  const bom = await executar(correto);
  assert.deepEqual(bom.falhas, [], 'o corpo correto precisa passar D1-D3');
  assert.deepEqual(bom.metodos, ['GET']);
  const transitorio = await executar(correto, { status: [500], retryHttp500: true });
  assert.deepEqual(transitorio.falhas, [], 'D1–D3 passam após 500 transitório e resposta íntegra');
  assert.deepEqual(transitorio.chamadas, [2, 2, 2]);
  assert.equal(transitorio.esperas.length, 3);

  const persistente = await executar(correto, { status: [500, 500, 500], retryHttp500: true });
  assert.deepEqual(persistente.falhas, ['D1', 'D2', 'D3']);
  assert.deepEqual(persistente.chamadas, [3, 3, 3]);

  const divergente = await executar(corrupto, {
    status: [500], retryHttp500: true, sha: 'b'.repeat(40), audioRemoto: Buffer.from('{}'),
  });
  assert.deepEqual(divergente.falhas, ['D1', 'D2', 'D3']);
  assert.deepEqual(divergente.chamadas, [2, 2, 2]);

  const semRetry = await executar(correto, { status: [500] });
  assert.deepEqual(semRetry.falhas, ['D1', 'D2', 'D3']);
  assert.deepEqual(semRetry.chamadas, [1, 1, 1]);
  console.log('PASS CF-DEPLOY: recuperação de 500 e rejeição de status, SHA e bytes divergentes');
} finally {
  rmSync(raiz, { recursive: true, force: true });
}
