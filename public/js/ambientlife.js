import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { assetUrl } from './data/asseturl.js';
import { makeContactShadow } from './contact-shadow.js';

const loader = new GLTFLoader();
const templates = new Map();
const ASSETS = Object.freeze({
  pipa: 'models/ambient/pipa.glb',
  rat: 'models/ambient/rat_animated.glb',
  pigeonGround: 'models/ambient/pigeon_ground.glb',
  dog: 'models/ambient/dog_caramelo.glb',
  jacare: 'models/ambient/jacare_corrego.glb',
  capivara: 'models/ambient/capivara_corrego.glb',
  cat: 'models/ambient/cat_telhado.glb',
  escadaoCat: 'models/props/escadao_cat_r4.glb',
  chicken: 'models/ambient/galinha_campo.glb',
  cow: 'models/ambient/vaca_campo.glb',
  /* vida 1 (plans/22): Mint estático + locomoção procedural — Quaternius não tem
     tatu/barata/papagaio em nenhum pack (varredura 19/08 no FONTE.md do acervo) */
  armadillo: 'models/ambient/tatu_campo.glb',
  cockroach: 'models/ambient/barata_urbana.glb',
  parrot: 'models/ambient/papagaio_poleiro.glb',
  /* map2/amazonia (PR #439, geração Mint 25/08 "CS BRASIL - Time Mítico"):
     9 espécies estáticas — a vida é procedural aqui embaixo. Só entram no
     preload de quem as usa (AMAZONIA_FAUNA_ASSETS), não no default. */
  boto: 'models/ambient/boto_amazonia.glb',
  onca: 'models/ambient/onca_pintada.glb',
  tucano: 'models/ambient/tucano.glb',
  preguica: 'models/ambient/preguica.glb',
  macaco: 'models/ambient/macaco_prego.glb',
  anta: 'models/ambient/anta.glb',
  arara: 'models/ambient/arara_vermelha.glb',
  piranha: 'models/ambient/piranha.glb',
  carcara: 'models/ambient/carcara.glb',
  /* map2/velho-oeste: fauna do Sertão só é carregada pelo mapa que a usa. */
  lagarto: 'models/ambient/lagarto_sertao.glb',
  calango: 'models/ambient/calango_quadrupede.glb',
  sertaoGoat: 'models/ambient/sertao_cabra.glb',
  sertaoHen: 'models/ambient/sertao_galinha.glb',
  sertaoChick: 'models/ambient/sertao_pintinho.glb',
});
/* FAVELA_AMBIENCE_ASSETS era `Object.keys(ASSETS)`; virou lista explícita quando
   ASSETS passou a abrigar também a fauna da amazonia: mapa sem bicho não baixa
   bicho (BUG-57) — keys(ASSETS) poria 3 MiB extras no preload de todo mapa. */
export const FAVELA_AMBIENCE_ASSETS = Object.freeze(['rat', 'pigeonGround', 'dog', 'jacare', 'capivara', 'cat', 'chicken', 'cow', 'armadillo', 'cockroach', 'parrot']);
export const AMAZONIA_FAUNA_ASSETS = Object.freeze(['boto', 'onca', 'tucano', 'preguica', 'macaco', 'anta', 'arara', 'piranha', 'carcara']);
const TYPE_ASSET = Object.freeze({ rat: 'rat', pigeon: 'pigeonGround', dog: 'dog', cat: 'cat', chicken: 'chicken', cow: 'cow', armadillo: 'armadillo', cockroach: 'cockroach', parrot: 'parrot', calango: 'calango', boto: 'boto', onca: 'onca', tucano: 'tucano', preguica: 'preguica', macaco: 'macaco', anta: 'anta', arara: 'arara', piranha: 'piranha', carcara: 'carcara' });
const FAUNA_NAME = Object.freeze({ rat: 'rato', pigeon: 'pomba', dog: 'cachorro', cat: 'gato', chicken: 'galinha', cow: 'vaca', armadillo: 'tatu', cockroach: 'barata', parrot: 'papagaio', calango: 'calango', boto: 'boto', onca: 'onça-pintada', tucano: 'tucano', preguica: 'preguiça', macaco: 'macaco-prego', anta: 'anta', arara: 'arara-vermelha', piranha: 'piranha', carcara: 'carcará' });
const QUADS = new Set(['dog', 'cat', 'chicken', 'cow', 'armadillo']);
const SHOT_REACTION_RADIUS = 13;
const DOG_IDLE_TIME = 3;
/* por tipo: duração do susto e velocidade de fuga/caminhada (vaca larga, gato rápido) */
const ALERT_TIME = Object.freeze({ rat: 2.1, dog: 2.6, cat: 2.4, chicken: 2.8, cow: 3.2, pigeon: 3.2, armadillo: 2.4, cockroach: 1.8, parrot: 1.3, calango: 1.1, boto: 1.5, onca: 2.6, tucano: 1.3, preguica: 4, macaco: 1.6, anta: 2.8, arara: 1.4, piranha: 1.2, carcara: 1.5 });
const QUAD_SPEED = Object.freeze({
  dog: { walk: 1, flee: 3.2 }, cat: { walk: 1.1, flee: 3.6 }, chicken: { walk: .55, flee: 2.6 }, cow: { walk: .75, flee: 2.4 },
  armadillo: { walk: .4, flee: 1.5 },   // tatu é bicho de passo curto; fuga é um trote rápido
  anta: { walk: .55, flee: 3 }, carcara: { walk: .35, flee: 2.2 },
});
/* map2/amazonia: len/yawFix das 9 espécies Mint (cabeça→−Z), derivados geometricamente
   e calibrados contra jacare=π/2/capivara=0 — verificação visual 3:2 pendente (PR #439). */
const AMAZONIA_FAUNA_META = Object.freeze({
  boto: { len: 2.0, yawFix: Math.PI / 2 },
  onca: { len: 1.5, yawFix: Math.PI / 2 },
  tucano: { len: .42, yawFix: Math.PI / 2 },
  preguica: { len: .65, yawFix: Math.PI / 2 },
  macaco: { len: .42, yawFix: Math.PI },
  anta: { len: 1.8, yawFix: Math.PI / 2 },
  arara: { len: .8, yawFix: Math.PI },
  piranha: { len: .32, yawFix: Math.PI / 2 },
  carcara: { len: .5, yawFix: Math.PI / 2 },
});

const loadGLB = (url) => new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));

export async function preloadAmbientLife(ids = FAVELA_AMBIENCE_ASSETS) {
  /* lista vazia vinha de main.js/mapview para os mapas sem `ambience` no registro:
     nenhum GLB baixava e a fauna inteira caía no fallback procedural (BUG-57) */
  if (!ids || !ids.length) ids = FAVELA_AMBIENCE_ASSETS;
  await Promise.all([...new Set(ids)].filter((id) => ASSETS[id] && !templates.has(id)).map(async (id) => {
    try {
      /* a tabela de revisão escrita à mão aqui (4 bichos com hash fixo, resto na
         VERSION) virou o mapa gerado de data/assetver.js — um hash por arquivo. */
      const gltf = await loadGLB(assetUrl(ASSETS[id]));
      let skinned = false;
      gltf.scene.traverse((object) => {
        if (!object.isMesh) return;
        skinned ||= object.isSkinnedMesh;
        object.material.metalness = 0;
        object.material.roughness = Math.max(.72, object.material.roughness ?? .72);
      });
      templates.set(id, { scene: gltf.scene, clips: gltf.animations, skinned, assetPath: ASSETS[id] });
    } catch (error) {
      console.warn('[ambientlife] GLB não carregou', id, error);
    }
  }));
}

export async function preloadMapAmbientLife(map, { mobileAuto = false } = {}) {
  if (mobileAuto && !map?.mobileAmbience) return;
  await preloadAmbientLife(map?.ambience || []);
}

