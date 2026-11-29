import { readFileSync } from 'node:fs';
import { THREE, bootGame, initTextures } from './harness.mjs';
import { MAP_IDS_JOGAVEIS } from '../../public/js/maps.js';
import { moveGrenade as realMove } from '../../public/js/grenade_physics.js';

let moveGrenade = realMove;
if (process.argv.includes('--mutante=sem-contato-inicial')) {
  const source = readFileSync(new URL('../../public/js/grenade_physics.js', import.meta.url), 'utf8');
  const anchor = 'if (enter < 0 && exit >= 0) {';
  if (source.split(anchor).length !== 2) throw new Error('âncora do mutante deve ser única');
  globalThis.__grenadeWallThree = THREE;
  const mutated = source.replace(anchor, 'if (false && enter < 0 && exit >= 0) {')
    .replace("import { Box3 } from 'three';", 'const { Box3 } = globalThis.__grenadeWallThree;');
  ({ moveGrenade } = await import(`data:text/javascript;base64,${Buffer.from(mutated).toString('base64')}`));
}

const ids = process.argv.slice(2).filter(x => !x.startsWith('--'));
const maps = ids.length ? ids : MAP_IDS_JOGAVEIS;
const textures = initTextures();
let failures = 0;
for (const id of maps) {
  if (!MAP_IDS_JOGAVEIS.includes(id)) throw new Error(`Mapa não jogável: ${id}`);
  const game = bootGame(id, { textures, bots: 0 });
  const bounds = game.world.bounds;
  const wall = game.world.colliders.find(c => !c.ry && c.minY <= 0.9 && c.maxY >= 2.8 &&
    c.maxX - c.minX > 0.12 && c.maxX - c.minX < 2 && c.maxZ - c.minZ > 0.4 &&
    c.minX > bounds.minX + 2 && c.maxX < bounds.maxX - 2 && c.minZ > bounds.minZ + 1 && c.maxZ < bounds.maxZ - 1);
  if (!wall) throw new Error(`${id}: nenhum colisor elegível para o teste`);
  if (process.argv.includes('--mutante=sem-parede')) game.world.colliders = game.world.colliders.filter(c => c !== wall);
  let crossed = 0;
  for (let i = 0; i < 50; i++) {
    const z = i < 25 ? wall.minZ + (wall.maxZ - wall.minZ) * (0.3 + i * 0.016) : wall.minZ - 0.7;
    const origin = new THREE.Vector3(wall.minX - 0.7, 1.2, z);
    const direction = i < 25 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(1, 0, (0.8 + (i - 25) * 0.002) / 0.8).normalize();
    game._spawnGrenade(origin, direction, 'frag', game.player);
    const grenade = game._grenades.at(-1);
    grenade.mesh.position.copy(origin);
    let penetration = false;
    for (let tick = 0; tick < 30; tick++) {
      const previous = grenade.mesh.position.clone();
      game.time += 1 / 60;
      game._updateGrenades(1 / 60);
      const p = grenade.mesh.position;
      const plane = wall.minX + 0.05;
      if (previous.x <= plane && p.x > plane) {
        const t = (plane - previous.x) / (p.x - previous.x);
        const y = previous.y + t * (p.y - previous.y), zHit = previous.z + t * (p.z - previous.z);
        if (zHit > wall.minZ && zHit < wall.maxZ && y > wall.minY && y < wall.maxY) penetration = true;
      }
    }
    if (penetration) crossed++;
    game.scene.remove(grenade.mesh);
    game._grenades.length = 0;
  }
  console.log(`${id}: ${crossed}/50 lançamentos atravessaram o colisor`);
  failures += crossed;
  const spawn = new THREE.Vector3(wall.minX - 0.38, 1.2, (wall.minZ + wall.maxZ) / 2);
  game._spawnGrenade(spawn, new THREE.Vector3(1, 0, 0), 'frag', game.player);
  const spawnGrenade = game._grenades.at(-1);
  const spawnInside = spawnGrenade.mesh.position.x > wall.minX;
  console.log(`${id}: lançamento começa dentro da parede = ${spawnInside}`);
  if (spawnInside) failures++;
  game.scene.remove(spawnGrenade.mesh);
  game._grenades.length = 0;
  const nearOrigin = new THREE.Vector3(wall.minX - 0.05, 1.2, (wall.minZ + wall.maxZ) / 2);
  game._spawnGrenade(nearOrigin, new THREE.Vector3(1, 0, 0), 'frag', game.player);
  const nearGrenade = game._grenades.at(-1);
  let nearCrossed = nearGrenade.mesh.position.x > wall.minX;
  for (let tick = 0; tick < 10; tick++) {
    game.time += 1 / 60; game._updateGrenades(1 / 60);
    if (nearGrenade.mesh.position.x > wall.minX) nearCrossed = true;
  }
  console.log(`${id}: lançamento junto à parede atravessou = ${nearCrossed}`);
  if (nearCrossed) failures++;
  game.scene.remove(nearGrenade.mesh);
  game._grenades.length = 0;
  if (id === 'lajes') {
    const bridge = game.world.design.bridges[0];
    const x = (bridge.x0 + bridge.x1) / 2, z = (bridge.z0 + bridge.z1) / 2;
    const floor = game.world.groundHeightAt(x, z, 100);
    game._spawnGrenade(new THREE.Vector3(x, floor + 2, z), new THREE.Vector3(1, 0, 0), 'frag', game.player);
    const grenade = game._grenades.at(-1);
    grenade.mesh.position.set(x, floor + 2, z);
    grenade.v.set(0, 0, 0);
    grenade.fuse = 10;
    for (let tick = 0; tick < 120; tick++) { game.time += 1 / 60; game._updateGrenades(1 / 60); }
    const offset = grenade.mesh.position.y - floor;
    console.log(`${id}: repouso sobre ponte = ${offset.toFixed(3)} m acima do piso`);
    if (offset < 0 || offset > 0.15) failures++;
    game.scene.remove(grenade.mesh);
    game._grenades.length = 0;
    game._spawnGrenade(new THREE.Vector3(x, floor - 1, z), new THREE.Vector3(1, 0, 0), 'frag', game.player);
    const ceilingProbe = game._grenades.at(-1);
    ceilingProbe.mesh.position.set(x, floor - 1, z);
    ceilingProbe.v.set(0, 8, 0);
    ceilingProbe.fuse = 10;
    let passedCeiling = false;
    for (let tick = 0; tick < 30; tick++) {
      game.time += 1 / 60; game._updateGrenades(1 / 60);
      if (ceilingProbe.mesh.position.y > floor + 0.15) passedCeiling = true;
    }
    console.log(`${id}: atravessou a ponte por baixo = ${passedCeiling}`);
    if (passedCeiling) failures++;
    game.scene.remove(ceilingProbe.mesh);
    game._grenades.length = 0;
    let smokeAt = null;
    game._popSmoke = pos => { smokeAt = pos.clone(); };
    game._spawnGrenade(new THREE.Vector3(x, 100, z), new THREE.Vector3(1, 0, 0), 'smoke', game.player);
    const smoke = game._grenades.at(-1);
    smoke.mesh.position.set(x, 100, z);
    smoke.v.set(0, 0, 0);
    for (let tick = 0; tick < 138; tick++) { game.time += 1 / 60; game._updateGrenades(1 / 60); }
    const premature = !!smokeAt;
    for (let tick = 138; tick < 240; tick++) { game.time += 1 / 60; game._updateGrenades(1 / 60); }
    const onFloor = smokeAt && Math.abs(smokeAt.y - floor) <= 0.15;
    console.log(`${id}: smoke no ar abriu antes do toque = ${premature}; no prazo e no piso = ${!!onFloor}`);
    if (premature || !onFloor) failures++;
    smokeAt = null;
    game._spawnGrenade(new THREE.Vector3(x, floor + 0.1, z), new THREE.Vector3(1, 0, 0), 'smoke', game.player);
    const settledSmoke = game._grenades.at(-1);
    settledSmoke.mesh.position.set(x, floor + 0.1, z);
    settledSmoke.v.set(0, 0, 0);
    for (let tick = 0; tick < 132; tick++) { game.time += 1 / 60; game._updateGrenades(1 / 60); }
    console.log(`${id}: smoke parada abre em 2,2 s = ${!!smokeAt}`);
    if (!smokeAt) failures++;
    for (const kind of ['frag', 'flash']) {
      let exploded = false;
      if (kind === 'frag') game._explodeFrag = () => { exploded = true; };
      else game._popFlash = () => { exploded = true; };
      game._spawnGrenade(new THREE.Vector3(x, 100, z), new THREE.Vector3(1, 0, 0), kind, game.player);
      const projectile = game._grenades.at(-1);
      projectile.mesh.position.set(x, 100, z); projectile.v.set(0, 0, 0);
      let ticks = 0;
      while (!exploded && ticks < 100) { ticks++; game.time += 1 / 60; game._updateGrenades(1 / 60); }
      const valid = exploded && Math.abs(ticks / 60 - 1.5) <= 1 / 60 + 1e-9;
      console.log(`${id}: pavio da ${kind} preservado = ${valid}`);
      if (!valid) failures++;
    }
  }
}
{
  const angle = Math.PI / 4, cos = Math.cos(angle), sin = Math.sin(angle);
  const box = { minX: -2, maxX: 2, minZ: -2, maxZ: 2, minY: 0, maxY: 4, cx: 0, cz: 0, hx: 0.5, hz: 1.5, ry: angle, cos, sin };
  const world = { colliders: [box], occluders: [], root: new THREE.Group(), groundHeightAt: () => 0 };
  const position = new THREE.Vector3(-2, 1, 0), velocity = new THREE.Vector3(17, 0, 0);
  let entered = false;
  for (let i = 0; i < 20; i++) {
    moveGrenade(world, position, velocity, 1 / 60);
    const lx = position.x * cos - position.z * sin, lz = position.x * sin + position.z * cos;
    if (Math.abs(lx) < box.hx && Math.abs(lz) < box.hz) entered = true;
  }
  console.log(`colisor girado: entrou no sólido = ${entered}`);
  if (entered) failures++;
}
{
  const wall = { minX: 0, maxX: 1, minY: 0, maxY: 3, minZ: -1, maxZ: 1 };
  const world = { colliders: [wall], occluders: [], root: new THREE.Group(), groundHeightAt: () => 0 };
  const position = new THREE.Vector3(-0.05, 1, 0), velocity = new THREE.Vector3(17, 0, 0);
  let crossed = false;
  for (let i = 0; i < 10; i++) {
    moveGrenade(world, position, velocity, 1 / 60);
    if (position.x > wall.minX) crossed = true;
  }
  console.log(`contato inicial: atravessou a parede = ${crossed}`);
  if (crossed) failures++;
}
{
  const world = { colliders: [], occluders: [], root: new THREE.Group(), groundHeightAt: () => 0,
    bounds: { minX: -2, maxX: 2, minZ: -2, maxZ: 2 } };
  const bounds = world.bounds;
  if (process.argv.includes('--mutante=sem-limite')) world.bounds = null;
  const position = new THREE.Vector3(1, 1, 0), velocity = new THREE.Vector3(17, 0, 0);
  for (let i = 0; i < 20; i++) moveGrenade(world, position, velocity, 1 / 60);
  const escaped = position.x > bounds.maxX;
  console.log(`limite do mapa: saiu da área jogável = ${escaped}`);
  if (escaped) failures++;
}
{
  const world = { colliders: [], occluders: [], root: new THREE.Group(), groundHeightAt: () => 0 };
  const position = new THREE.Vector3(0, 10, 0), velocity = new THREE.Vector3(17, 3.2, 0);
  for (let i = 0; i < 60; i++) { velocity.y -= 12 / 60; moveGrenade(world, position, velocity, 1 / 60); }
  const unchanged = Math.abs(position.x - 17) < 1e-9 && Math.abs(position.y - 7.1) < 1e-9;
  console.log(`voo livre: alcance e gravidade preservados = ${unchanged}`);
  if (!unchanged) failures++;
}
process.exit(failures ? 1 : 0);
