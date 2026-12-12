import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const mutante = process.argv.find(arg => arg.startsWith('--mutante='))?.split('=')[1];
if (mutante === 'sem-gradil-fallback') {
  const mapUrl = new URL('../../public/js/map_penitenciaria.js', import.meta.url).href;
  registerHooks({ load(url, context, next) {
    if (url !== mapUrl) return next(url, context);
    const source = readFileSync(new URL(url), 'utf8');
    const before = 'if (!modeloTrechoNorte || z < 0) return;';
    assert.equal(source.split(before).length, 2, 'mutante precisa alterar exatamente um ponto');
    console.log(`Mutação aplicada: ${mutante}`);
    return { format: 'module', source: source.replace(before, 'if (z < 0) return;'), shortCircuit: true };
  } });
}
const { THREE, MAPS, initTextures, Game } = await import('./harness.mjs');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const scene = new THREE.Scene();
const world = MAPS.penitenciaria?.build(scene, await initTextures());
if (!world) {
  console.log('PEN1 FALHA — mapa penitenciaria ausente');
  process.exit(1);
}

const named = prefix => {
  const found = [];
  world.root.traverse(object => { if (object.name?.startsWith(prefix)) found.push(object); });
  return found;
};
const cells = named('penitenciaria-cela-aberta-');
const benches = named('penitenciaria-banco-');
const ammo = named('penitenciaria-caixa-municao-');
const bags = named('penitenciaria-saco-boxe-');
const towers = named('penitenciaria-guarita-');
const fences = named('penitenciaria-cerca-');
const dynamite = named('penitenciaria-dinamite-');
const policeCars = named('penitenciaria-carro-policia');
const centerObstacles = named('penitenciaria-obstaculo-centro-');
if (mutante === 'fecha-celas') cells.length = 0;
if (mutante === 'sem-guaritas') towers.length = 0;
if (mutante === 'sem-obstaculos') { ammo.length = 0; policeCars.length = 0; }
if (mutante === 'centro-aberto') centerObstacles.length = 0;
const ammoTextures = new Set();
world.root.traverse(object => {
  if (!object.isMesh) return;
  const materials = Array.isArray(object.material) ? object.material : [object.material];
  for (const material of materials) if (material?.map?.name === 'penitenciaria-caixa-municao') ammoTextures.add(material.map.name);
});
if (mutante === 'sem-textura-municao') ammoTextures.clear();

const themeOk = cells.length >= 8 && benches.length >= 4 && bags.length >= 2
  && towers.length === 4 && fences.length >= 4 && dynamite.length >= 2 && policeCars.length >= 1;
const yardOk = named('penitenciaria-patio').length === 1
  && named('penitenciaria-quadra').length === 0 && named('penitenciaria-gol-').length === 0;
const cellsOpen = cells.length >= 8 && cells.every(cell => {
  const { doorwayX, doorwayZ, insideX, insideZ } = cell.userData;
  const blocked = (x, z) => world.colliders.some(c => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && c.minY < 1.7 && c.maxY > .1);
  return !blocked(doorwayX, doorwayZ) && !blocked(insideX, insideZ);
});
const probe = Object.create(Game.prototype);
probe.world = { colliders: world.colliders, bounds: world.bounds };
const collisionObjects = [...ammo, ...policeCars];
const obstaclesBlock = collisionObjects.length >= 5 && collisionObjects.every(object => {
  const collider = object.userData.collider;
  if (!collider || !world.colliders.includes(collider)) return false;
  const x = (collider.minX + collider.maxX) / 2, z = (collider.minZ + collider.maxZ) / 2;
  const body = new THREE.Vector3(x, 0, z); probe._collide(body, .38);
  return Math.hypot(body.x - x, body.z - z) >= .37;
});
const ammoTextureOk = ammo.length >= 6 && ammoTextures.has('penitenciaria-caixa-municao');
const centerWeapons = world.pickups?.filter(p => Math.abs(p.x) <= 12 && Math.abs(p.z) <= 12) || [];
const arsenalOk = centerWeapons.length >= 7 && new Set(centerWeapons.map(p => p.kind)).size >= 6;
const centerDensityOk = centerObstacles.length >= 8 && centerObstacles.every(object =>
  Math.abs(object.position.x) <= 18 && Math.abs(object.position.z) <= 22);
