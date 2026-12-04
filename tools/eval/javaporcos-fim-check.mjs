// Com vencedor declarado, javali não anda, não come, não saqueia e não toma setor. Antes do fim, come normalmente.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
const GUARDA = 'if (this.state.winner) {\n      bot.vel';
const CORPO = 'if (this.state.winner) {\n      bot.vel.set(0, 0, 0);\n      this.aterrar(bot);\n      this.atualizaVisual(bot);\n      return true;';
const PARADO = ['comida', 'loja', 'setores', 'lugar'];
const guarda = cond => [GUARDA, `if (${cond}) {\n      bot.vel`];
const corpo = (de, para = '') => [CORPO, CORPO.replace(de, para)];
const em = (...casos) => casos.flatMap(c => PARADO.map(p => `${c}:${p}`));
const so = (...chaves) => chaves;
// [trecho, troca, cenários que rodam, cláusulas que têm de falhar — nem mais, nem menos]
const I = 'invasao_javaporcos/';
const MUTANTES = {
  'sem-guarda': [...guarda('false'), [I + 'vitoria', I + 'derrota', I + 'B', I + 'empate'], em(I + 'vitoria', I + 'derrota', I + 'B', I + 'empate')],
  'so-vitoria': [...guarda("this.state.winner === 'E'"), [I + 'vitoria', I + 'derrota'], em(I + 'derrota')],
  'so-derrota': [...guarda("this.state.winner === 'J'"), [I + 'vitoria', I + 'derrota'], em(I + 'vitoria')],
  'sem-B': [...guarda("this.state.winner && this.state.winner !== 'B'"), [I + 'vitoria', I + 'B', I + 'empate'], em(I + 'B')],
  'sem-empate': [...guarda("this.state.winner && this.state.winner !== 'draw'"), [I + 'vitoria', I + 'B', I + 'empate'], em(I + 'empate')],
  'sem-dedicado': [...guarda('this.state.winner && !this.game.dedicated'), [I + 'vitoria', I + 'dedicado'], em(I + 'dedicado')],
  'sem-ariete': [...guarda("this.state.winner && bot._boarType !== 'ariete'"), [I + 'vitoria', I + 'ariete'], so(I + 'ariete:ariete', I + 'ariete:setores')],
  'congela-antes': [...guarda('true'), [I + 'vitoria'], so(I + 'vitoria:come-antes')],
  'congela-cliente': ['    if (this.game.online && !this.game.dedicated) {\n      this.game._mp?.updateRemoteBot', '    if (this.state.winner && this.game.online && !this.game.dedicated) return true;\n    if (this.game.online && !this.game.dedicated) {\n      this.game._mp?.updateRemoteBot', ['contrato'], so('contrato:cliente')],
  'sem-velocidade': [...corpo('      bot.vel.set(0, 0, 0);\n'), ['contrato'], so('contrato:velocidade')],
  'sem-aterrar': [...corpo('      this.aterrar(bot);\n'), ['contrato'], so('contrato:aterrar')],
  'sem-visual': [...corpo('      this.atualizaVisual(bot);\n'), ['contrato'], so('contrato:visual')],
  'devolve-false': [...corpo('return true', 'return false'), ['contrato'], so('contrato:devolve-true')],
  'engole-outros': ["if (bot._objectiveNpc !== 'javaporco') return false;", "if (bot._objectiveNpc !== 'javaporco') return true;", ['contrato'], so('contrato:devolve-false')],
  'winner-preso': ['prepareRound() {\n    this.state = this.novaHorda();', 'prepareRound() {\n    const preso = this.state.winner; this.state = this.novaHorda(); this.state.winner = preso;', ['nova'], so('nova:winner', 'nova:anda')],
};
const mutante = process.argv.find(a => a.startsWith('--mutante='))?.slice(10) || '';
assert.ok(!mutante || MUTANTES[mutante], 'mutante desconhecido');
if (mutante) {
  const url = new URL('../../public/js/mode_javaporcos.js', import.meta.url), fonte = readFileSync(url, 'utf8');
  const [de, para] = MUTANTES[mutante];
  assert.equal(fonte.split(de).length, 2, 'mutação não achou trecho único');
  assert.notEqual(de, para, 'mutação não muda nada');
  register(`data:text/javascript,${encodeURIComponent(`const alvo=${JSON.stringify(url.href)},source=${JSON.stringify(fonte.replace(de, () => para))};
export async function load(u,c,n){return u.split('?')[0]===alvo?{format:'module',source,shortCircuit:true}:n(u,c);}`)}`);
}
const { bootGame, initTextures } = await import('./harness.mjs');
const DT = 1 / 60, POS_FIM = 8 * 60;
const vermelhas = [];
const teste = (chave, fn) => {
  try { fn(); console.log('✓ FIM ' + chave); } catch (e) {
    vermelhas.push({ chave, regra: e instanceof assert.AssertionError });
    console.log(`✗ FIM ${chave}: ${String(e.message).split('\n')[0]}`);
  }
};
const VENCEDOR = { vitoria: 'E', derrota: 'J', dedicado: 'E', ariete: 'E', B: 'B', empate: 'draw' };