function fallbackRat(index) {
  const group = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: index % 2 ? 0x5f5044 : 0x4b4a48, roughness: 1 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xa27672, roughness: .95 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.065, 9, 6), fur);
  body.scale.set(.5, .43, 1.12); body.position.y = .01; body.userData.faunaPart = 'body'; group.add(body);
  const head = new THREE.Mesh(new THREE.ConeGeometry(.038, .085, 8), fur);
  head.rotation.x = -Math.PI / 2; head.position.set(0, .01, .088); head.userData.faunaPart = 'head'; group.add(head);
  for (const x of [-.026, .026]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(.021, 7, 5), skin);
    ear.scale.set(1, .36, 1); ear.position.set(x, .052, .066); ear.userData.faunaPart = 'ear'; group.add(ear);
  }
  for (const [x, z] of [[-.035, -.04], [.035, -.04], [-.032, .045], [.032, .045]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.0065, .010, .036, 6), fur);
    leg.rotation.z = x < 0 ? .18 : -.18; leg.position.set(x, -.033, z); leg.userData.faunaPart = 'leg'; group.add(leg);
  }
  const points = [[0, -.01, -.06], [.035, -.018, -.11], [.06, -.01, -.16], [.025, 0, -.205]];
  for (let i = 0; i < 3; i++) {
    const curve = new THREE.CatmullRomCurve3(points.slice(i, i + 2).map((point) => new THREE.Vector3(...point)));
    const tail = new THREE.Mesh(new THREE.TubeGeometry(curve, 3, [.0065, .0045, .0025][i], 4), skin);
    tail.userData.faunaPart = 'curved-tail'; group.add(tail);
  }
  for (const child of group.children) child.position.y += .052;
  return group;
}

function fallbackPigeon() {
  const group = new THREE.Group();
  const feather = new THREE.MeshStandardMaterial({ color: 0x657078, roughness: .92 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.13, 9, 7), feather);
  body.scale.set(.72, 1.1, 1.35); body.position.y = .17; group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.075, 8, 6), feather);
  head.position.set(0, .32, .11); group.add(head);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(.11, .3, 5), feather);
    wing.rotation.z = side * 1.05; wing.position.set(side * .15, .19, 0); group.add(wing);
  }
  return group;
}

function fallbackDog() {
  const group = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0xc68642, roughness: .95 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xe4c59a, roughness: .95 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(.22, .26, .62), fur);
  body.position.y = .46; group.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .22), fur);
  head.position.set(0, .66, .4); group.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(.11, .1, .14), cream);
  snout.position.set(0, .62, .55); group.add(snout);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.05, .11, 4), fur);
    ear.position.set(side * .07, .8, .36); group.add(ear);
  }
  for (const [x, z] of [[-.08, .24], [.08, .24], [-.08, -.24], [.08, -.24]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.028, .024, .34, 6), fur);
    leg.position.set(x, .17, z); group.add(leg);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(.02, .012, .3, 5), fur);
  tail.rotation.x = -.8; tail.position.set(0, .62, -.38); group.add(tail);
  return group;
}

function fallbackArmadillo() {
  const group = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0x8a7d6b, roughness: .9 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc9a08e, roughness: .95 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 7), shell);
  body.scale.set(.75, .62, 1.15); body.position.y = .13; group.add(body);
  for (let i = 0; i < 4; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(.105, .014, 5, 10), shell);
    band.rotation.y = Math.PI / 2; band.scale.set(1, 1, 1.4); band.position.set(0, .13, -.06 + i * .045); group.add(band);
  }
  const head = new THREE.Mesh(new THREE.ConeGeometry(.05, .16, 7), skin);
  head.rotation.x = -Math.PI / 2; head.position.set(0, .11, .24); group.add(head);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(.008, .02, .2, 5), skin);
  tail.rotation.x = Math.PI / 2 - .25; tail.position.set(0, .08, -.25); group.add(tail);
  return group;
}

function fallbackCockroach() {
  const group = new THREE.Group();
  const chitin = new THREE.MeshStandardMaterial({ color: 0x5a2e18, roughness: .55 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.05, 9, 6), chitin);
  body.scale.set(.72, .3, 1.25); body.position.y = .02; group.add(body);
  for (const side of [-1, 1]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(.0018, .0018, .09, 3), chitin);
    ant.rotation.set(Math.PI / 2 - .3, 0, side * .35); ant.position.set(side * .015, .035, .07); group.add(ant);
  }
  return group;
}

function fallbackParrot() {
  const group = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: 0x3f9142, roughness: .85 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.085, 9, 7), green);
  body.scale.set(.8, 1.25, .8); body.position.y = .22; group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.052, 8, 6), green);
  head.position.set(0, .37, .02); head.userData.faunaPart = 'head'; group.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.022, .05, 6), new THREE.MeshStandardMaterial({ color: 0xd97b2f, roughness: .7 }));
  beak.rotation.x = Math.PI / 2; beak.position.set(0, .36, .07); group.add(beak);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.045, .22, .02), green);
  tail.rotation.x = .5; tail.position.set(0, .06, -.1); group.add(tail);
  return group;
}

const CALANGO_SKIN = [new THREE.MeshStandardMaterial({ color: 0x8a7c5e, roughness: .9 }),
  new THREE.MeshStandardMaterial({ color: 0x77705a, roughness: .9 })];
const CALANGO_STRIPE = new THREE.MeshStandardMaterial({ color: 0x4f4636, roughness: .9 });
function fallbackCalango(index) {
  const group = new THREE.Group(), skin = CALANGO_SKIN[index % 2];
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 7), skin);
  body.scale.set(.034, .023, .073); body.position.set(0, .036, .018); group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), skin);
  head.scale.set(.026, .022, .036); head.position.set(0, .051, .101); group.add(head);
  for (let leg = 0; leg < 4; leg++) {
    const side = leg % 2 ? -1 : 1, front = leg < 2, limb = new THREE.Group();
    limb.userData.calangoLeg = leg;
    const points = [new THREE.Vector3(side * .025, .038, front ? .061 : -.031),
      new THREE.Vector3(side * .051, .014, front ? .045 : -.052),
      new THREE.Vector3(side * .066, .004, front ? .078 : -.027)];
    for (let n = 0; n < 2; n++) {
      const delta = points[n + 1].clone().sub(points[n]);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(.0035, .0055, delta.length(), 6), skin);
      mesh.position.copy(points[n]).add(points[n + 1]).multiplyScalar(.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); limb.add(mesh);
    }
    const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), skin);
    foot.scale.set(.015, .003, .012); foot.position.copy(points[2]); limb.add(foot); group.add(limb);
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.017, .2, 7), skin);
  tail.rotation.x = -Math.PI / 2; tail.position.set(0, .02, -.135); tail.userData.calangoTail = true; group.add(tail);
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(.007, .003, .112), CALANGO_STRIPE);
    stripe.position.set(side * .022, .051, .023); group.add(stripe);
  }
  return group;
}

function cloneAsset(id) {  const template = templates.get(id);
  if (!template) return null;
  return {
    model: template.skinned ? skeletonClone(template.scene) : template.scene.clone(true),
    clips: template.clips,
    assetPath: template.assetPath,
  };
}

export function cloneAmbientLifeAsset(id) { return cloneAsset(id); }