const nodes = world.waypoints?.nodes || [];
const from = world.nearestWaypoint(world.spawns.E[0].x, world.spawns.E[0].z);
const to = world.nearestWaypoint(world.spawns.B[0].x, world.spawns.B[0].z);
const path = world.findPath(from, to);
const routesOk = nodes.length >= 100 && path.length > 2 && path.every(i => Number.isInteger(i) && nodes[i]);
const ctfOk = world.ctfPoints?.length === 3 && world.spawns?.E?.length === 4 && world.spawns?.B?.length === 4;

console.log(`PEN1 ${themeOk ? 'PASSA' : 'FALHA'} — ${cells.length} celas · ${benches.length} bancos · ${towers.length} guaritas · ${fences.length} cercas`);
console.log(`PEN2 ${cellsOpen ? 'PASSA' : 'FALHA'} — ${cells.length} celas com porta e interior transitáveis`);
console.log(`PEN3 ${obstaclesBlock && ammoTextureOk ? 'PASSA' : 'FALHA'} — ${ammo.length} caixas de munição texturizadas + ${policeCars.length} carro policial com colisão`);
console.log(`PEN4 ${yardOk && arsenalOk && centerDensityOk ? 'PASSA' : 'FALHA'} — pátio sem campo · ${centerObstacles.length} obstáculos · ${centerWeapons.length} armas no miolo`);
console.log(`PEN5 ${routesOk && ctfOk ? 'PASSA' : 'FALHA'} — ${nodes.length} nós · rota ${path.length} passos · 3 pontos CTF`);
async function checkFallback() {
  const requests = [];
  const originalLoad = GLTFLoader.prototype.loadAsync;
  const originalWarn = console.warn;
  const missing = new Error('HTTP 404 da sonda');
  const template = new THREE.Group();
  GLTFLoader.prototype.loadAsync = async function (url) {
    requests.push(new URL(url, 'http://127.0.0.1').pathname);
    if (requests.length === 1) throw missing;
    return { scene: template };
  };
  console.warn = (...args) => { if (!args.includes(missing)) originalWarn(...args); };
  try {
    const build = async () => MAPS.penitenciaria.build(new THREE.Scene(), await initTextures());
    const expected = '/models/penitenciaria/trecho-norte.glb';
    await MAPS.penitenciaria.preload();
    assert.deepEqual(requests, [expected]);
    const fallback = await build();
    assert(!fallback.root.getObjectByName('penitenciaria-trecho-norte'), 'GLB ausente ativa a cena procedural');
    const north = fallback.root.children.filter(o => /^penitenciaria-galeria-grade-\d+$/.test(o.name) && o.position.z === 9.7);
    assert(north.length === 2 && north.every(o => o.visible), 'duas grades do acesso norte continuam visíveis no fallback');
    const grate = fallback.root.children.find(o => o.isInstancedMesh
      && o.geometry.parameters?.width === 29 && o.geometry.parameters?.depth === .22);
    const matrix = new THREE.Matrix4();
    assert(grate && Array.from({ length: grate.count }, (_, i) => {
      grate.getMatrixAt(i, matrix);
      return matrix.elements[14];
    }).includes(18), 'grelha procedural em Z=18 permanece visível');
    assert.deepEqual(fallback.colliders, world.colliders);
    await MAPS.penitenciaria.preload();
    assert.deepEqual(requests, [expected, expected], 'falha de carga permite nova tentativa');
    const rebuilt = await build();
    assert(rebuilt.root.getObjectByName('penitenciaria-trecho-norte'), 'GLB disponível entra na construção seguinte');
    assert.deepEqual(rebuilt.colliders, fallback.colliders);
  } finally {
    GLTFLoader.prototype.loadAsync = originalLoad;
    console.warn = originalWarn;
  }
}
let fallbackOk = true;
try {
  await checkFallback();
  console.log('PEN6 PASSA — 404 preserva grade, grelha e colisores; nova tentativa monta o trecho');
} catch (error) {
  fallbackOk = false;
  console.error(`PEN6 FALHA — ${error.name}: ${error.message.split('\n')[0]}`);
}
process.exit(themeOk && cellsOpen && obstaclesBlock && ammoTextureOk && yardOk && arsenalOk && centerDensityOk && routesOk && ctfOk && fallbackOk ? 0 : 1);
