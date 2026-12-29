#!/usr/bin/env node
/* ============================================================================
   hud-partida-check.mjs — QUEM LANÇA A PARTIDA ENTREGA O HUD?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O Game não monta mais o próprio HUD: recebe `montaHud` de quem cria a partida, e o
   servidor não manda nenhum. Sem HUD o Game cala em vez de quebrar, então esquecer de
   passar no main.js daria um jogo inteiro sem vida, munição e placar, com tudo verde.

   HP1 o main.js entrega ao Game o montaHud do hud-partida.js. O lançamento roda com módulos falsos,
       cada um só com o próprio nome: trocar a ordem dos import() entrega `undefined`
   HP2 partida sem HUD joga até o fim da rodada e não escreve na tela
   HP3 partida com HUD escreve na tela, senão a HP2 passaria de graça
   HP4 com a granada na mão o painel mostra a foto, o nome e a quantidade dela; ao guardar, volta a arma
       (dono, 24/12/2026: "as granadas continuam sem imagem": o painel seguia com a pistola)

   Uso: node tools/eval/hud-partida-check.mjs [--mutante=main-sem-hud|main-rede-no-hud|sem-vazio|painel-na-arma|nome-na-arma]
   ============================================================================ */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { jogoCom } from './lib/codigo-do-jogo.mjs';
import { espera, lancador } from './lib/lancamento-do-main.mjs';

const MUTANTE = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10) || '';
const JS = fileURLToPath(new URL('../../public/js/', import.meta.url));
const troca = (fonte, antes, depois) => {
  if (fonte.split(antes).length !== 2) { console.error(`MUTAÇÃO IMPOSSÍVEL: "${antes}" não é único`); process.exit(2); }
  return fonte.replace(antes, depois);
};
const TROCAS = {
  'main-sem-hud': ['main.js', 'sfx, montaHud,', 'sfx,'],
  'main-rede-no-hud': ['main.js', '([partida, hud, rede])', '([partida, rede, hud])'],
  'sem-vazio': ['pagina-da-partida.js', ' ?? SEM_HUD', ''],
  'painel-na-arma': ['game.js', 'if (p.nade) status.granada(', 'if (false) status.granada('],
  'nome-na-arma': ['status-hud.js', 'escreve(weaponName, NOME_DA_GRANADA[tipo]);', ''],
};
if (MUTANTE && !TROCAS[MUTANTE]) { console.error(`mutante desconhecido: ${MUTANTE}`); process.exit(2); }
const le = (arquivo) => {
  const fonte = readFileSync(JS + arquivo, 'utf8');
  const [alvo, antes, depois] = TROCAS[MUTANTE] || [];
  return alvo === arquivo ? troca(fonte, antes, depois) : fonte;
};
const erros = [];
const cobra = (certo, texto) => { if (!certo) erros.push(texto); };

const l = lancador(() => le('main.js')), abrindo = l.ctx.startGame('E', 'a', 'B');
await espera(); l.chega(); await abrindo;
cobra(l.ctx.game && l.ctx.game.recebeu.montaHud === l.valor.montaHud, 'HP1 o main.js não entrega montaHud ao Game: a partida abriria sem HUD');

const { initTextures, montaHud: hudDoJogo, PCHAR, renderer, seedRandom, sfx } = await import('./harness.mjs');
const importa = async (arquivo, fonte) => {
  const copia = `${JS}.mut-hud-${process.pid}-${arquivo}`;
  writeFileSync(copia, fonte);
  return import(copia).finally(() => rmSync(copia, { force: true }));
};
const [alvo, ...par] = TROCAS[MUTANTE] || [];
const { Game } = await jogoCom(['game.js', 'pagina-da-partida.js'].includes(alvo) ? [par] : []);
const { StatusHud } = await importa('status-hud.js', le('status-hud.js'));
const textures = initTextures();
const montaHud = (o) => ({ ...hudDoJogo(o), status: new StatusHud(o.el) });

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
  const escrito = Boolean(g.el.hpNum.textContent || g.el.weaponHud.children.length || g.el.sbCols.innerHTML);
  g.dispose();
  return escrito;
}
try { cobra(joga({}) === false, 'HP2 a partida sem HUD escreveu na tela'); } catch (erro) { erros.push(`HP2 a partida sem HUD quebrou: ${erro.message}`); }
cobra(joga({ montaHud }) === true, 'HP3 a partida com HUD não escreveu na tela');

function painelDaGranada() {
  globalThis.__els = {};
  seedRandom(7);
  const g = new Game({
    renderer, textures, sfx, montaHud, settings: { bots: 0, quality: 'low', difficulty: 'normal', sens: 1 },
    playerCharId: PCHAR, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B', nickname: 'HUD',
    mapId: 'praca_poderes', testMode: true, onQuit() {}, onMatchEnd() {},
  });
  g._ensureDolly = () => {};
  g.start(); g.state = 'live';
  Object.assign(g.player, { smokes: 2, frags: 1, flashes: 0 });
  const painel = () => { g._updateHud(); return [g.el.ammoWeaponArt.src, g.el.weaponName.textContent, g.el.ammoMag.textContent, g.el.ammoRes.textContent].map(String); };
  const arma = painel();
  for (const [tipo, nome, quantos] of [['smoke', 'FUMAÇA', '×2'], ['frag', 'FRAG', '×1']]) {
    g._equipNade(tipo);
    const [foto, rotulo, pente, reserva] = painel();
    cobra(foto.endsWith(`/img/granadas/${tipo}.webp`), `HP4 com ${tipo} na mão a foto do painel é ${foto}`);
    cobra(rotulo === nome, `HP4 com ${tipo} na mão o nome do painel é ${rotulo}`);
    cobra(pente === quantos && reserva === '', `HP4 com ${tipo} na mão a munição do painel é ${pente}/${reserva}`);
  }
  g._unequipNade();
  cobra(JSON.stringify(painel()) === JSON.stringify(arma) && arma[1], `HP4 guardada a granada, o painel não voltou para a arma: ${painel()}`);
  g.dispose();
}
try { painelDaGranada(); } catch (erro) { erros.push(`HP4 o painel da granada quebrou: ${erro.message}`); }

for (const erro of erros) console.log(`  \x1b[31m✗\x1b[0m ${erro}`);
if (MUTANTE) {
  const esperado = { 'main-sem-hud': 'HP1', 'main-rede-no-hud': 'HP1', 'sem-vazio': 'HP2', 'painel-na-arma': 'HP4', 'nome-na-arma': 'HP4' }[MUTANTE];
  const mordeu = erros.length > 0 && erros.every((erro) => erro.startsWith(esperado));
  console.log(`  mutante ${MUTANTE}: ${mordeu ? `${esperado} acendeu` : `${esperado} NÃO acendeu`}`);
  process.exit(mordeu ? 0 : 1);
}
if (!erros.length) console.log('  \x1b[32m✓\x1b[0m quem lança a partida entrega o HUD, sem ele o jogo roda calado, e o painel segue o que está na mão');
process.exit(erros.length ? 1 : 0);
