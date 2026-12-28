#!/usr/bin/env node
/* ============================================================================
   ci-sem-dono-check.mjs — O LOTE DOS SEM DONO NÃO PODE SUMIR DO CI
   ----------------------------------------------------------------------------
   O ci-sem-dono.mjs garante que passo sem job próprio rode no PR. Se o lote dele
   sair do ci.yml, centenas de passos voltam a rodar só no hook, em silêncio. Por
   isso esta régua tem passo próprio, fora do lote.

   Cláusulas:
     CSD1 um job do ci.yml roda o ci-sem-dono.mjs com TODOS os lotes de 1 a n quando o
          `setup` não calculou a lista do diff.
     CSD2 esse job está nos `needs` do agregador `build`, o contexto obrigatório.
     CSD3 exceção declarada existe nas suítes, tem motivo e ainda é necessária:
          passo que ganhou dono no CI sai da lista.
     CSD4 passo comentado no ci.yml volta para o lote. Provado comentando de fato
          a linha de um passo com dono e refazendo a conta.
     CSD5 rodar só o mutante de um passo não conta como rodar o passo: a linha
          `x.mjs --mutante=y` deixa o `x.mjs` no lote.
     CSD6 citar o passo num rótulo ou numa variável não conta como rodar. O
          ops:selftest ficou sem rodar inteiro porque um `name:` tinha o nome dele.
     CSD7 nenhum lote passa de 15% acima da média, pelos `segundos` do ci-sem-dono.json,
          e todo passo cronometrado ali ainda é sem dono.

   Mutantes: lote-sumiu, fora-do-build, excecao-fantasma, saida-invisivel,
             so-o-mutante, so-o-nome, rodizio.

   Uso: node tools/eval/ci-sem-dono-check.mjs [--mutante=<nome>]
        Com --mutante, sai 0 quando a cláusula esperada acende.
   ============================================================================ */
import { readFileSync } from 'node:fs';
import { SUITES } from './suites.mjs';
import { LEVE, LOTES, lerExcecoes, lerWorkflows, lote, passosSemDono } from './ci-sem-dono.mjs';

const MUTANTES = { 'lote-sumiu': 'CSD1', 'fora-do-build': 'CSD2', 'excecao-fantasma': 'CSD3', 'saida-invisivel': 'CSD4', 'so-o-mutante': 'CSD5', 'so-o-nome': 'CSD6', rodizio: 'CSD7' };
const mutante = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
if (mutante && !MUTANTES[mutante]) { console.error(`mutante desconhecido: ${mutante}`); process.exit(2); }

const JOB = 'sem-dono';
const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
const workflows = lerWorkflows();
const excecoes = lerExcecoes();
const falhas = [];