function montar(mapa, fim) {
  const tripla = fim === 'B' || fim === 'empate';
  const settings = tripla ? { javaporcos: { times: 3, fim: 'tempo', minutos: 30 } } : {};
  const g = bootGame(mapa, { textures: initTextures(), seed: 77, settings }), m = g.objective;
  const eventos = []; m.emitir = k => eventos.push(k);
  while (g.state !== 'live') g.update(DT, false);
  if (fim === 'dedicado') g.dedicated = true;
  const s = m.state;
  const humanos = g.combatants.filter(c => !c._objectiveNpc);
  for (const c of humanos) c.hp = 1e6;
  s.wave = 7; s.phase = 'prep'; s.prepLeft = DT;
  g.update(DT, false);
  let n = 0; while (s.alive.length < 2 && n++ < 120) g.update(DT, false);
  s.remaining = 0;
  if (fim === 'ariete') s.alive.push({ id: '8.23', type: 'ariete', entrance: 0, hp: 760, damage: {} });
  const longe = f => Math.min(...humanos.map(h => Math.hypot(h.pos.x - f.x, h.pos.z - f.z)));
  const maisLonge = lista => lista.slice().sort((a, b) => longe(b) - longe(a))[0];
  const loja = maisLonge(g.world.foodSpots.filter(f => f.loja));
  const comida = maisLonge(g.world.foodSpots.filter(f => !f.loja && Math.hypot(f.x - loja.x, f.z - loja.z) > 16));
  const bots = s.alive.slice(0, 2).map(a => m.slots.get(a.id));
  for (const [k, f] of [comida, loja].entries()) {
    bots[k].pos.set(f.x, g.world.groundHeightAt(f.x, f.z, 0), f.z);
    s.foodHp[f.id] = f.hp;
  }
  for (let k = 0; k < 18; k++) { s.combatLeft = 5; g.update(DT, false); }
  const ariete = fim === 'ariete' ? m.slots.get('8.23') : null;
  const foto = () => ({ comida: s.foodHp[comida.id], loja: s.foodHp[loja.id], controle: JSON.stringify(s.controle), hits: eventos.filter(k => k === 'FOOD_HIT').length, pos: bots.map(b => [b.pos.x, b.pos.z]), ariete: ariete && [ariete.pos.x, ariete.pos.z] });
  return { g, m, s, humanos, bots, ariete, loja, comida, antes: foto(), foto };
}

function acabar({ g, m, s, humanos, ariete }, fim) {
  if (fim === 'derrota') for (const c of humanos) { c.alive = false; c.hp = 0; c.respawnAt = Infinity; }
  else if (fim === 'B' || fim === 'empate') {
    s.territorio = { E: fim === 'B' ? .1 : .4, B: fim === 'B' ? .8 : .4, J: .1 };
    s.teamKills = { E: 3, B: 3, J: 0 };
    s.clock = m.regras.segundos;
  } else s.combatLeft = DT / 2;
  if (ariete) { ariete._boarDashLivre = 0; assert.ok(m.investir(ariete, { kind: 'jogador', distance: 6 }, g.time), 'ariete não investiu'); }
}

function partida(mapa, fim) {
  const caso = `${mapa}/${fim}`;
  let r, noFim, depois;
  teste(`${caso}:montagem`, () => {
    r = montar(mapa, fim); acabar(r, fim);
    r.g.update(DT, false); noFim = r.foto();
    assert.equal(r.s.winner, VENCEDOR[fim]); assert.equal(r.g.state, 'roundEnd');
    assert.ok(noFim.comida > 0 && noFim.loja > 0, 'não sobrou comida ou loja para medir');
    assert.ok(r.bots.every(b => b._boarId && b.alive), 'javali sumiu');
    if (r.ariete) assert.ok(r.ariete._boarDashAte > r.g.time, 'investida não estava em curso');
    for (let k = 0; k < POS_FIM; k++) r.g.update(DT, false);
    depois = r.foto();
  });
  if (!depois) return;
  const { antes, comida, loja } = r;
  teste(`${caso}:come-antes`, () => assert.ok(antes.comida < comida.hp && antes.loja < loja.hp, 'antes do fim o javali deixou de comer'));
  teste(`${caso}:comida`, () => assert.equal(depois.comida, noFim.comida));
  teste(`${caso}:loja`, () => assert.equal(depois.loja, noFim.loja));
  teste(`${caso}:setores`, () => { assert.equal(depois.controle, noFim.controle); assert.equal(depois.hits, noFim.hits); });
  const parado = (a, b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < .01, 'andou');
  teste(`${caso}:lugar`, () => depois.pos.forEach((p, i) => parado(p, noFim.pos[i])));
  if (r.ariete) teste(`${caso}:ariete`, () => parado(depois.ariete, noFim.ariete));
}

