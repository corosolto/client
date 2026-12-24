import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import sharp from 'sharp';

const SCRIPT = fileURLToPath(new URL('../scripts/hd-512.mjs', import.meta.url));
const NODE_MODULES = fileURLToPath(new URL('../node_modules', import.meta.url));
const A = 'img/textures/hd_fixture/sample_normal.webp';
const B = 'img/textures/hd_fixture/second_cor.webp';

const montar = async (inventario) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'hd-512-test-'));
  await mkdir(path.join(root, 'public/img/textures/hd_fixture'), { recursive: true });
  await mkdir(path.join(root, 'scripts'), { recursive: true });
  await copyFile(SCRIPT, path.join(root, 'scripts/hd-512.mjs'));
  await symlink(NODE_MODULES, path.join(root, 'node_modules'), 'dir');
  const escreveInventario = (fontes) => writeFile(path.join(root, 'scripts/hd-512-inventory.json'), `${JSON.stringify(fontes, null, 2)}\n`);
  await escreveInventario(inventario);
  const run = (...args) => spawnSync(process.execPath, [path.join(root, 'scripts/hd-512.mjs'), ...args], { encoding: 'utf8' });
  const fonte = (rel) => path.join(root, 'public', rel);
  const escreve = (rel, r) => sharp({ create: { width: 1024, height: 1024, channels: 3, background: { r, g: 20, b: 30 } } }).webp().toFile(fonte(rel));
  const arquivoManifesto = path.join(root, 'public/img/hd-512/manifest.json');
  const manifesto = async () => JSON.parse(await readFile(arquivoManifesto, 'utf8'));
  return { root, run, fonte, escreve, escreveInventario, arquivoManifesto, manifesto, hashes: path.join(root, 'scripts/hd-512-source-hashes.json') };
};

