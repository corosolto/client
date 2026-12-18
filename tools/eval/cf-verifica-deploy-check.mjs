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
writeFileSync(manifestPath, JSON.stringify({ count: 1, totalBytes: correto.length, files: [{ path: 'arma.glb', bytes: correto.length, sha256: digest }] }));

const executar = async (body) => {
  const metodos = [];
  const fetchImpl = async (url, init = {}) => {
    if (url.endsWith('/')) return new Response(`GIT_SHA = "${commit}"`, { status: 200 });
    if (url.endsWith('/audio/manifest.json')) return new Response(audio, { status: 200 });
    if (url.includes('/private-assets/viewmodels/')) {
      metodos.push(init.method || 'GET');
      return new Response(body, {
        status: 200,
        headers: { 'content-length': String(correto.length), etag: `"${digest}"` },
      });
    }
    throw new Error(`URL inesperada: ${url}`);
  };
  const resultado = await verificarDeploy({
    base: 'https://fixture.invalid', sha: commit, dist, manifestPath, fetchImpl, log: () => {},
  });
  return { ...resultado, metodos };
};

try {
  const ruim = await executar(corrupto);
  assert.deepEqual(ruim.falhas, ['D3'], 'D3 precisa rejeitar corpo corrupto com tamanho e ETag forjados');
  assert.deepEqual(ruim.metodos, ['GET'], 'D3 precisa baixar o corpo, não confiar em HEAD');

  const bom = await executar(correto);
  assert.deepEqual(bom.falhas, [], 'o corpo correto precisa passar D1-D3');
  assert.deepEqual(bom.metodos, ['GET']);
  writeFileSync(manifestPath, JSON.stringify({ count: 0, totalBytes: 0, files: [] }));
  await assert.rejects(executar(correto), /lista files vazia/, 'manifesto vazio não pode virar D3 0/0');
  const um = { path: 'arma.glb', bytes: correto.length, sha256: digest };
  const outro = { path: 'outra.glb', bytes: correto.length, sha256: digest };
  writeFileSync(manifestPath, JSON.stringify({ count: 1, totalBytes: correto.length, files: [um] }));
  const esperado = path.join(raiz, 'esperado.json');
  writeFileSync(esperado, JSON.stringify({ count: 2, totalBytes: 2 * correto.length, files: [um, outro] }));
  await assert.rejects(verificarDeploy({ base: 'https://fixture.invalid', sha: commit, dist, manifestPath, manifestoEsperado: esperado, fetchImpl: () => { throw new Error('pedido antes da conferência'); }, log: () => {} }),
    /difere do esperado: faltam 1/, 'manifesto do candidato sem uma entrada não pode passar D3 1/1');
  console.log('PASS CF-DEPLOY: D3 valida bytes mesmo com tamanho e ETag plausíveis, recusa manifesto vazio e conjunto diferente do esperado');
} finally {
  rmSync(raiz, { recursive: true, force: true });
}
