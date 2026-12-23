#!/usr/bin/env node
/* ============================================================================
   hud-partida-check.mjs — QUEM LANÇA A PARTIDA ENTREGA O HUD?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O Game não monta mais o próprio HUD: recebe `montaHud` de quem cria a partida, e o
   servidor não manda nenhum. Sem HUD o Game cala em vez de quebrar, então esquecer de
   passar no main.js daria um jogo inteiro sem vida, munição e placar, com tudo verde.

   HP1 o main.js entrega ao Game o montaHud do hud-partida.js
   HP2 partida sem HUD joga até o fim da rodada e não escreve na tela
   HP3 partida com HUD escreve na tela, senão a HP2 passaria de graça

   Uso: node tools/eval/hud-partida-check.mjs [--mutante=main-sem-hud|sem-vazio]
   ============================================================================ */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MUTANTE = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10) || '';
const JS = fileURLToPath(new URL('../../public/js/', import.meta.url));
const troca = (fonte, antes, depois) => {
  if (fonte.split(antes).length !== 2) { console.error(`MUTAÇÃO IMPOSSÍVEL: "${antes}" não é único`); process.exit(2); }
  return fonte.replace(antes, depois);
};
const TROCAS = {
  'main-sem-hud': ['main.js', 'sfx, montaHud,', 'sfx,'],
  'sem-vazio': ['game.js', ' ?? SEM_HUD', ''],
};
if (MUTANTE && !TROCAS[MUTANTE]) { console.error(`mutante desconhecido: ${MUTANTE}`); process.exit(2); }
const le = (arquivo) => {
  const fonte = readFileSync(JS + arquivo, 'utf8');
  const [alvo, antes, depois] = TROCAS[MUTANTE] || [];
  return alvo === arquivo ? troca(fonte, antes, depois) : fonte;
};
const erros = [];
const cobra = (certo, texto) => { if (!certo) erros.push(texto); };

const main = le('main.js');
const inicio = main.indexOf('game = new Game({');
const lancamento = main.slice(inicio, main.indexOf('window.__game = game;', inicio));
cobra(inicio > 0 && /\bmontaHud,/.test(lancamento) && /^import \{ montaHud \} from '\.\/hud-partida\.js';/m.test(main),
  'HP1 o main.js não entrega montaHud ao Game: a partida abriria sem HUD');

const { initTextures, montaHud, PCHAR, renderer, seedRandom, sfx } = await import('./harness.mjs');
const copia = `${JS}.mut-hud-${process.pid}.js`;
writeFileSync(copia, le('game.js'));
const { Game } = await import(copia).finally(() => rmSync(copia, { force: true }));
const textures = initTextures();

function joga(extra) {
  globalThis.__els = {};
  seedRandom(7);
  const g = new Game({
    renderer, textures, sfx, ...extra, settings: { bots: 4, quality: 'low', difficulty: 'normal', sens: 1 },
    playerCharId: PCHAR, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B', nickname: 'HUD',
    mapId: 'praca_poderes', testMode: true, onQuit() {}, onMatchEnd() {},
  });
  g._ensureDolly = () => {};
  g.start();
  for (let i = 0; i < 300; i += 1) g.update(1 / 60);
  g._feed(g.player, g.bots[0], 'ak', true);
  g._endRound('E');
  g.update(1 / 60);
  const escrito = Boolean(g.el.hpNum.textContent || g.el.weaponHud.innerHTML || g.el.sbCols.innerHTML);
  g.dispose();
  return escrito;
}
try { cobra(joga({}) === false, 'HP2 a partida sem HUD escreveu na tela'); } catch (erro) { erros.push(`HP2 a partida sem HUD quebrou: ${erro.message}`); }
cobra(joga({ montaHud }) === true, 'HP3 a partida com HUD não escreveu na tela');

for (const erro of erros) console.log(`  \x1b[31m✗\x1b[0m ${erro}`);
if (MUTANTE) {
  const esperado = { 'main-sem-hud': 'HP1', 'sem-vazio': 'HP2' }[MUTANTE];
  const mordeu = erros.length === 1 && erros[0].startsWith(esperado);
  console.log(`  mutante ${MUTANTE}: ${mordeu ? `${esperado} acendeu` : `${esperado} NÃO acendeu`}`);
  process.exit(mordeu ? 0 : 1);
}
if (!erros.length) console.log('  \x1b[32m✓\x1b[0m quem lança a partida entrega o HUD, e sem ele o jogo roda calado');
process.exit(erros.length ? 1 : 0);
