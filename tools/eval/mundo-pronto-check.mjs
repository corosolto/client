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
     MP4 a regra usa a montagem, o id e o nome recebidos e recusa a falta de cenário.
     MP5 a montagem pula a tinta só no dedicado.

   Uso: node tools/eval/mundo-pronto-check.mjs [--mutantes]
   ============================================================================ */
import * as H from './harness.mjs';
import { copiaDoJogo } from './lib/codigo-do-jogo.mjs';

const { grafitar } = await import('../../public/js/graffiti_pass.js');
const MUTANTES = {
  'constroi-assim-mesmo': ['MP1', 'mundoPronto || monta(this.scene, textures)', '(monta(this.scene, textures), mundoPronto) || monta(this.scene, textures)'],
  'raiz-fora-da-cena': ['MP1', 'if (mundoPronto) this.scene.add(mundoPronto.root);', ''],
  'mundo-sem-colisao': ['MP2', 'if (mundoPronto) this.scene.add(mundoPronto.root);', 'if (mundoPronto) { this.scene.add(mundoPronto.root); mundoPronto.occluders.length = 0; }'],
  'radar-sem-nome': ['MP4', 'nomeDoMapa: this._nomeDoMapa', "nomeDoMapa: ''"],
  'sem-erro-de-cenario': ['MP4', 'Game requer mundoPronto ou monta(scene, texturas)', 'erro'],
  'tinta-no-dedicado': ['MP5', 'grafiteNoDedicado(opcoes.dedicated)', 'grafiteNoDedicado(false)'],
  'mascote-no-dedicado': ['MP3', "this.dedicated || QS.get('dolly') !== '1'", "QS.get('dolly') !== '1'"],
};
const MAPA = 'praca_poderes', SEGUNDOS = 12;
location.search = '?dolly=1';
const textures = H.initTextures(H.renderer);
const construir = H.MAPS[MAPA].build;
let construcoes = 0;
let pulou;
const raiz = new H.THREE.Group();
H.MAPS[MAPA].build = (...a) => {
  construcoes += 1;
  pulou = !!grafitar({ id: MAPA, root: raiz, T: textures, waypoints: [], bandas: [] }).pass.pulado;
  return construir(...a);
};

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

async function mede(trocas) {
  const modulo = copiaDoJogo(trocas, ['partida-com-mapa.js']);
  const { Game: Regra } = await modulo('game.js');
  const { Game } = await modulo('partida-na-tela.js');
  const falhas = [], cobra = (id, certo, texto) => { if (!certo) falhas.push(`${id} ${texto}`); };
  const primeira = sala(Game, {}), mundo = primeira.world;
  cobra('MP5', pulou, 'o dedicado tentou pintar o mapa');
  construcoes = 0;
  const g = sala(Game, { mundoPronto: mundo });
  cobra('MP1', construcoes === 0, `o build rodou ${construcoes} vez com o mundo pronto`);
  cobra('MP1', g.world === mundo && mundo.root.parent === g.scene, 'o mundo entregue não é o da partida, ou ficou fora da cena');
  const comPronto = joga(g), comBuild = joga(sala(Game, {}));
  cobra('MP2', comPronto === comBuild, 'a partida com o mundo pronto saiu diferente da que construiu o seu');
  const canvas = (jogo) => { try { return !!jogo._ensureDolly() || jogo.el.scoreboard.children.some((c) => c.id === 'dollynho-dance'); } catch { return true; } };
  cobra('MP3', !canvas(g), 'o dedicado abriu o canvas do mascote');
  cobra('MP3', canvas(sala(Game, { dedicated: false })), 'quem joga perdeu o mascote do ?dolly=1');
  cobra('MP5', !pulou, 'o navegador ficou sem grafite');

  let chamada;
  const isolado = sala(Regra, {
    mapId: 'externo', nomeDoMapa: 'Teste',
    monta(scene, t) { chamada = [scene, t]; return construir(scene, t); },
  });
  let nome;
  isolado.hud = { radar: { desenha(dados) { nome = dados.nomeDoMapa; } } };
  isolado._updateRadar();
  if (chamada?.[0] !== isolado.scene || chamada[1] !== textures || isolado._mapId !== 'externo' || nome !== 'Teste')
    falhas.push('MP4 a regra ignorou o construtor, id ou nome recebido');
  let erro;
  try { sala(Regra, {}); } catch (e) { erro = e; }
  if (!/mundoPronto.*monta/.test(erro?.message)) falhas.push('MP4 faltou o erro de cenário ausente');
  return falhas;
}

const falhas = await mede([]);
for (const f of falhas) console.log(`  \x1b[31m✗\x1b[0m ${f}`);
let cegos = 0;
if (process.argv.includes('--mutantes')) for (const [nome, [clausula, antes, depois]] of Object.entries(MUTANTES)) {
  const mordeu = (await mede([[antes, depois]])).some((f) => f.startsWith(clausula));
  cegos += !mordeu;
  console.log(mordeu ? `  mutante ${nome}: ${clausula} acendeu` : `  ✗ mutante ${nome} não acendeu ${clausula}: régua cega`);
}
if (falhas.length || cegos) process.exit(1);
console.log('  \x1b[32m✓\x1b[0m a sala abre com o mundo pronto, sem build e sem mascote, e joga a mesma partida');
