#!/usr/bin/env node
/* ============================================================================
   partida-contra-check.mjs — A COMPARAÇÃO DE PARTIDAS ENXERGA A MUDANÇA?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   partida-contra.mjs é a prova de que um refactor não mudou o jogo. Se ela ficar
   cega, todo refactor passa. Aqui ela compara cópias desta árvore com mudanças
   conhecidas dentro de `_damage` (que toda partida executa) e `_startReload` (recarga do jogador, parado aqui).

   Cláusulas:
     PC0 base sem `sorteio` = não medido, nunca "a partida mudou".
     PC1 0,1% de dano a mais = partida diferente.
     PC2 um sorteio visual a mais = partida idêntica, e a linha consta como rodada.
     PC3 linha trocada que nenhuma partida executa aparece na lista de não medidas.
     PC4 `if` de uma linha só, em que a partida não entra, também aparece.
     PC5 linha APAGADA que a base não executava também aparece.
     PC6 abate valendo 2 no placar da rodada = partida diferente (nenhum corpo muda).
     PC7 estilo da barra de vida diferente = mesma partida, tela diferente.
     PC8 a seta do radar 1 px maior = mesma partida, tela diferente.
     PC9 texto que aparece por um quadro só, entre duas amostras = tela diferente.
     PC10 dedo que levanta e deixa o gatilho preso = partida diferente (só a partida por toque passa ali).
     PC11 a barra de toque marca a arma errada = mesma partida, tela diferente.

   Mutantes: base-qualquer (compara com qualquer base), hash-cego (toda partida sai igual), lista-cheia (tudo consta como parado),
   lista-vazia (nada consta), linha-pelo-comeco (basta o começo da linha rodar),
   so-o-lado-novo (ignora o que foi apagado), sem-placar (transcrição sem o placar),
   sem-tela (só a regra conta), sem-radar (tela sem o canvas), so-amostras (tela só a cada 0,5 s),
   sem-dedo (a mesma mudança vista por quem joga parado) e sem-barra (tela sem os controles de toque).

   Uso: node tools/eval/partida-contra-check.mjs [--mutante=<nome> | --mutante=todos]
        A leitura certa tem que estar verde e, com --mutante, a cláusula esperada tem que acender.
        O mutante muda a leitura, não a partida: `todos` joga uma vez só e julga cada um.
   ============================================================================ */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { comparaPartidas, copiaArvore, veredito } from './lib/compara-partidas.mjs';

const MUTANTES = {
  'base-qualquer': 'PC0',
  'hash-cego': 'PC1', 'lista-cheia': 'PC2', 'lista-vazia': 'PC3', 'linha-pelo-comeco': 'PC4', 'so-o-lado-novo': 'PC5', 'sem-placar': 'PC6',
  'sem-tela': 'PC7', 'sem-radar': 'PC8', 'so-amostras': 'PC9', 'sem-dedo': 'PC10', 'sem-barra': 'PC11',
};
const pedido = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
if (pedido && pedido !== 'todos' && !MUTANTES[pedido]) { console.error(`mutante desconhecido: ${pedido}`); process.exit(2); }

const DANO = '    this.objective?.onDamage?.(ent, dmg, attacker);\n    ent.hp -= dmg;\n';
const RECARGA = '    if (a.mag >= WEAPONS[w].mag || a.res <= 0) return;\n    this._cancelInspect();\n';
const ABATE = 'this.roundKills[attacker.team]++;';
const VIDA = "const largura = Math.max(0, hp) + '%';";
const QUADRO = 'status.vida(p.hp);';
const SETA = 'x.moveTo(0, -5); x.lineTo(4, 4);';
const GATILHO = 'paraDeAtirar: () => { this.mouseDown0 = false; }';
const BARRA = "b.classList.toggle('ativa', naMao === id);";
const MUDANCAS = {
  regra: [DANO, DANO.replace('-= dmg;', '-= dmg * 1.001;')],
  visual: [DANO, `${DANO}    this._visualDeProva = Math.random();\n`],
  parada: [RECARGA, RECARGA.replace('a.res <= 0', 'a.res < 0')],
  meia: [DANO, `${DANO}    if (dmg < 0) { this._nuncaDeProva = 1; }\n`],
  apagada: [RECARGA, RECARGA.replace('    this._cancelInspect();\n', '')],
  placar: [ABATE, ABATE.replace('++;', ' += 2;')],
  hud: [VIDA, VIDA.replace("'%'", "'.0%'"), 'status-hud.js'],
  radar: [SETA, SETA.replace('4, 4', '4, 5'), 'radar.js'],
  relance: [QUADRO, `${QUADRO} this.el.radioLog.title = Math.round(this.time * 60) % 30 === 12 ? '!' : '';`],
  gatilho: [GATILHO, GATILHO.replace('this.mouseDown0 = false;', '')],
  barra: [BARRA, BARRA.replace('===', '!=='), 'controles-toque.js'],
};
const POR_TOQUE = new Set(['gatilho', 'barra']);
const cenariosDe = (nome) => [...(POR_TOQUE.has(nome) ? [{ nome: `${nome}-toque`, mapId: 'praca_poderes', toque: true }] : []), { nome, mapId: 'praca_poderes' }];

