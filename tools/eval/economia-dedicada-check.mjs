#!/usr/bin/env node
/* ============================================================================
   economia-dedicada-check.mjs — O NÓ DO MULTIPLAYER LIGA A LOJA SEM REESCREVER O GAME?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O nó trocava métodos privados do Game para o colete comprado valer. Com
   `new Game({ dedicated: true, economiaDedicada: true })` a regra é do próprio Game,
   e quem abre a sala só cria, paga e guarda a carteira em `ent._carteira`.

   Cláusulas:
     ED1 `game.economiaDedicada` só é true com `dedicated`, e não cria a loja local.
     ED2 colete, capacete e tiro misto (cabeça + corpo) pagam danoComArmadura, mesmo online e com `?armadura=0`.
     ED3 rodada nova e renascer guardam o equipamento de quem tem carteira e zeram o de quem não tem.
     ED4 quem morre larga a primária comprada, não a pistola que está na mão.
     ED5 sem a opção, o dedicado segue como hoje: dano cheio, equipamento zerado, larga o que está na mão.

   Uso: node tools/eval/economia-dedicada-check.mjs [--mutantes]
   ============================================================================ */
import * as H from './harness.mjs';
import { danoComArmadura } from '../../public/js/armadura.js';
import { jogoCom } from './lib/codigo-do-jogo.mjs';

const MUTANTES = {
  'sem-exigir-dedicado': ['ED1', 'this.economiaDedicada = this.dedicated && !!economiaDedicada;', 'this.economiaDedicada = !!economiaDedicada;'],
  'preso-a-flag-visual': ['ED2', '!(this.economiaDedicada || this._armaduraLigada(ent))', '!this._armaduraLigada(ent)'],
  'misto-todo-corpo': ['ED2', '(this.economiaDedicada || ARMADURA_CHUMBO) && fracCabeca', 'ARMADURA_CHUMBO && fracCabeca'],
  'equipamento-zera': ['ED3', 'if (this.economiaDedicada && ent._carteira) return;', ''],
  'guarda-sem-carteira': ['ED3', 'if (this.economiaDedicada && ent._carteira) return;', 'if (this.economiaDedicada) return;'],
  'larga-a-da-mao': ['ED4', '(this._compra || this.economiaDedicada || this._economiaPartida)', '(this._compra || this._economiaPartida)'],
  'ligada-para-todos': ['ED5', 'this.dedicated && !!economiaDedicada;', 'this.dedicated;'],
};
location.search = '?armadura=0&armadurachumbo=0';
const textures = H.initTextures(H.renderer);

function sala(Game, extra) {
  H.seedRandom(7);
  const g = new Game({
    renderer: H.renderer, textures, sfx: H.sfx, montaHud: H.montaHud, settings: { bots: 2, quality: 'low', difficulty: 'normal', sens: 1 },
    playerCharId: H.PCHAR, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B', nickname: 'SERVER', mapId: 'praca_poderes', testMode: true,
    onQuit() {}, onMatchEnd() {}, economia: true, ...extra,
  });
  g._ensureDolly = () => {};
  g.start();
  g.state = 'live'; g.time = 100;
  return g;
}
const perto = (a, b) => Math.abs(a - b) < 1e-9;

