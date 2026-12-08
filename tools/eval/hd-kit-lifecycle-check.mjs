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
    else if (mutation === '--pending-upload') source = source.replace('if (t.image) t.needsUpdate = true;', 't.needsUpdate = true;');
    else if (mutation === '--level-upload') source = source.replace('t.anisotropy = a; if (t.image) t.needsUpdate = true;', 't.anisotropy = a; t.needsUpdate = true;');
    else if (mutation === '--queued-after-exit') source = source.replace('if (!vivo) return; t.anisotropy = a;', 't.anisotropy = a;');
    else if (mutation === '--late-upload') source = source.replace('t.anisotropy = an; if (t.image) t.needsUpdate = true;', 't.anisotropy = an; t.needsUpdate = true;');
    else if (mutation === '--repeat-dispose') source = source.replace('    if (!vivo) return;\n    vivo = false;', '    vivo = false;');
    else throw new Error(`mutação desconhecida: ${mutation}`);
    assert.notEqual(source, before, `mutação não aplicada em ${file}`);
  }
  source = source.replace(/(from\s+['"])(\.\/[^'"]+)(['"])/g, (_, a, spec, z) => `${a}${new URL(spec, root).href}${z}`);
  if (file === 'map_lajes_hd.js') source += '\nexport { pbrTex, texAssentadas };';
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}

if (!mutation || ['--pending-upload', '--level-upload', '--queued-after-exit', '--late-upload', '--repeat-dispose'].includes(mutation)) {
  const pending = [];
  THREE.ImageLoader.prototype.loadAsync = (url) => new Promise((resolve) => pending.push(() => resolve({ url })));
  const kit = await kitModule('map_lajes_hd.js');
  const options = { cenografia: false, luz: false, reflexos: false, portas: false, pichacao: false, janelas: false };
  let previous;
  for (const leaveEarly of [false, true, false]) {
    const scene = new THREE.Scene();
    const material = new THREE.MeshStandardMaterial({ name: 'concrete' });
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), material));
    const handle = kit.aplicaLajesHD(scene, null, options);
    previous?.desliga(); previous = handle;
    const textures = [material.map, material.normalMap];
    assert.ok(textures.every(Boolean), 'real Lajes kit must install both pending concrete textures');
    assert.ok(textures.every((t) => t.image === null && t.version === 0), 'pending images must not request upload');
    handle.nivel(2);
    if (!leaveEarly) await new Promise((ok) => setTimeout(ok, 20));
    assert.ok(textures.every((t) => t.image === null && t.version === 0), 'level change before load must not request upload');
    let noiseReleased = 0;
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    material.onBeforeCompile(shader);
    shader.uniforms.hdRuido.value.addEventListener('dispose', () => noiseReleased++);
    let released = 0;
    textures[0].addEventListener('dispose', () => released++);
    if (leaveEarly) { handle.desliga(); handle.desliga(); }
    while (pending.length) pending.pop()();
    await handle.pronto;
    if (leaveEarly) {
      assert.ok(textures.every((t) => t.image === null && t.version === 0), 'late image must not revive retired kit');
      assert.equal(released, 1, 'early disposal must be idempotent');
      assert.ok(textures.every((t) => t.anisotropy === 1), 'queued level change must not mutate retired textures');
    } else {
      assert.ok(textures.every((t) => t.image && t.version > 0), 'loaded images must request upload');
      assert.ok(textures.every((t) => t.image.url.endsWith('_512.webp')), 'stale full-size load must not replace the selected level');
      handle.desliga(); handle.desliga();
      assert.equal(released, 1, 'loaded disposal must be idempotent');
    }
    assert.equal(noiseReleased, 1, 'owned noise texture disposal must be idempotent');
  }
  THREE.ImageLoader.prototype.loadAsync = async (url) => ({ url });
  console.log('Lajes: delayed load, level change, early exit, reentry and idempotent disposal');
}

// QA 2026-12-08: early updates and retired menu batch geometry; no GPU/heap claim here.
if (!mutation || mutation === '--menu-no-dispose') {
  const { runInNewContext } = await import('node:vm');
  const props = await import(new URL('mapprops.js', root));
  const source = await readFile(new URL('main.js', root), 'utf8');
  let rebuild = source.slice(source.indexOf('function rebuildMenuBackdrop('), source.indexOf('function menuProps('));
  if (mutation === '--menu-no-dispose') {
    const before = rebuild; rebuild = rebuild.replace('  liberaGeometriasStaticBatch(menuScene);', '');
    assert.notEqual(rebuild, before, 'menu mutant must apply');
  }
  const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
  const material = new THREE.MeshStandardMaterial(), texture = new THREE.Texture(); material.map = texture;
  const template = new THREE.BoxGeometry();
  const shared = new THREE.Mesh(template, material); scene.add(shared);
  const batch = new props.StaticBatch({ name: 'lajes-alvenaria' });
  batch.add(template, new THREE.Matrix4(), material);
  const [local] = batch.build(group);
  const activeScene = new THREE.Scene();
  const activeBatch = new props.StaticBatch();
  activeBatch.add(template, new THREE.Matrix4(), material);
  const [active] = activeBatch.build(activeScene);
  let released = 0, sharedReleased = 0;
  local.geometry.addEventListener('dispose', () => released++);
  for (const resource of [template, material, texture, active.geometry]) resource.addEventListener('dispose', () => sharedReleased++);
  const context = { THREE, menuScene: scene, menuBackdropWorld: null, renderer: {}, textures: {}, settings: {},
    ajustarAnisotropia() {}, liberaGeometriasStaticBatch: props.liberaGeometriasStaticBatch };
  runInNewContext(rebuild + '; rebuildMenuBackdrop({ build() { return {}; } });', context);
  assert.equal(released, 1, 'menu retirement must dispose its local batch geometry');
  props.liberaGeometriasStaticBatch(scene);
  assert.equal(released, 1, 'menu batch disposal must be idempotent');
  assert.equal(sharedReleased, 0, 'menu retirement must preserve shared geometry/material/texture');
  console.log('menu: local batch disposed once, shared template resources preserved');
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

if (!mutation) for (const [mutant, clause] of [
  ['--pending-upload', 'pending images must not request upload'],
  ['--level-upload', 'level change before load must not request upload'],
  ['--queued-after-exit', 'queued level change must not mutate retired textures'],
  ['--late-upload', 'late image must not revive retired kit'],
  ['--repeat-dispose', 'owned noise texture disposal must be idempotent'],
  ['--menu-no-dispose', 'menu retirement must dispose its local batch geometry'],
]) {
  const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url), mutant, 'map_lajes_hd.js'], { encoding: 'utf8' });
  assert.equal(run.status, 1, `${mutant} was not detected`);
  assert.match(run.stderr, /AssertionError/, `${mutant} failed outside the gauge`);
  assert.ok(run.stderr.includes(clause), `${mutant} failed at the wrong clause`);
  console.log(`lifecycle mutation detected: ${mutant}`);
}
