#!/usr/bin/env node
// #1530 R4: alvo local do rifle aposentado não pode sobreviver à chegada da AK.
// Requer o pack real autenticado em STUDIO_PACK_ROOT; sem ele sai 78, sem prova visual.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const packRoot = process.env.STUDIO_PACK_ROOT;
if (!packRoot) { console.error('PALMA REAL NÃO MEDIDA: STUDIO_PACK_ROOT ausente'); process.exit(78); }
const mutations = {
  'suporte-caixa': ['      if (ctrl.palmFit && ctrl.ikL) {', '      if (false) {', 'palma-cache'],
  'cache-caixa': ['        fit.previewSupport = palmSupportOnGun(next, fit.previewSupportProbe);', '', 'palma-cache'],
  'alvo-caixa': ['        if (fit.active) ctrl.ikL.fore.copy(fit.previewSupport || fit.supportFore);', '', 'palma-ativa'],
  'idle-sem-alvo': ['        if (fit.previewSupport) this.ikL.fore.copy(fit.previewSupport);', '', 'palma-idle'],
};
const mutant = process.argv.find(a => a.startsWith('--mutante='))?.split('=')[1];
assert.ok(!mutant || mutations[mutant], `mutante desconhecido: ${mutant}`);
if (process.argv.includes('--self-test')) {
  for (const kind of ['', ...Object.keys(mutations)]) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...(kind ? [`--mutante=${kind}`] : [])], { cwd: root, encoding: 'utf8' });
    assert.ok(kind ? r.status === 1 && r.stderr.includes(`[${mutations[kind][2]}]`) : r.status === 0,
      `${kind || 'nominal'}: exit ${r.status}\n${r.stdout}\n${r.stderr}`);
    console.log(kind ? `MUTANTE ${kind} REPROVADO` : r.stdout.trim());
  }
  process.exit(0);
}
if (mutant) registerHooks({ load(url, ctx, next) {
  const out = next(url, ctx);
  if (!url.split('?')[0].endsWith('/public/js/glbchars.js')) return out;
  const [from, to] = mutations[mutant];
  const source = typeof out.source === 'string' ? out.source : Buffer.from(out.source).toString();
  if (source.split(from).length !== 2) { console.error('MUTANTE NÃO APLICADO'); process.exit(3); }
  return { ...out, source: source.replace(from, () => to) };
} });

const nativeFetch = globalThis.fetch;
const localFetch = async url => {
  if (String(url).startsWith('blob:')) return nativeFetch(url);
  const pathname = new URL(String(url), 'http://fixture/').pathname;
  const f = pathname.startsWith('/packs/') ? path.join(packRoot, pathname.slice(7)) : path.join(root, 'public', pathname);
  return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response('', { status: 404 });
};
Object.defineProperty(globalThis, 'fetch', { configurable: true, get: () => localFetch, set() {} });
const { THREE, CHARACTERS } = await import('./harness.mjs');
const { GLTFLoader } = await import('../../public/vendor/addons/loaders/GLTFLoader.js');
GLTFLoader.prototype.load = function (url, done, _progress, fail) {
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'EXT_texture_webp', async loadTexture() { return new THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1); } }));
  localFetch(url).then(async r => {
    assert.ok(r.ok, `asset ausente: ${url}`);
    done(await loader.parseAsync(await r.arrayBuffer(), ''));
  }).catch(e => fail?.(e));
};
const G = await import('../../public/js/glbchars.js');
const W = await import('../../public/js/weapons.js');
const { CHARACTER_PALM_FITS } = await import('../../public/js/data/character-palm-fits.js');
await G.preloadCharacterAssets(['chupa-cabra', 'esquerdomacho'], { weapons: [] });
const origin = G.studioCharacterProvenance('chupa-cabra');
const fitSpec = CHARACTER_PALM_FITS['chupa-cabra'];
assert.equal(origin.modelSha256, fitSpec.modelSha256, 'modelo real deve casar com a calibração registrada');
console.log(`MODELO REAL ${origin.modelSha256}; manifesto ${origin.manifestSha256}; AK ${createHash('sha256').update(fs.readFileSync(path.join(root, 'public/models/weapons/ak.glb'))).digest('hex')}`);
const def = id => CHARACTERS.find(c => c.id === id);
const gun = actor => actor.ctrl.ikL.gun;
const check = (tag, ok, msg) => assert.ok(ok, `[${tag}] ${msg}`);
const close = (a, b) => a.distanceTo(b) < 1e-9;
function freshSurface(g, probe) {
  g.updateWorldMatrix(true, true);
  const origin = g.localToWorld(new THREE.Vector3().fromArray(probe).divideScalar(g.scale.x || 1));
  const direction = new THREE.Vector3(0, 1, 0).transformDirection(g.matrixWorld);
  const hit = new THREE.Raycaster(origin, direction).intersectObject(g, true)[0];
  assert.ok(hit, 'a sonda registrada deve atingir a superfície real');
  return g.worldToLocal(hit.point.clone());
}
function pose(ctrl) {
  const bones = [];
  ctrl.model.traverse(o => { if (o.isBone) bones.push([o, [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()], o.matrixWorld.elements.slice()]); });
  return { mixer: ctrl.mixer, time: ctrl.mixer.time, current: ctrl.cur, name: ctrl.curName,
    actions: Object.values(ctrl.actions).map(a => [a, a.time, a.weight, a.enabled]), bones };
}
function samePose(ctrl, before) {
  const after = pose(ctrl);
  assert.equal(after.mixer, before.mixer); assert.equal(after.current, before.current);
  assert.equal(after.time, before.time); assert.equal(after.name, before.name);
  assert.deepEqual(after.actions, before.actions); assert.deepEqual(after.bones, before.bones);
}

