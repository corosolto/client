import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { codigoDaPagina } from '../tools/eval/lib/codigo-da-pagina.mjs';

/* #1383: a queda do socket no meio do preload zera `mpSessao`; o roster tem que sair da sessão
   que o lançamento capturou, não do global. */
const main = codigoDaPagina();
const ini = main.indexOf('function rosterDoServidor(');
const fim = main.indexOf('\n}\n', ini);
assert.ok(ini > 0 && fim > ini, 'rosterDoServidor não encontrado no código da página');

test('roster usa a sessão capturada mesmo depois da queda', () => {
  const ctx = vm.createContext({ mpSessao: null, CHARACTERS: [{ id: 'a' }, { id: 'b' }] });
  vm.runInContext(main.slice(ini, fim + 2), ctx);
  const sessao = { net: { yourEnt: 1, meta: { roster: [
    { id: 1, team: 'E', char: 'a' }, { id: 2, team: 'E', char: 'b' }, { id: 3, team: 'B', char: 'a' },
  ] } } };
  const chamada = main.match(/\?\s*rosterDoServidor\(([^)]*)\)/)[1];
  assert.equal(chamada.split(',')[0].trim(), 'sessao', '_startGame passa a sessão capturada');
  const r = vm.runInContext('rosterDoServidor', ctx)(sessao, 'E', 'a');
  assert.deepEqual(r.allyDefs.map((d) => d.id), ['b']);
  assert.deepEqual(r.enemyDefs.map((d) => d.id), ['a']);
});

test('lançamento usa sua sessão após desconexão durante o preload', async () => {
  const inicio = main.indexOf('async function _startGame(');
  const fimRoster = main.indexOf('\n  // Operação Flávio: VIP', inicio);
  assert.ok(inicio > 0 && fimRoster > inicio, 'trecho do lançamento até o roster encontrado');
  let liberarMapa, descartes = 0;
  const preload = new Promise((resolve) => { liberarMapa = resolve; });
  const noop = () => {};
  const sessao = { net: { yourEnt: 1, meta: { teamSize: 2, roster: [
    { id: 1, team: 'E', char: 'a' }, { id: 2, team: 'E', char: 'b' },
    { id: 3, team: 'B', char: 'desconhecido', skinId: 'skin', eyewearId: 'oculos' },
  ] } } };
  const ctx = vm.createContext({ mpSessao: sessao, CHARACTERS: [{ id: 'a' }, { id: 'b' }],
    pingPresencaConta: noop, noteLoginPromptMatch: noop,
    host: { medicao: { partidaAbrindo: noop, escolhasDaPartida: noop } }, contextoPartida: {}, game: null,
    descartaJogo: () => { descartes++; },
    ladoOnline: (lado) => lado, resolvePlayerSide: (lado) => lado,
    currentEnemyFaction: 'B', currentMap: 'teste', matchMode: 'rounds', matchRounds: () => null, settings: { pinnedChars: [] },
    modoEfetivoAtual: () => 'rounds', menuMusica: { para: noop }, show: noop,
    testMode: true, loadingStage: { hide: noop }, dockLoadingCharacter: noop,
    document: { getElementById: () => null }, showLoading: noop, frase: () => '',
    MAPS: { teste: { name: 'Teste' } }, comMapaCarregado: () => preload,
    sfxReady: Promise.resolve(), defineHora: noop, adiantaPartida: noop,
  });
  vm.runInContext(`${main.slice(ini, fim + 2)}\n${main.slice(inicio, fimRoster)}\nreturn matchRoster;\n}`, ctx);
  const partida = vm.runInContext("_startGame(1, 'E', 'a', 'B', true)", ctx);
  ctx.mpSessao = null;
  liberarMapa({});
  const roster = JSON.parse(JSON.stringify(await partida));
  assert.equal(descartes, 1);
  assert.deepEqual(roster.allyDefs.map((d) => d.id), ['b']);
  assert.deepEqual(roster.enemyDefs.map((d) => d.id), ['a']);
  assert.equal(roster.enemyDefs[0].skinId, 'skin');
  assert.equal(roster.enemyDefs[0].eyewearId, 'oculos');
});
