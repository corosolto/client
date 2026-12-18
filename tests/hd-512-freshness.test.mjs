import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import sharp from 'sharp';

test('check rejects a changed source even when dimensions are unchanged', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'hd-512-test-'));
  try {
    await mkdir(path.join(root, 'scripts'), { recursive: true });
    const dir = path.join(root, 'public/img/textures/hd_fixture');
    await mkdir(dir, { recursive: true });
    await copyFile(fileURLToPath(new URL('../scripts/hd-512.mjs', import.meta.url)), path.join(root, 'scripts/hd-512.mjs'));
    await symlink(fileURLToPath(new URL('../node_modules', import.meta.url)), path.join(root, 'node_modules'), 'dir');
    const source = path.join(dir, 'sample_normal.webp');
    const write = (r) => sharp({ create: { width: 1024, height: 1024, channels: 3, background: { r, g: 20, b: 30 } } }).webp().toFile(source);
    const run = (...args) => spawnSync(process.execPath, [path.join(root, 'scripts/hd-512.mjs'), ...args], { encoding: 'utf8' });
    await write(40);
    assert.equal(run().status, 0, 'fixture generation failed');
    assert.equal(run('--check').status, 0, 'fresh derivative failed');
    await write(180);
    const stale = run('--check');
    assert.equal(stale.status, 1, `unexpected stale-check result:\n${stale.stdout}\n${stale.stderr}`);
    assert.match(stale.stdout, /hd-512-source-hashes\.json fora de dia/);
    assert.equal(run().status, 0, 'regeneration failed');
    assert.equal(run('--check').status, 0, 'regenerated derivative failed');
    const derived = source.replace(/\.webp$/, '_512.webp');
    await sharp({ create: { width: 512, height: 512, channels: 3, background: { r: 12, g: 34, b: 56 } } }).webp().toFile(derived);
    const changed = run('--check');
    assert.equal(changed.status, 1, 'changed derivative passed');
    assert.match(changed.stdout, /hd-512-source-hashes\.json fora de dia/);
    await rm(path.join(root, 'scripts/hd-512-source-hashes.json'));
    const missing = run('--check');
    assert.equal(missing.status, 1, 'missing hashes passed');
    assert.match(missing.stdout, /hd-512-source-hashes\.json fora de dia/);
    assert.equal(run().status, 0, 'regeneration after missing hashes failed');
    await rm(derived);
    const absent = run('--check');
    assert.equal(absent.status, 1, 'missing derivative passed');
    assert.match(absent.stdout, /sem arquivo/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
