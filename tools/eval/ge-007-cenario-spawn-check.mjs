// GE-007: o ponto fixo do cenário precisa estar livre na Piscina, dentro do mapa e fora de qualquer colisor.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// --self-test: roda o caso nominal, o mutante e o controle como processos à parte. Cada um precisa
// terminar o boot e imprimir um relatório; o código de saída e o desvio medido decidem, juntos.
if (process.argv.includes('--self-test')) {
  const casos = [
    { args: [], status: 0, livre: true, nome: 'nominal' },
    { args: ['--mutante=parede-no-ponto'], status: 1, livre: false, nome: 'parede-no-ponto' },
    { args: ['--mutante=paredes-opostas'], status: 1, livre: false, nome: 'paredes-opostas' },
    { args: ['--mutante=parede-contra-limite'], status: 1, livre: false, nome: 'parede-contra-limite' },
    { args: ['--controle=canto-diagonal'], status: 0, livre: true, nome: 'canto-diagonal' },
  ];
  const medidos = {};
  for (const caso of casos) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...caso.args], { encoding: 'utf8', timeout: 120000, maxBuffer: 1024 * 1024 });
    assert.ifError(r.error);
    assert.equal(r.signal, null, `${caso.nome}: sinal inesperado`);
    const relatorios = r.stdout.split('\n').flatMap((linha) => {
      try { const j = JSON.parse(linha); return j.contract === 'ge-007-spawn' ? [j] : []; } catch { return []; }
    });
    assert.equal(relatorios.length, 1, `${caso.nome}: o boot precisa terminar e relatar uma vez\n${r.stderr.slice(-1500)}`);
    const rel = relatorios[0];
    assert.ok(rel.colisores > 0 && rel.dentro, `${caso.nome}: mapa sem colisores ou ponto fora dos limites`);
    assert.equal(rel.desvio < 1e-6 && rel.tocam === 0, caso.livre, `${caso.nome}: desvio ${rel.desvio}, tocam ${rel.tocam}`);
    assert.equal(r.status, caso.status, `${caso.nome}: saída ${r.status}\n${r.stderr.slice(-1500)}`);
    medidos[caso.nome] = rel;
    console.log(JSON.stringify({ caso: caso.nome, status: 'PASS', desvio: rel.desvio, caixa: rel.caixa }));
  }
  // o controle só prova algo se o colisor dele existe e está perto: um a mais que o nominal, e dentro da
  // caixa de 0,38 m que a régua antiga usava, embora fora do círculo do jogo
  assert.equal(medidos['canto-diagonal'].colisores, medidos.nominal.colisores + 1, 'controle sem o colisor diagonal');
  assert.ok(medidos['canto-diagonal'].caixa > medidos.nominal.caixa, 'controle com o colisor longe do ponto');
  // as duas paredes opostas se anulam no _collide somado: só o teste colisor a colisor as pega
  assert.ok(medidos['paredes-opostas'].desvio < 1e-6, `paredes opostas não se anularam: desvio ${medidos['paredes-opostas'].desvio}`);
  assert.equal(medidos['paredes-opostas'].tocam, 1, 'paredes opostas: só a parede que invade o raio pode tocar');
  // contra o limite, o _collide com os limites do mapa não vê o empurrão; com limites abertos vê
  const limite = medidos['parede-contra-limite'];
  assert.ok(limite.desvioComLimite < 1e-6, `parede contra o limite: o limite não desfez o empurrão (${limite.desvioComLimite})`);
  assert.ok(Math.abs(limite.desvio - 0.18) < 1e-6 && limite.tocam === 1, `parede contra o limite: desvio ${limite.desvio}, tocam ${limite.tocam}`);
  console.log('GE-007 SPAWN SELF-TEST PASS');
  process.exit(0);
}

const { bootGame, carregaMapa, initTextures, MAPS } = await import('./harness.mjs');
const { cenarioDaUrl } = await import('../../public/js/game.js');

