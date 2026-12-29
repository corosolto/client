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

async function viraNaSala(muda) {
  const l = lancador(muda);
  l.ctx.show('mp-panel');
  const entrada = l.ctx.mpEntrar(SALA);
  await passa(l, 'chega'); await entrada;
  await l.sockets[0].onPartida({ map: 'ferro_velho', partida: 2, yourTeam: 'E', yourEnt: 1, faccaoE: 'E', faccaoB: 'B', roster: [] });
  return l;
}
test('na virada para a partida 2 o código já está aqui: o jogo nasce e só então sai o pronto', async () => {
  const l = await viraNaSala();
  assert.deepEqual(l.nascidas, ['praca_poderes', 'ferro_velho']);
  assert.deepEqual([l.prontos, l.ctx.game.online, l.pedidos.length], [[2], true, 0]);
  assert.deepEqual([l.ctx.game.recebeu.mpFactory, l.ctx.game.recebeu.montaHud], [l.valor.makeNetcode, l.valor.montaHud]);
});

/* Sair do painel larga a entrada para sempre: reabrir não a traz de volta, e outra sala pode ser escolhida. */
const OUTRA = { id: 'sala-2', name: 'OUTRA' };
async function sai(depois = async () => {}, { onde = 'codigo', lobby } = {}) {
  const l = lancador(undefined, lobby);
  l.ctx.show('mp-panel'); await espera();
  let solta; l.trava[onde] = new Promise((ok) => { solta = ok; });
  const entrada = l.ctx.mpEntrar(SALA);
  await passa(l, onde === 'codigo' ? null : 'chega');
  l.ctx.show('main-menu'); await espera();
  l.trava[onde] = null;
  const nova = depois(l);
  await passa(l); solta(); await passa(l, 'chega'); await Promise.all([entrada, nova]);
  return { abertos: l.sockets.length, sockets: l.sockets.filter((s) => !s.fechado).map((s) => s.sala), nascidas: l.nascidas.length, telas: l.telas, estado: l.painel.dataset.s };
}
const reabre = (l) => l.ctx.abrirMultiplayer(), reabreEClicaEmB = async (l) => { await reabre(l); await l.ctx.mpEntrar(OUTRA); };
for (const [onde, nome] of [['codigo', 'o código'], ['ticket', 'o ticket'], ['conexao', 'a conexão']]) {
  test(`esperando ${nome}: quem sai e não volta não entra na sala`, async () => {
    const r = await sai(undefined, { onde });
    assert.deepEqual([r.sockets, r.nascidas, r.telas.at(-1)], [[], 0, 'main-menu']);
    assert.equal(r.abertos, onde === 'conexao' ? 1 : 0, 'só a conexão que já corria chega a abrir, e fecha');
  });
  test(`esperando ${nome}: quem sai e reabre sem clicar fica na lista, sem CONECTANDO preso`, async () => {
    const r = await sai(reabre, { onde });
    assert.deepEqual([r.sockets, r.nascidas, r.estado], [[], 0, 'on']);
  });
  test(`esperando ${nome}: quem sai, reabre e clica em outra sala entra só nela`, async () => {
    const r = await sai(reabreEClicaEmB, { onde });
    assert.deepEqual([r.sockets, r.nascidas], [['sala-2'], 1]);
  });
}

// MULTIPLAYER clicado de novo, com o painel aberto o tempo todo: a pessoa vê a lista e tem de ficar nela
async function clicaDeNovoEmMultiplayer(lobby) {
  const l = lancador(undefined, lobby);
  l.ctx.show('mp-panel'); await espera();
  const entrada = l.ctx.mpEntrar(SALA);
  await espera(); await l.ctx.abrirMultiplayer();
  await passa(l, 'chega'); await entrada;
  return { abertos: l.sockets.length, nascidas: l.nascidas.length, estado: l.painel.dataset.s };
}
test('reabrir a lista sem sair do painel larga a entrada', async () => {
  assert.deepEqual(await clicaDeNovoEmMultiplayer(), { abertos: 0, nascidas: 0, estado: 'on' });
});

/* A falha tarde, com B já conectando. Um clique a mais prova que a trava ainda é de B. */
async function falhaTarde(onde, lobby) {
  const l = lancador(undefined, lobby);
  l.ctx.show('mp-panel'); await espera();
  let quebra, conecta;
  l.trava[onde] = new Promise((_, falha) => { quebra = falha; });
  const a = l.ctx.mpEntrar(SALA);
  await passa(l, 'chega');
  l.ctx.show('main-menu'); await espera();
  l.trava.ticket = null; l.trava.conexao = new Promise((ok) => { conecta = ok; });
  await reabre(l);
  const b = l.ctx.mpEntrar(OUTRA);
  await passa(l);
  const antes = l.avisos.length, daB = l.sockets.filter((s) => s.sala === OUTRA.id).length;
  quebra(new Error('timeout')); await a; await passa(l);
  const avisosDeA = l.avisos.slice(antes).map((x) => x.texto), estado = l.painel.dataset.s;
  const c = l.ctx.mpEntrar({ id: 'sala-3', name: 'TERCEIRA' });
  await passa(l); conecta(); await passa(l, 'chega'); await Promise.all([b, c]);
  return { daB, avisosDeA, estado, sockets: l.sockets.map((s) => s.sala).filter((sala) => sala !== SALA.id), nascidas: l.nascidas.length };
}
for (const [onde, nome] of [['ticket', 'o ticket'], ['conexao', 'a conexão']]) {
  test(`${nome} da sala abandonada falha tarde: a sala nova segue única e sem aviso da velha`, async () => {
    assert.deepEqual(await falhaTarde(onde), { daB: 1, avisosDeA: [], estado: 'conectando', sockets: ['sala-2'], nascidas: 1 });
  });
}

