// GE-007: o ponto fixo do cenário precisa estar livre na Piscina, dentro do mapa e fora de qualquer colisor.
import assert from 'node:assert/strict';
import { bootGame, initTextures } from './harness.mjs';
import { cenarioDaUrl } from '../../public/js/game.js';

const mutant = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10);
assert([undefined, 'parede-no-ponto'].includes(mutant), 'mutante desconhecido');
const cenario = cenarioDaUrl('?cenario=piscina-vestiario-canto');
assert.ok(cenario, 'cenário piscina-vestiario-canto ausente');
const game = bootGame(cenario.map, { textures: initTextures(), bots: 0, seed: 12345 }), W = game.world;
// caixa do jogador: o mesmo raio dos slots de spawn das outras réguas, da sola até a cabeça
const R = 0.38, ALTURA = 1.8;
if (mutant === 'parede-no-ponto') {
  const antes = W.colliders.length;
  W.colliders.push({ minX: cenario.x - 0.2, maxX: cenario.x + 0.2, minZ: cenario.z - 0.2, maxZ: cenario.z + 0.2, minY: cenario.y, maxY: cenario.y + 3 });
  assert.equal(W.colliders.length, antes + 1, 'MUTANTE NÃO APLICOU');
}
const b = W.bounds;
const dentro = cenario.x - R >= b.minX && cenario.x + R <= b.maxX && cenario.z - R >= b.minZ && cenario.z + R <= b.maxZ;
const tocados = W.colliders.filter((c) => c.minX < cenario.x + R && c.maxX > cenario.x - R
  && c.minZ < cenario.z + R && c.maxZ > cenario.z - R
  && (c.minY ?? -Infinity) < cenario.y + ALTURA && (c.maxY ?? Infinity) > cenario.y + 0.05);
console.log(`${dentro ? '✓' : '✗'} dentro do mapa: (${cenario.x}, ${cenario.z}) em x ${b.minX}..${b.maxX}, z ${b.minZ}..${b.maxZ}`);
console.log(`${tocados.length ? '✗' : '✓'} livre: ${tocados.length} colisor(es) na caixa do jogador de ${W.colliders.length}`);
game.world.ambience?.dispose();
const ok = dentro && !tocados.length;
if (mutant) { assert.ok(!ok, `MUTANTE SOBREVIVEU: ${mutant}`); console.log(`MUTANTE ${mutant} REPROVADO`); }
else process.exitCode = ok ? 0 : 1;
