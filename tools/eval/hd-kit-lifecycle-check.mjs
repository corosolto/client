import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../public/vendor/three.module.js';

const root = new URL('../../public/js/', import.meta.url);
const mutation = process.argv[2] || '';
const target = process.argv[3] || '';
globalThis.location = { search: '' };
globalThis.window = {};
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
THREE.ImageLoader.prototype.loadAsync = async (url) => ({ url });

async function kitModule(file) {
  let source = await readFile(new URL(file, root), 'utf8');
  if (mutation && file === target) {
    const before = source;
    if (mutation === '--nivel-inerte') source = source.replace('const nivel = (n) => {', 'const nivel = (n) => { return;');
    else if (mutation === '--sem-descarte') source = source.replace('soltaTexHD();', '');
    else throw new Error(`mutação desconhecida: ${mutation}`);
    assert.notEqual(source, before, `mutação não aplicada em ${file}`);
  }
  source = source.replace(/(from\s+['"])(\.\/[^'"]+)(['"])/g, (_, a, spec, z) => `${a}${new URL(spec, root).href}${z}`)
    .replace(/(from\s+['"])three(['"])/g, `$1${new URL('../vendor/three.module.js', root).href}$2`);
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}

for (const [file, method, group, options] of [
  ['map_lajes_hd.js', 'aplicaLajesHD', 'hd-cenografia', { texturas: false, cenografia: false, luz: false }],
  ['map_sertao_hd.js', 'aplicaSertaoHD', 'sertao-hd-cenografia', { reboco: false, base: false, chao: false, madeira: false, embasamento: false, quinas: false, telhado: false, luz: false, cenografia: false }],
]) {
  const kit = await kitModule(file);
  const textures = file === 'map_sertao_hd.js' ? kit : await import(new URL('map_sertao_hd.js', root));
  const scene = new THREE.Scene(), holder = new THREE.Group(), mesh = new THREE.Mesh();
  holder.name = group; mesh.castShadow = true; holder.add(mesh); scene.add(holder);
  const texture = textures.pbrTex('hd_lajes/reboco_cor_rug', true);
  let disposals = 0; texture.addEventListener('dispose', () => disposals++);
  const handle = kit[method](scene, null, options);
  await handle.pronto;
  assert.equal(texture.image?.url, '/img/textures/hd_lajes/reboco_cor_rug.webp');
  handle.nivel(1); await textures.texAssentadas();
  assert.equal(texture.image?.url, '/img/textures/hd_lajes/reboco_cor_rug_512.webp');
  assert.equal(mesh.castShadow, false);
  handle.nivel(3); await textures.texAssentadas();
  assert.equal(texture.image?.url, '/img/textures/hd_lajes/reboco_cor_rug.webp');
  assert.equal(mesh.castShadow, true);
  const before = disposals; handle.desliga();
  assert.ok(disposals > before, `${file}: desliga não descartou a textura`);
  console.log(`HD6 comportamento: ${file} alterna níveis e libera a textura`);
}

if (!mutation) for (const file of ['map_lajes_hd.js', 'map_sertao_hd.js']) for (const mutant of ['--nivel-inerte', '--sem-descarte']) {
  const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url), mutant, file], { encoding: 'utf8' });
  assert.equal(run.status, 1, `${mutant} em ${file} não foi detectado`);
  assert.match(run.stderr, /AssertionError/, `${mutant} em ${file} falhou fora da verificação`);
  console.log(`HD6 mutação detectada: ${file} ${mutant}`);
}
