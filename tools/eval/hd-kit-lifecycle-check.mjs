import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { THREE } from './three-node.mjs';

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
    else if (mutation === '--sem-descarte') source = source.replace(' soltaTexHD();', '');
    else if (mutation === '--registro-compartilhado') source = source
      .replace('import { criaTexturasHD,', 'import { pbrTex, nivelTexHD, soltaTexHD, texAssentadas,')
      .replace('const { pbrTex, nivelTexHD, soltaTexHD, texAssentadas } = criaTexturasHD();', '');
    else throw new Error(`mutação desconhecida: ${mutation}`);
    assert.notEqual(source, before, `mutação não aplicada em ${file}`);
  }
  source = source.replace(/(from\s+['"])(\.\/[^'"]+)(['"])/g, (_, a, spec, z) => `${a}${new URL(spec, root).href}${z}`);
  if (file === 'map_lajes_hd.js') source += '\nexport { pbrTex, texAssentadas };';
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}

const fixtures = [
  ['map_lajes_hd.js', 'aplicaLajesHD', 'hd-cenografia', { texturas: false, cenografia: false, luz: false }],
  ['map_sertao_hd.js', 'aplicaSertaoHD', 'sertao-hd-cenografia', { reboco: false, base: false, chao: false, madeira: false, embasamento: false, quinas: false, telhado: false, luz: false, cenografia: false }],
];
for (const [file, method, group, options] of fixtures) {
  const kit = await kitModule(file);
  const scene = new THREE.Scene(), holder = new THREE.Group(), mesh = new THREE.Mesh();
  holder.name = group; mesh.castShadow = true; holder.add(mesh); scene.add(holder);
  const texture = kit.pbrTex('hd_lajes/reboco_cor_rug', true);
  let disposals = 0; texture.addEventListener('dispose', () => disposals++);
  const handle = kit[method](scene, null, options);
  await handle.pronto;
  assert.equal(texture.image?.url, '/img/textures/hd_lajes/reboco_cor_rug.webp');
  handle.nivel(1); await kit.texAssentadas();
  assert.equal(texture.image?.url, '/img/textures/hd_lajes/reboco_cor_rug_512.webp');
  assert.equal(mesh.castShadow, false);
  handle.nivel(3); await kit.texAssentadas();
  assert.equal(texture.image?.url, '/img/textures/hd_lajes/reboco_cor_rug.webp');
  assert.equal(mesh.castShadow, true);
  const before = disposals; handle.desliga();
  assert.ok(disposals > before, `${file}: desliga não descartou a textura`);
  console.log(`HD6 comportamento: ${file} alterna níveis e libera a textura`);
}

if (!mutation || mutation === '--registro-compartilhado') {
  const lajes = await kitModule(fixtures[0][0]);
  const sertao = await import(new URL(fixtures[1][0], root));
  const lajesKit = lajes.aplicaLajesHD(new THREE.Scene(), null, fixtures[0][3]);
  const sertaoKit = sertao.aplicaSertaoHD(new THREE.Scene(), null, fixtures[1][3]);
  const floor = lajes.pbrTex('hd_lajes/piso_cor_rug', true);
  const ground = sertao.pbrTex('hd_sertao/dry_ground_01_cor', true);
  await Promise.all([lajes.texAssentadas(), sertao.texAssentadas()]);
  let groundDisposals = 0;
  ground.addEventListener('dispose', () => groundDisposals++);
  lajesKit.nivel(2);
  await Promise.all([lajes.texAssentadas(), sertao.texAssentadas()]);
  assert.match(floor.image.url, /piso_cor_rug_512\.webp$/);
  assert.match(ground.image.url, /dry_ground_01_cor\.webp$/);
  lajesKit.desliga();
  assert.equal(groundDisposals, 0, 'Lajes descartou textura do Sertão');
  sertaoKit.nivel(2);
  await sertao.texAssentadas();
  assert.match(ground.image.url, /dry_ground_01_cor_512\.webp$/);
  const before = groundDisposals;
  sertaoKit.desliga();
  assert.equal(groundDisposals, before + 1);
  console.log('HD6 comportamento: Lajes e Sertão mudam de nível e descartam texturas independentemente');
}

if (!mutation) for (const file of ['map_lajes_hd.js', 'map_sertao_hd.js']) for (const mutant of ['--nivel-inerte', '--sem-descarte']) {
  const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url), mutant, file], { encoding: 'utf8' });
  assert.equal(run.status, 1, `${mutant} em ${file} não foi detectado`);
  assert.match(run.stderr, /AssertionError/, `${mutant} em ${file} falhou fora da verificação`);
  console.log(`HD6 mutação detectada: ${file} ${mutant}`);
}
if (!mutation) {
  const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--registro-compartilhado', 'map_lajes_hd.js'], { encoding: 'utf8' });
  assert.equal(run.status, 1, 'cada kit precisa ter seu próprio registro');
  assert.match(run.stderr, /AssertionError[\s\S]*dry_ground_01_cor_512\.webp/);
  console.log('HD6 mutação detectada: --registro-compartilhado');
}
