/* SAQUE DE 1 MÃO: o braço gira no máximo 0,3 rad (17,2°) sobre a pose sem saque, em todo quadro.
   Teto 18,2° (17,2 + 1), fixado antes da 1ª medida. Compara com um gêmeo que não saca.
   Casos: corpo novo (troca de arma no jogo), corpo refeito em andamento e remoto (updateRemoteBot).
   Mutante: --mutante=guarda-girado devolve a pose já girada e tem que reprovar. */
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
const MUT = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10);
if (MUT && MUT !== 'guarda-girado') throw new Error(`mutante desconhecido: ${MUT}`);
if (MUT) {
  const alvo = new URL('../../public/js/glbchars.js', import.meta.url).href;
  const antes = 'entry[1].copy(bone === this._drawBone ? this._drawBase : bone.quaternion);';
  registerHooks({ load(url, contexto, seguinte) {
    if (url !== alvo) return seguinte(url, contexto);
    const src = fs.readFileSync(new URL(url), 'utf8');
    if (src.split(antes).length !== 2) throw new Error('mutante não aplicou');
    return { format: 'module', source: src.replace(antes, 'entry[1].copy(bone.quaternion);'), shortCircuit: true };
  } });
}
const localFetch = async (url) => {
  const file = path.resolve('public', String(url).split('?')[0].replace(/^\//, ''));
  return fs.existsSync(file) ? new Response(fs.readFileSync(file)) : new Response('', { status: 404 });
};
Object.defineProperty(globalThis, 'fetch', { configurable: true, get: () => localFetch, set() {} });
const { THREE, CHARACTERS } = await import('./harness.mjs');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: localFetch });
GLTFLoader.prototype.load = function (url, done, progress, fail) {
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'EXT_texture_webp', async loadTexture() {
    const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t;
  } }));
  Promise.resolve().then(async () => {
    const b = fs.readFileSync(path.resolve('public', url.split('?')[0].replace(/^\//, '')));
    done(await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''));
  }).catch((e) => fail?.(e));
};
const G = await import('../../public/js/glbchars.js');
const { makeNetcode } = await import('../../public/js/netgame.js');
const TETO = 18.2, GRAU = 180 / Math.PI;
const ARMAS = (process.argv.find((a) => a.startsWith('--armas='))?.slice(8) || 'pistol').split(',');
const alvos = MUT ? CHARACTERS.filter((c) => ['ancap', 'canarinho', 'sindicato'].includes(c.id))
  : CHARACTERS.filter((c) => G.GLB_CHARS.has(c.id));
await G.preloadCharacterAssets(alvos.map((c) => c.id), { weapons: ARMAS }).catch(() => {});
const braco = (m) => { let b; m.group.traverse((o) => { if (!b && o.isBone && o.name === 'RightArm') b = o; }); return b; };
const remoto = (def, m, arma) => {
  const nc = makeNetcode({ state: 'live', camera: { position: new THREE.Vector3(0, 1, 5) } }, { startPing() {} });
  const ent = { def, team: 'E', mesh: m, weapon: arma, pos: new THREE.Vector3(), yaw: 0, alive: true, _remote: 7, _netBot: true,
    _netBuf: [], vel: new THREE.Vector3() };
  return { passo: (dt) => nc.updateRemoteBot(ent, dt), fim: () => nc.dispose?.() };
};
const falhas = [], piores = [];
for (const def of alvos) {
  if (!G.hasModel(def.id)) continue;
  for (const arma of ARMAS) for (const fps of [30, 60, 144]) for (const caso of ['corpo novo', 'em andamento', 'remoto']) {
    const par = [0, 1].map(() => G.buildCharacterModel(def, { weaponId: arma }));
    if (!braco(par[0])) continue;
    const net = caso === 'remoto' ? par.map((m) => remoto(def, m, arma)) : null;
    const passo = (i) => (net ? net[i].passo(1 / fps) : par[i].ctrl.update(1 / fps, 0, true, 0, false));
    for (let f = 0; f < (caso === 'corpo novo' ? 0 : fps); f++) { passo(0); passo(1); }
    par[0].ctrl.draw();
    let pior = 0;
    for (let f = 0; f < fps * 0.6; f++) {
      passo(0); passo(1);
      pior = Math.max(pior, braco(par[0]).quaternion.angleTo(braco(par[1]).quaternion) * GRAU);
    }
    net?.forEach((n) => n.fim());
    piores.push([pior, `${def.id}|${arma}|${caso}|${fps}`]);
    if (pior > TETO) falhas.push(`${def.id} ${arma} ${caso} ${fps} FPS: ${pior.toFixed(1)}°`);
  }
}
piores.sort((a, b) => b[0] - a[0]);
if (process.env.JSON_SAIDA) fs.writeFileSync(process.env.JSON_SAIDA, JSON.stringify(Object.fromEntries(piores.map(([v, k]) => [k, +v.toFixed(2)]))));
console.log(`SAQUE: ${piores.length} casos, ${falhas.length} acima de ${TETO}°; pior ${piores[0]?.[1]} ${piores[0]?.[0].toFixed(1)}°`);
for (const f of falhas.slice(0, 20)) console.log(`  ${f}`);
if (!piores.length) { console.error('nada medido'); process.exit(1); }
if (Math.max(...piores.map((p) => p[0])) < 5) { console.error('o saque não mexeu o braço: nada medido'); process.exit(1); }
if (MUT) { console.log(falhas.length ? 'mutante guarda-girado reprovado como devia' : 'MUTANTE PASSOU'); process.exit(falhas.length ? 0 : 1); }
process.exit(falhas.length ? 1 : 0);
