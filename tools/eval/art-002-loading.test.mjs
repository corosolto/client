#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

if (!process.argv[2]) {
  for (const scenario of ['delay', '404', 'trocado']) {
    const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), scenario], { stdio: 'inherit' });
    if (child.status !== 0) process.exitCode = 1;
  }
} else {
  const scenario = process.argv[2];
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const assetPath = (url) => path.resolve(root, 'public', String(url).split('?')[0].replace(/^\//, ''));
  const localFetch = async (url) => fs.existsSync(assetPath(url)) ? new Response(fs.readFileSync(assetPath(url))) : new Response('', { status: 404 });
  Object.defineProperty(globalThis, 'fetch', { configurable: true, get: () => localFetch, set() {} });
  const { THREE, CHARACTERS } = await import('./harness.mjs');
  const { GLTFLoader } = await import('../../public/vendor/addons/loaders/GLTFLoader.js');
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: localFetch });
  let releaseRight, releaseExtras, rightRequests = 0;
  const rightGate = new Promise((resolve) => { releaseRight = resolve; });
  const extrasGate = new Promise((resolve) => { releaseExtras = resolve; });
  GLTFLoader.prototype.load = function (url, done, progress, fail) {
    const loader = new GLTFLoader();
    loader.register(() => ({ name: 'EXT_texture_webp', async loadTexture() {
      const texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
      texture.needsUpdate = true; return texture;
    } }));
    Promise.resolve().then(async () => {
      if (String(url).includes('/esquerdomacho/strafe_right.glb')) {
        rightRequests++;
        if (rightRequests === 1) {
          await rightGate;
          if (scenario === '404') throw new Error('simulated 404');
        }
      }
      if (String(url).includes('/anims/extras.glb')) await extrasGate;
      // trocado: a primeira resposta do lado direito traz os bytes do lado esquerdo
      const servido = scenario === 'trocado' && rightRequests === 1 && String(url).includes('/esquerdomacho/strafe_right.glb')
        ? String(url).replace('strafe_right.glb', 'strafe_left.glb') : url;
      const bytes = fs.readFileSync(assetPath(servido));
      done(await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''));
    }).catch((error) => { if (fail) fail(error); else throw error; });
  };
  const G = await import('../../public/js/glbchars.js');
  await G.preloadCharacterAssets(['esquerdomacho'], { weapons: ['ak'] });
  const make = () => G.buildCharacterModel(CHARACTERS.find((x) => x.id === 'esquerdomacho'), { weaponId: 'ak' }).ctrl;
  const grenade = make(), reload = make(), changed = make();
  grenade.grenade(2); reload.reload(2); changed._requestExtras(); changed.weaponId = 'pistol';
  const waitFor = async (predicate, message) => {
    for (let i = 0; i < 400 && !predicate(); i++) await new Promise((r) => setTimeout(r, 5));
    assert.ok(predicate(), message);
  };
  await waitFor(() => rightRequests === 1, 'pilot request started');
  releaseExtras();
  await waitFor(() => grenade._extrasReady && reload._extrasReady, 'shared extras must bind while pilot response is held');
  assert.equal(grenade._upperName, 'grenade_throw', 'pending grenade resumes');
  assert.equal(reload._upperName, 'reload_rifle', 'pending reload resumes');
  const shared = grenade.actions.strafe_right;
  assert.ok(shared, 'shared strafe available');
  grenade.update(1 / 60, 1, true, 3.5, false, 3.5);
  assert.ok(shared.isRunning(), 'shared strafe plays while pilot is delayed');
  const fresh = make(); fresh.grenade(2);
  assert.equal(fresh._upperName, 'grenade_throw', 'new controller plays grenade after extras load');
  releaseRight();
  if (scenario === 'delay') {
    await waitFor(() => grenade._strafeReady, 'pilot becomes ready');
    assert.notEqual(grenade.actions.strafe_right, shared, 'pilot replaces shared action');
    const sharedBefore = shared.getEffectiveWeight(), sharedBase = shared.weight;
    assert.ok(sharedBefore > 0 && sharedBefore < 1, 'pilot arrives while the shared strafe is still fading in');
    assert.equal(changed._strafeReady, false, 'pilot guard is rechecked on arrival');
    assert.equal(changed.actions.strafe_right.getClip(), shared.getClip(), 'changed weapon keeps shared strafe');
    grenade.update(1 / 60, 1, true, 3.5, false, 3.5);
    assert.ok(grenade.actions.strafe_right.isRunning(), 'pilot plays on existing controller');
    assert.ok(grenade.actions.strafe_right._weightInterpolant, 'pilot fades in');
    assert.equal(shared.weight, sharedBase, 'fading out keeps the base weight that reset() replays (shoot, jump)');
    assert.ok(shared.getEffectiveWeight() <= sharedBefore + 1e-6, `shared strafe fades out from its current weight (${sharedBefore.toFixed(3)} -> ${shared.getEffectiveWeight().toFixed(3)})`);
  } else {
    await waitFor(() => grenade._strafeFailed, 'failure is reported');
    assert.equal(grenade._strafeReady, false, 'failed pilot is not ready');
    for (let i = 0; i < 70; i++) grenade.update(1 / 60, 1, true, 3.5, false, 3.5);
    assert.equal(rightRequests, 1, 'failure does not trigger a request every frame');
    assert.equal(grenade.actions.strafe_right, shared, 'shared strafe survives failure');
    const retry = make(); retry._requestExtras();
    await waitFor(() => retry._strafeReady, 'next controller retries pilot');
    assert.equal(rightRequests, 2, 'one bounded retry on a new controller');
  }
  console.log(`ART-002 loading ${scenario}: PASS`);
}