function troca(texto, de, para) {
  const novo = texto.replace(de, para);
  if (novo === texto) { console.log(`  ✗ MUTANTE ${mutante || 'interno'} NÃO APLICOU: ${de}`); process.exit(4); }
  return novo;
}
if (mutante === 'lote-sumiu') workflows['ci.yml'] = troca(workflows['ci.yml'], /\|\| '\[1, /, "|| '[");
if (mutante === 'fora-do-build') workflows['ci.yml'] = troca(workflows['ci.yml'], new RegExp(`, ${JOB}(?=[,\\]])`), '');
if (mutante === 'excecao-fantasma') excecoes.gpu['eval:nao-existe'] = 'fantasma';

const ci = workflows['ci.yml'];
const bloco = (job) => ci.match(new RegExp(`^  ${job}:\\n([\\s\\S]*?)(?=^  [\\w-]+:|$(?![\\s\\S]))`, 'm'))?.[1] ?? '';
const vivo = (texto) => texto.split('\n').filter((linha) => !/^\s*#/.test(linha)).join('\n');

const jobSemDono = vivo(bloco(JOB));
const total = /ci-sem-dono\.mjs --lote=\$\{\{ matrix\.lote \}\}\/\$\{\{ strategy\.job-total \}\}/.test(jobSemDono) ? LOTES : 0;
const declarados = (jobSemDono.match(/lote: \$\{\{ fromJSON\(needs\.setup\.outputs\.sem_dono \|\| '\[([^\]]*)\]'\) \}\}/)?.[1] ?? '').split(',').map(Number);
const esperados = Array.from({ length: total }, (_, i) => i + 1);
if (!total || JSON.stringify(declarados) !== JSON.stringify(esperados)) {
  falhas.push(`CSD1 o job ${JOB} do ci.yml precisa rodar os lotes ${esperados.join(', ') || '1 a n'}; declarados: ${declarados.join(', ')}. Lote ausente = passos que ninguém roda`);
}
if (/continue-on-error/.test(jobSemDono)) falhas.push(`CSD1 o job ${JOB} engole a falha com continue-on-error`);
const necessarios = (vivo(bloco('build')).match(/needs: \[([^\]]*)\]/)?.[1] ?? '').split(',').map((n) => n.trim());
if (!necessarios.includes(JOB)) falhas.push(`CSD2 o agregador build não espera o job ${JOB}: vermelho nele não seguraria o merge`);

const nasSuites = new Set([...SUITES.fast, ...SUITES.deploy]);
const semNada = passosSemDono({ scripts, workflows, excecoes: { gpu: {}, navegador: {}, partes: {}, divida: {} } });
for (const tipo of ['gpu', 'navegador', 'divida']) {
  for (const [passo, motivo] of Object.entries(excecoes[tipo])) {
    if (!nasSuites.has(passo)) falhas.push(`CSD3 ${tipo}: ${passo} não está em fast nem em deploy`);
    else if (!semNada.includes(passo)) falhas.push(`CSD3 ${tipo}: ${passo} já tem dono no CI; tire de ci-sem-dono.json`);
    if (!motivo) falhas.push(`CSD3 ${tipo}: ${passo} sem motivo`);
  }
}

const COM_DONO = 'eval:mapcontrato';
const semALinha = mutante === 'saida-invisivel' ? ci
  : troca(ci, new RegExp(`^(\\s*)(run: npm run ${COM_DONO})$`, 'm'), '$1# $2');
const semDono = passosSemDono({ scripts, workflows, excecoes });
const depois = passosSemDono({ scripts, workflows: { ...workflows, 'ci.yml': semALinha }, excecoes });
if (semDono.includes(COM_DONO) || !depois.includes(COM_DONO)) {
  falhas.push(`CSD4 ${COM_DONO} saiu do ci.yml e a conta não o devolveu para o lote`);
}
const comSufixo = mutante === 'so-o-mutante' ? ci
  : troca(ci, new RegExp(`^(\\s*)run: npm run ${COM_DONO}$`, 'm'), `$1run: ${scripts[COM_DONO]} --mutante=x`);
if (!passosSemDono({ scripts, workflows: { ...workflows, 'ci.yml': comSufixo }, excecoes }).includes(COM_DONO)) {
  falhas.push(`CSD5 o ci.yml roda só o mutante de ${COM_DONO} e a conta deu o passo como coberto`);
}
for (const chave of ['- name', 'X']) {
  const soCita = mutante === 'so-o-nome' ? ci
    : troca(ci, new RegExp(`^(\\s*)run: npm run ${COM_DONO}$`, 'm'), `$1${chave}: ${COM_DONO}`);
  if (!passosSemDono({ scripts, workflows: { ...workflows, 'ci.yml': soCita }, excecoes }).includes(COM_DONO)) {
    falhas.push(`CSD6 o ci.yml só cita ${COM_DONO} em \`${chave}:\` e a conta deu o passo como coberto`);
  }
}
const lotes = esperados.map((i) => (mutante === 'rodizio' ? lote(semDono, i, total, {}) : lote(semDono, i, total))), repartidos = lotes.flat();
const cargas = lotes.map((passos) => passos.reduce((soma, passo) => soma + (excecoes.segundos[passo] ?? LEVE), 0)), media = cargas.reduce((a, b) => a + b, 0) / (total || 1);
if (Math.max(0, ...cargas) > media * 1.15) falhas.push(`CSD7 lotes desiguais: ${cargas.join(', ')} s; o maior passa de 15% acima da média e bate no limite do job`);
for (const passo of Object.keys(excecoes.segundos)) if (!semDono.includes(passo)) falhas.push(`CSD7 ${passo} tem tempo em ci-sem-dono.json e já não é sem dono; tire de lá`);
if (total && new Set(repartidos).size !== semDono.length) falhas.push('CSD4 a soma dos lotes não cobre todos os passos sem dono');

for (const falha of falhas) console.log(`  \x1b[31m✗\x1b[0m ${falha}`);
if (mutante) {
  const mordeu = falhas.some((f) => f.startsWith(MUTANTES[mutante]));
  console.log(mordeu ? `  mutante ${mutante}: ${MUTANTES[mutante]} acendeu` : `  ✗ mutante ${mutante} não acendeu ${MUTANTES[mutante]}: régua cega`);
  process.exit(mordeu ? 0 : 1);
}
if (falhas.length) process.exit(1);
const conta = (tipo) => Object.keys(excecoes[tipo]).length;
console.log(`  \x1b[32m✓\x1b[0m ${semDono.length} passos sem job próprio rodam em ${total} lotes · dívida ${conta('divida')} · navegador ${conta('navegador')} · gpu ${conta('gpu')}`);
