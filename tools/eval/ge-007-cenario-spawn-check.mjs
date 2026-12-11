// GE-007: o ponto fixo do cenário precisa estar livre na Piscina, dentro do mapa e fora de qualquer colisor.
import assert from 'node:assert/strict';
import { bootGame, initTextures } from './harness.mjs';
import { cenarioDaUrl } from '../../public/js/game.js';

const mutant = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10);
const controle = process.argv.find((a) => a.startsWith('--controle='))?.slice(11);
assert([undefined, 'parede-no-ponto'].includes(mutant), 'mutante desconhecido');
assert([undefined, 'canto-diagonal'].includes(controle), 'controle desconhecido');
const cenario = cenarioDaUrl('?cenario=piscina-vestiario-canto');
assert.ok(cenario, 'cenário piscina-vestiario-canto ausente');
const game = bootGame(cenario.map, { textures: initTextures(), bots: 0, seed: 12345 }), W = game.world;
// o raio que o jogo passa ao _collide para quem anda; a régua usa o próprio _collide, com a faixa vertical e o formato dele
const R = 0.38;
if (mutant === 'parede-no-ponto') {
  const antes = W.colliders.length;
  W.colliders.push({ minX: cenario.x - 0.2, maxX: cenario.x + 0.2, minZ: cenario.z - 0.2, maxZ: cenario.z + 0.2, minY: cenario.y, maxY: cenario.y + 3 });
  assert.equal(W.colliders.length, antes + 1, 'MUTANTE NÃO APLICOU');
}
// controle: um colisor a 0,35 m em X e em Z fica a 0,49 m na diagonal, fora do raio, e não pode reprovar
if (controle === 'canto-diagonal') W.colliders.push({ minX: cenario.x + 0.35, maxX: cenario.x + 1.35, minZ: cenario.z + 0.35, maxZ: cenario.z + 1.35, minY: cenario.y, maxY: cenario.y + 3 });
const b = W.bounds;
const dentro = cenario.x - R >= b.minX && cenario.x + R <= b.maxX && cenario.z - R >= b.minZ && cenario.z + R <= b.maxZ;
const pos = { x: cenario.x, y: cenario.y, z: cenario.z };
game._collide(pos, R);
const desvio = Math.hypot(pos.x - cenario.x, pos.z - cenario.z);
console.log(`${dentro ? '✓' : '✗'} dentro do mapa: (${cenario.x}, ${cenario.z}) em x ${b.minX}..${b.maxX}, z ${b.minZ}..${b.maxZ}`);
console.log(`${desvio < 1e-6 ? '✓' : '✗'} livre: o _collide do jogo moveu o ponto ${desvio.toFixed(4)} m (${W.colliders.length} colisores)`);
game.world.ambience?.dispose();
const ok = dentro && desvio < 1e-6;
if (mutant) { assert.ok(!ok, `MUTANTE SOBREVIVEU: ${mutant}`); console.log(`MUTANTE ${mutant} REPROVADO`); }
else {
  if (controle) console.log(`CONTROLE ${controle} ${ok ? 'APROVADO' : 'REPROVADO'}`);
  process.exitCode = ok ? 0 : 1;
}