function mede(Game) {
  const falhas = [], cobra = (id, certo, texto) => { if (!certo) falhas.push(`${id} ${texto}`); };
  const g = sala(Game, { dedicated: true, economiaDedicada: true });
  const local = sala(Game, { economiaDedicada: true }), hoje = sala(Game, { dedicated: true });
  cobra('ED1', g.economiaDedicada === true && !g._compra, 'a opção não ligou no dedicado, ou criou a loja local');
  cobra('ED1', local.economiaDedicada === false, 'a opção ligou fora do dedicado');

  const [autor, vitima, semCarteira] = [g.bots.find((b) => b.team === 'B'), ...g.bots.filter((b) => b.team === 'E')];
  const veste = (ent) => { ent.alive = true; ent.hp = 100; ent.protUntil = 0; ent.armor = 100; ent.helmet = true; ent._killT = undefined; };
  for (const online of [false, true]) {
    g.online = hoje.online = online;
    for (const [cabeca, fracao, capacete] of [[false, null, true], [true, null, true], [true, 0.25, false]]) {
      veste(vitima); vitima.helmet = capacete;
      g._damage(vitima, 40, autor, 'AK', cabeca, null, fracao);
      const partes = fracao ? [[40 * fracao, true], [40 * (1 - fracao), false]] : [[40, cabeca]];
      let colete = 100, vida = 0;
      for (const [dano, naCabeca] of partes) { const r = danoComArmadura({ dano, cabeca: naCabeca, colete, capacete, arma: 'AK' }); colete = r.colete; vida += r.vida; }
      cobra('ED2', perto(vitima.hp, 100 - vida) && perto(vitima.armor, colete), `online=${online} cabeça=${cabeca} fração=${fracao}: vida ${vitima.hp} e colete ${vitima.armor}, a regra dá ${100 - vida} e ${colete}`);
    }
  }
  g.online = hoje.online = false;

  vitima._carteira = { saldo: 800 };
  for (const [quando, faz] of [['rodada nova', () => g._startRound()], ['renascer', () => [vitima, semCarteira].forEach((b) => g._respawnEntity(b))]]) {
    veste(vitima); veste(semCarteira); faz();
    cobra('ED3', vitima.armor === 100 && vitima.helmet === true, `${quando}: quem tem carteira perdeu o equipamento`);
    cobra('ED3', !semCarteira.armor && !semCarteira.helmet, `${quando}: quem não tem carteira guardou o equipamento`);
  }

  const larga = (jogo) => {
    const b = jogo.bots.find((x) => x.team === 'E');
    jogo.state = 'live'; veste(b); b.weapon = 'pistol'; b.primary = 'm4';
    const antes = jogo.drops.length;
    jogo._kill(b, jogo.bots.find((x) => x.team === 'B'), 'AK');
    return jogo.drops.slice(antes).map((d) => d.weapon).join();
  };
  const caiu = larga(g);
  cobra('ED4', caiu === 'm4', `caiu ${caiu || 'nada'} e a comprada era m4`);

  const alvo = hoje.bots.find((b) => b.team === 'E');
  alvo._carteira = { saldo: 800 }; veste(alvo);
  hoje._damage(alvo, 40, hoje.bots.find((b) => b.team === 'B'), 'AK', false);
  cobra('ED5', hoje.economiaDedicada === false && alvo.hp === 60, `sem a opção o colete protegeu: vida ${alvo.hp}`);
  hoje._equiparArmadura(alvo);
  cobra('ED5', !alvo.armor, 'sem a opção o equipamento ficou');
  cobra('ED5', larga(hoje) === 'pistol', 'sem a opção caiu a primária');
  for (const jogo of [g, local, hoje]) jogo.dispose?.();
  return falhas;
}

const falhas = mede((await jogoCom([])).Game);
for (const f of falhas) console.log(`  \x1b[31m✗\x1b[0m ${f}`);
let cegos = 0;
if (process.argv.includes('--mutantes')) for (const [nome, [clausula, antes, depois]] of Object.entries(MUTANTES)) {
  const mordeu = mede((await jogoCom([[antes, depois]])).Game).some((f) => f.startsWith(clausula));
  cegos += !mordeu;
  console.log(mordeu ? `  mutante ${nome}: ${clausula} acendeu` : `  ✗ mutante ${nome} não acendeu ${clausula}: régua cega`);
}
if (falhas.length || cegos) process.exit(1);
console.log('  \x1b[32m✓\x1b[0m o dedicado paga colete, guarda equipamento e larga a comprada pela regra do Game');
