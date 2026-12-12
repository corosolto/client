#!/usr/bin/env node
// toque curto de contra-lado e arrancadas do repouso, com a física de velocidade do jogo:
// o peso das ações com trilha de perna não cai abaixo de 1 e a mão não salta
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
  const bytes = fs.readFileSync(assetPath(url));
  loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '').then(done, (e) => fail ? fail(e) : Promise.reject(e));
};
const G = await import('../../public/js/glbchars.js');
await G.preloadCharacterAssets(['esquerdomacho'], { weapons: ['ak'] });
const novo = async () => {
  const m = G.buildCharacterModel(CHARACTERS.find((x) => x.id === 'esquerdomacho'), { weaponId: 'ak' });
  m.ctrl._requestExtras();
  for (let i = 0; i < 400 && !m.ctrl._strafeReady; i++) await new Promise((r) => setTimeout(r, 5));
  assert.ok(m.ctrl._strafeReady, 'pilot strafe bound');
  for (let i = 0; i < 30; i++) m.ctrl.update(1 / 60, 0, false, 0);
  return m;
};
const temPerna = new WeakMap();
const comPerna = (a) => {
  const clip = a.getClip();
  if (!temPerna.has(clip)) temPerna.set(clip, clip.tracks.some((t) => /UpLeg/.test(t.name)));
  return temPerna.get(clip);
};
const pesoPernas = (ctrl) => {
  let soma = 0;
  for (const a of ctrl.mixer._actions) if (a.isScheduled() && a.enabled && comPerna(a)) soma += a.getEffectiveWeight();
  return soma;
};
const mao = (m) => {
  let osso = null; (m.ctrl.model || m.group).traverse((o) => { if (o.isBone && o.name === 'RightHand') osso = o; });
  return () => { (m.ctrl.model || m.group).updateMatrixWorld(true); return osso.getWorldQuaternion(new THREE.Quaternion()); };
};
const angulo = (q1, q2) => 2 * Math.acos(Math.min(1, Math.abs(q1.dot(q2)))) * 180 / Math.PI;
// física: a velocidade persegue a entrada com aceleração fixa (o jogo vai de -4,7 a -1,2 m/s em 2 quadros a 60 Hz)
const VMAX = 4.7, ACEL = 105;
const roda = (m, entradas, dt, acel = ACEL) => {
  const v = { f: 0, l: 0 }, lerMao = mao(m);
  let qAnt = lerMao(), pior = { peso: Infinity, mao: 0 };
  for (const [f, l] of entradas) {
    for (const eixo of ['f', 'l']) {
      const alvo = (eixo === 'f' ? f : l) * VMAX, passo = acel * dt;
      v[eixo] += Math.max(-passo, Math.min(passo, alvo - v[eixo]));
    }
    const sp = Math.hypot(v.f, v.l);
    m.ctrl.update(dt, sp > 0.6 ? 1 : 0, false, sp, v.f < -0.25, v.l);
    const q = lerMao();
    pior.peso = Math.min(pior.peso, pesoPernas(m.ctrl));
    pior.mao = Math.max(pior.mao, angulo(qAnt, q));
    qAnt = q;
  }
  return pior;
};
const repete = (n, e) => Array.from({ length: n }, () => e);
const casos = [];
for (const lado of [-1, 1]) {
  for (const n of [2, 3, 4, 6, 8, 10]) casos.push({ nome: `${lado < 0 ? 'A' : 'D'} tap ${n} frames 60 Hz`, dt: 1 / 60, entradas: [...repete(60, [0, lado]), ...repete(n, [0, -lado]), ...repete(60, [0, lado])] });
  casos.push({ nome: `${lado < 0 ? 'A' : 'D'} tap 2 frames 30 Hz`, dt: 1 / 30, entradas: [...repete(30, [0, lado]), ...repete(2, [0, -lado]), ...repete(30, [0, lado])] });
  casos.push({ nome: `${lado < 0 ? 'A' : 'D'} tremor 2x2`, dt: 1 / 60, entradas: [...repete(60, [0, lado]), ...repete(2, [0, -lado]), ...repete(2, [0, lado]), ...repete(2, [0, -lado]), ...repete(60, [0, lado])] });
}
// arrancada do repouso em várias acelerações: passa por walk antes do run
for (const acel of [8, 15, 30, ACEL]) {
  casos.push({ nome: `rest to W, ${acel} m/s2`, dt: 1 / 60, acel, entradas: [...repete(20, [0, 0]), ...repete(90, [1, 0])] });
  casos.push({ nome: `rest to W+D, ${acel} m/s2`, dt: 1 / 60, acel, entradas: [...repete(20, [0, 0]), ...repete(90, [Math.SQRT1_2, Math.SQRT1_2])] });
  casos.push({ nome: `rest to W+A, ${acel} m/s2`, dt: 1 / 60, acel, entradas: [...repete(20, [0, 0]), ...repete(90, [Math.SQRT1_2, -Math.SQRT1_2])] });
}
// referência: o maior giro da mão por quadro no strafe em regime
const ref = roda(await novo(), repete(120, [0, 1]), 1 / 60).mao;
const LIMITE_MAO = Math.max(30, 3 * ref);
let falhas = 0;
for (const caso of casos) {
  const r = roda(await novo(), caso.entradas, caso.dt, caso.acel);
  const ok = r.peso >= 0.98 && r.mao <= LIMITE_MAO;
  if (!ok) falhas++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${caso.nome}: lowest leg weight ${r.peso.toFixed(3)}, largest hand step ${r.mao.toFixed(1)} deg`);
}
console.log(`steady strafe hand step ${ref.toFixed(1)} deg, limit ${LIMITE_MAO.toFixed(1)} deg`);
assert.equal(falhas, 0, `${falhas} case(s) dropped the leg weight below 0.98 or jumped the hand`);
console.log('ART-002 taps and starts: PASS');