test('check rejects a changed source even when dimensions are unchanged', async () => {
  const f = await montar([A]);
  try {
    await f.escreve(A, 40);
    assert.equal(f.run().status, 0, 'fixture generation failed');
    assert.equal(f.run('--check').status, 0, 'fresh derivative failed');
    await f.escreve(A, 180);
    const stale = f.run('--check');
    assert.equal(stale.status, 1, `unexpected stale-check result:\n${stale.stdout}\n${stale.stderr}`);
    assert.match(stale.stdout, /hd-512-source-hashes\.json fora de dia/);
    assert.match(stale.stdout, /sample_normal\.webp: fonte fora do registro/);
    assert.equal(f.run().status, 0, 'regeneration failed');
    assert.equal(f.run('--check').status, 0, 'regenerated derivative failed');
    const derived = f.fonte(A).replace(/\.webp$/, '_512.webp');
    await sharp({ create: { width: 512, height: 512, channels: 3, background: { r: 12, g: 34, b: 56 } } }).webp().toFile(derived);
    const changed = f.run('--check');
    assert.equal(changed.status, 1, 'changed derivative passed');
    assert.match(changed.stdout, /hd-512-source-hashes\.json fora de dia/);
    assert.match(changed.stdout, /derivada fora do registro/);
    await rm(f.hashes);
    const missing = f.run('--check');
    assert.equal(missing.status, 1, 'missing hashes passed');
    assert.match(missing.stdout, /hd-512-source-hashes\.json fora de dia/);
    assert.equal(f.run().status, 0, 'regeneration after missing hashes failed');
    await rm(derived);
    const absent = f.run('--check');
    assert.equal(absent.status, 1, 'missing derivative passed');
    assert.match(absent.stdout, /derivada ausente/);
    assert.doesNotMatch(absent.stdout, /HD-512: -\d/, 'summary counts more failures than files');
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test('check rejects one missing provenance key without rewriting artifacts', async () => {
  const f = await montar([A, B]);
  try {
    await f.escreve(A, 40);
    await f.escreve(B, 90);
    assert.equal(f.run().status, 0, 'fixture generation failed');
    assert.equal(f.run('--check').status, 0, 'fresh fixture failed');
    const reg = JSON.parse(await readFile(f.hashes, 'utf8'));
    assert.deepEqual(Object.keys(reg).sort(), [A, B].sort());
    delete reg[A];
    await writeFile(f.hashes, `${JSON.stringify(reg, null, 2)}\n`);
    const files = [f.hashes, f.arquivoManifesto, f.fonte(A), f.fonte(B),
      f.fonte(A).replace(/\.webp$/, '_512.webp'), f.fonte(B).replace(/\.webp$/, '_512.webp'),
      path.join(f.root, 'scripts/hd-512-inventory.json')];
    const before = await Promise.all(files.map((file) => readFile(file)));
    const result = f.run('--check');
    assert.equal(result.status, 1, `missing key passed:\n${result.stdout}\n${result.stderr}`);
    assert.match(result.stdout, /derivada sem hash registrado/);
    assert.match(result.stdout, /hd-512-source-hashes\.json fora de dia/);
    assert.deepEqual(await Promise.all(files.map((file) => readFile(file))), before, 'check rewrote artifacts');
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test('a derivative that is missing fails even when the provenance file agrees with the disk', async () => {
  const f = await montar([A]);
  try {
    await f.escreve(A, 40);
    assert.equal(f.run().status, 0, 'fixture generation failed');
    await rm(f.fonte(A).replace(/\.webp$/, '_512.webp'));
    const reg = JSON.parse(await readFile(f.hashes, 'utf8'));
    reg[A].derived = null;
    await writeFile(f.hashes, `${JSON.stringify(reg, null, 2)}\n`);
    const r = f.run('--check');
    assert.equal(r.status, 1, 'missing derivative passed');
    assert.match(r.stdout, /derivada ausente/);
    assert.doesNotMatch(r.stdout, /HD-512: -\d/, 'summary counts more failures than files');
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test('the universe comes from the inventory: a missing source asset fails and a disk texture is never adopted', async () => {
  const f = await montar([A]);
  try {
    await f.escreve(A, 40);
    assert.equal(f.run().status, 0, 'fixture generation failed');
    const manifestoAnterior = await readFile(f.arquivoManifesto);
    const hashesAnteriores = await readFile(f.hashes);

    await f.escreveInventario([A, B]);
    const semFonte = f.run();
    assert.equal(semFonte.status, 1, `missing source asset passed:\n${semFonte.stdout}${semFonte.stderr}`);
    assert.match(semFonte.stdout, /img\/textures\/hd_fixture\/second_cor\.webp: fonte ausente/);
    assert.match(semFonte.stdout, /HD-512: 1\/2 em dia/);
    assert.deepEqual({
      manifestoPreservado: (await readFile(f.arquivoManifesto)).equals(manifestoAnterior),
      provenienciaPreservada: (await readFile(f.hashes)).equals(hashesAnteriores),
    }, { manifestoPreservado: true, provenienciaPreservada: true }, 'missing source rewrote generated metadata');

    await f.escreve(B, 90);
    assert.equal(f.run().status, 0, 'generation with both sources failed');
    assert.deepEqual(await f.manifesto(), ['img/textures/hd_fixture/sample_normal_512.webp', 'img/textures/hd_fixture/second_cor_512.webp']);
    assert.equal(f.run('--check').status, 0, 'check with both sources failed');

    await f.escreveInventario([A]);
    const fora = f.run();
    assert.equal(fora.status, 1, `texture outside the inventory passed:\n${fora.stdout}${fora.stderr}`);
    assert.match(fora.stdout, /img\/textures\/hd_fixture\/second_cor\.webp: fora do inventário/);
    assert.deepEqual(await f.manifesto(), ['img/textures/hd_fixture/sample_normal_512.webp'], 'manifest adopted a texture the inventory does not declare');
    assert.equal(f.run('--check').status, 1, 'check with a texture outside the inventory passed');
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test('an empty inventory is invalid and never overwrites the recorded metadata', async () => {
  const f = await montar([A]);
  try {
    await f.escreve(A, 40);
    assert.equal(f.run().status, 0, 'fixture generation failed');
    const antes = await Promise.all([f.hashes, f.arquivoManifesto].map((file) => readFile(file, 'utf8')));
    await f.escreveInventario([]);
    for (const args of [[], ['--check']]) {
      const r = f.run(...args);
      assert.equal(r.status, 1, `empty inventory passed:\n${r.stdout}${r.stderr}`);
      assert.match(r.stdout, /hd-512-inventory\.json ausente, vazio ou inválido/);
    }
    assert.deepEqual(await Promise.all([f.hashes, f.arquivoManifesto].map((file) => readFile(file, 'utf8'))), antes, 'empty inventory rewrote metadata');
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});