const mutant = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10);
const controle = process.argv.find((a) => a.startsWith('--controle='))?.slice(11);
assert([undefined, 'parede-no-ponto', 'paredes-opostas', 'parede-contra-limite'].includes(mutant), 'mutante desconhecido');
assert([undefined, 'canto-diagonal'].includes(controle), 'controle desconhecido');
const slug = process.argv.find(a => a.startsWith('--cenario='))?.slice(10) || 'piscina-vestiario-canto';
const cenario = cenarioDaUrl(new URLSearchParams({ cenario: slug }));
assert.ok(cenario, `cenário ${slug} ausente`);
if (cenario.previewOnly) {
  const arquivo = process.argv.find(a => a.startsWith('--asset='))?.slice(8);
  assert.ok(arquivo, 'prévia requer --asset para o GLB local');
  const { readFile } = await import('node:fs/promises');
  const bytes = await readFile(arquivo);
  await carregaMapa(cenario.map, cenario);
  await MAPS[cenario.map].preload(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}
const game = bootGame(cenario.map, { textures: initTextures(), bots: 0, seed: 12345, cenario }), W = game.world;
// o raio que o jogo passa ao _collide para quem anda; a régua usa o próprio _collide, com a faixa vertical e o formato dele
const R = 0.38;
if (mutant === 'parede-no-ponto') {
  const antes = W.colliders.length;
  W.colliders.push({ minX: cenario.x - 0.2, maxX: cenario.x + 0.2, minZ: cenario.z - 0.2, maxZ: cenario.z + 0.2, minY: cenario.y, maxY: cenario.y + 3 });
  assert.equal(W.colliders.length, antes + 1, 'MUTANTE NÃO APLICOU');
}
// paredes opostas: a de trás invade o raio e empurra o ponto 0,18 m; a da frente, a exatos 0,38 m
// do ponto original (fora do raio), devolve os mesmos 0,18 m, e o _collide somado termina sem desvio
if (mutant === 'paredes-opostas') {
  const antes = W.colliders.length;
  W.colliders.push({ minX: cenario.x - 1.2, maxX: cenario.x - 0.2, minZ: cenario.z - 0.5, maxZ: cenario.z + 0.5, minY: cenario.y, maxY: cenario.y + 3 });
  W.colliders.push({ minX: cenario.x + R, maxX: cenario.x + R + 1, minZ: cenario.z - 0.5, maxZ: cenario.z + 0.5, minY: cenario.y, maxY: cenario.y + 3 });
  assert.equal(W.colliders.length, antes + 2, 'MUTANTE NÃO APLICOU');
}
// parede contra o limite: o limite do mapa passa a 0,38 m do ponto (o ponto segue dentro) e uma parede
// atrás empurra 0,18 m para fora; o _collide prende o ponto de volta no limite e o desvio some
if (mutant === 'parede-contra-limite') {
  const antes = W.colliders.length;
  W.bounds = { ...W.bounds, maxX: cenario.x + R };
  W.colliders.push({ minX: cenario.x - 1.2, maxX: cenario.x - 0.2, minZ: cenario.z - 0.5, maxZ: cenario.z + 0.5, minY: cenario.y, maxY: cenario.y + 3 });
  assert.equal(W.colliders.length, antes + 1, 'MUTANTE NÃO APLICOU');
  assert.equal(W.bounds.maxX, cenario.x + R, 'MUTANTE NÃO APLICOU');
}
// controle: um colisor a 0,35 m em X e em Z fica a 0,49 m na diagonal, fora do raio, e não pode reprovar
if (controle === 'canto-diagonal') W.colliders.push({ minX: cenario.x + 0.35, maxX: cenario.x + 1.35, minZ: cenario.z + 0.35, maxZ: cenario.z + 1.35, minY: cenario.y, maxY: cenario.y + 3 });
const b = W.bounds;
const dentro = cenario.x - R >= b.minX && cenario.x + R <= b.maxX && cenario.z - R >= b.minZ && cenario.z + R <= b.maxZ;
const desvioDe = () => {
  const pos = { x: cenario.x, y: cenario.y, z: cenario.z };
  game._collide(pos, R);
  return Math.hypot(pos.x - cenario.x, pos.z - cenario.z);
};
const desvioComLimite = desvioDe();
// o _collide termina prendendo o ponto nos limites do mapa, o que desfaz um empurrão contra a borda:
// os colisores são medidos com limites abertos, e a borda fica com o `dentro` acima
W.bounds = { minX: -Infinity, maxX: Infinity, minZ: -Infinity, maxZ: Infinity };
const desvio = desvioDe();
// colisor a colisor, com o mesmo _collide: empurrões opostos não se anulam aqui
const tocam = W.colliders.filter((c) => {
  const p = { x: cenario.x, y: cenario.y, z: cenario.z };
  game._collide(p, R, [c]);
  return Math.hypot(p.x - cenario.x, p.z - cenario.z) >= 1e-6;
}).length;
W.bounds = b;
// colisores na caixa quadrada de lado 2R em volta do ponto, na faixa vertical que o _collide testa
// (+0,3 a +1,5 m do pé): o controle diagonal precisa cair aqui, e não acima nem abaixo do jogador
const caixa = W.colliders.filter((c) => c.minX < cenario.x + R && c.maxX > cenario.x - R && c.minZ < cenario.z + R && c.maxZ > cenario.z - R
  && (c.minY ?? -Infinity) < cenario.y + 1.5 && (c.maxY ?? Infinity) > cenario.y + 0.3).length;
console.log(`${dentro ? '✓' : '✗'} dentro do mapa: (${cenario.x}, ${cenario.z}) em x ${b.minX}..${b.maxX}, z ${b.minZ}..${b.maxZ}`);
console.log(`${desvio < 1e-6 ? '✓' : '✗'} livre: o _collide do jogo moveu o ponto ${desvio.toFixed(4)} m (${W.colliders.length} colisores)`);
console.log(`${tocam === 0 ? '✓' : '✗'} nenhum colisor sozinho empurra o ponto (${tocam} empurram)`);
game.world.ambience?.dispose();
const ok = dentro && desvio < 1e-6 && tocam === 0;
console.log(JSON.stringify({ contract: 'ge-007-spawn', mutante: mutant || null, controle: controle || null, dentro, desvio, desvioComLimite, tocam, caixa, colisores: W.colliders.length }));
if (mutant) console.log(`MUTANTE ${mutant} ${ok ? 'SOBREVIVEU' : 'REPROVADO'}`);
if (controle) console.log(`CONTROLE ${controle} ${ok ? 'APROVADO' : 'REPROVADO'}`);
process.exitCode = ok ? 0 : 1;