function normalizeModel(id, model) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, id === 'calango');
  const size = box.getSize(new THREE.Vector3());
  /* alvo em metros de mundo: altura para bichos que andam de lado pro jogador,
     comprimento para rato (silhueta deitada). Vaca 1,75 / gato 0,48 / galinha 0,5. */
  const target = { rat: .36, pigeonGround: .29, dog: 1, cat: .48, escadaoCat: .48, chicken: .5, cow: 1.75, armadillo: .55, cockroach: .14, parrot: .34, calango: .38, ...Object.fromEntries(AMAZONIA_FAUNA_ASSETS.map((id) => [id, AMAZONIA_FAUNA_META[id].len])) }[id] || .5;
  // amazonia: bicho deitado (boto/onça/anta/piranha/preguiça) normaliza por comprimento
  const HORIZONTAIS = new Set(['rat', 'armadillo', 'cockroach', 'calango', 'boto', 'onca', 'anta', 'piranha', 'preguica']);
  const dimension = HORIZONTAIS.has(id) ? Math.max(size.x, size.z) : size.y;
  const scale = target / Math.max(.001, dimension);
  // dog: altura 1 m => cernelha ~0,6 (ombro 1,83 de 3,09 de altura no GLB bruto)
  const center = box.getCenter(new THREE.Vector3());
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  /* Mint entrega o tatu com o eixo longo no X — gira pra cara ficar no +Z, mesma
     correção do rato. A barata já vem no Z (bbox 0,91 × 1,0). */
  if (['rat', 'armadillo'].includes(id)) model.rotation.y = -Math.PI / 2;
}

function distanceToSegment(point, start, end) {
  const segment = end.clone().sub(start);
  const lengthSq = segment.lengthSq();
  if (lengthSq < 1e-6) return point.distanceTo(start);
  const t = THREE.MathUtils.clamp(point.clone().sub(start).dot(segment) / lengthSq, 0, 1);
  return point.distanceTo(start.clone().addScaledVector(segment, t));
}

class FavelaAmbience {
  constructor(root, { map, low = false, rats = [], pigeons = [], dogs = [], cats = [], chickens = [], cows = [], armadillos = [], cockroaches = [], parrots = [], calangos = [], botos = [], oncas = [], tucanos = [], preguicas = [], macacos = [], antas = [], araras = [], piranhas = [], carcaras = [] }) {
    this.map = map;
    this.low = low;
    this.time = 0;
    this.paused = false;
    this.ready = true;
    this.group = new THREE.Group();
    this.group.name = `AMBIENT_LIFE_${map}`;
    this.group.userData.ambientLife = true;
    root.add(this.group);
    const ratList = low ? rats.slice(0, 1) : rats;
    const pigeonList = low ? pigeons.slice(0, 1) : pigeons;
    const dogList = low ? dogs.slice(0, 1) : dogs;
    /* Fauna curada (assetId explícito) é conteúdo do mapa, não rebanho ambiente: o corte
       de custo low aparava o censo curado no aparelho real (QA mobile 3 mapas mediu
       campomorro 1+1 em vez de 2+2). Legado continua no máximo 1, ordem original. */
    const catList = apararFaunaLow(cats, low);
    const chickenList = apararFaunaLow(chickens, low);
    const cowList = low ? cows.slice(0, 1) : cows;
    const armadilloList = low ? armadillos.slice(0, 1) : armadillos;
    const cockroachList = low ? cockroaches.slice(0, 1) : cockroaches;
    const parrotList = low ? parrots.slice(0, 1) : parrots;
    const calangoList = low ? calangos.slice(0, 1) : calangos;
    const botoList = low ? botos.slice(0, 1) : botos;
    const oncaList = low ? oncas.slice(0, 1) : oncas;
    const tucanoList = low ? tucanos.slice(0, 1) : tucanos;
    const preguicaList = low ? preguicas.slice(0, 1) : preguicas;
    const macacoList = low ? macacos.slice(0, 1) : macacos;
    const antaList = low ? antas.slice(0, 1) : antas;
    const araraList = low ? araras.slice(0, 1) : araras;
    const piranhaList = low ? piranhas.slice(0, 1) : piranhas;
    const carcaraList = low ? carcaras.slice(0, 1) : carcaras;
    this.animals = [];
    ratList.forEach((config, index) => this._add('rat', config, index));
    pigeonList.forEach((config, index) => this._add('pigeon', config, index));
    dogList.forEach((config, index) => this._add('dog', config, index));
    catList.forEach((config, index) => this._add('cat', config, index));
    chickenList.forEach((config, index) => this._add('chicken', config, index));
    cowList.forEach((config, index) => this._add('cow', config, index));
    armadilloList.forEach((config, index) => this._add('armadillo', config, index));
    cockroachList.forEach((config, index) => this._add('cockroach', config, index));
    parrotList.forEach((config, index) => this._add('parrot', config, index));
    calangoList.forEach((config, index) => this._add('calango', config, index));
    botoList.forEach((config, index) => this._add('boto', config, index));
    oncaList.forEach((config, index) => this._add('onca', config, index));
    tucanoList.forEach((config, index) => this._add('tucano', config, index));
    preguicaList.forEach((config, index) => this._add('preguica', config, index));
    macacoList.forEach((config, index) => this._add('macaco', config, index));
    antaList.forEach((config, index) => this._add('anta', config, index));
    araraList.forEach((config, index) => this._add('arara', config, index));
    piranhaList.forEach((config, index) => this._add('piranha', config, index));
    carcaraList.forEach((config, index) => this._add('carcara', config, index));
    this.reset();
  }