for (const active of process.argv.includes('--ativo') ? [true] : [false, true]) {
  W.unloadWeaponModel('ak');
  const actor = G.buildCharacterModel(def('chupa-cabra'), { weaponId: 'ak' });
  const c = actor.ctrl, fit = c.palmFit, previous = gun(actor);
  assert.ok(fit && previous.name === 'arma-caixa', 'fixture precisa da construção real com rifle procedural e palmFit');
  for (let i = 0; i < 30; i++) c.update(1 / 60, active ? 0 : 2, false);
  assert.equal(fit.active, active, 'fixture deve medir fit ativo e inativo');
  const oldSupport = fit.previewSupport.clone(), oldFore = c.ikL.fore.clone();
  const saved = pose(c), supportFore = fit.supportFore.clone();
  await W.preloadWeapons(['ak']);
  assert.ok(actor.upgradeWeapon(), 'a AK real deve substituir a caixa');
  assert.equal(actor.ctrl, c); assert.equal(c.palmFit, fit); samePose(c, saved);
  const next = gun(actor), expected = freshSurface(next, fit.previewSupportProbe);
  assert.notEqual(next, previous); assert.ok(!previous.parent);
  assert.ok(!close(oldSupport, expected), 'controle deve distinguir os espaços da caixa e da AK');
  console.log(`fit=${active}: caixa=${oldSupport.toArray()} AK=${expected.toArray()} deltaLocal=${oldSupport.distanceTo(expected)}`);
  check('palma-cache', close(fit.previewSupport, expected), `fit=${active}: suporte cacheado não segue raycast fresco na AK`);
  check('palma-ativa', close(c.ikL.fore, active ? expected : oldFore), `fit=${active}: alvo ativo incorreto`);
  assert.ok(close(fit.supportFore, supportFore), 'regime fora do fit deve preservar o grip padrão');
  if (active) {
    c.update(1 / 60, 2, false);
    assert.equal(fit.active, false); assert.ok(close(c.ikL.fore, supportFore));
  }
  for (let i = 0; i < 30; i++) c.update(1 / 60, 0, false);
  assert.equal(fit.active, true);
  check('palma-idle', close(c.ikL.fore, freshSurface(next, fit.previewSupportProbe)), 'retorno a idle recopiou alvo stale');
  assert.equal(actor.upgradeWeapon(), false, 'não deve refazer a AK pronta');
}
for (const [id, weapon] of [['esquerdomacho', 'ak'], ['chupa-cabra', 'm4']]) {
  W.unloadWeaponModel(weapon);
  const actor = G.buildCharacterModel(def(id), { weaponId: weapon });
  assert.ok(!actor.ctrl.palmFit, 'controle sem calibração registrada');
  const fore = actor.ctrl.ikL.fore.clone(), before = pose(actor.ctrl);
  await W.preloadWeapons([weapon]); assert.ok(actor.upgradeWeapon());
  assert.ok(close(actor.ctrl.ikL.fore, fore)); samePose(actor.ctrl, before);
}
console.log('PALMA-TARDIA-3P VERDE: pack real, fit ativo/inativo, retorno a idle, pose e regimes sem fit; sem avaliação visual');
process.exit(0);
