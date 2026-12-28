#!/usr/bin/env node
/* ============================================================================
   mundo-pronto-check.mjs — A SALA ABRE COM O MAPA JÁ CONSTRUÍDO E JOGA A MESMA PARTIDA?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O nó do multiplayer guarda o mundo de cada mapa para não travar o tick no `build`.
   Fazia isso trocando `MAPS[id].build` e `_ensureDolly` em execução. Agora entrega o
   mundo em `new Game({ mundoPronto })`, e o Game dedicado não monta o mascote do placar.

   Cláusulas:
     MP1 com `mundoPronto` o `build` não roda, e o mundo entregue é o da partida, na cena.
     MP2 a partida semeada com o mundo pronto é idêntica à que construiu o seu.
     MP3 o dedicado não abre o canvas do mascote nem com `?dolly=1`; quem joga continua abrindo.

   Uso: node tools/eval/mundo-pronto-check.mjs [--mutantes]
   ============================================================================ */
import * as H from './harness.mjs';
import { jogoCom } from './lib/codigo-do-jogo.mjs';

const MUTANTES = {
  'constroi-assim-mesmo': ['MP1', 'mundoPronto || MAPS[this._mapId].build(this.scene, textures)', '(MAPS[this._mapId].build(this.scene, textures), mundoPronto) || MAPS[this._mapId].build(this.scene, textures)'],
  'raiz-fora-da-cena': ['MP1', 'if (mundoPronto) this.scene.add(mundoPronto.root);', ''],
  'mundo-sem-colisao': ['MP2', 'if (mundoPronto) this.scene.add(mundoPronto.root);', 'if (mundoPronto) { this.scene.add(mundoPronto.root); mundoPronto.occluders.length = 0; }'],
  'mascote-no-dedicado': ['MP3', "this.dedicated || QS.get('dolly') !== '1'", "QS.get('dolly') !== '1'"],
};
const MAPA = 'praca_poderes', SEGUNDOS = 12;
location.search = '?dolly=1';
const textures = H.initTextures(H.renderer);
const construir = H.MAPS[MAPA].build;
let construcoes = 0;
H.MAPS[MAPA].build = (...a) => { construcoes += 1; return construir(...a); };

function sorteio(semente) {
  let s = semente;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
const sala = (Game, extra) => {
  H.seedRandom(7);
  return new Game({
    renderer: H.renderer, textures, sfx: H.sfx, montaHud: H.montaHud, settings: { bots: 4, quality: 'low', difficulty: 'normal', sens: 1 },
    playerCharId: H.PCHAR, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B', nickname: 'SERVER', mapId: MAPA, testMode: true,
    onQuit() {}, onMatchEnd() {}, dedicated: true, sorteio: sorteio(7), ...extra,
  });
};
function joga(g) {
  g.start(); g.scene.updateMatrixWorld(true); g.world.root.updateMatrixWorld(true);
  const quadros = [];
  for (let i = 0; i < SEGUNDOS * 60; i += 1) {
    g.update(1 / 60);
    if (i % 30 === 0) quadros.push(g.combatants.map((c) => [c.pos.x, c.pos.y, c.pos.z, c.yaw, c.hp, c.weapon, c.mag, c.kills]));
  }
  return JSON.stringify(quadros);
}

function mede(Game) {
  const falhas = [], cobra = (id, certo, texto) => { if (!certo) falhas.push(`${id} ${texto}`); };
  const primeira = sala(Game, {}), mundo = primeira.world;
  construcoes = 0;
  const g = sala(Game, { mundoPronto: mundo });
  cobra('MP1', construcoes === 0, `o build rodou ${construcoes} vez com o mundo pronto`);
  cobra('MP1', g.world === mundo && mundo.root.parent === g.scene, 'o mundo entregue não é o da partida, ou ficou fora da cena');
  const comPronto = joga(g), comBuild = joga(sala(Game, {}));
  cobra('MP2', comPronto === comBuild, 'a partida com o mundo pronto saiu diferente da que construiu o seu');
  const canvas = (jogo) => { try { return !!jogo._ensureDolly() || jogo.el.scoreboard.children.some((c) => c.id === 'dollynho-dance'); } catch { return true; } };
  cobra('MP3', !canvas(g), 'o dedicado abriu o canvas do mascote');
  cobra('MP3', canvas(sala(Game, { dedicated: false })), 'quem joga perdeu o mascote do ?dolly=1');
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
console.log('  \x1b[32m✓\x1b[0m a sala abre com o mundo pronto, sem build e sem mascote, e joga a mesma partida');
