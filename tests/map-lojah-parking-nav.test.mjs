import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { THREE, MAPS, Game, initTextures, seedRandom } from '../tools/eval/harness.mjs';
import { setHavanCarSeed, havanCarSelection } from '../public/js/map_havan.js';

// CPU collision/navigation only: _collide and _walkReach use the game's bot radius.
// Run: node tests/map-lojah-parking-nav.test.mjs
const textures = await initTextures();
const failures = [], results = [];
const check = (name, fn) => {
  try { fn(); } catch (error) { failures.push(`${name}: ${error.message}`); }
};
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function build(seed) {
  seedRandom(seed);
  setHavanCarSeed(seed);
  const scene = new THREE.Scene();
  const world = MAPS.loja_h.build(scene, textures);
  scene.updateMatrixWorld(true);
  return world;
}

function snapshot(w) {
  const geometry = createHash('sha256');
  w.root.traverse((object) => {
    geometry.update(JSON.stringify([object.type, object.position.toArray(), object.rotation.toArray(), object.scale.toArray()]));
    if (!object.geometry) return;
    for (const [name, attr] of Object.entries(object.geometry.attributes)) {
      geometry.update(name);
      geometry.update(new Uint8Array(attr.array.buffer, attr.array.byteOffset, attr.array.byteLength));
    }
    const index = object.geometry.index?.array;
    if (index) geometry.update(new Uint8Array(index.buffer, index.byteOffset, index.byteLength));
  });
  return {
    geometry: geometry.digest('hex'),
    physics: digest({ colliders: w.colliders, spawns: w.spawns, flags: w.ctfPoints,
      pickups: w.pickups.map(({ x, z, kind }) => ({ x, z, kind })), bounds: w.bounds }),
    cars: havanCarSelection(),
    rng: Array.from({ length: 4 }, () => Math.random()),
  };
}

function dispose(w) {
  w.ambience?.dispose();
  const geometries = new Set(), materials = new Set();
  w.root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    for (const m of [object.material].flat()) if (m) materials.add(m);
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) m.dispose();
  w.root.removeFromParent();
}

dispose(build(1));
for (const seed of [1, 42, 12345]) {
  const w = build(seed);
  const game = Object.assign(Object.create(Game.prototype), { world: w });
  const { nodes, adj } = w.waypoints;
  check(`seed ${seed} objective inventory`, () => assert.deepEqual(w.ctfPoints.map((f) => f.id).sort(), ['BL', 'BO', 'PL', 'PO']));
  check(`seed ${seed} spawn inventory`, () => {
    assert.deepEqual(Object.keys(w.spawns).sort(), ['B', 'E']);
    for (const spawns of Object.values(w.spawns)) assert.ok(spawns.length);
  });
  const parking = nodes.map((n, i) => ({ ...n, i })).filter((n) => n.z > 0);
  const displaced = [], unreachable = [];
  let edges = 0, routes = 0;
  check(`seed ${seed} nonempty parking`, () => assert.ok(parking.length));
  for (const n of parking) {
    const pos = new THREE.Vector3(n.x, w.groundHeightAt(n.x, n.z), n.z);
    game._collide(pos, .38);
    if (pos.x !== n.x || pos.z !== n.z) displaced.push({ node: n, actual: pos.toArray() });
    for (const j of adj[n.i]) {
      if (nodes[j].z <= 0) continue;
      edges++;
      if (!game._walkReach({ pos: { x: n.x, y: pos.y, z: n.z } }, nodes[j]))
        unreachable.push({ from: n, to: nodes[j] });
    }
  }
  check(`seed ${seed} parking nodes`, () => assert.equal(displaced.length, 0, JSON.stringify(displaced[0])));
  check(`seed ${seed} nonempty parking edges`, () => assert.ok(edges));
  check(`seed ${seed} parking edges`, () => assert.equal(unreachable.length, 0, JSON.stringify(unreachable[0])));

  for (const [team, spawns] of Object.entries(w.spawns)) for (const spawn of spawns) {
    const y = w.groundHeightAt(spawn.x, spawn.z);
    const pos = new THREE.Vector3(spawn.x, y, spawn.z);
    game._collide(pos, .38);
    check(`seed ${seed} ${team} spawn clearance`, () => assert.deepEqual(pos.toArray(), [spawn.x, y, spawn.z]));
    for (const flag of w.ctfPoints) {
      const start = w.nearestWaypoint(spawn.x, spawn.z), end = w.nearestWaypoint(flag.x, flag.z);
      const path = w.findPath(start, end);
      check(`seed ${seed} ${team} -> ${flag.id}`, () => {
        assert.ok(path.length);
        assert.equal(path[0], start);
        assert.equal(path.at(-1), end);
        for (let k = 1; k < path.length; k++) assert.ok(adj[path[k - 1]].includes(path[k]));
      });
      routes++;
    }
  }
  const before = snapshot(w);
  dispose(w);
  const repeat = build(seed);
  check(`seed ${seed} deterministic scene/physics/RNG`, () => assert.deepEqual(snapshot(repeat), before));
  dispose(repeat);
  results.push({ seed, parkingNodes: parking.length, edges, displaced: displaced.length,
    unreachable: unreachable.length, spawnFlagRoutes: routes, snapshot: before });
}
console.log(JSON.stringify({ ok: failures.length === 0, results, failures }, null, 2));
process.exitCode = failures.length ? 1 : 0;