const nomes = Object.keys(MUDANCAS);
async function jogaTudo() {
  const pasta = mkdtempSync(path.join(os.tmpdir(), 'partida-contra-check-'));
  try {
    const antes = path.join(pasta, 'antes');
    copiaArvore(antes);
    const jogadas = await Promise.allSettled(nomes.map(async (nome) => {
      const depois = path.join(pasta, nome);
      cpSync(antes, depois, { recursive: true });
      const [velho, novo, modulo = 'game.js'] = MUDANCAS[nome];
      const arquivo = path.join(depois, 'public/js', modulo);
      const fonte = readFileSync(arquivo, 'utf8');
      if (fonte.split(velho).length !== 2) { console.error(`  ✗ a mudança "${nome}" não casa mais com o ${modulo}: atualize MUDANCAS`); process.exit(4); }
      writeFileSync(arquivo, fonte.replace(velho, () => novo));
      return comparaPartidas({
        antes, depois, cenarios: cenariosDe(nome), segundos: 40, sementes: [7], pasta: path.join(pasta, `saida-${nome}`),
      });
    }));
    return jogadas.map((jogada) => { if (jogada.status === 'rejected') throw jogada.reason; return jogada.value; });
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
}

function le({ pares, mudadas, paradas }, mutante) {
  const par = mutante === 'sem-dedo' ? pares.at(-1) : pares[0];
  const lista = mutante === 'lista-vazia' ? []
    : mutante === 'lista-cheia' ? Object.values(mudadas.depois).flat()
      : mutante === 'linha-pelo-comeco' ? paradas.filter((p) => !p.texto.startsWith('if '))
        : mutante === 'so-o-lado-novo' ? paradas.filter((p) => p.lado === 'depois') : paradas;
  const olha = (partida) => (mutante === 'sem-placar' ? partida.quadros.map((q) => JSON.stringify({ ...JSON.parse(q), placar: null })).join() : partida.hash);
  const mostra = ({ telas, hashTela }) => {
    if (mutante === 'sem-tela') return '';
    if (mutante === 'sem-radar') return JSON.stringify(telas.map((t) => ({ ...JSON.parse(t).agora, radar: null })));
    if (mutante === 'sem-barra') return JSON.stringify(telas.map((t) => { const { body, ...resto } = JSON.parse(t).agora; return resto; }));
    return mutante === 'so-amostras' ? JSON.stringify(telas.map((t) => JSON.parse(t).agora)) : hashTela;
  };
  return {
    igual: mutante === 'hash-cego' || olha(par.antes) === olha(par.depois),
    telaIgual: mostra(par.antes) === mostra(par.depois),
    abates: par.antes.abates,
    paradas: lista.length,
  };
}

function julga(saidas, mutante) {
  const falhas = [];
  const { regra, visual, parada, meia, apagada, placar, hud, radar, relance, gatilho, barra } = Object.fromEntries(nomes.map((nome, i) => [nome, le(saidas[i], mutante)]));
  const semSorteio = { sorteios: mutante === 'base-qualquer' ? 1 : 0, abates: 3, hash: 'a' };
  if (veredito(semSorteio, { ...semSorteio, hash: 'b' }) !== 'base-sem-sorteio') falhas.push('PC0 a base não tem `sorteio` e a comparação acusou a partida: todo refactor ficaria vermelho contra ela');
  if (!regra.abates) falhas.push('PC1 a partida de prova não teve abate: ela não exercita o dano');
  if (regra.igual) falhas.push('PC1 o dano mudou 0,1% e a comparação disse que a partida é idêntica');
  if (!visual.igual) falhas.push('PC2 só entrou um sorteio visual e a comparação acusou a partida');
  if (visual.paradas) falhas.push('PC2 a linha mudada em `_damage` rodou e consta como parada');
  if (!parada.paradas) falhas.push('PC3 a linha mudada em `_startReload` não rodou e não foi avisada: refactor em código parado passaria de graça');
  if (!meia.paradas) falhas.push('PC4 o corpo de um `if` de uma linha não rodou e não foi avisado: ele passa de carona na condição');
  if (!apagada.paradas) falhas.push('PC5 uma linha apagada de `_startReload` não foi avisada: apagar regra parada passaria de graça');
  if (placar.igual) falhas.push('PC6 cada abate valeu 2 no placar da rodada e a comparação disse que a partida é idêntica');
  if (gatilho.igual) falhas.push('PC10 o dedo levantou, o gatilho ficou preso e a comparação disse que a partida é idêntica: os controles de toque não estão sendo jogados');
  for (const [clausula, nome, saida] of [['PC7', 'a barra de vida mudou de estilo', hud], ['PC8', 'a seta do radar cresceu 1 px', radar], ['PC9', 'um texto apareceu por um quadro', relance], ['PC11', 'a barra de toque marcou a arma errada', barra]]) {
    if (saida.telaIgual) falhas.push(`${clausula} ${nome} e a comparação disse que a tela é idêntica`);
    if (!saida.igual) falhas.push(`${clausula} ${nome} e a comparação acusou a partida, não a tela`);
  }
  return falhas;
}

const saidas = await jogaTudo();
const limpa = julga(saidas, '');
for (const falha of limpa) console.log(`  \x1b[31m✗\x1b[0m ${falha}`);
let cegos = 0;
for (const mutante of pedido === 'todos' ? Object.keys(MUTANTES) : [pedido].filter(Boolean)) {
  const falhas = julga(saidas, mutante);
  const mordeu = falhas.some((f) => f.startsWith(MUTANTES[mutante]));
  cegos += mordeu ? 0 : 1;
  if (pedido !== 'todos') for (const falha of falhas) console.log(`  \x1b[31m✗\x1b[0m ${falha}`);
  console.log(mordeu ? `  mutante ${mutante}: ${MUTANTES[mutante]} acendeu` : `  ✗ mutante ${mutante} não acendeu ${MUTANTES[mutante]}: régua cega`);
}
if (cegos || limpa.length) process.exit(1);
console.log('  \x1b[32m✓\x1b[0m a comparação acusa 0,1% de dano, placar errado e mudança na tela, ignora sorteio visual e avisa a linha que não rodou inteira ou foi apagada');
