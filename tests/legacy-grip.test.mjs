import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import * as THREE from '../public/vendor/three.module.js';

const source = readFileSync(new URL('../public/js/glbchars.js', import.meta.url), 'utf8');
const start = source.indexOf('const _legacyRequests = new Map();');
const end = source.indexOf('\n/* Modelo e 11 clipes', start);
assert.ok(start >= 0 && end > start);
const resolver = source.slice(start, end);

async function admit(code, route) {
  const clip = (name) => new THREE.AnimationClip(name, 1, [
    new THREE.QuaternionKeyframeTrack('Curl_R.quaternion', [0, 1], [0, 0, 0, 1, 0.01, 0, 0, Math.sqrt(1 - 0.01 ** 2)]),
    new THREE.QuaternionKeyframeTrack('Curl_L.quaternion', [0, 1], [0, 0, 0, 1, 0.01, 0, 0, Math.sqrt(1 - 0.01 ** 2)]),
    new THREE.QuaternionKeyframeTrack('Finger_R.quaternion', [0, 1], [0, 0, 0, 1, 0.01, 0, 0, Math.sqrt(1 - 0.01 ** 2)]),
  ]);
  const clips = ['idle', 'walk'].map(clip);
  const tracks = clips.map(c => [...c.tracks]);
  const shared = { idle: clip('idle'), walk: clip('walk'), jump: clip('jump') };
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
  await vm.runInContext('preloadLegacyCharacter("fixture")', ctx);
  return { set: ctx._clipsByChar.fixture, shared, clips, tracks, refs };
}

function keepsGrip(set) {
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
}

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
    assert.equal(shared.idle.tracks.length, 3);
    keepsGrip(set);
  });

  test(`${route}: restoring admission of Curl tracks breaks the real mixer assertion`, async () => {
    const mutant = resolver.replace('set[s] = clipParaGrip(c)', 'set[s] = c')
      .replace('set[s] = clipParaGrip(g.animations[0])', 'set[s] = g.animations[0]');
    assert.notEqual(mutant, resolver, 'mutation must change the resolver');
    const { set } = await admit(mutant, route);
    assert.throws(() => keepsGrip(set), /mixer overwrote runtime Curl/);
  });
}
