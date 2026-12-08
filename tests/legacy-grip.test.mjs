import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import * as THREE from '../public/vendor/three.module.js';

const source = readFileSync(new URL('../public/js/glbchars.js', import.meta.url), 'utf8');
const start = source.indexOf('const _legacyRequests = new Map();');
const end = source.indexOf('\n/* Modelo e 11 clipes', start);
assert.ok(start >= 0, 'legacy resolver start marker must exist');
assert.ok(end > start, 'legacy resolver end marker must follow its start');
const resolver = source.slice(start, end);
assert.match(resolver, /function preloadLegacyCharacter\(id\)/);

async function admit(code, route, fallbackCurl = false) {
  const clip = (name) => new THREE.AnimationClip(name, 1, [
    new THREE.QuaternionKeyframeTrack('Curl_R.quaternion', [0, 1], [0, 0, 0, 1, 0.01, 0, 0, Math.sqrt(1 - 0.01 ** 2)]),
    new THREE.QuaternionKeyframeTrack('Curl_L.quaternion', [0, 1], [0, 0, 0, 1, 0.01, 0, 0, Math.sqrt(1 - 0.01 ** 2)]),
    new THREE.QuaternionKeyframeTrack('Finger_R.quaternion', [0, 1], [0, 0, 0, 1, 0.01, 0, 0, Math.sqrt(1 - 0.01 ** 2)]),
  ]);
  const clips = ['idle', 'walk'].map(clip);
  const tracks = clips.map(c => [...c.tracks]);
  const shared = { idle: clip('idle'), walk: clip('walk'), jump: clip('jump') };
  if (!fallbackCurl) {
    for (const c of Object.values(shared)) c.tracks = c.tracks.filter(t => t.name === 'Finger_R.quaternion');
  }
  shared.jump.duration = 2;
  shared.jump.blendMode = THREE.AdditiveAnimationBlendMode;
  const sharedTracks = Object.fromEntries(Object.entries(shared).map(([state, c]) => [state, [...c.tracks]]));
  const sharedSnapshots = Object.fromEntries(Object.entries(shared).map(([state, c]) => [state, c.toJSON()]));
  const refs = new WeakMap();
  const ctx = vm.createContext({
    console, STATES: ['idle', 'walk', 'jump'], OPT_STATES: [], _clips: shared,
    _clipsByChar: {}, _base: new Map(), _bodyOrigins: new WeakMap(),
    assetUrl: p => p, revDe: () => 'fixture',
    animIndex: async () => ({ clipes: { fixture: ['idle', 'walk'] }, refs: { fixture: { idle: 1.3, walk: 1.7 } } }),
    marcarRef: (c, ref) => refs.set(c, ref),
    loadGLB: async path => {
      if (path === 'models/characters/fixture.glb') return { scene: new THREE.Group() };
      if (path === 'models/anims/fixture.glb') {
        if (route === 'per-state') throw Error('merged deliberately unavailable');
        return { animations: clips };
      }
      const state = path.match(/\/(idle|walk)\.glb$/)?.[1];
      assert.ok(state, path);
      return { animations: [clips[['idle', 'walk'].indexOf(state)]] };
    },
  });
  vm.runInContext(code, ctx);
  assert.equal(vm.runInContext('typeof preloadLegacyCharacter', ctx), 'function', 'legacy resolver must be callable');
  await vm.runInContext('preloadLegacyCharacter("fixture")', ctx);
  return { set: ctx._clipsByChar.fixture, shared, sharedTracks, sharedSnapshots, clips, tracks, refs };
}

function keepsGrip(set, includeJump = false) {
  const root = new THREE.Group();
  for (const name of ['Curl_R', 'Curl_L', 'Finger_R']) {
    const bone = new THREE.Bone(); bone.name = name; root.add(bone);
  }
  const mixer = new THREE.AnimationMixer(root);
  const idle = mixer.clipAction(set.idle), walk = mixer.clipAction(set.walk);
  idle.play(); mixer.update(0.001);
  const curl = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.75, 0));
  const hands = root.children.filter(b => b.name.startsWith('Curl_'));
  for (const hand of hands) hand.quaternion.copy(curl);
  const sample = () => {
    for (let frame = 0; frame < 30; frame++) {
      mixer.update(1 / 30);
      for (const hand of hands) assert.ok(hand.quaternion.angleTo(curl) < 1e-6, 'mixer overwrote runtime Curl');
    }
  };
  sample();
  walk.reset().play(); idle.crossFadeTo(walk, 0.2, false); sample();
  idle.reset().play(); walk.crossFadeTo(idle, 0.2, false); sample();
  if (includeJump) {
    const jump = mixer.clipAction(set.jump);
    jump.reset().play(); idle.crossFadeTo(jump, 0.2, false); sample();
  }
}

