#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const assetPath = (url) => path.resolve('public', String(url).split('?')[0].replace(/^\//, ''));
const localFetch = async (url) => fs.existsSync(assetPath(url)) ? new Response(fs.readFileSync(assetPath(url))) : new Response('', { status: 404 });
Object.defineProperty(globalThis, 'fetch', { configurable: true, get: () => localFetch, set() {} });
const { THREE, CHARACTERS } = await import('./eval/harness.mjs');
const { GLTFLoader } = await import('../public/vendor/addons/loaders/GLTFLoader.js');
Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: localFetch });
GLTFLoader.prototype.load = function (url, done, progress, fail) {
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'EXT_texture_webp', async loadTexture() {
    const texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    texture.needsUpdate = true; return texture;
  } }));
  Promise.resolve().then(async () => {
    const bytes = fs.readFileSync(assetPath(url));
    done(await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''));
  }).catch((error) => { if (fail) fail(error); else throw error; });
};
const G = await import('../public/js/glbchars.js');
await G.preloadCharacterAssets(['esquerdomacho'], { weapons: ['ak'] });
const b = G.buildCharacterModel(CHARACTERS.find((x) => x.id === 'esquerdomacho'), { weaponId: 'ak' });
const c = b.ctrl;
let mesh;
b.group.traverse((o) => { if (o.isSkinnedMesh && o.name === 'char1') mesh = o; });
if (!mesh) throw Error('Expected skinned character mesh');
const attr = mesh.geometry.attributes, methods = ['getX', 'getY', 'getZ', 'getW'];
const footJoints = new Set(mesh.skeleton.bones.map((bone, i) => /^(Left|Right)(Foot|ToeBase)$/.test(bone.name) ? i : -1));
const vertices = [];
for (let i = 0; i < attr.position.count; i++) {
  let weight = 0;
  for (const get of methods) if (footJoints.has(attr.skinIndex[get](i))) weight += attr.skinWeight[get](i);
  if (weight >= 0.5) vertices.push(i);
}
if (!vertices.length) throw Error('No measurable foot vertices');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const name of ['strafe_left', 'strafe_right']) {
  const url = `models/anims/esquerdomacho/${name}.glb`;
  const glb = await new Promise((resolve, reject) => new GLTFLoader().load(url, resolve, undefined, reject));
  const clip = glb.animations[0];
  c.mixer.stopAllAction();
  const action = c.mixer.clipAction(clip).play();
  let min = Infinity;
  const floors = [];
  for (let frame = 0; frame <= 120; frame++) {
    action.time = clip.duration * frame / 120;
    c.mixer.update(0);
    b.group.updateMatrixWorld(true); mesh.skeleton.update();
    let floor = Infinity;
    for (const index of vertices) {
      const p = new THREE.Vector3().fromBufferAttribute(attr.position, index);
      mesh.applyBoneTransform(index, p); mesh.localToWorld(p);
      min = Math.min(min, p.y); floor = Math.min(floor, p.y);
    }
    floors.push(floor);
  }
  const hip = c.corpo.get('Hips');
  const inv = hip.parent.matrixWorld.clone().invert();
  const up = new THREE.Vector3(0, 1, 0).applyMatrix4(inv).sub(new THREE.Vector3().applyMatrix4(inv));
  const file = path.join('public', url);
  const doc = await io.read(file);
  const channel = doc.getRoot().listAnimations()[0].listChannels().find((ch) => ch.getTargetNode()?.getName() === 'Hips' && ch.getTargetPath() === 'translation');
  if (!channel) throw Error(`${name}: no hips translation`);
  const track = clip.tracks.find((t) => t.name === 'Hips.position');
  if (!track) throw Error(`${name}: no hips position track`);
  const interpolant = track.createInterpolant();
  const times = new Float32Array(121), values = new Float32Array(121 * 3);
  for (let frame = 0; frame <= 120; frame++) {
    const time = clip.duration * frame / 120;
    const original = interpolant.evaluate(time);
    const lift = Math.max(0, 0.005 - floors[frame]);
    times[frame] = time;
    values[frame * 3] = original[0] + up.x * lift;
    values[frame * 3 + 1] = original[1] + up.y * lift;
    values[frame * 3 + 2] = original[2] + up.z * lift;
  }
  const sampler = channel.getSampler();
  const buffer = doc.getRoot().listBuffers()[0];
  sampler.setInput(doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer));
  sampler.setOutput(doc.createAccessor().setType('VEC3').setArray(values).setBuffer(buffer));
  sampler.setInterpolation('LINEAR');
  await io.write(file, doc);
  console.log(`${name}: ${vertices.length} foot vertices, min=${min.toFixed(5)}m, maxLift=${Math.max(0, 0.005 - min).toFixed(5)}m`);
}