  _add(type, config, index) {
    const turnRate = Number.isFinite(config.turnRate) && config.turnRate > 0 ? config.turnRate : 0;
    if (QUADS.has(type) && turnRate && Math.PI / turnRate >= (ALERT_TIME[type] || 3.2))
      throw new RangeError('ambient_turn_rate');
    const fleeArea = config.fleeArea ? { ...config.fleeArea } : null;
    if (fleeArea && (!QUADS.has(type) || !['minX', 'maxX', 'minZ', 'maxZ'].every(key => Number.isFinite(fleeArea[key]))
      || fleeArea.minX >= fleeArea.maxX || fleeArea.minZ >= fleeArea.maxZ
      || [config.pos, config.to || config.pos].some(p => !Number.isFinite(p[0]) || !Number.isFinite(p[2])
        || p[0] < fleeArea.minX || p[0] > fleeArea.maxX || p[2] < fleeArea.minZ || p[2] > fleeArea.maxZ)))
      throw new RangeError('ambient_flee_area');
    /* heightAt é exclusivo de quad: função + resultado finito nos pontos autorados,
       senão RangeError — dado autorado inválido falha fechado, não afunda no mapa. */
    const heightAt = config.heightAt == null ? null : config.heightAt;
    if (heightAt !== null && (!QUADS.has(type) || typeof heightAt !== 'function'
      || [config.pos, config.to || config.pos].some((p) => !Number.isFinite(heightAt(p[0], p[2])))))
      throw new RangeError('ambient_height_at');
    if (type === 'pigeon' && config.mode === 'flight') {
      /* v2.1 (BUG-57): pombo não voa mais — o GLB de voo era estático com asas abertas
         (dono: "deveria ficar so na ponta das lajes ou no chao"). Config não migrada cai
         no chão/laje mantendo o y do config: pomba pousada, não pendurada no céu. */
      if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'))
        console.warn('[ambientlife] mode "flight" depreciado na v2.1 — pombo anda; migre o config para ground (BUG-57)');
    }
    const assetId = config.assetId || TYPE_ASSET[type] || 'pigeonGround';
    const loaded = cloneAsset(assetId);
    const animalRoot = new THREE.Group();
    animalRoot.name = `${type}:${this.map}:${index}`;
    animalRoot.userData.fauna = FAUNA_NAME[type] || 'pomba';
    animalRoot.userData.assetId = assetId;
    animalRoot.userData.assetPath = loaded?.assetPath || null;
    animalRoot.userData.nonCollider = true;
    animalRoot.userData.motion = 'deterministic-run-idle';
    animalRoot.userData.bodyLength = type === 'rat' ? .142 : undefined;
    animalRoot.userData.bodyAspect = type === 'rat' ? 2.05 : undefined;
    animalRoot.userData.taperedTail = type === 'rat' || undefined;
    animalRoot.userData.poseId = `${type}-${index % 2}`;
    animalRoot.userData.albedoId = `${type}-${index % 2}`;
    let model;
    if (loaded) {
      model = loaded.model;
      normalizeModel(assetId, model);
      animalRoot.add(model);
    } else {
      model = type === 'rat' ? fallbackRat(index) : type === 'dog' ? fallbackDog()
        : type === 'armadillo' ? fallbackArmadillo() : type === 'cockroach' ? fallbackCockroach()
        : type === 'parrot' ? fallbackParrot() : type === 'calango' ? fallbackCalango(index) : fallbackPigeon();
      while (model.children.length) animalRoot.add(model.children[0]);
      model = animalRoot;
    }
    animalRoot.traverse((object) => {
      if (!object.isMesh) return;
      object.userData.nonSolidSurface = true;
      object.castShadow = !this.low;
      object.receiveShadow = true;
    });
    let contactShadow = null;
    if (config.contactShadow) {
      const height = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).y;
      contactShadow = makeContactShadow(height);
      contactShadow.name = 'FAUNA_CONTACT_SHADOW';
      contactShadow.userData.nonSolidSurface = true;
      animalRoot.add(contactShadow);
    }
    this.group.add(animalRoot);
    const clips = loaded?.clips || [];
    let mixer = null;
    let actions = null;
    if (QUADS.has(type) && clips.length) {
      // clipes Quaternius vêm como 'AnimalArmature|Idle'; casa por sufixo, cai no primeiro
      mixer = new THREE.AnimationMixer(model);
      actions = {};
      for (const [key, pattern] of [['idle', /(^|\|)Idle$/i], ['walk', /(^|\|)Walk$/i], ['run', /(^|\|)(Run|Gallop)$/i]]) {
        const clip = clips.find((item) => pattern.test(item.name))
          || (key === 'run' ? clips.find((item) => /(^|\|)Walk$/i.test(item.name)) : clips[0]);
        actions[key] = mixer.clipAction(clip);
      }
      actions.idle.play();
    } else if (!QUADS.has(type)) {
      const clip = clips.find((item) => item.name === (type === 'rat' ? 'Run' : 'Animation')) || clips[0];
      if (clip) {
        mixer = new THREE.AnimationMixer(model);
        const action = mixer.clipAction(clip);
        if (type === 'calango') actions = { run: action };
        else action.play();
      }
    }
    const origin = new THREE.Vector3(...config.pos);
    const to = new THREE.Vector3(...(config.to || config.pos));
    this.animals.push({
      id: `${type}-${index}`, type, mode: type === 'pigeon' ? 'ground' : (config.mode || 'ground'), root: animalRoot, model,
      origin, to, speed: config.speed, turnRate, phase: config.phase || 0, radius: config.radius || [2.4, 1.8],
      source: loaded ? 'gltf' : 'fallback', contactShadow, mixer, actions, action: 'idle', state: 'idle', alertUntil: 0,
      alertAt: 0, alertTurnDelay: 0, alertOrigin: origin.clone(),
      flee: new THREE.Vector3(1, 0, 0), fleeArea, fleeDistance: Infinity, heightAt,
      routine: origin.clone(), recoverAt: 0, recoverUntil: 0, recoverFrom: origin.clone(),
      calangoGait: 0,
    });
  }

  setPaused(value) { this.paused = !!value; }

  reset() {
    this.time = 0;
    for (const animal of this.animals) {
      animal.alertUntil = 0;
      animal.alertAt = 0;
      animal.alertTurnDelay = 0;
      animal.fleeDistance = Infinity;
      animal.recoverAt = 0;
      animal.recoverUntil = .8;
      animal.recoverFrom.copy(animal.origin);
      animal.root.position.copy(animal.origin);
      this._projectSupport(animal);
      animal.state = 'idle';
      animal.root.rotation.set(0, animal.phase, 0);
      if (animal.actions?.idle) {
        animal.mixer.stopAllAction();
        animal.actions.idle.reset().play();
        animal.action = 'idle';
      }
      animal.calangoGait = 0;
      animal.mixer?.setTime(0);
    }
  }

  onShot(start, end) {
    let reacted = 0;
    for (const animal of this.animals) {
      const position = animal.root.getWorldPosition(new THREE.Vector3());
      if (distanceToSegment(position, start, end) > SHOT_REACTION_RADIUS) continue;
      animal.alertAt = this.time;
      animal.alertUntil = this.time + (ALERT_TIME[animal.type] || 3.2);
      animal.recoverAt = 0;
      animal.recoverUntil = 0;
      animal.alertOrigin.copy(animal.root.position);
      animal.flee.copy(position).sub(start).setY(0);
      if (animal.flee.lengthSq() < .01) animal.flee.set(Math.sin(animal.phase + 1), 0, Math.cos(animal.phase + 1));
      animal.flee.normalize();
      animal.fleeDistance = Infinity;
      if (animal.fleeArea) this._boundQuadFlee(animal, this.group.worldToLocal(start.clone()));
      const target = Math.atan2(animal.flee.x, animal.flee.z), delta = target - animal.root.rotation.y;
      animal.alertTurnDelay = animal.turnRate ? Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) / animal.turnRate : 0;
      /* pombo foge a pé pela superfície onde nasceu (v2.1: sem takeoff/flight) */
      animal.state = 'flee';
      reacted++;
    }
    return reacted;
  }

  update(dt, playerPosition) {
    this.time += Math.max(0, Math.min(.05, dt));
    for (const animal of this.animals) {
      if (playerPosition && this.time >= animal.alertUntil && animal.root.position.distanceToSquared(playerPosition) < 4.84) {
        const from = new THREE.Vector3(playerPosition.x, animal.root.position.y, playerPosition.z);
        this.onShot(from, animal.root.position.clone());
      }
      if (animal.type === 'rat' || animal.type === 'cockroach') this._updateRat(animal, dt);
      else if (animal.type === 'pigeon') this._updatePigeon(animal, dt);
      else if (animal.type === 'parrot' || animal.type === 'arara' || animal.type === 'tucano') this._updateParrot(animal, dt);
      else if (animal.type === 'calango') this._updateCalango(animal, dt);
      else if (animal.type === 'boto') this._updateBoto(animal);
      else if (animal.type === 'piranha') this._updatePiranha(animal, dt);
      else if (animal.type === 'preguica') this._updatePreguica(animal);
      else if (animal.type === 'macaco') this._updateMacaco(animal);
      else if (animal.type === 'onca') this._updateOnca(animal);
      else this._updateQuad(animal, dt);
      this._projectSupport(animal);
      animal.mixer?.update(dt);
    }
  }

  _updateRat(animal) {
    if (this.time < animal.alertUntil) {
      const elapsed = this.time - animal.alertAt;
      animal.root.position.copy(animal.alertOrigin).addScaledVector(animal.flee, Math.min(2.7, elapsed * 2.05));
      animal.root.rotation.y = Math.atan2(animal.flee.x, animal.flee.z);
      animal.state = 'flee';
      return;
    }
    const cycle = (this.time + animal.phase) % 5;
    const moving = cycle < 3.2;
    const t = moving ? .5 - .5 * Math.cos(cycle / 3.2 * Math.PI * 2) : 0;
    animal.routine.lerpVectors(animal.origin, animal.to, t);
    const recovering = this._recoverToRoute(animal, animal.routine, 1.6);
    const direction = animal.to.clone().sub(animal.origin);
    if (cycle > 1.6) direction.negate();
    if (direction.lengthSq() > .001) animal.root.rotation.y = Math.atan2(direction.x, direction.z);
    animal.state = recovering ? 'recover' : moving ? 'run' : 'idle';
  }

  _dogAction(animal, name) {
    if (!animal.actions || animal.action === name) return;
    animal.actions[name].reset().crossFadeFrom(animal.actions[animal.action], .25, false).play();
    animal.action = name;
  }

  _turnQuad(animal, target, dt) {
    if (!animal.turnRate) { animal.root.rotation.y = target; return; }
    // A ida/volta trocava 180° num único frame. Percorrer o menor arco evita o salto e a volta longa em ±π.
    const current = animal.root.rotation.y;
    const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
    const step = animal.turnRate * Math.max(0, Math.min(.05, Number.isFinite(dt) ? dt : 0));
    animal.root.rotation.y = current + THREE.MathUtils.clamp(delta, -step, step);
  }

  _boundQuadFlee(animal, threat) {
    const area = animal.fleeArea, origin = animal.root.position;
    const speed = animal.speed || QUAD_SPEED[animal.type] || QUAD_SPEED.dog, limit = speed.flee * 1.4;
    const candidates = [origin.clone(), origin.clone().addScaledVector(animal.flee, limit)];
    for (const x of [area.minX, area.maxX]) for (const z of [area.minZ, area.maxZ]) candidates.push(new THREE.Vector3(x, origin.y, z));
    let best = new THREE.Vector3(), score = origin.distanceToSquared(threat);
    // A área autorada já inclui folga do corpo; seus segmentos convexos preservam a passagem livre.
    for (const candidate of candidates) {
      candidate.x = THREE.MathUtils.clamp(candidate.x, area.minX, area.maxX);
      candidate.z = THREE.MathUtils.clamp(candidate.z, area.minZ, area.maxZ);
      const offset = candidate.sub(origin).clampLength(0, limit);
      const distance = origin.clone().add(offset).distanceToSquared(threat);
      if (distance > score) { score = distance; best = offset; }
    }
    animal.fleeDistance = best.length();
    if (animal.fleeDistance > 1e-8) animal.flee.copy(best).normalize();
  }

  _recoverCuratedQuad(animal, target, routeDirection, speed, dt) {
    // O lerp de dois segundos arrastava o corpo de lado após um susto lateral.
    // Nas três instâncias curadas, o retorno segue o rumo real e a velocidade de caminhada.
    const offset = target.clone().sub(animal.root.position), distance = offset.length();
    const direction = distance > 1e-8 ? offset : routeDirection;
    if (direction && direction.lengthSq() > 1e-16) {
      const heading = Math.atan2(direction.x, direction.z);
      this._turnQuad(animal, heading, dt);
      const delta = heading - animal.root.rotation.y;
      if (Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) > 1e-9) return true;
    }
    if (distance > 1e-8) {
      const step = speed * Math.max(0, Math.min(.05, Number.isFinite(dt) ? dt : 0));
      animal.root.position.addScaledVector(offset, Math.min(distance, step) / distance);
      return true;
    }
    animal.alertUntil = 0;
    animal.recoverUntil = 0;
    return false;
  }

  _supportY(animal, x, z) {
    const y = animal.heightAt(x, z);
    if (!Number.isFinite(y)) throw new RangeError('ambient_height_at');
    return y;
  }

  _projectSupport(animal) {
    if (animal.heightAt) animal.root.position.y = this._supportY(animal, animal.root.position.x, animal.root.position.z);
  }

  _updateQuad(animal, dt) {
    const speed = animal.speed || QUAD_SPEED[animal.type] || QUAD_SPEED.dog;
    if (this.time < animal.alertUntil) {
      // A fauna curada pivota antes de fugir: girar devagar enquanto já corre causava deslizamento lateral.
      const elapsed = Math.max(0, this.time - animal.alertAt - animal.alertTurnDelay);
      const distance = Math.min(speed.flee * 1.4, animal.fleeDistance, elapsed * speed.flee);
      animal.root.position.copy(animal.alertOrigin).addScaledVector(animal.flee, distance);
      this._turnQuad(animal, Math.atan2(animal.flee.x, animal.flee.z), dt);
      animal.state = 'flee';
      this._dogAction(animal, animal.turnRate && elapsed <= 0 ? 'walk' : animal.fleeArea && distance >= animal.fleeDistance ? 'idle' : 'run');
      return;
    }
    const span = animal.origin.distanceTo(animal.to);
    const leg = span / speed.walk;
    const cycle = (this.time + animal.phase) % (2 * (DOG_IDLE_TIME + leg));
    let moving = false;
    let direction = null;
    if (cycle < DOG_IDLE_TIME) {
      animal.routine.copy(animal.origin);
      if (animal.turnRate) direction = animal.to.clone().sub(animal.origin);
    }
    else if (cycle < DOG_IDLE_TIME + leg) {
      animal.routine.lerpVectors(animal.origin, animal.to, (cycle - DOG_IDLE_TIME) / leg);
      moving = span > .05;
      direction = animal.to.clone().sub(animal.origin);
    } else if (cycle < 2 * DOG_IDLE_TIME + leg) {
      animal.routine.copy(animal.to);
      if (animal.turnRate) direction = animal.origin.clone().sub(animal.to);
    }
    else {
      animal.routine.lerpVectors(animal.to, animal.origin, (cycle - 2 * DOG_IDLE_TIME - leg) / leg);
      moving = span > .05;
      direction = animal.origin.clone().sub(animal.to);
    }
    /* rotina apoiada ANTES do recovery: lerp linear persegue para sempre o Y
       interpolado quando o terreno é não linear em XZ */
    if (animal.heightAt) animal.routine.y = this._supportY(animal, animal.routine.x, animal.routine.z);
    const recovering = animal.turnRate && animal.alertUntil > 0
      ? this._recoverCuratedQuad(animal, animal.routine, direction, speed.walk, dt)
      : this._recoverToRoute(animal, animal.routine, 2);
    if (animal.turnRate && recovering && animal.alertUntil > 0) {
      animal.state = 'recover';
      this._dogAction(animal, 'walk');
      return;
    }
    if (direction && direction.lengthSq() > .001) this._turnQuad(animal, Math.atan2(direction.x, direction.z), dt);
    animal.state = recovering ? 'recover' : moving ? 'walk' : 'idle';
    this._dogAction(animal, recovering || moving ? 'walk' : 'idle');
  }

  _updatePigeon(animal) {
    /* v2.1 (BUG-57): pombo não voa — anda no chão e pousa na ponta das lajes. O GLB de
       voo (estático, asas abertas) saiu do acervo; alerta foge a pé na própria superfície. */
    if (this.time < animal.alertUntil) {
      const elapsed = this.time - animal.alertAt;
      animal.root.position.copy(animal.alertOrigin).addScaledVector(animal.flee, Math.min(1.4, elapsed * 2.6));
      animal.root.position.y = animal.alertOrigin.y;
      animal.root.rotation.y = Math.atan2(animal.flee.x, animal.flee.z);
      animal.state = 'flee';
      return;
    }
    const angle = (this.time * .38 + animal.phase) * Math.PI * 2;
    animal.routine.set(animal.origin.x + Math.sin(angle) * .18, animal.origin.y, animal.origin.z + Math.cos(angle) * .12);
    const recovering = this._recoverToRoute(animal, animal.routine, 2.2);
    animal.root.rotation.y = angle + Math.PI / 2;
    animal.state = recovering ? 'recover' : 'walk';
  }

  _updateParrot(animal) {
    /* papagaio de POLEIRO (plans/22): não voa; vida = balanço procedural e
       tiro perto = tremida rápida sem sair do poleiro. */
    const t = this.time + animal.phase * 3;
    if (this.time < animal.alertUntil) {
      animal.root.rotation.z = Math.sin(t * 34) * .1;
      animal.root.position.y = animal.origin.y + Math.abs(Math.sin(t * 22)) * .03;
      animal.state = 'flee';
      return;
    }
    animal.root.rotation.z = Math.sin(t * .9) * .055;
    animal.root.rotation.x = Math.sin(t * .63 + 1) * .035;
    animal.root.position.y = animal.origin.y;
    /* virada de cabeça em degrau: 4 s por rumo, interpolação curta entre eles */
    const rumo = Math.floor(t / 4) % 3 - 1;
    const alvo = animal.phase + rumo * .9;
    const k = Math.min(1, (t % 4) / .6);
    animal.root.rotation.y = animal.root.rotation.y + (alvo - animal.root.rotation.y) * k * .3;
    animal.state = 'idle';
  }

  _recoverToRoute(animal, target, duration) {
    if (animal.alertUntil > 0 && this.time >= animal.alertUntil && animal.recoverUntil === 0) {
      animal.recoverAt = this.time;
      animal.recoverUntil = this.time + duration;
      animal.recoverFrom.copy(animal.root.position);
    }
    if (animal.recoverUntil > this.time) {
      const progress = THREE.MathUtils.smoothstep(this.time, animal.recoverAt, animal.recoverUntil);
      animal.root.position.lerpVectors(animal.recoverFrom, target, progress);
      return true;
    }
    animal.root.position.copy(target);
    if (animal.recoverUntil > 0) {
      animal.alertUntil = 0;
      animal.recoverUntil = 0;
    }
    return false;
  }

  /* ── VIDA PROCEDURAL DA AMAZONIA (PR #439): Mint entrega estático, o
     comportamento mora aqui. Yaw de locomoção = atan2(dir) + yawFix + π
     (yawFix aponta a cabeça pra −Z, o atan2 trabalha com +Z de frente). ── */

  _updateCalango(animal, dt = .016) {
    const previous = animal.root.position.clone(), speed = .8;
    animal.root.rotation.x = 0; animal.root.rotation.z = 0;
    if (this.time < animal.alertUntil) {
      const elapsed = Math.max(0, this.time - animal.alertAt);
      animal.root.position.copy(animal.alertOrigin).addScaledVector(animal.flee, Math.min(3.2, elapsed * 1.2));
      animal.state = 'flee';
    } else {
      const span = animal.origin.distanceTo(animal.to), leg = Math.max(.05, span / speed), cycle = leg + 2.6;
      const clock = Math.max(0, this.time + animal.phase), phase = clock % cycle;
      const forward = Math.floor(clock / cycle) % 2 === 0;
      const from = forward ? animal.origin : animal.to, to = forward ? animal.to : animal.origin;
      animal.routine.lerpVectors(from, to, Math.min(1, phase / leg));
      let recovering = animal.recoverUntil > 0 || animal.alertUntil > 0;
      if (recovering) {
        const delta = animal.routine.clone().sub(animal.root.position), distance = delta.length(), step = speed * Math.max(0, Math.min(.05, dt));
        animal.root.position.addScaledVector(delta, Math.min(1, step / Math.max(distance, .000001)));
        if (distance <= step + .000001) { animal.alertUntil = 0; animal.recoverUntil = 0; recovering = false; }
      } else animal.root.position.copy(animal.routine);
      animal.state = recovering ? 'recover' : phase < leg && span > .01 ? 'run' : 'idle';
    }
    const displacement = animal.root.position.clone().sub(previous), distance = displacement.length();
    const moving = distance > .000001, animating = moving && animal.state !== 'idle';
    if (moving) animal.root.rotation.y = Math.atan2(displacement.x, displacement.z);
    if (animal.actions?.run) {
      if (animating) { animal.actions.run.setEffectiveTimeScale(3.2).play(); }
      else animal.actions.run.stop();
    }
    animal.calangoGait = (animal.calangoGait || 0) + distance / .12 * Math.PI * 2;
    if (animal.source === 'fallback') animal.root.traverse(part => {
      const leg = part.userData.calangoLeg;
      if (leg !== undefined) {
        const angle = animal.calangoGait + (leg === 0 || leg === 3 ? 0 : Math.PI);
        part.position.set(0, animating ? Math.max(0, Math.sin(angle)) * .008 : 0, animating ? -Math.cos(angle) * .011 : 0);
      }
      if (part.userData.calangoTail) part.rotation.z = animating ? Math.sin(animal.calangoGait - .6) * .055 : 0;
    });
  }

  _noseYaw(animal, dirX, dirZ) {
    return Math.atan2(dirX, dirZ) + (AMAZONIA_FAUNA_META[animal.type]?.yawFix || 0) + Math.PI;
  }

  _updateBoto(animal) {
    /* boto NADA no igarapé: vai-e-vem lento no canal serpenteando em x; o
       dorso fura a lâmina no topo da oscilação e afunda de novo. */
    const t = this.time + animal.phase * 7;
    const tri = Math.abs(((t / 46) % 2) - 1);            // 0→1→0 em 92 s
    const zz = THREE.MathUtils.lerp(animal.origin.z, animal.to.z, tri);
    const dirZ = animal.to.z > animal.origin.z ? 1 : -1;
    const serp = Math.sin(t * .32 + animal.phase * 2);
    const xx = animal.origin.x + serp * 2.2;
    const yy = animal.origin.y + Math.sin(t * .11 + animal.phase) * .2;
    animal.root.position.set(xx, yy, zz);
    const dx = Math.cos(t * .32 + animal.phase * 2) * 2.2 * .32;
    const dz = (this.time < animal.alertUntil ? 1.6 : 1) * (tri < .5 ? dirZ : -dirZ);
    animal.root.rotation.y = this._noseYaw(animal, dx, dz * .4);
    animal.root.rotation.x = -Math.cos(t * .11 + animal.phase) * .12;
    animal.state = this.time < animal.alertUntil ? 'flee' : 'swim';
  }

  _updatePiranha(animal, dt) {
    /* CARDUME: cada piranha é um animal do mesmo cardume — centro comum
       (origin), círculo com raio/fase próprios e mesma rotação; tiro perto
       aperta o raio (meio metro) e solta devagar. */
    const t = this.time + animal.phase * 3;
    const alerta = this.time < animal.alertUntil;
    const raioAlvo = alerta ? animal.radius[0] * .35 : animal.radius[0];
    animal.rCur = animal.rCur === undefined ? animal.radius[0] : animal.rCur + (raioAlvo - animal.rCur) * Math.min(1, dt * 1.5);
    const ang = t * (alerta ? 1.5 : .5);
    const xx = animal.origin.x + Math.cos(ang) * animal.rCur;
    const zz = animal.origin.z + Math.sin(ang) * animal.rCur;
    animal.root.position.set(xx, animal.origin.y + Math.sin(t * 2.3 + animal.phase) * .04, zz);
    animal.root.rotation.y = this._noseYaw(animal, -Math.sin(ang), Math.cos(ang));
    animal.state = alerta ? 'flee' : 'school';
  }

  _updatePreguica(animal) {
    /* pendurada no beiral: flip de Z (modelo Mint vem em pé), pêndulo
       lentíssimo — preguiça não foge de tiro, é a piada do bicho. */
    const t = this.time + animal.phase * 11;
    animal.root.rotation.z = Math.PI + Math.sin(t * .25) * .04;
    animal.root.rotation.x = Math.sin(t * .11 + 1) * .02;
    animal.root.rotation.y = animal.phase + (AMAZONIA_FAUNA_META.preguica.yawFix || 0) + Math.PI + Math.sin(t * .05) * .2;
    animal.state = 'idle';
  }

  _updateMacaco(animal) {
    /* macaco-prego PULA entre dois pontos (config pos/to): idle olhando o
       alvo, salto parabólico; tiro perto antecipa o salto. */
    const t = this.time;
    const mid = animal.origin.clone().add(animal.to).multiplyScalar(.5);
    if (animal.jumpAt === undefined) {
      const querSaltar = (t + animal.phase * 5) % 3.5 < .08 && t > (animal.idleUntil || 0);
      if (this.time < animal.alertUntil || querSaltar) {
        animal.jumpAt = t;
        animal.jumpFrom = animal.root.position.clone();
        animal.jumpTo = (animal.hop ? animal.origin : animal.to).clone();
      } else {
        const alvo = (animal.hop ? animal.origin : animal.to).clone().sub(mid).setY(0);
        animal.root.rotation.y += (this._noseYaw(animal, alvo.x, alvo.z) - animal.root.rotation.y) * .08;
        animal.state = 'idle';
      }
    }
    if (animal.jumpAt !== undefined) {
      const u = Math.min(1, (t - animal.jumpAt) / .55);
      animal.root.position.lerpVectors(animal.jumpFrom, animal.jumpTo, u);
      animal.root.position.y += Math.sin(u * Math.PI) * 1.35;
      const dir = animal.jumpTo.clone().sub(animal.jumpFrom);
      animal.root.rotation.y = this._noseYaw(animal, dir.x, dir.z);
      animal.state = 'jump';
      if (u >= 1) { animal.hop = !animal.hop; animal.jumpAt = undefined; animal.idleUntil = t + 2.6; }
    }
  }

  _updateOnca(animal) {
    /* onça DEITADA no tronco: não anda — só respira (escala sutil no root,
       a base fica no lugar porque o pivô está nos pés). */
    const breathe = 1 + Math.sin(this.time * 1.9 + animal.phase) * .012;
    animal.root.scale.setScalar(breathe);
    animal.root.rotation.y = animal.phase + (AMAZONIA_FAUNA_META.onca.yawFix || 0) + Math.PI;
    animal.state = 'idle';
  }

  snapshot() {
    return this.animals.map((animal) => ({
      id: animal.id, type: animal.type, state: animal.state,
      x: +animal.root.position.x.toFixed(4), y: +animal.root.position.y.toFixed(4), z: +animal.root.position.z.toFixed(4),
      clipTime: +(animal.mixer?.time || 0).toFixed(4),
    }));
  }

  report() {
    let meshes = 0, triangles = 0;
    for (const animal of this.animals) animal.root.traverse((object) => {
      if (!object.isMesh || !object.geometry) return;
      meshes++;
      const geometry = object.geometry;
      triangles += (geometry.index?.count || geometry.attributes.position?.count || 0) / 3;
    });
    const rat = this.animals.filter((animal) => animal.type === 'rat').length;
    const pigeon = this.animals.filter((animal) => animal.type === 'pigeon').length;
    const dog = this.animals.filter((animal) => animal.type === 'dog').length;
    const cat = this.animals.filter((animal) => animal.type === 'cat').length;
    const chicken = this.animals.filter((animal) => animal.type === 'chicken').length;
    const cow = this.animals.filter((animal) => animal.type === 'cow').length;
    const armadillo = this.animals.filter((animal) => animal.type === 'armadillo').length;
    const cockroach = this.animals.filter((animal) => animal.type === 'cockroach').length;
    const parrot = this.animals.filter((animal) => animal.type === 'parrot').length;
    const calango = this.animals.filter((animal) => animal.type === 'calango').length;
    const porTipo = {};
    for (const animal of this.animals) porTipo[animal.type] = (porTipo[animal.type] || 0) + 1;
    const amazonia = Object.fromEntries(AMAZONIA_FAUNA_ASSETS.map((id) => [id, porTipo[id] || 0]));
    return {
      map: this.map, low: this.low, gltf: this.animals.length > 0 && this.animals.every((animal) => animal.source === 'gltf'),
      counts: { rat, pigeon, dog, cat, chicken, cow, armadillo, cockroach, parrot, calango, total: this.animals.length, ...amazonia }, meshes, triangles: Math.round(triangles),
    };
  }

  dispose() {
    for (const animal of this.animals) {
      animal.mixer?.stopAllAction();
      animal.contactShadow?.material.dispose();
    }
    this.group.removeFromParent();
  }
}