test('legacy resolver extraction rejects a missing declaration', async () => {
  await assert.rejects(admit('', 'merged'), /legacy resolver must be callable/);
});

for (const route of ['merged', 'per-state']) {
  test(`${route}: legacy clips preserve runtime grip, identity, speed and shared fallback`, async () => {
    const { set, shared, clips, tracks, refs } = await admit(resolver, route);
    for (let i = 0; i < clips.length; i++) {
      const c = clips[i];
      assert.equal(set[c.name], c);
      assert.deepEqual(c.tracks, [tracks[i][2]]);
      assert.equal(c.tracks[0], tracks[i][2]);
      assert.equal(refs.get(c), i === 0 ? 1.3 : 1.7);
    }
    assert.equal(set.jump, shared.jump);
    assert.equal(shared.idle.tracks.length, 1);
    keepsGrip(set);
  });

  test(`${route}: restoring admission of Curl tracks breaks the real mixer assertion`, async () => {
    const mutant = resolver.replace('clipParaGrip(c); ', '')
      .replace('clipParaGrip(g.animations[0]); ', '');
    assert.notEqual(mutant, resolver, 'mutation must change the resolver');
    const { set } = await admit(mutant, route);
    assert.throws(() => keepsGrip(set), /mixer overwrote runtime Curl/);
  });

  test(`${route}: unsafe shared fallback preserves runtime grip and the global clip`, async () => {
    const { set, shared, sharedTracks, sharedSnapshots, clips, refs } = await admit(resolver, route, true);
    keepsGrip(set, true);
    assert.notEqual(set.jump, shared.jump);
    assert.ok(set.jump instanceof THREE.AnimationClip);
    assert.equal(Object.getPrototypeOf(set.jump), Object.getPrototypeOf(shared.jump));
    assert.equal(set.jump.name, shared.jump.name);
    assert.equal(set.jump.duration, shared.jump.duration);
    assert.equal(set.jump.blendMode, shared.jump.blendMode);
    assert.equal(set.jump.tracks.length, 1);
    assert.deepEqual(THREE.KeyframeTrack.toJSON(set.jump.tracks[0]), THREE.KeyframeTrack.toJSON(sharedTracks.jump[2]));
    for (const [state, c] of Object.entries(shared)) {
      assert.deepEqual(c.tracks, sharedTracks[state]);
      assert.deepEqual(c.toJSON(), sharedSnapshots[state]);
    }
    for (let i = 0; i < clips.length; i++) {
      assert.equal(set[clips[i].name], clips[i]);
      assert.equal(refs.get(clips[i]), i === 0 ? 1.3 : 1.7);
    }
  });

  test(`${route}: restoring shared fallback Curl breaks the real mixer assertion`, async () => {
    const mutant = resolver.replace('set[state] = clipParaGrip(clip.clone());', 'set[state] = clip;');
    assert.notEqual(mutant, resolver, 'fallback mutation must change the resolver');
    const { set } = await admit(mutant, route, true);
    assert.throws(() => keepsGrip(set, true), /mixer overwrote runtime Curl/);
  });
}