test('servidor caído que volta sozinho não cancela quem espera no painel', async () => {
  const l = lancador(); let barrado = false;
  l.ctx.show('mp-panel'); await espera();
  const entrada = l.ctx.mpEntrar(SALA);
  await espera();
  l.ouvintes['cs-treta-multiplayer']({ cancelable: true, preventDefault: () => { barrado = true; } });
  await passa(l, 'chega'); await entrada;
  assert.deepEqual([barrado, l.sockets.length, l.nascidas.length], [true, 1, 1]);
});

// "voltar" do navegador com o aviso SALA CRIADA aberto esconde o painel e deixa o botão ENTRAR na tela
async function entraComPainelEscondido(lobby) {
  const l = lancador(undefined, lobby);
  l.ctx.show('main-menu'); await espera();
  const entrada = l.ctx.mpEntrar(SALA);
  await passa(l, 'chega'); await entrada;
  return l;
}
test('quem entra com o painel já escondido chega na sala', async () => {
  const l = await entraComPainelEscondido();
  assert.deepEqual([l.sockets.length, l.nascidas.length], [1, 1]);
});

test('os mutantes são vistos', async () => {
  const abreAntes = mutante('  try { await baixaPartida(); }\n', '  try { void baixaPartida().catch(() => {}); }\n');
  const l = await negada(ENTRADAS['criar ou escolher sala'], abreAntes);
  assert.deepEqual([l.sockets.length, l.prontos], [1, [2]]);
  const presa = await negada(ENTRADAS['criar ou escolher sala'], mutante('    if (largada()) return;\n    mpConectando = false;\n    if (no.online)', '    if (largada()) return;\n    if (no.online)'));
  presa.avisos.at(-1).denovo(); await passa(presa, 'chega');
  assert.equal(presa.sockets.length, 0, 'a trava ficou presa e o botão não tenta de novo');
  assert.equal((await viraNaSala(mutante('sfx, montaHud,', 'sfx, montaHud: sessao ? undefined : montaHud,'))).ctx.game.recebeu.montaHud, undefined);
  // a guarda antiga, que só olhava se o painel está escondido naquele instante
  const instante = mutante('largada = () => minha !== mpEntrada;', "largada = () => mpEl('mp-panel').classList.contains('hidden');");
  assert.notDeepEqual((await sai(reabre, { lobby: instante })).sockets, []);
  assert.equal((await entraComPainelEscondido(instante)).sockets.length, 0);
  const semVigia = mutante("if (painel.classList.contains('hidden')) mpLargarEntrada();", '');
  assert.notDeepEqual((await sai(undefined, { lobby: semVigia })).sockets, []);
  const semSoltar = mutante('mpEntrada += 1; mpConectando = false;', 'mpEntrada += 1;');
  assert.deepEqual((await sai(reabreEClicaEmB, { lobby: semSoltar })).sockets, [], 'a trava da sala abandonada segura a nova');
  const depoisDoTicket = mutante('  if (largada()) return;\n  const net', '  const net');
  assert.notDeepEqual((await sai(undefined, { onde: 'ticket', lobby: depoisDoTicket })).abertos, 0);
  const depoisDaConexao = mutante('  if (largada()) { net.close(); return; }\n', '');
  assert.notDeepEqual((await sai(undefined, { onde: 'conexao', lobby: depoisDaConexao })).sockets, []);
  const semReabrir = mutante('  mpLargarEntrada();\n  if (HUB_ENABLED)', '  if (HUB_ENABLED)');
  assert.equal((await clicaDeNovoEmMultiplayer(semReabrir)).abertos, 1);
  for (const [onde, falha] of [['ticket', "obterMpTicket('connect', no); }\n  catch {\n"], ['conexao', 'await net.connect(); }\n  catch (err) {\n']]) {
    const r = await falhaTarde(onde, mutante(`${falha}    if (largada()) return;\n`, falha));
    assert.notDeepEqual(r.avisosDeA, [], `${onde}: o erro da sala velha aparece por cima`);
    assert.deepEqual(r.sockets, ['sala-2', 'sala-3'], `${onde}: a trava da sala nova foi solta`);
  }
});

test('só mpEntrar abre sessão, e o código vem antes', () => {
  assert.equal(LOBBY.split('new NetClient(').length, 2);
  const entrar = LOBBY.slice(LOBBY.indexOf('async function mpEntrar('));
  assert.ok(entrar.indexOf('await baixaPartida()') > 0 && entrar.indexOf('await baixaPartida()') < entrar.indexOf('new NetClient('));
});