export function createFavelaAmbience(root, options = {}) {
  const low = options.low ?? Boolean(globalThis.__CS_TEXTURA_MAX__);
  return new FavelaAmbience(root, { ...options, low });
}

/* Corte de custo low: cada tipo ambiente fica no máximo 1 instância, mas configs
   curadas (assetId explícito) são conteúdo autoral do mapa e seguem inteiras.
   Ordem original preservada; sem low, devolve a lista intacta. */
export function apararFaunaLow(list, low) {
  if (!low) return list;
  const primeiraLegada = list.find((c) => !c.assetId);
  return list.filter((c) => c.assetId || c === primeiraLegada);
}

/* FAUNA ESTÁTICA POSICIONÁVEL (BUG-57, região append-only): GLB sem rig, escala por
   comprimento (plans/21-FAUNA-CORREGO.md); yawFix medido em tools/eval/asset-evidence/fauna/. */
const STATIC_FAUNA_META = {
  jacare: { len: 1.8, yawFix: Math.PI / 2 },
  capivara: { len: 1.0, yawFix: 0 },
};

export function registerFaunaTemplate(id, scene, meta = {}) {
  if (!scene) { templates.delete(id); return; }
  const base = STATIC_FAUNA_META[id] || {};
  templates.set(id, { scene, clips: [], skinned: false, meta: { ...base, ...meta } });
}

