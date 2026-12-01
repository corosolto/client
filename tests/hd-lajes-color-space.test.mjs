import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import * as THREE from '../public/vendor/three.module.js';

await import('../tools/eval/three-node.mjs');
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
THREE.ImageLoader.prototype.loadAsync = async (url) => ({ url });

const root = new URL('../public/js/', import.meta.url);
let source = await readFile(new URL('map_lajes_hd.js', root), 'utf8');
if (process.env.HD_NORMAL_MUTANT === '1') {
  const before = source;
  source = source.replace("/_normal(?:_512)?\\.webp$/.test(url)", "url.endsWith('_normal.webp')");
  assert.notEqual(source, before, 'normal color-space mutation was not applied');
}
source = source.replace(/(from\s+['"])(\.\/[^'"]+)(['"])/g, (_, a, spec, z) => `${a}${new URL(spec, root).href}${z}`)
  .replace(/(from\s+['"])three(['"])/g, `$1${new URL('../vendor/three.module.js', root).href}$2`);
const { tex } = await import(`data:text/javascript;base64,${Buffer.from(`${source}\nexport { tex };`).toString('base64')}`);
const textures = await import(new URL('map_sertao_hd.js', root));

test('normal maps remain linear when called with a 512 URL', () => {
  const normal = tex(['/img/textures/hd_lajes/test_normal_512.webp', null]);
  assert.equal(normal.colorSpace, THREE.LinearSRGBColorSpace);
});

test('the real quality transition keeps the normal linear and the color sRGB', async () => {
  const normal = tex(['/img/textures/hd_lajes/reboco_normal.webp', '/img/textures/hd_lajes/reboco_normal_512.webp']);
  const color = tex(['/img/textures/hd_lajes/reboco_cor_rug.webp', '/img/textures/hd_lajes/reboco_cor_rug_512.webp']);
  assert.equal(normal.colorSpace, THREE.LinearSRGBColorSpace);
  textures.nivelTexHD(2);
  await textures.texAssentadas();
  assert.equal(normal.image?.url, '/img/textures/hd_lajes/reboco_normal_512.webp');
  assert.equal(normal.colorSpace, THREE.LinearSRGBColorSpace);
  assert.equal(color.image?.url, '/img/textures/hd_lajes/reboco_cor_rug_512.webp');
  assert.equal(color.colorSpace, THREE.SRGBColorSpace);
  textures.soltaTexHD();
});

if (!process.env.HD_NORMAL_MUTANT) test('the original 512 sRGB regression is detected', () => {
  const env = { ...process.env, HD_NORMAL_MUTANT: '1' };
  delete env.NODE_TEST_CONTEXT;
  const mutant = spawnSync(process.execPath, ['--test', fileURLToPath(import.meta.url)], {
    encoding: 'utf8', env,
  });
  assert.equal(mutant.status, 1, mutant.stderr);
  assert.match(mutant.stdout + mutant.stderr, /normal maps remain linear when called with a 512 URL/);
  assert.match(mutant.stdout + mutant.stderr, /actual: 'srgb'/);
});
