import { readFileSync } from 'node:fs';
import { THREE, bootGame, initTextures } from './harness.mjs';
import { moveGrenade as realMove } from '../../public/js/grenade_physics.js';

let moveGrenade = realMove;
if (process.argv.includes('--mutante=sem-teto-generico')) {
  const url = new URL('../../public/js/grenade_physics.js', import.meta.url);
  const source = readFileSync(url, 'utf8');
  const anchor = 'if (delta.y > 0 && world.groundHeightAt) {';
  if (source.split(anchor).length !== 2) throw new Error('âncora do mutante deve ser única');
  globalThis.__grenadeFloorThree = THREE;
  const mutated = source.replace(anchor, 'if (false && delta.y > 0 && world.groundHeightAt) {')
    .replace("import { Box3 } from 'three';", 'const { Box3 } = globalThis.__grenadeFloorThree;');
  ({ moveGrenade } = await import(`data:text/javascript;base64,${Buffer.from(mutated).toString('base64')}`));
}
const textures = initTextures();
let failures = 0;
for (const id of ['loja_h', 'escadao', 'amazonia', 'corrego']) {
  const game = bootGame(id, { textures, bots: 0 }), world = game.world, bounds = world.bounds;
  let tested = 0, crossed = 0;
  for (let x = Math.ceil(bounds.minX); x < bounds.maxX && tested < 100; x++) {
    for (let z = Math.ceil(bounds.minZ); z < bounds.maxZ && tested < 100; z++) {
      const top = world.groundHeightAt(x, z, 100), lower = world.groundHeightAt(x, z, 0);
      if (!(top > 2 && lower < top - 1.5)) continue;
      const position = new THREE.Vector3(x, top - 1, z), velocity = new THREE.Vector3(0, 8, 0);
      if (world.colliders.some(c => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && position.y > c.minY && position.y < c.maxY)) continue;
      tested++;
      let passed = false;
      for (let i = 0; i < 30; i++) {
        velocity.y -= 12 / 60; moveGrenade(world, position, velocity, 1 / 60);
        if (position.y > top) passed = true;
      }
      if (passed) crossed++;
    }
  }
  console.log(`${id}: ${crossed}/${tested} atravessaram piso elevado por baixo`);
  if (tested < 50 || crossed) failures++;
}
process.exit(failures ? 1 : 0);
