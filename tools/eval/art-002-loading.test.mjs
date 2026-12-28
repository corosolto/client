#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

if (!process.argv[2]) {
  for (const scenario of ['delay', '404', 'trocado', 'vazio']) {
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
      const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
      // vazio: a primeira resposta do lado direito traz o clipe com duração zero
      if (scenario === 'vazio' && rightRequests === 1 && String(url).includes('/esquerdomacho/strafe_right.glb')) for (const a of gltf.animations) a.duration = 0;
      done(gltf);
    }).catch((error) => { if (fail) fail(error); else throw error; });
  };
  const G = await import('../../public/js/glbchars.js');
  await G.preloadCharacterAssets(['esquerdomacho'], { weapons: ['ak'] });
  const make = () => G.buildCharacterModel(CHARACTERS.find((x) => x.id === 'esquerdomacho'), { weaponId: 'ak' }).ctrl;
  const grenade = make(), reload = make(), changed = make();
  // um controle por direção de chegada (W+D e as outras sete) e um para diagonal, um quadro reto, diagonal
  const direcoes = Array.from({ length: 8 }, (_, k) => ({ k, ang: k * Math.PI / 4, ctrl: make() }));
  const flick = make();
  // gêmeos: cada A espera o piloto; o B correspondente nasce com ele e repete as mesmas entradas
  const gemeos = [make(), make()];
  for (const d of direcoes) d.ctrl._requestExtras();
  flick._requestExtras();
  for (const g of gemeos) g._requestExtras();
  grenade.grenade(2); reload.reload(2); changed._requestExtras(); changed.weaponId = 'pistol';
  const waitFor = async (predicate, message) => {
    for (let i = 0; i < 400 && !predicate(); i++) await new Promise((r) => setTimeout(r, 5));
    assert.ok(predicate(), message);
  };
  await waitFor(() => rightRequests === 1, 'pilot request started');
  releaseExtras();
  await waitFor(() => grenade._extrasReady && reload._extrasReady, 'shared extras must bind while pilot response is held');
  assert.equal(grenade._upperName, 'grenade_throw', 'pending grenade resumes');
  // na postura nova a recarga é uma camada do porte, não o clipe de cima
  assert.ok(reload.porte?.recarregando || reload._upperName === 'reload_rifle', 'pending reload resumes');
  const shared = grenade.actions.strafe_right;
  assert.ok(shared, 'shared strafe available');
  grenade.update(1 / 60, 1, true, 3.5, false, 3.5);
  assert.ok(shared.isRunning(), 'shared strafe plays while pilot is delayed');
  const fresh = make(); fresh.grenade(2);
  assert.equal(fresh._upperName, 'grenade_throw', 'new controller plays grenade after extras load');
  const VEL = 3.5;
  const passo = (ctrl, ang) => ctrl.update(1 / 60, 1, true, VEL, Math.cos(ang) < -1e-9, VEL * Math.sin(ang));
  // peso total de locomoção, contando também as ações compartilhadas que já saíram de `actions`
  const vistas = new Set();
  const pesoTotal = (ctrl) => {
    for (const [nome, a] of Object.entries(ctrl.actions)) if (/^(run|walk|strafe)/.test(nome)) vistas.add(a);
    let soma = 0; for (const a of vistas) if (a.getMixer() === ctrl.mixer && a.isScheduled() && a.enabled) soma += a.getEffectiveWeight();
    return soma;
  };
  for (const d of direcoes) for (let i = 0; i < 20; i++) passo(d.ctrl, d.ang);
  for (let i = 0; i < 20; i++) passo(flick, Math.PI / 4);
  for (const g of gemeos) for (let i = 0; i < 30; i++) passo(g, Math.PI / 4);
  releaseRight();
  if (scenario === 'delay') {
    // W+D (e as outras direções) na chegada, depois só W com resíduo lateral de ponto flutuante: a troca não pode ficar presa
    await waitFor(() => direcoes.every(d => d.ctrl._strafePiloto || d.ctrl._strafeReady), 'pilot arrives on every direction');
    for (const d of direcoes) {
      const residuo = (d.k % 2 ? 1 : -1) * 1e-9;
      let quadros = 0;
      while (!d.ctrl._strafeReady && quadros < 120) { d.ctrl.update(1 / 60, 1, true, VEL, false, residuo); quadros++; }
      assert.ok(d.ctrl._strafeReady, `direction ${d.k}: pilot binds within 2 s of straight running with lateral residue`);
      for (let i = 0; i < 30; i++) d.ctrl.update(1 / 60, 1, true, VEL, false, residuo);
      const p = pesoTotal(d.ctrl);
      assert.ok(Math.abs(p - 1) < 0.02, `direction ${d.k}: locomotion weight ${p.toFixed(3)} settles at 1 after the swap`);
      console.log(`direction ${d.k}: swap after ${quadros} frame(s)`);
    }
    // a mistura não depende do clipe: o controle que troca no caminho tem, quadro a quadro, os mesmos pesos do que nasceu com o piloto
    const nomesLoco = ['run', 'strafe_left', 'strafe_right', 'run_back', 'walk', 'walk_back'];
    const pesos = (c) => nomesLoco.map(n => { const a = c.actions[n]; return a && a.isScheduled() && a.enabled ? a.getEffectiveWeight() : 0; });
    const semStrafeNoAr = (c) => ['strafe_left', 'strafe_right'].every(n => { const a = c.actions[n]; return !(a?.isScheduled() && a.enabled && a.getEffectiveWeight() > 0.02); });
    const comparaGemeos = async (A, rotulo, entrada) => {
      await waitFor(() => A._strafePiloto, `${rotulo}: pilot pending`);
      const B = make(); B._requestExtras();
      await waitFor(() => B._strafeReady, `${rotulo}: twin starts with the pilot`);
      for (let i = 0; i < 30; i++) passo(B, Math.PI / 4);
      let troca = -1;
      for (let i = 0, fim = -1; i < 120 && (fim < 0 || i <= fim); i++) {
        const lateral = entrada(i, A);
        const antes = A._strafeReady;
        for (const c of [A, B]) c.update(1 / 60, 1, true, Math.hypot(lateral[0], lateral[1]), lateral[0] < 0, lateral[1]);
        if (!antes && A._strafeReady) { troca = i; fim = i + 10; }
        const wa = pesos(A), wb = pesos(B);
        wa.forEach((w, k) => assert.ok(Math.abs(w - wb[k]) < 1e-6, `${rotulo}: ${nomesLoco[k]} weight ${w.toFixed(4)} vs twin ${wb[k].toFixed(4)} at frame ${i}`));
      }
      assert.ok(troca >= 0, `${rotulo}: pilot binds`);
      console.log(`${rotulo}: swap at frame ${troca}, weights equal to the twin on every frame`);
    };
    const F = VEL * Math.cos(Math.PI / 4), L = VEL * Math.sin(Math.PI / 4);
    // W+D, D solto com a lateral caindo aos poucos, D de volta no quadro em que a troca acontece
    let volta = -1;
    await comparaGemeos(gemeos[0], 'release and re-press', (i, A) => {
      if (volta < 0 && i > 0 && semStrafeNoAr(A)) volta = i;
      return [F, volta < 0 ? L * Math.pow(0.82, i + 1) : L];
    });
    // diagonal esquerda a 27 graus, reto até a troca, diagonal de novo no quadro dela
    const D27 = [VEL * Math.cos(27 * Math.PI / 180), -VEL * Math.sin(27 * Math.PI / 180)];
    let volta27 = -1;
    await comparaGemeos(gemeos[1], 'diagonal, straight, diagonal', (i, A) => {
      if (i < 20) return D27;
      if (volta27 < 0 && semStrafeNoAr(A)) volta27 = i;
      return volta27 < 0 ? [VEL, 0] : D27;
    });
    // diagonal, um quadro reto, diagonal de novo: a ação do piloto assume o lugar e o peso total segue em 1
    await waitFor(() => flick._strafePiloto, 'pilot arrives on the flick controller');
    const sequencia = [...Array(10).fill(Math.PI / 4), 0, ...Array(40).fill(Math.PI / 4)];
    let piorPeso = 1;
    sequencia.forEach((ang, i) => {
      passo(flick, ang);
      const p = pesoTotal(flick);
      piorPeso = Math.min(piorPeso, p);
      assert.ok(Math.abs(p - 1) < 0.02, `flick: locomotion weight ${p.toFixed(3)} at frame ${i}`);
    });
    console.log(`flick: lowest locomotion weight ${piorPeso.toFixed(3)}`);
    assert.ok(flick._strafeReady, 'flick: pilot bound after the straight frame');
    assert.equal(flick._locoB, flick.actions.strafe_right, 'flick: pilot strafe took the pair slot');
    assert.ok(flick.actions.strafe_right.isRunning(), 'flick: pilot strafe plays in the pair');
    // o piloto chega com o strafe compartilhado no ar: a troca espera o strafe sair, sem salto de pose
    await waitFor(() => grenade._strafePiloto, 'pilot arrives');
    const sharedBefore = shared.getEffectiveWeight();
    assert.ok(sharedBefore > 0 && sharedBefore < 1, 'pilot arrives while the shared strafe is still fading in');
    assert.equal(grenade._strafeReady, false, 'pilot waits while a strafe is playing');
    assert.equal(changed._strafeReady, false, 'pilot guard is rechecked on arrival');
    assert.equal(changed.actions.strafe_right.getClip(), shared.getClip(), 'changed weapon keeps shared strafe');
    let peso = sharedBefore;
    for (let i = 0; i < 30; i++) {
      grenade.update(1 / 60, 1, true, 3.5, false, 3.5);
      assert.equal(grenade.actions.strafe_right, shared, `shared strafe stays bound while strafing (frame ${i})`);
      assert.ok(shared.getEffectiveWeight() >= peso - 1e-6, `shared strafe keeps fading in, no swap (frame ${i})`);
      peso = shared.getEffectiveWeight();
    }
    assert.equal(grenade._strafeReady, false, 'still waiting after half a second of strafe');
    // correndo reto o strafe sai no fade; a troca acontece quando o peso dele chega a zero
    let quadros = 0;
    let pesoNaTroca = shared.getEffectiveWeight();
    while (!grenade._strafeReady && quadros < 120) { pesoNaTroca = shared.getEffectiveWeight(); grenade.update(1 / 60, 1, true, 3.5, false, 0); quadros++; }
    assert.ok(grenade._strafeReady, 'pilot binds once the strafe has almost no weight');
    assert.ok(pesoNaTroca <= 0.02, `swap only with the shared strafe at or below 0.02 weight (was ${pesoNaTroca})`);
    assert.notEqual(grenade.actions.strafe_right, shared, 'pilot replaces shared action');
    assert.equal(shared.isRunning(), false, 'shared strafe stops after the swap');
    grenade.update(1 / 60, 1, true, 3.5, false, 3.5);
    assert.ok(grenade.actions.strafe_right.isRunning(), 'pilot plays on existing controller');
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
