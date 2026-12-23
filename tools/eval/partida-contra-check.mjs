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

   Mutantes: base-qualquer (compara com qualquer base), hash-cego (toda partida sai igual), lista-cheia (tudo consta como parado),
   lista-vazia (nada consta), linha-pelo-comeco (basta o começo da linha rodar),
   so-o-lado-novo (ignora o que foi apagado) e sem-placar (transcrição sem o placar).

   Uso: node tools/eval/partida-contra-check.mjs [--mutante=<nome>]
        Com --mutante, sai 0 quando a cláusula esperada acende.
   ============================================================================ */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { comparaPartidas, copiaArvore, veredito } from './lib/compara-partidas.mjs';

const MUTANTES = {
  'base-qualquer': 'PC0',
  'hash-cego': 'PC1', 'lista-cheia': 'PC2', 'lista-vazia': 'PC3', 'linha-pelo-comeco': 'PC4', 'so-o-lado-novo': 'PC5', 'sem-placar': 'PC6',
};
const mutante = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
if (mutante && !MUTANTES[mutante]) { console.error(`mutante desconhecido: ${mutante}`); process.exit(2); }

const DANO = '    this.objective?.onDamage?.(ent, dmg, attacker);\n    ent.hp -= dmg;\n';
const RECARGA = '    if (a.mag >= WEAPONS[w].mag || a.res <= 0) return;\n    this._cancelInspect();\n';
const ABATE = 'this.roundKills[attacker.team]++;';
const MUDANCAS = {
  regra: [DANO, DANO.replace('-= dmg;', '-= dmg * 1.001;')],
  visual: [DANO, `${DANO}    this._visualDeProva = Math.random();\n`],
  parada: [RECARGA, RECARGA.replace('a.res <= 0', 'a.res < 0')],
  meia: [DANO, `${DANO}    if (dmg < 0) { this._nuncaDeProva = 1; }\n`],
  apagada: [RECARGA, RECARGA.replace('    this._cancelInspect();\n', '')],
  placar: [ABATE, ABATE.replace('++;', ' += 2;')],
};

const pasta = mkdtempSync(path.join(os.tmpdir(), 'partida-contra-check-'));
const falhas = [];
try {
  const antes = path.join(pasta, 'antes');
  copiaArvore(antes);
  const compara = async (nome) => {
    const depois = path.join(pasta, nome);
    cpSync(antes, depois, { recursive: true });
    const arquivo = path.join(depois, 'public/js/game.js');
    const fonte = readFileSync(arquivo, 'utf8');
    const [velho, novo] = MUDANCAS[nome];
    if (fonte.split(velho).length !== 2) { console.error(`  ✗ a mudança "${nome}" não casa mais com o game.js: atualize MUDANCAS`); process.exit(4); }
    writeFileSync(arquivo, fonte.replace(velho, () => novo));
    const { pares: [par], mudadas, paradas } = await comparaPartidas({
      antes, depois, cenarios: [{ nome, mapId: 'praca_poderes' }], segundos: 40, sementes: [7], pasta: path.join(pasta, `saida-${nome}`),
    });
    const lista = mutante === 'lista-vazia' ? []
      : mutante === 'lista-cheia' ? mudadas.depois['js/game.js']
        : mutante === 'linha-pelo-comeco' ? paradas.filter((p) => !p.texto.startsWith('if '))
          : mutante === 'so-o-lado-novo' ? paradas.filter((p) => p.lado === 'depois') : paradas;
    const olha = (partida) => (mutante === 'sem-placar' ? partida.quadros.map((q) => JSON.stringify({ ...JSON.parse(q), placar: null })).join() : partida.hash);
    return { igual: mutante === 'hash-cego' || olha(par.antes) === olha(par.depois), abates: par.antes.abates, paradas: lista.length };
  };
  const nomes = Object.keys(MUDANCAS);
  const saidas = await Promise.all(nomes.map(compara));
  const { regra, visual, parada, meia, apagada, placar } = Object.fromEntries(nomes.map((nome, i) => [nome, saidas[i]]));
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
} finally {
  rmSync(pasta, { recursive: true, force: true });
}

for (const falha of falhas) console.log(`  \x1b[31m✗\x1b[0m ${falha}`);
if (mutante) {
  const mordeu = falhas.some((f) => f.startsWith(MUTANTES[mutante]));
  console.log(mordeu ? `  mutante ${mutante}: ${MUTANTES[mutante]} acendeu` : `  ✗ mutante ${mutante} não acendeu ${MUTANTES[mutante]}: régua cega`);
  process.exit(mordeu ? 0 : 1);
}
if (falhas.length) process.exit(1);
console.log('  \x1b[32m✓\x1b[0m a comparação acusa 0,1% de dano e placar errado, ignora sorteio visual e avisa a linha que não rodou inteira ou foi apagada');