export function faunaAssetUrl(id) { return ASSETS[id] || null; }

export const CORREGO_FAUNA_ASSETS = Object.freeze([
  ...FAVELA_AMBIENCE_ASSETS, 'jacare', 'capivara',
]);

// Retorna o Group clonado na base `y` (com `submerge` m afundados) ou null sem
// template — o caller decide o fallback procedural.
export function placeFauna(id, { x = 0, y = 0, z = 0, ry = 0, targetLen, submerge = 0 } = {}) {
  const template = templates.get(id);
  if (!template) return null;
  const model = template.scene.clone(true);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const alvo = targetLen || template.meta?.len;
  const len = Math.max(size.x, size.z) || 1;
  const s = (alvo && alvo > 0) ? alvo / len : 1;
  model.scale.setScalar(s);
  const yawFix = template.meta?.yawFix || 0;
  const root = new THREE.Group();
  root.position.set(x, y - box.min.y * s - submerge, z);
  root.rotation.y = ry + yawFix;
  root.userData.faunaAsset = id;
  root.userData.source = 'gltf';
  root.add(model);
  root.traverse((object) => {
    if (!object.isMesh) return;
    object.userData.nonSolidSurface = true;
    object.castShadow = true;
    object.receiveShadow = true;
  });
  return root;
}

