// A sala só abre depois que o código da partida chegou. Antes disso o nó receberia `pronto` de quem não tem jogo.
import assert from 'node:assert/strict';
import test from 'node:test';
import { espera, lancador, LOBBY, mutante } from '../tools/eval/lib/lancamento-do-main.mjs';

const SALA = { id: 'sala-1', name: 'SALA' }, NO = { nome: 'Teste', ping: 1, online: true, url: 'wss://teste/ws' };
const passa = async (l, resolve) => { for (let i = 0; i < 6; i += 1) { await espera(); if (resolve) l[resolve](); } };
// a partida 2 chega na sala que tiver aberto, com o código ainda no caminho
const vira = async (l) => { void l.sockets[0]?.onPartida({ map: 'ferro_velho', partida: 2, yourTeam: 'E', yourEnt: 1, faccaoE: 'E', faccaoB: 'B', roster: [] }); await espera(); };

const ENTRADAS = {
  'criar ou escolher sala': (l) => l.ctx.mpEntrar(SALA),
  'reconectar': (l) => l.ctx.mpTentarReconectar(SALA, NO, 'E'),
};

async function negada(entra, lobby) {
  const l = lancador(undefined, lobby);
  l.ctx.show('mp-panel');
  const entrada = entra(l);
  await espera(); await vira(l);
  await passa(l, 'cai'); await entrada;
  return l;
}

for (const [nome, entra] of Object.entries(ENTRADAS)) {
  test(`${nome}: código recusado não abre sala, não manda pronto e deixa tentar de novo`, async () => {
    const l = await negada(entra);
    assert.deepEqual([l.sockets.length, l.prontos, l.ctx.mpSessao], [0, [], null]);
    assert.equal(l.telas.at(-1), 'mp-panel');
    assert.match(l.avisos.at(-1).texto, /baixar a partida/);
    l.avisos.at(-1).denovo();   // o botão TENTAR DE NOVO do aviso
    await passa(l, 'chega');
    assert.deepEqual([l.sockets.length, l.nascidas.length], [1, 1]);
  });

  test(`${nome}: código segurado não abre sala; quando chega, abre uma`, async () => {
    const l = lancador();
    l.ctx.show('mp-panel');
    const entrada = entra(l), clique = l.ctx.mpEntrar(SALA);
    await passa(l); await vira(l);
    assert.deepEqual([l.sockets.length, l.prontos], [0, []]);
    await passa(l, 'chega'); await Promise.all([entrada, clique]);
    assert.deepEqual([l.sockets.length, l.nascidas.length], [1, 1]);
  });
}

test('na virada para a partida 2 o código já está aqui: o jogo nasce e só então sai o pronto', async () => {
  const l = lancador();
  l.ctx.show('mp-panel');
  const entrada = l.ctx.mpEntrar(SALA);
  await passa(l, 'chega'); await entrada;
  await l.sockets[0].onPartida({ map: 'ferro_velho', partida: 2, yourTeam: 'E', yourEnt: 1, faccaoE: 'E', faccaoB: 'B', roster: [] });
  assert.deepEqual(l.nascidas, ['praca_poderes', 'ferro_velho']);
  assert.deepEqual([l.prontos, l.ctx.game.online, l.pedidos.length], [[2], true, 0]);
  assert.equal(l.ctx.game.recebeu.mpFactory, l.valor.makeNetcode);
});

test('quem sai do painel com o código no caminho não é jogado na sala', async () => {
  const l = lancador();
  l.ctx.show('mp-panel');
  const entrada = l.ctx.mpEntrar(SALA);
  await espera(); l.ctx.show('main-menu');
  await passa(l, 'chega'); await entrada;
  assert.deepEqual([l.sockets.length, l.nascidas.length], [0, 0]);
});

test('os mutantes são vistos', async () => {
  const abreAntes = mutante('  try { await baixaPartida(); }\n', '  try { void baixaPartida().catch(() => {}); }\n');
  const l = await negada(ENTRADAS['criar ou escolher sala'], abreAntes);
  assert.deepEqual([l.sockets.length, l.prontos], [1, [2]]);
  const presa = await negada(ENTRADAS['criar ou escolher sala'], mutante('  catch {\n    mpConectando = false;\n    if (no.online)', '  catch {\n    if (no.online)'));
  presa.avisos.at(-1).denovo(); await passa(presa, 'chega');
  assert.equal(presa.sockets.length, 0, 'a trava ficou presa e o botão não tenta de novo');
});

test('só mpEntrar abre sessão, e o código vem antes', () => {
  assert.equal(LOBBY.split('new NetClient(').length, 2);
  const entrar = LOBBY.slice(LOBBY.indexOf('async function mpEntrar('));
  assert.ok(entrar.indexOf('await baixaPartida()') > 0 && entrar.indexOf('await baixaPartida()') < entrar.indexOf('new NetClient('));
});