// Chama updateBot direto: cada cláusula mede só o efeito da guarda.
function contrato() {
  let r;
  teste('contrato:montagem', () => { r = montar('invasao_javaporcos', 'vitoria'); acabar(r, 'vitoria'); r.m.update(DT); assert.equal(r.s.winner, 'E'); });
  if (!r) return;
  const { g, m } = r, bot = r.bots[0];
  const plano = g.world.waypoints.nodes.find(n => [0, 1].every(h => Math.abs(g.world.groundHeightAt(n.x, n.z, g.world.groundHeightAt(n.x, n.z) + h) - g.world.groundHeightAt(n.x, n.z)) < 1e-6));
  bot.pos.set(plano.x, g.world.groundHeightAt(plano.x, plano.z), plano.z);
  m.aterrar(bot); m.atualizaVisual(bot);
  const chao = bot.pos.y;
  teste('contrato:velocidade', () => { bot.vel.set(3, 0, 2); m.updateBot(bot, DT); assert.equal(bot.vel.length(), 0); });
  bot.vel.set(0, 0, 0);
  teste('contrato:aterrar', () => { bot.pos.y = chao + 1; m.updateBot(bot, DT); assert.ok(Math.abs(bot.pos.y - chao) < 1e-6, 'ficou no ar'); });
  bot.pos.y = chao;
  teste('contrato:visual', () => {
    const v = bot._boarVisual; v.position.x += 5; v.rotation.y = bot.yaw + 1; m.updateBot(bot, DT);
    assert.ok(Math.abs(v.position.x - bot.pos.x) < 1e-6 && Math.abs(v.rotation.y - bot.yaw) < 1e-6, 'corpo visível fora do lugar');
  });
  teste('contrato:devolve-true', () => assert.equal(m.updateBot(bot, DT), true));
  teste('contrato:devolve-false', () => {
    const outro = g.bots.find(b => b._objectiveNpc !== 'javaporco');
    assert.ok(outro, 'sem bot defensor'); assert.equal(m.updateBot(outro, DT), false);
  });
  teste('contrato:cliente', () => {
    let chamadas = 0; g._mp = { updateRemoteBot() { chamadas++; } }; g.online = true;
    m.updateBot(bot, DT); g.online = false;
    assert.equal(chamadas, 1);
  });
}

function nova() {
  let r;
  teste('nova:montagem', () => { r = montar('invasao_javaporcos', 'vitoria'); acabar(r, 'vitoria'); r.g.update(DT, false); assert.equal(r.s.winner, 'E'); r.g._startRound(); });
  if (!r) return;
  const { g, m } = r;
  teste('nova:winner', () => assert.equal(m.state.winner, null));
  teste('nova:anda', () => {
    while (g.state === 'countdown') g.update(DT, false);
    for (const c of r.humanos) c.hp = 1e6;
    m.state.prepLeft = DT;
    let n = 0; while (!m.state.alive.length && n++ < 120) g.update(DT, false);
    assert.ok(m.state.alive.length, 'não nasceu javali');
    const bot = m.slots.get(m.state.alive[0].id), x = bot.pos.x, z = bot.pos.z;
    for (let k = 0; k < 90; k++) g.update(DT, false);
    assert.ok(Math.hypot(bot.pos.x - x, bot.pos.z - z) > .5, 'não anda');
  });
}

const CENARIOS = {};
for (const mapa of ['invasao_javaporcos', 'distrito_rural', 'vila_da_mata']) for (const fim of ['vitoria', 'derrota', 'B', 'empate', 'dedicado', 'ariete']) CENARIOS[`${mapa}/${fim}`] = () => partida(mapa, fim);
CENARIOS.contrato = contrato; CENARIOS.nova = nova;
for (const nome of mutante ? MUTANTES[mutante][2] : Object.keys(CENARIOS)) CENARIOS[nome]();
if (mutante) {
  const esperadas = [...MUTANTES[mutante][3]].sort(), achadas = vermelhas.map(v => v.chave).sort();
  const pega = vermelhas.every(v => v.regra) && JSON.stringify(achadas) === JSON.stringify(esperadas);
  console.log(`MUTANTE ${mutante}: ${pega ? 'pego' : `REJEITADO — esperado ${esperadas}; veio ${achadas}`}`);
  process.exit(pega ? 0 : 1);
}
console.log(vermelhas.length ? `FIM: ${vermelhas.length} falha(s)` : 'FIM: ok');
process.exit(vermelhas.length ? 1 : 0);