test('legacy world-space Curl pivots preserve rest skin, clone ownership and finger closure', async () => {
  const { carregaRuntime, step, once } = await import('../tools/eval/lib/glbchars-node.mjs');
  const C = await import('../public/js/characters.js');
  const { G } = await carregaRuntime();
  const call = "  if (!skin && bodyOrigin?.kind === 'base') repairLegacyCurl(model);";
  const { G: broken } = await carregaRuntime({ glbchars: s => once(s, call, '') });
  const ids = ['gotinha', 'ancap', 'esquerdomacho', 'bombado', 'caminhoneiro'];
  const meshes = m => { const out = []; m.group.traverse(o => { if (o.isSkinnedMesh) out.push(o); }); return out; };
  const hinge = (mesh, i, original) => {
    const bone = mesh.skeleton.bones[i];
    const parent = mesh.skeleton.bones.indexOf(bone.parent);
    const scale = new THREE.Vector3().setFromMatrixScale(mesh.skeleton.boneInverses[parent]).y;
    assert.ok(bone.position.distanceTo(new THREE.Vector3(0, original.length() * scale, 0)) < 1e-5, 'Curl hinge must use the hand-local finger axis and units');
  };
  for (const id of ids) {
    await G.preloadCharacterAssets([id]); await broken.preloadCharacterAssets([id]);
    const def = C.CHARACTERS.find(c => c.id === id);
    const old = broken.buildCharacterModel(def, { weapon: false });
    const a = G.buildCharacterModel(def, { weapon: false });
    const b = G.buildCharacterModel(def, { weapon: false });
    const ma = meshes(a), mb = meshes(b), mo = meshes(old);
    a.group.updateMatrixWorld(true); old.group.updateMatrixWorld(true);
    let curls = 0;
    for (let mi = 0; mi < ma.length; mi++) {
      const sk = ma[mi].skeleton, os = mo[mi].skeleton;
      assert.notEqual(sk.boneInverses, mb[mi].skeleton.boneInverses);
      for (let i = 0; i < sk.bones.length; i++) {
        if (!/^Curl_[RL]$/.test(sk.bones[i].name)) continue;
        curls++;
        hinge(ma[mi], i, os.bones[i].position);
        hinge(mb[mi], i, os.bones[i].position);
        assert.throws(() => hinge(mo[mi], i, os.bones[i].position), /hand-local finger axis/);
        assert.notEqual(sk.boneInverses[i], mb[mi].skeleton.boneInverses[i]);
      }
      sk.update(); os.update();
      for (let i = 0; i < ma[mi].geometry.attributes.position.count; i++) {
        const p = ma[mi].getVertexPosition(i, new THREE.Vector3()).applyMatrix4(ma[mi].matrixWorld);
        const q = mo[mi].getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mo[mi].matrixWorld);
        assert.ok(p.distanceTo(q) < 1e-5, `${id}: moving the hinge changed the rest skin`);
      }
    }
    assert.equal(curls, 2, `${id}: real Curl inputs must be present`);
    const actor = G.buildCharacterModel(def, { weaponId: C.charWeapon(id) });
    const before = []; actor.group.traverse(o => { if (/^Curl_[RL]$/.test(o.name)) before.push([o, o.quaternion.clone()]); });
    assert.ok(before.some(([bone]) => bone.rotation.x > 0), `${id}: finger closure must stay active`);
    step(actor, 60, 1); step(actor, 60, 0);
    for (const [bone, q] of before) assert.ok(bone.quaternion.angleTo(q) < 1e-6, `${id}: the mixer took Curl ownership`);
  }
});

test('correct hand-local Curl bindings are unchanged', () => {
  const from = source.indexOf('function repairLegacyCurl(model)');
  const to = source.indexOf('// Build a bot mesh', from);
  assert.ok(from >= 0 && to > from, 'Curl repair extraction markers must exist');
  const repair = vm.runInNewContext(`(${source.slice(from, to)})`, { THREE });
  for (const [position, scale] of [[[1, 2, 3], 1], [[0, 0, 0], 0.01]]) {
    const hand = new THREE.Bone(), curl = new THREE.Bone();
    hand.position.fromArray(position); curl.name = 'Curl_R'; curl.position.set(0, 7, 0); hand.add(curl);
    const root = new THREE.Group(); root.scale.setScalar(scale); root.add(hand); root.updateMatrixWorld(true);
    const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry());
    mesh.skeleton = new THREE.Skeleton([hand, curl]); root.add(mesh);
    const original = mesh.skeleton.boneInverses.map(m => m.clone());
    repair(root);
    assert.deepEqual(curl.position.toArray(), [0, 7, 0]);
    mesh.skeleton.boneInverses.forEach((m, i) => assert.deepEqual(m.elements, original[i].elements));
  }
});
