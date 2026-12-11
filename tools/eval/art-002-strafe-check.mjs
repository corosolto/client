#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const assetPath = (url) => path.resolve(root, 'public', String(url).split('?')[0].replace(/^\//, ''));
const localFetch = async (url) => fs.existsSync(assetPath(url)) ? new Response(fs.readFileSync(assetPath(url))) : new Response('', { status: 404 });
Object.defineProperty(globalThis, 'fetch', { configurable: true, get: () => localFetch, set() {} });
const { THREE, CHARACTERS } = await import('./harness.mjs');
const { GLTFLoader } = await import('../../public/vendor/addons/loaders/GLTFLoader.js');
Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: localFetch });
GLTFLoader.prototype.load = function (url, done, progress, fail) {
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'EXT_texture_webp', async loadTexture() {
    const texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    texture.needsUpdate = true; return texture;
  } }));
  Promise.resolve().then(async () => {
    if (process.argv.includes('--mutante=asset-ausente') && String(url).includes('/anims/esquerdomacho/strafe_')) throw new Error('simulated missing pilot');
    // mutante: o asset do piloto vira uma cópia do clipe compartilhado de extras.glb
    const copy = process.argv.includes('--mutante=piloto-compartilhado') && String(url).match(/\/anims\/esquerdomacho\/(strafe_\w+)\.glb/);
    // mutante: cada lado do piloto servido na URL do lado oposto
    const swapped = process.argv.includes('--mutante=lados-trocados')
      ? String(url).replace(/strafe_(left|right)\.glb/, (_, side) => `strafe_${side === 'left' ? 'right' : 'left'}.glb`) : url;
    const bytes = fs.readFileSync(assetPath(copy ? 'models/anims/extras.glb' : swapped));
    const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    if (copy) gltf.animations = gltf.animations.filter((clip) => clip.name === copy[1]);
    // mutante: os clipes compartilhados de strafe trocam de nome no extras.glb (a referência troca de lado)
    if (process.argv.includes('--mutante=compartilhado-trocado') && String(url).includes('anims/extras.glb')) {
      for (const clip of gltf.animations) if (/^strafe_(left|right)$/.test(clip.name)) clip.name = clip.name === 'strafe_left' ? 'strafe_right' : 'strafe_left';
    }
    done(gltf);
  }).catch((error) => { if (fail) fail(error); else throw error; });
};
const G = await import('../../public/js/glbchars.js');
await G.preloadCharacterAssets(['esquerdomacho', 'mst'], { weapons: ['ak', 'pistol'] });
const model = G.buildCharacterModel(CHARACTERS.find((x) => x.id === 'esquerdomacho'), { weaponId: 'ak' });
assert.ok(model?.ctrl, 'character must load');
const c = model.ctrl;
let mesh;
model.group.traverse((o) => { if (o.isSkinnedMesh && o.name === 'char1') mesh = o; });
assert.ok(mesh, 'skinned character mesh required');
const attributes = mesh.geometry.attributes, components = ['getX', 'getY', 'getZ', 'getW'];
const footBones = new Set(mesh.skeleton.bones.map((bone, i) => /^(Left|Right)(Foot|ToeBase)$/.test(bone.name) ? i : -1));
const footVertices = [];
for (let i = 0; i < attributes.position.count; i++) {
  let weight = 0;
  for (const get of components) if (footBones.has(attributes.skinIndex[get](i))) weight += attributes.skinWeight[get](i);
  if (weight >= 0.5) footVertices.push(i);
}
assert.ok(footVertices.length, 'foot vertices required');
c._requestExtras();
for (let i = 0; i < 200 && !c._extrasReady; i++) await new Promise((resolve) => setTimeout(resolve, 10));
assert.ok(c._extrasReady, 'extras must load');
for (let i = 0; i < 200 && !c._strafeReady && !c._strafeFailed; i++) await new Promise((resolve) => setTimeout(resolve, 10));
assert.ok(c._strafeReady, 'asset do piloto ausente ou inválido');
const pack = await new Promise((resolve, reject) => new GLTFLoader().load('models/anims/extras.glb', resolve, undefined, reject));
const mutant = process.argv.includes('--mutante=shared-strafe');
const sinkMutant = process.argv.includes('--mutante=afunda');
const hoverMutant = process.argv.includes('--mutante=flutua');
// quadros de corrida antes da janela medida: muda a fase em que a medição começa
const aquecimento = Number(process.argv.find((a) => a.startsWith('--aquecimento='))?.slice(14) ?? 60);
assert.ok(Number.isInteger(aquecimento) && aquecimento >= 0, 'aquecimento inválido');
const step = (moving, lateral) => c.update(1 / 60, moving, !!moving, Math.abs(lateral), false, lateral);
function measure(name, action) {
  c.actions[name]?.stop(); c.actions[name] = action;
  for (let i = 0; i < 120; i++) step(0, 0);
  const lat = name.endsWith('left') ? -3.5 : 3.5;
  for (let i = 0; i < aquecimento; i++) step(1, lat);
  const heights = [];
  let minFoot = Infinity, maxLowestFoot = -Infinity;
  // Direção: o pé que está no ar vai para o lado do passo. Ponderar o deslocamento lateral de cada pé
  // (contra o quadril) pela altura dele sobre o outro não depende da fase em que a janela começa.
  let drift = 0, prevStance = null;
  for (let i = 0; i < 60; i++) {
    step(1, lat);
    model.group.updateMatrixWorld(true);
    const hips = model.group.worldToLocal(c.corpo.get('Hips').getWorldPosition(new THREE.Vector3()));
    const feet = ['LeftFoot', 'RightFoot'].map((bone) => model.group.worldToLocal(c.corpo.get(bone).getWorldPosition(new THREE.Vector3())));
    const low = Math.min(feet[0].y, feet[1].y);
    if (prevStance) for (const k of [0, 1]) drift += (feet[k].y - low) * ((feet[k].x - hips.x) - prevStance[k]);
    prevStance = feet.map((foot) => foot.x - hips.x);
    if (i % 5) continue;
    model.group.updateMatrixWorld(true);
    mesh.skeleton.update();
    let lowestFoot = Infinity;
    for (const index of footVertices) {
      const p = new THREE.Vector3().fromBufferAttribute(attributes.position, index);
      mesh.applyBoneTransform(index, p); mesh.localToWorld(p);
      minFoot = Math.min(minFoot, p.y);
      lowestFoot = Math.min(lowestFoot, p.y);
    }
    maxLowestFoot = Math.max(maxLowestFoot, lowestFoot);
    const head = c.corpo.get('Head').getWorldPosition(new THREE.Vector3());
    const hip = c.corpo.get('Hips').getWorldPosition(new THREE.Vector3());
    heights.push(head.y - hip.y);
  }
  return { height: heights.reduce((a, b) => a + b, 0) / heights.length, minFoot, maxLowestFoot, drift };
}
const reasons = new Set();
for (const name of ['strafe_left', 'strafe_right']) {
  const shared = c.mixer.clipAction(pack.animations.find((a) => a.name === name));
  let pilot;
  try { pilot = await new Promise((resolve, reject) => new GLTFLoader().load(`models/anims/esquerdomacho/${name}.glb`, resolve, undefined, reject)); }
  catch { assert.fail(`${name}: asset do piloto ausente ou inválido`); }
  assert.ok(pilot.animations[0], `${name}: asset do piloto ausente ou inválido`);
  const actualTrack = c.actions[name]?.getClip().tracks.find((track) => track.name === 'Hips.quaternion');
  const pilotTrack = pilot.animations[0].tracks.find((track) => track.name === 'Hips.quaternion');
  assert.ok(actualTrack && pilotTrack, `${name}: asset do piloto ausente ou inválido`);
  assert.deepEqual(Array.from(actualTrack.values), Array.from(pilotTrack.values), `${name}: controlador não usa o clipe do piloto`);
  assert.notDeepEqual(Array.from(actualTrack.values), Array.from(shared.getClip().tracks.find((track) => track.name === 'Hips.quaternion').values), `${name}: controlador usa o clipe compartilhado`);
  let selected = mutant ? shared : c.actions[name];
  if (process.argv.includes('--mutante=tempo-invertido')) {
    // mutante: o clipe do piloto tocado de trás para frente
    const clip = selected.getClip().clone();
    for (const track of clip.tracks) {
      const n = track.times.length, size = track.getValueSize(), values = track.values.slice();
      for (let i = 0; i < n; i++) track.values.set(values.subarray((n - 1 - i) * size, (n - i) * size), i * size);
    }
    selected = c.mixer.clipAction(clip);
  }
  if (sinkMutant || hoverMutant) {
    const clip = selected.getClip().clone();
    const hip = clip.tracks.find((track) => track.name === 'Hips.position');
    assert.ok(hip, 'hips position track required');
    for (let i = 1; i < hip.values.length; i += 3) hip.values[i] += sinkMutant ? -3 : 3;
    selected = c.mixer.clipAction(clip);
  }
  assert.ok(selected && shared, `${name}: both clips are required`);
  const actual = measure(name, selected), baseline = measure(name, shared);
  console.log(`${name}: selected=${actual.height.toFixed(4)}m shared=${baseline.height.toFixed(4)}m improvement=${(actual.height-baseline.height).toFixed(4)}m foot=${actual.minFoot.toFixed(4)}m maxLowest=${actual.maxLowestFoot.toFixed(4)}m sharedMax=${baseline.maxLowestFoot.toFixed(4)}m swing=${actual.drift.toFixed(4)} sharedSwing=${baseline.drift.toFixed(4)}`);
  if (actual.height <= baseline.height + 0.02) reasons.add('height');
  if (actual.minFoot < -0.01) reasons.add('foot');
  if (actual.maxLowestFoot > Math.max(0.02, baseline.maxLowestFoot + 0.01)) reasons.add('hover');
  // direção fixa por lado no espaço do modelo (esquerda = +x): o piloto e o clipe compartilhado do mesmo lado
  // precisam andar para ela, então nem uma troca do piloto nem uma troca do compartilhado passam
  const esperado = name.endsWith('left') ? 1 : -1;
  if ([actual.drift, baseline.drift].some((d) => Math.sign(d) !== esperado || Math.abs(d) < 0.03)) reasons.add('direction');
  for (let i = 0; i < 120; i++) step(0, 0);
  assert.equal(c.curName, 'idle', `${name}: return to idle`);
  assert.ok(Math.abs(c.leanK) < 0.001, `${name}: lean returns to zero`);
}
for (const [id, weapon] of [['esquerdomacho', 'pistol'], ['mst', 'ak']]) {
  const other = G.buildCharacterModel(CHARACTERS.find((x) => x.id === id), { weaponId: weapon });
  other.ctrl._requestExtras();
  for (let i = 0; i < 200 && !other.ctrl._extrasReady; i++) await new Promise((resolve) => setTimeout(resolve, 10));
  for (const name of ['strafe_left', 'strafe_right']) {
    const actual = other.ctrl.actions[name]?.getClip().tracks.find((track) => track.name === 'Hips.quaternion');
    const shared = pack.animations.find((clip) => clip.name === name).tracks.find((track) => track.name === 'Hips.quaternion');
    assert.ok(actual, `${id}/${weapon}/${name}: shared strafe clip is not bound`);
    assert.deepEqual(Array.from(actual.values), Array.from(shared.values), `${id}/${weapon}/${name}: must use shared clip`);
  }
}
if (reasons.size) { console.error(`ART-002 FAIL: ${[...reasons].sort().join(',')}`); process.exitCode = 1; }
else console.log('ART-002 PASS: both directions improve over the shared clips');
