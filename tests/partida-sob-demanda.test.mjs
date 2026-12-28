// A partida desce por import(). Com a resposta segurada ou negada, o lançamento de verdade do main.js decide.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { espera, lancador, mutante } from '../tools/eval/lib/lancamento-do-main.mjs';

const SOLTA = process.env.PARTIDA_SOLTA === '1';   // mutante: a busca antecipada sem catch

async function voltaAoMenu(muda) {
  const l = lancador(muda), jogar = l.ctx.startGame('E', 'a', 'B');
  await espera();
  l.ctx.quitToMenu();
  l.chega(); await jogar;
  return l;
}
async function mudaDeMapa(muda) {
  const l = lancador(muda), primeira = l.ctx.startGame('E', 'a', 'B');
  await espera();
  l.ctx.currentMap = 'ferro_velho';
  const segunda = l.ctx.startGame('E', 'a', 'B');
  await espera();
  l.chega(); await Promise.all([primeira, segunda]);
  return l;
}
// rejeição solta não precisa de conta: o node:test já reprova o teste em que ela aparece
async function rede(muda) {
  const l = lancador(muda);
  l.ctx.adiantaPartida(); l.cai(); await espera();
  const buscaCalada = !l.telas.length && !l.modais.length;
  const jogar = l.ctx.startGame('E', 'a', 'B');
  await espera(); l.cai(); await espera(); l.cai(); await jogar;
  const depois = { telas: [...l.telas], modais: l.modais.length, game: l.ctx.game };
  const outra = l.ctx.startGame('E', 'a', 'B');
  await espera();
  const pediu = l.pedidos.length;
  l.chega(); await outra; await espera();
  return { ...l, buscaCalada, depois, pediu };
}

test('quem volta ao menu antes de o código chegar não vê a partida começar', async () => {
  const l = await voltaAoMenu();
  assert.deepEqual(l.nascidas, []);
  assert.equal(l.ctx.game, null);
  assert.equal(l.telas.at(-1), 'main-menu');
});

test('trocar de mapa e jogar de novo durante a descida abre só a última escolha', async () => {
  const l = await mudaDeMapa();
  assert.deepEqual(l.nascidas, ['ferro_velho']);
  assert.equal(l.ctx.game.mapa, 'ferro_velho');
});

test('dois cliques em Jogar pedem o código uma vez e abrem uma partida', async () => {
  const l = lancador(), cliques = [l.ctx.startGame('E', 'a', 'B'), l.ctx.startGame('E', 'a', 'B')];
  await espera();
  assert.equal(l.pedidos.length, 3);
  l.chega(); await Promise.all(cliques);
  assert.equal(l.nascidas.length, 1);
});

test('sem rede a busca antecipada cala, o lançamento volta ao menu com o aviso e o próximo clique busca de novo', async () => {
  const r = await rede(SOLTA ? mutante(/baixaPartida\(\)\.catch\(\(erro\) => console\.warn\([^;]*\)\);/, 'baixaPartida();') : undefined);
  assert.ok(r.buscaCalada, 'a busca antecipada mexeu na tela');
  assert.equal(r.depois.telas.at(-1), 'main-menu');
  assert.deepEqual([r.depois.modais, r.depois.game], [1, null]);
  assert.equal(r.pediu, 3);
  assert.equal(r.nascidas.length, 1);
});

async function soABuscaFalha(muda) {
  const l = lancador(muda);
  l.ctx.adiantaPartida(); l.cai(); await espera();
  const jogar = l.ctx.startGame('E', 'a', 'B');
  await espera(); l.chega(); await jogar;
  return l;
}

test('a busca antecipada falha e o primeiro clique em Jogar abre a partida', async () => {
  const l = await soABuscaFalha();
  assert.deepEqual([l.nascidas, l.modais, l.telas.includes('main-menu')], [['praca_poderes'], [], false]);
});

test('os mutantes são vistos', { skip: SOLTA }, async () => {
  // a guarda vem em dobro (sinal e número do lançamento): só sem as duas a partida velha nasce
  const semGuarda = Object.assign((t) => t.replaceAll('introAbort.signal.aborted', 'false').replaceAll('lancamentoPerdeu(meuLancamento)', 'false'), { nome: 'lancamentoPerdeu' });
  assert.notDeepEqual((await voltaAoMenu(semGuarda)).nascidas, []);
  assert.notDeepEqual((await mudaDeMapa(semGuarda)).nascidas, ['ferro_velho']);
  assert.equal((await rede(mutante('_partidaDescendo = null; throw erro;', 'throw erro;'))).pediu, 0, 'falha guardada');
  assert.deepEqual((await soABuscaFalha(mutante('_partidaDescendo = null; throw erro;', 'throw erro;'))).nascidas, [], 'falha guardada no primeiro clique');
  const solta = spawnSync(process.execPath, ['--test', '--test-reporter=tap', fileURLToPath(import.meta.url)], { env: { ...process.env, NODE_TEST_CONTEXT: undefined, PARTIDA_SOLTA: '1' }, encoding: 'utf8' });
  assert.ok(solta.status !== 0 && /^not ok .* sem rede/m.test(solta.stdout), 'rejeição solta');
});
