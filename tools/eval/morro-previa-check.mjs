import assert, { AssertionError } from 'node:assert/strict';
import { readFileSync, writeSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Game, MAP_IDS, carregaMapa, initTextures, pickMatchRoster, renderer, seedRandom, sfx } from './harness.mjs';
import { cenarioDaUrl } from '../../public/js/cenarios.js';
import { resolveMapId } from '../../public/js/maps.js';

const AQUI = fileURLToPath(import.meta.url);
const MUTANTE = process.argv.find(a => a.startsWith('--mutante='))?.slice('--mutante='.length) || '';
const MUTANTES = new Set(['grade-partida', 'erro-deliberado']);

function falhaDaGrade(r) {
  if (r.error || r.signal || r.status !== 1) return false;
  const stderr = String(r.stderr || '');
  if (/(SyntaxError|ReferenceError|TypeError)/.test(stderr)) return false;
  const linhas = stderr.split('\n').filter(l => l.startsWith('{'));
  if (linhas.length !== 1) return false;
  let falha;
  try { falha = JSON.parse(linhas[0]); } catch { return false; }
  return falha.ferramenta === 'morro-previa-check' && falha.erro === 'AssertionError'
    && falha.mutante === 'grade-partida' && /^grade-partida: /.test(String(falha.clausula || ''));
}