/* PIPA NO CÉU — região append-only. Voo procedural: a linha tem comprimento fixo, o abanar
   é soma de dois períodos que não fecham e a rabiola é rastro. docs/maps/LAJES-PIPA.md */

/* Só o lajes baixa: pipa em mapa fechado (UPA, Loja H) seria pipa dentro do prédio. */
export const PIPA_ASSETS = Object.freeze(['pipa']);
/* envergadura da vela em metros; nós do rastro; quadros entre um nó e o seguinte */
const PIPA_ENVERGADURA = 1.35, PIPA_RABIOLA_NOS = 14, PIPA_RABIOLA_ATRASO = 3;
const PIPA_HIST = PIPA_RABIOLA_NOS * PIPA_RABIOLA_ATRASO + 2;

function pipaFallback() {
  /* Sem GLB (harness node, sem rede) a pipa vira losango e o voo é o mesmo:
     fallback mudo devolveria céu vazio sem ninguém perceber. */
  const grupo = new THREE.Group();
  const vela = new THREE.Mesh(new THREE.PlaneGeometry(PIPA_ENVERGADURA * .82, PIPA_ENVERGADURA),
    new THREE.MeshStandardMaterial({ color: 0xd63b42, roughness: .85, side: THREE.DoubleSide }));
  vela.rotation.z = Math.PI / 4; grupo.add(vela);
  return grupo;
}

