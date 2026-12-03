// Com vencedor declarado, javali não anda, não come, não saqueia e não toma setor. Antes do fim, come normalmente.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
// Cada mutante troca um trecho da fonte do modo em memória e tem de reprovar a cláusula citada.
const MUTANTES = {
  'sem-guarda': ['if (this.state.winner) {\n      bot.vel', 'if (false) {\n      bot.vel', 'comida intacta'],
  'so-vitoria': ['if (this.state.winner) {\n      bot.vel', "if (this.state.winner === 'E') {\n      bot.vel", 'derrota: comida intacta'],
  'so-derrota': ['if (this.state.winner) {\n      bot.vel', "if (this.state.winner === 'J') {\n      bot.vel", 'vitoria: comida intacta'],
  'congela-antes': ['if (this.state.winner) {\n      bot.vel', 'if (true) {\n      bot.vel', 'antes do fim o javali deixou de comer'],
  'congela-cliente': ['    if (this.game.online && !this.game.dedicated) {\n      this.game._mp?.updateRemoteBot', '    if (this.state.winner) return true;\n    if (this.game.online && !this.game.dedicated) {\n      this.game._mp?.updateRemoteBot', 'cliente online'],
};
const mutante = process.argv.find(a => a.startsWith('--mutante='))?.slice(10) || '';
assert.ok(!mutante || MUTANTES[mutante], 'mutante desconhecido');
if (mutante) {
  const url = new URL('../../public/js/mode_javaporcos.js', import.meta.url), fonte = readFileSync(url, 'utf8');
  const [de, para] = MUTANTES[mutante];
  assert.equal(fonte.split(de).length, 2, 'mutação não achou trecho único');
  register(`data:text/javascript,${encodeURIComponent(`const alvo=${JSON.stringify(url.href)},source=${JSON.stringify(fonte.replace(de, () => para))};
export async function load(u,c,n){return u.split('?')[0]===alvo?{format:'module',source,shortCircuit:true}:n(u,c);}`)}`);
}
const { bootGame, initTextures } = await import('./harness.mjs');
const DT = 1 / 60, POS_FIM = 8 * 60;
let falhas = 0;
const vermelhas = [];
const teste = (nome, fn) => { try { fn(); console.log('✓ FIM ' + nome); } catch (e) { falhas++; vermelhas.push(nome + ': ' + e.message); console.log('✗ FIM ' + nome + ': ' + e.message.split('\n')[0]); } };

function montar(mapa, fim) {
  const g = bootGame(mapa, { textures: initTextures(), seed: 77 }), m = g.objective;
  const eventos = []; m.emitir = (k, d) => eventos.push({ k, i: d?.i });
  while (g.state !== 'live') g.update(DT, false);
  const s = m.state;
  const humanos = g.combatants.filter(c => !c._objectiveNpc);
  for (const c of humanos) c.hp = 1e6;
  s.wave = s.maxWaves - 1; s.phase = 'prep'; s.prepLeft = DT;
  g.update(DT, false);
  let n = 0; while (s.alive.length < 2 && n++ < 120) g.update(DT, false);
  s.remaining = 0;
  const longe = f => Math.min(...humanos.map(h => Math.hypot(h.pos.x - f.x, h.pos.z - f.z)));
  const maisLonge = lista => lista.slice().sort((a, b) => longe(b) - longe(a))[0];
  const loja = maisLonge(g.world.foodSpots.filter(f => f.loja));
  const comida = maisLonge(g.world.foodSpots.filter(f => !f.loja && Math.hypot(f.x - loja.x, f.z - loja.z) > 16));
  assert.ok(loja && comida, 'mapa sem loja ou comida');
  const bots = s.alive.slice(0, 2).map(a => m.slots.get(a.id));
  for (const [k, f] of [comida, loja].entries()) {
    bots[k].pos.set(f.x, g.world.groundHeightAt(f.x, f.z, 0), f.z);
    s.foodHp[f.id] = f.hp;
  }
  const hp = f => s.foodHp[f.id];
  const foto = () => ({ comida: hp(comida), loja: hp(loja), controle: JSON.stringify(s.controle), pos: bots.map(b => [b.pos.x, b.pos.z]), hits: eventos.filter(e => e.k === 'FOOD_HIT').length });
  // 0,3 s antes do fim: cada um deu a primeira mordida e tem vida sobrando para as próximas.
  for (let k = 0; k < 18; k++) { s.combatLeft = 5; g.update(DT, false); }
  const antes = foto();
  if (fim === 'vitoria') s.combatLeft = DT / 2; else for (const c of humanos) { c.alive = false; c.hp = 0; c.respawnAt = Infinity; }
  g.update(DT, false);
  const noFim = foto(), estado = g.state, vencedor = s.winner, vivos = s.alive.length;
  for (let k = 0; k < POS_FIM; k++) g.update(DT, false);
  const depois = foto();
  return { g, m, bots, loja, comida, antes, noFim, depois, estado, vencedor, vivos };
}

for (const mapa of ['invasao_javaporcos', 'distrito_rural', 'vila_da_mata']) for (const fim of ['vitoria', 'derrota']) {
  let r;
  teste(`${mapa}/${fim}: montagem com javali comendo e outro na loja no instante do fim`, () => {
    r = montar(mapa, fim);
    console.log('  ', JSON.stringify({ comida: [r.comida.hp, r.antes.comida, r.noFim.comida, r.depois.comida], loja: [r.loja.hp, r.antes.loja, r.noFim.loja, r.depois.loja], hits: [r.antes.hits, r.depois.hits], vencedor: r.vencedor, estado: r.estado, vivos: r.vivos }));
    assert.equal(r.vencedor, fim === 'vitoria' ? 'E' : 'J'); assert.equal(r.estado, 'roundEnd'); assert.ok(r.vivos >= 2);
    assert.ok(r.antes.comida < r.comida.hp && r.antes.loja < r.loja.hp, 'antes do fim o javali deixou de comer');
    assert.ok(r.noFim.comida > 0 && r.noFim.loja > 0, 'não sobrou comida ou loja para medir');
  });
  if (!r) continue;
  teste(`${mapa}/${fim}: comida intacta depois do fim`, () => assert.equal(r.depois.comida, r.noFim.comida));
  teste(`${mapa}/${fim}: loja intacta depois do fim`, () => assert.equal(r.depois.loja, r.noFim.loja));
  teste(`${mapa}/${fim}: setores e eventos parados depois do fim`, () => { assert.equal(r.depois.controle, r.noFim.controle); assert.equal(r.depois.hits, r.noFim.hits); });
  teste(`${mapa}/${fim}: javalis no lugar`, () => r.depois.pos.forEach((p, i) => assert.ok(Math.hypot(p[0] - r.noFim.pos[i][0], p[1] - r.noFim.pos[i][1]) < .01, 'andou')));
  if (mapa === 'invasao_javaporcos' && fim === 'vitoria') teste('cliente online segue recebendo a posição do servidor depois do fim', () => {
    let chamadas = 0; r.g._mp = { updateRemoteBot() { chamadas++; } }; r.g.online = true;
    r.m.updateBot(r.bots[0], DT); r.g.online = false;
    assert.equal(chamadas, 1);
  });
}
if (mutante) {
  const pega = vermelhas.some(v => v.includes(MUTANTES[mutante][2]));
  console.log(pega ? `MUTANTE ${mutante}: pego` : `MUTANTE ${mutante}: SOBREVIVEU`);
  process.exit(pega ? 0 : 1);
}
console.log(falhas ? `FIM: ${falhas} falha(s)` : 'FIM: ok');
process.exit(falhas ? 1 : 0);