function roda(args) {
  return spawnSync(process.execPath, [AQUI, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function autotesteDaValidacao() {
  const valida = {
    status: 1, signal: null, error: undefined,
    stderr: JSON.stringify({ ferramenta: 'morro-previa-check', erro: 'AssertionError', mutante: 'grade-partida', clausula: 'grade-partida: 60 de 66 nós' }) + '\n',
  };
  assert.ok(falhaDaGrade(valida), 'validação recusou controle positivo');
  const negativos = [
    { ...valida, status: 0 }, { ...valida, status: 2 }, { ...valida, status: null },
    { ...valida, signal: 'SIGTERM' }, { ...valida, error: new Error('spawn') },
    { ...valida, stderr: '' },
    { ...valida, stderr: 'Error: falha deliberada de boot\n' },
    { ...valida, stderr: valida.stderr + 'TypeError: erro de boot\n' },
    { ...valida, stderr: valida.stderr + '\n' + valida.stderr },
    { ...valida, stderr: JSON.stringify({ ferramenta: 'morro-previa-check', erro: 'Error', mutante: 'grade-partida', clausula: 'erro deliberado' }) + '\n' },
    { ...valida, stderr: JSON.stringify({ ferramenta: 'morro-previa-check', erro: 'AssertionError', mutante: 'grade-partida', clausula: 'outra cláusula' }) + '\n' },
    { ...valida, stderr: JSON.stringify({ ferramenta: 'morro-previa-check', erro: 'AssertionError', mutante: 'outro', clausula: 'grade-partida: x' }) + '\n' },
  ];
  negativos.forEach((r, i) => assert.ok(!falhaDaGrade(r), 'validação aceitou falso positivo ' + i));
}

function driverMutantes() {
  autotesteDaValidacao();
  const nominal = roda([]);
  assert.ok(!nominal.error && !nominal.signal && nominal.status === 0,
    'nominal falhou: status=' + nominal.status + '\n' + String(nominal.stderr || '').slice(-1200));
  const mutante = roda(['--mutante=grade-partida']);
  assert.ok(falhaDaGrade(mutante),
    'mutante grade-partida não reprovou na cláusula própria: status=' + mutante.status + '\n' + String(mutante.stderr || '').slice(-1200));
  const erro = roda(['--mutante=erro-deliberado']);
  assert.ok(!erro.error && !erro.signal && erro.status === 2,
    'erro deliberado não saiu 2: status=' + erro.status + '\n' + String(erro.stderr || '').slice(-1200));
  assert.ok(!falhaDaGrade(erro), 'erro deliberado seria aceito como mutante morto');
  writeSync(1, 'morro-previa-check --mutantes OK: nominal 0 + grade-partida AssertionError na cláusula própria + erro deliberado recusado\n');
}

if (process.argv.includes('--mutantes')) {
  try { driverMutantes(); } catch (e) { console.error(e?.stack || e); process.exit(2); }
  process.exit(0);
}
if (MUTANTE && !MUTANTES.has(MUTANTE)) {
  console.error('mutante desconhecido: ' + MUTANTE);
  process.exit(2);
}

async function main() {
if (MUTANTE === 'erro-deliberado') throw new Error('erro deliberado antes da cláusula da grade');
const scenarioKey = 'beco-do-mercado';
const cenario = cenarioDaUrl('?cenario=' + scenarioKey);
assert.ok(cenario, 'O cenário GE-007 precisa abrir o Beco do Mercado');
assert.equal(cenarioDaUrl('?cenario=' + scenarioKey + '&sala=teste'), null);
assert.ok(!MAP_IDS.includes(cenario.map));
assert.notEqual(resolveMapId(cenario.map), cenario.map);
assert.equal(resolveMapId(cenario.map, cenario), cenario.map);
assert.notEqual(resolveMapId(cenario.map, {...cenario}), cenario.map);
const module = await carregaMapa(cenario.map, cenario);
const file = readFileSync(new URL('../../public/mapas/previa/trecho-beco-do-mercado.glb', import.meta.url));
const sha256 = createHash('sha256').update(file).digest('hex');
assert.equal(sha256, '92c3d6eb291df9bbbae805b445804391f12247862e7558aa4e1796c66d5deed2');
await module.preloadBecoDoMercado(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
seedRandom(12591);
const game = new Game({
  renderer, sfx, textures: initTextures(), cenario, mapId: cenario.map,
  settings: { quality: 'low', difficulty: 'easy', allyBots: 1, enemyBots: 0, sens: 1 },
  playerCharId: cenario.character, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B',
  matchRoster: pickMatchRoster('E', 'B', {allies:1,enemies:0}, cenario.character),
  testMode: true, nickname: 'Prova local', onQuit() {}, onMatchEnd() {},
});
game.start();
assert.equal(game.cenario, cenario);
assert.equal(game._roundsMax, 1);
const { world } = game;
const player = game.player;
assert.deepEqual(player.pos.toArray(), [cenario.x, cenario.y, cenario.z]);
assert.ok(world.colliders.length > 0);
const { nodes, adj } = world.waypoints;
if (MUTANTE === 'grade-partida') {
  for (let i=0;i<adj.length;i++) adj[i] = adj[i].filter(j => (nodes[i].x<0) === (nodes[j].x<0));
}
const spawn = world.nearestWaypoint(cenario.x, cenario.z, cenario.y);
const visited = new Set([spawn]);
const pending = [spawn];
while (pending.length) for (const id of adj[pending.pop()]) {
  if (!visited.has(id)) { visited.add(id); pending.push(id); }
}
assert.equal(visited.size, nodes.length, `grade-partida: ${visited.size} de ${nodes.length} nós alcançáveis a partir do spawn`);
assert.ok(nodes.some(node => node.y >= 2.4 - 1e-5));
const position = point => [point.x, point.y, point.z];
const probes = [
  ['parede', { x:-4.6, y:2.4, z:-15.15 }],
  ['mureta', { x:-5.15, y:1.28, z:-9 }],
  ['borda', { x:4.9, y:2.4, z:-13.03 }],
];
const testedColliders = [];
for (const [tipo, point] of probes) {
  const pos={...point};
  game._collide(pos, .38, world.colliders.filter(c => c.tipo===tipo));
  const displacement=Math.hypot(pos.x-point.x,pos.z-point.z);
  assert.ok(displacement>.04, `colisor ${tipo} sem resposta`);
  testedColliders.push({ tipo, antes:position(point), depois:position(pos), displacement });
}
const stairs=world.colliders.filter(c=>c.tipo==='degrau').sort((a,b)=>a.maxY-b.maxY);
assert.equal(stairs.length,15);
assert.ok(stairs.every((step,index)=>Math.abs(step.maxY-.16*(index+1))<1e-5));
assert.ok(Math.abs(world.ceilingHeightAt(0,-14.1,2.4,0)-4.7)<1e-5);

for (const item of [...Object.entries(world.spawns).flatMap(([team, list]) => list.map(s => ({...s, team}))), cenario]) {
  const pos = { x: item.x, y: world.groundHeightAt(item.x,item.z), z:item.z };
  const expected = position(pos);
  game._collide(pos, .38);
  assert.deepEqual(position(pos), expected, 'spawn livre com o raio real');
}
assert.equal(game.bots.length, 1);
const bot = game.bots[0], botStart = bot.pos.toArray(), goal = world.pontos.encontro;
let botArrived;
const trace = [];
function tick() {
  game.update(1/60,false);
  if (!botArrived && Math.hypot(bot.pos.x-goal.x,bot.pos.z-goal.z)<=.75 && Math.abs(bot.pos.y-goal.y)<.2) {
    botArrived={t:game.time, pos:bot.pos.toArray(), path:bot.path};
  }
}
function key(code, pressed) {
  game[pressed ? '_kd' : '_ku']({ code, repeat:false, preventDefault(){} });
}
function go(code, until) {
  key(code,true);
  for (let frame=0; frame<900 && !until(); frame++) {
    tick();
    if (frame%6===0) trace.push({code,t:game.time,pos:player.pos.toArray(),grounded:player.grounded});
  }
  assert.ok(until(), `${code}: ${player.pos.toArray()}`);
  key(code,false);
  for (let frame=0;frame<24;frame++) tick();
}
for(let i=0;i<450&&game.state!=='live';i++) tick();
assert.equal(game.state,'live');
key('KeyE',true);
key('KeyE',false);
assert.equal(game.objective.state.fase,'encontro');
go('KeyW',()=>player.pos.z<=-13.95);
assert.ok(Math.abs(player.pos.y-2.4)<1e-4);
go('KeyD',()=>player.pos.x>=4.96);
const exit=player.pos.toArray();
go('KeyA',()=>player.pos.x<=-6.37);
go('KeyS',()=>player.pos.z>=-4.1);
assert.ok(Math.abs(player.pos.y)<1e-4);
go('KeyW',()=>player.pos.z<=-13.95);
go('KeyD',()=>player.pos.x>=4.96);
for (let frame=0;frame<1800&&!botArrived;frame++) tick();
assert.ok(botArrived, `bot parou em ${bot.pos.toArray()} (rota ${bot.path})`);
key('KeyE',true);
key('KeyE',false);
assert.equal(game.state,'roundEnd');
assert.equal(game.objective.state.winner,'E');
assert.equal(game.roundsWon.E,1);
for (let frame=0;frame<350&&game.state!=='matchEnd';frame++) tick();
assert.equal(game.state,'matchEnd');
console.log(JSON.stringify({ sha256, nav: { reachable: visited.size, nodes, adj },
  colliders: world.colliders, testedColliders, botStart, botArrived, exit, trace, result: game.objective.state }, null, 2));
}

try {
  await main();
  process.exit(0);
} catch (e) {
  if (e instanceof AssertionError) {
    writeSync(2, JSON.stringify({ ferramenta: 'morro-previa-check', erro: 'AssertionError', mutante: MUTANTE || null, clausula: e.message }) + '\n');
    process.exit(1);
  }
  console.error(e);
  writeSync(2, JSON.stringify({ ferramenta: 'morro-previa-check', erro: e?.name || 'infra', mutante: MUTANTE || null, clausula: e?.message || String(e) }) + '\n');
  process.exit(2);
}