/* Envolve o `update` da ambiência em vez de abrir laço no game.js: pausa, reset e descarte
   ficam com um dono só — pipa abanando com o jogo pausado denuncia enfeite colado por fora. */
export function attachPipaSky(ambience, root, configs = []) {
  if (!ambience || !configs.length) return null;
  const grupo = new THREE.Group();
  grupo.name = 'PIPA_SKY';
  grupo.userData.skyLife = 'pipa';
  root.add(grupo);
  const modelo = templates.get('pipa');
  const pipas = configs.map((config, indice) => {
    const corpo = modelo ? modelo.scene.clone(true) : pipaFallback();
    if (modelo) {
      corpo.updateMatrixWorld(true);
      const caixa = new THREE.Box3().setFromObject(corpo);
      const tamanho = caixa.getSize(new THREE.Vector3());
      corpo.scale.setScalar(PIPA_ENVERGADURA / Math.max(.001, Math.max(tamanho.x, tamanho.y)));
    }
    const no = new THREE.Group();
    no.add(corpo);
    no.userData.skyLife = 'pipa';
    no.userData.nonCollider = true;
    grupo.add(no);
    // Line, não tubo: 2 draw calls por pipa e nada de geometria refeita por quadro
    const linha = new THREE.Line(new THREE.BufferGeometry().setAttribute('position',
      new THREE.BufferAttribute(new Float32Array(6), 3)),
      new THREE.LineBasicMaterial({ color: 0xe8e2d4, transparent: true, opacity: .5 }));
    linha.frustumCulled = false; grupo.add(linha);
    const rabiola = new THREE.Line(new THREE.BufferGeometry().setAttribute('position',
      new THREE.BufferAttribute(new Float32Array(PIPA_RABIOLA_NOS * 3), 3)),
      new THREE.LineBasicMaterial({ color: [0xf0bd2b, 0x2f70c1, 0xd63b42][indice % 3] }));
    rabiola.frustumCulled = false; grupo.add(rabiola);
    return {
      no, linha, rabiola,
      /* âncora = quem segura a linha, na laje ou no quintal */
      ancora: new THREE.Vector3(...(config.ancora || [0, 5.2, 0])),
      alt: config.alt ?? (26 + indice * 5),          // 25–40 m: acima da laje e dos prédios
      raio: config.raio ?? (9 + indice * 2.5),       // afastamento horizontal da âncora
      fase: config.fase ?? indice * 2.1,
      giro: config.giro ?? (.55 + indice * .12),     // amplitude da guinada, em radianos
      hist: Array.from({ length: PIPA_HIST }, () => new THREE.Vector3()),
      cursor: 0, iniciado: false, anterior: new THREE.Vector3(),
    };
  });

  const passo = (pipa, t) => {
    /* Períodos que não fecham entre si (7,3 s e 1,73 s): a soma nunca repete o
       mesmo desenho, que é o que separa "abanando" de "oscilando". */
    const largo = Math.sin(t / 7.3 * Math.PI * 2 + pipa.fase);
    const tremido = Math.sin(t / 1.73 * Math.PI * 2 + pipa.fase * 1.7);
    const azimute = pipa.fase + largo * pipa.giro + tremido * .09;
    /* A linha esticada é o vínculo: sobe de um lado, a pipa recua do outro. */
    const subida = largo * .18 + tremido * .05;
    const alt = pipa.alt + subida * 6;
    const raio = pipa.raio * Math.sqrt(Math.max(.05, 1 - subida * subida * .8));
    return new THREE.Vector3(
      pipa.ancora.x + Math.sin(azimute) * raio,
      alt,
      pipa.ancora.z + Math.cos(azimute) * raio);
  };

  let tempo = 0;
  const atualizar = (dt) => {
    tempo += Math.max(0, Math.min(.05, dt));
    const pos = new THREE.Vector3(), vel = new THREE.Vector3();
    for (const pipa of pipas) {
      pos.copy(passo(pipa, tempo));
      if (!pipa.iniciado) {
        for (const p of pipa.hist) p.copy(pos);
        pipa.anterior.copy(pos); pipa.iniciado = true;
      }
      vel.copy(pos).sub(pipa.anterior);
      pipa.anterior.copy(pos);
      pipa.no.position.copy(pos);
      /* Aponta para onde VAI e banca para o lado da guinada; sem velocidade (jogo
         pausado) mantém a pose em vez de saltar para o eixo zero. */
      if (vel.lengthSq() > 1e-8) {
        pipa.no.rotation.y = Math.atan2(vel.x, vel.z);
        pipa.no.rotation.x = -Math.atan2(vel.y, Math.hypot(vel.x, vel.z)) * .6;
        pipa.no.rotation.z = THREE.MathUtils.clamp(-vel.x * 9, -.5, .5);
      }
      pipa.hist[pipa.cursor].copy(pos);
      const linhaPos = pipa.linha.geometry.attributes.position;
      linhaPos.setXYZ(0, pipa.ancora.x, pipa.ancora.y, pipa.ancora.z);
      linhaPos.setXYZ(1, pos.x, pos.y, pos.z);
      linhaPos.needsUpdate = true;
      const rabPos = pipa.rabiola.geometry.attributes.position;
      for (let i = 0; i < PIPA_RABIOLA_NOS; i++) {
        // cada nó ocupa onde a pipa esteve há i × atraso quadros: o rabo CHEGA depois
        const p = pipa.hist[(pipa.cursor - i * PIPA_RABIOLA_ATRASO + PIPA_HIST * 4) % PIPA_HIST];
        rabPos.setXYZ(i, p.x, p.y - i * .012, p.z);
      }
      rabPos.needsUpdate = true;
      pipa.cursor = (pipa.cursor + 1) % PIPA_HIST;
    }
  };

  grupo.traverse((objeto) => {
    if (!objeto.isMesh) return;
    objeto.castShadow = false;        // 30 m acima da cena: sombra é orçamento sem pixel
    objeto.receiveShadow = false;
    objeto.userData.nonSolidSurface = true;
    objeto.userData.nonCollider = true;
  });
  atualizar(0);

  const updateOriginal = ambience.update.bind(ambience);
  ambience.update = (dt, playerPosition) => {
    updateOriginal(dt, playerPosition);
    if (!ambience.paused) atualizar(dt);
  };
  const disposeOriginal = ambience.dispose.bind(ambience);
  let disposed = false;
  ambience.dispose = () => {
    if (!disposed) {
      disposed = true;
      for (const pipa of pipas) {
        for (const line of [pipa.linha, pipa.rabiola]) { line.geometry.dispose(); line.material.dispose(); }
        if (!modelo) pipa.no.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
      }
      grupo.removeFromParent();
    }
    disposeOriginal();
  };
  ambience.pipaSky = {
    group: grupo, count: pipas.length,
    snapshot: () => pipas.map((pipa, i) => ({ id: `pipa-${i}`,
      x: +pipa.no.position.x.toFixed(3), y: +pipa.no.position.y.toFixed(3), z: +pipa.no.position.z.toFixed(3),
      rabiola: PIPA_RABIOLA_NOS, fonte: modelo ? 'gltf' : 'fallback' })),
  };
  return ambience.pipaSky;
}
