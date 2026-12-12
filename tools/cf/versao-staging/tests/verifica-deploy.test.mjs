import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { validaManifestoVm, verificarDeploy } from '../../verifica-deploy.mjs';

const RAIZ = fileURLToPath(new URL('../../../../', import.meta.url));
const SHA = 'a'.repeat(40);
const sha256 = (b) => createHash('sha256').update(b).digest('hex');
const GLB = Buffer.from('GLB');
const entrada = (p, extra = {}) => ({ path: p, bytes: GLB.length, sha256: sha256(GLB), ...extra });
const manifesto = (files, extra = {}) => ({ count: files.length, totalBytes: files.reduce((s, f) => s + (Number(f?.bytes) || 0), 0), files, ...extra });

function ensaio(t, conteudo) {
  const dir = mkdtempSync(path.join(tmpdir(), 'cs-verifica-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(path.join(dir, 'dist/audio'), { recursive: true });
  writeFileSync(path.join(dir, 'dist/audio/manifest.json'), '{"a":1}');
  const manifestPath = path.join(dir, 'vm.json');
  writeFileSync(manifestPath, typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo));
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    if (url.endsWith('/')) return new Response(`GIT_SHA = "${SHA}"`);
    if (url.endsWith('/audio/manifest.json')) return new Response('{"a":1}');
    return new Response(GLB);
  };
  const linhas = [];
  const roda = () => verificarDeploy({ base: 'https://x.invalid', sha: SHA, dist: path.join(dir, 'dist'), manifestPath, fetchImpl, log: (l) => linhas.push(l) });
  return { roda, urls, linhas };
}

test('manifesto de viewmodels vazio ou malformado reprova antes de qualquer pedido', async (t) => {
  const casos = [
    [{ files: [] }, /lista files vazia/],
    [manifesto([]), /lista files vazia/],
    [{}, /sem a lista files/],
    [[], /sem a lista files/],
    [manifesto([entrada('a/b.glb')], { count: 2 }), /count 2 para 1/],
    [{ files: [entrada('a/b.glb')], totalBytes: 3 }, /count undefined para 1/],
    [manifesto([entrada('a/b.glb')], { totalBytes: 4 }), /totalBytes 4 para 3/],
    [manifesto([entrada('a/b.glb'), entrada('a/b.glb')]), /caminho repetido/],
    [manifesto([null]), /caminho fora do formato/],
    [manifesto([entrada('../b.glb')]), /caminho fora do formato/],
    [manifesto([entrada('/b.glb')]), /caminho fora do formato/],
    [manifesto([entrada('a//b.glb')]), /caminho fora do formato/],
    [manifesto([entrada('a/.b')]), /caminho fora do formato/],
    [manifesto([entrada('a/b.glb?x=1')]), /caminho fora do formato/],
    [manifesto([entrada('a/b.glb#x')]), /caminho fora do formato/],
    [manifesto([entrada('a/b%2e.glb')]), /caminho fora do formato/],
    [manifesto([entrada(`${'a'.repeat(201)}`)]), /caminho fora do formato/],
    [manifesto([entrada('a/b.glb', { sha256: 'A'.repeat(64) })]), /sha256 fora do formato/],
    [manifesto([entrada('a/b.glb', { bytes: 0 })]), /bytes fora do formato/],
    [manifesto([entrada('a/b.glb', { bytes: '3' })]), /bytes fora do formato/],
  ];
  for (const [conteudo, erro] of casos) {
    const e = ensaio(t, conteudo);
    await assert.rejects(e.roda(), erro, JSON.stringify(conteudo));
    assert.deepEqual(e.urls, [], JSON.stringify(conteudo));
  }
  const grande = ensaio(t, ' '.repeat(1024 * 1024 + 1));
  await assert.rejects(grande.roda(), /acima do limite/);
  assert.deepEqual(grande.urls, []);
});

test('manifesto válido: D3 consulta cada entrada uma vez e conta todas', async (t) => {
  const e = ensaio(t, manifesto([entrada('a/b.glb'), entrada('c/d-runtime.glb'), entrada('shared/x.json')]));
  const { falhas } = await e.roda();
  assert.deepEqual(falhas, []);
  assert.equal(e.urls.filter((u) => u.includes('/private-assets/viewmodels/')).length, 3);
  assert.ok(e.linhas.includes('PASS D3 3/3 viewmodels publicados com tamanho e sha256 do manifesto'), e.linhas.join('\n'));
});

test('o manifesto versionado do repositório passa na validação', () => {
  const m = JSON.parse(readFileSync(path.join(RAIZ, 'tools/viewmodels/vm-assets.manifest.json'), 'utf8'));
  assert.equal(validaManifestoVm(m).length, m.count);
  assert.ok(m.count > 0);
});
