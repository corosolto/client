// A partida desce por import(). Com a resposta segurada ou negada, o lançamento de verdade do main.js decide.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const MAIN = readFileSync(new URL('../public/js/main.js', import.meta.url), 'utf8');
const SOLTA = process.env.PARTIDA_SOLTA === '1';   // mutante: a busca antecipada sem catch
const trecho = (fonte, de, ate, inclui = false) => {
  const i = fonte.indexOf(de), f = fonte.indexOf(ate, i + de.length);
  assert.ok(i > 0 && f > i, `trecho do main.js encontrado: ${de}`);
  return fonte.slice(i, inclui ? f + ate.length : f);
};
const espera = () => new Promise((ok) => { setImmediate(ok); });

function lancador(muda = (t) => t) {
  const fonte = muda(MAIN);
  if (muda.nome && fonte === MAIN) throw new Error(`o mutante não encaixa: ${muda.nome}`);
  const lancamento = trecho(fonte, 'async function _startGame(', '\n  const modoEfetivoLancamento');
  const nascimento = trecho(fonte, '  const { Game, montaHud, makeNetcode } = await baixaPartida();', '/* RÉGUA:launch-race nascimento fim */', true);
  const pedidos = [], nascidas = [], telas = [], modais = [];
  const importa = (arquivo) => new Promise((ok, falha) => { pedidos.push({ arquivo, ok, falha }); });
  const nada = () => {};
  const ctx = vm.createContext({
    importa, console: { log: nada, warn: nada, error: nada }, AbortController, URLSearchParams, setTimeout,
    game: null, cenario: null, currentMap: 'praca_poderes', matchMode: 'rounds', mpSessao: null, telemetryGameContext: {},
    MAPS: { praca_poderes: {}, ferro_velho: {} }, matchRounds: () => 5, sanitizeRounds: Number, _lstat: { loaded: 0, pedacos: 0, phase: null },
    ehMapaJavaporcos: () => false, testMode: true, continuaPartida: false, navOnly: false, params: new URLSearchParams(),
    settings: {}, settingsDaPartida: {}, renderer: null, textures: null, sfx: { stopRound: nada }, camera3p: null, miraLente: null,
    playerSkinId: null, playerEyewearId: null, playerGloveId: null, playerWeaponSkins: {}, playerKnifeSkinId: null, side: 'E', faction: 'E', enemyFac: 'B',
    $: () => ({ value: '' }), TOUCH: false, matchRoster: null, matchWeapons: null, economia: false,
    recordMatchStats: nada, trainingEnabled: () => false, sendTrainingFrames: nada, location: { search: '' },
    hideLoading: () => telas.push('sem carregamento'), show: (id) => telas.push(id), clearTelemetryGameContext: nada, mpEncerrarSessao: nada,
    document: { pointerLockElement: null, fullscreenElement: null },
    __gameLaunch: { begin: nada, ready: nada, fail: (erro) => modais.push(erro.message) },
  });
  ctx.window = ctx;
  vm.runInContext([
    trecho(fonte, '/* RÉGUA:launch-race início', '/* RÉGUA:launch-race fim */', true),
    trecho(fonte, 'let _partidaDescendo = null;', '\nif (MOBILE_AUTO)'),
    trecho(fonte, 'async function startGame(', 'async function _startGame('),
    `${lancamento}\n  const sessao = null;\n${nascimento}\n}`,
    trecho(fonte, 'function quitToMenu() {', '\n}\n', true),
    'Object.assign(window, { startGame, quitToMenu, adiantaPartida });',
  ].join('\n').replaceAll("import('./", "importa('./"), ctx);
  class Game { constructor(o) { this.mapa = o.mapId; nascidas.push(o.mapId); } dispose() {} }
  const chega = () => pedidos.splice(0).forEach((p) => p.ok({ Game, montaHud: nada, makeNetcode: nada }));
  const cai = () => pedidos.splice(0).forEach((p) => p.falha(new TypeError('Failed to fetch dynamically imported module')));
  return { ctx, pedidos, nascidas, telas, modais, chega, cai };
}
const mutante = (de, para) => Object.assign((t) => t.replace(de, para), { nome: de });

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

test('os mutantes são vistos', { skip: SOLTA }, async () => {
  // a guarda vem em dobro (sinal e número do lançamento): só sem as duas a partida velha nasce
  const semGuarda = Object.assign((t) => t.replaceAll('introAbort.signal.aborted', 'false').replaceAll('lancamentoPerdeu(meuLancamento)', 'false'), { nome: 'lancamentoPerdeu' });
  assert.notDeepEqual((await voltaAoMenu(semGuarda)).nascidas, []);
  assert.notDeepEqual((await mudaDeMapa(semGuarda)).nascidas, ['ferro_velho']);
  assert.equal((await rede(mutante('_partidaDescendo = null; throw erro;', 'throw erro;'))).pediu, 0, 'falha guardada');
  const solta = spawnSync(process.execPath, ['--test', '--test-reporter=tap', fileURLToPath(import.meta.url)], { env: { ...process.env, NODE_TEST_CONTEXT: undefined, PARTIDA_SOLTA: '1' }, encoding: 'utf8' });
  assert.ok(solta.status !== 0 && /^not ok .* sem rede/m.test(solta.stdout), 'rejeição solta');
});
