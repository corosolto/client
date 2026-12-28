#!/usr/bin/env node
/* ============================================================================
   ci-sem-dono.mjs — PASSO QUE NENHUM WORKFLOW CITA RODA AQUI, EM LOTES
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O ci.yml lista cada régua à mão, e o package.json/suites.mjs lista de novo.
   Passo novo entrava na suíte e ficava fora do CI: em 23/12/2026, 64 dos 122
   passos do check:deploy e 241 dos 370 do check:fast só rodavam na máquina de
   quem empurra. Onze da fast estavam vermelhos no staging, e quatro deles nem
   executavam mais (recortam o main.js, e o main.js mudou).

   COMO FUNCIONA: o conjunto é CALCULADO. Sem dono = está em fast ou deploy e
   nenhum workflow de pull_request o executa. Passo novo entra sozinho no lote;
   passo que ganha job próprio sai sozinho.

   As exceções são declaradas em ci-sem-dono.json, com motivo:
     gpu       — exige GPU de verdade; quem roda é o Mac.
     navegador — exige servidor e Chromium; o destino é o portao-browser.
     partes    — o CI roda o passo fatiado; só vale se TODAS as fatias têm dono.
     divida    — vermelho conhecido. Roda mesmo assim: no dia em que passar, o lote
               reprova pedindo para tirar da lista. A lista só encolhe.
     segundos  — tempo no CI dos passos de 40 s ou mais; reparte os lotes por igual. Os tempos
               saem do artefato `sem-dono-tempos-*` do próprio job.

   Uso: node tools/eval/ci-sem-dono.mjs --lista
        node tools/eval/ci-sem-dono.mjs --lote=1/2
   ============================================================================ */
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { planejarShards } from './lib/duration-shards.mjs';
import { SUITES } from './suites.mjs';
import { lerFora } from './fora-do-diff.mjs';

const WORKFLOWS = '.github/workflows';
const ENTRADA_PROPRIA = 'tools/eval/ci-sem-dono.mjs';

export function lerWorkflows() {
  return Object.fromEntries(readdirSync(WORKFLOWS).filter((nome) => nome.endsWith('.yml'))
    .map((nome) => [nome, readFileSync(`${WORKFLOWS}/${nome}`, 'utf8')]));
}

export function lerExcecoes() {
  return JSON.parse(readFileSync('tools/eval/ci-sem-dono.json', 'utf8'));
}

/* Comentário não executa nada: só linha viva de workflow que dispara em pull_request conta. */
export function comandosDePR(workflows) {
  return Object.values(workflows)
    .filter((texto) => /^ {2}pull_request:/m.test(texto))
    .flatMap((texto) => texto.split('\n').filter((linha) => !/^\s*#/.test(linha)));
}

export function passosSemDono({ suites = SUITES, scripts, workflows, excecoes }) {
  const linhas = comandosDePR(workflows);
  // Rótulo e variável citam o passo sem rodar: das chaves do YAML, só `run:` executa.
  const palavras = new Set(linhas.filter((linha) => !/^\s*(?:- )?(?!run:)[\w-]+:(?:\s|$)/.test(linha)).flatMap((linha) => linha.trim().split(/\s+/)));
  const texto = linhas.join('\n');
  const partes = (passo) => String(scripts[passo] ?? '').split('&&').map((parte) => parte.trim()).filter(Boolean);
  // `x.mjs --mutante=y` no CI não roda `x.mjs`: a parte tem que terminar onde o comando termina.
  const executa = (parte) => {
    for (let i = texto.indexOf(parte); i >= 0; i = texto.indexOf(parte, i + 1)) {
      if (/^\s*?(?:$|\n|&&|\|\||[;|)"'])/.test(texto.slice(i + parte.length, i + parte.length + 8))) return true;
    }
    return false;
  };
  const citado = (passo) => palavras.has(passo) || (partes(passo).length > 0 && partes(passo).every(executa));
  const coberto = (passo) => citado(passo) || (excecoes.partes[passo]?.every(citado) ?? false);
  return [...new Set([...suites.fast, ...suites.deploy])]
    .filter((passo) => !coberto(passo) && !Object.hasOwn(excecoes.gpu, passo) && !Object.hasOwn(excecoes.navegador, passo));
}

/* Tempo médio de quem não está em `segundos`: 939 s em 253 passos no CI. */
export const LEVE = 4;

/* Um lote de 8 min cabe na conta de 15 min por PR; abaixo disso, job a mais só paga checkout. */
export const LOTES = 3;
const ALVO_S = 480;
export function quantosLotes(passos, segundos = lerExcecoes().segundos) {
  const total = passos.reduce((soma, passo) => soma + (segundos[passo] ?? LEVE), 0);
  return Math.max(1, Math.min(LOTES, passos.length, Math.ceil(total / ALVO_S)));
}

/* Reparte por tempo. No rodízio puro os dois passos mais caros caíram juntos e o lote bateu no limite do job (27/12/2026). */
export function lote(passos, indice, total, segundos = lerExcecoes().segundos) {
  return planejarShards(passos, Object.fromEntries(passos.map((passo) => [passo, segundos[passo] ?? LEVE])), total)[indice - 1];
}

function rodarRunner(passos, saida) {
  return spawnSync(process.execPath, ['tools/eval/runner.mjs', ...passos, `--json-out=${saida}`], { stdio: 'inherit' }).status ?? 78;
}

function rodarLote(indice, total) {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
  const excecoes = lerExcecoes();
  const fora = lerFora(process.env.LOTES_DO_DIFF);
  const semDono = passosSemDono({ scripts, workflows: lerWorkflows(), excecoes }).filter((passo) => !fora.has(passo));
  const doLote = lote(semDono, indice, total);
  const vivos = doLote.filter((passo) => !Object.hasOwn(excecoes.divida, passo));
  const dividas = doLote.filter((passo) => Object.hasOwn(excecoes.divida, passo));
  console.log(`ci-sem-dono: lote ${indice}/${total}, ${vivos.length} passos e ${dividas.length} dívidas`);
  let status = !vivos.length ? 0 : rodarRunner(vivos, `tools/eval/out/ci-sem-dono-${indice}.json`);
  for (const passo of dividas) {
    const r = spawnSync('npm', ['run', '--silent', passo], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.status === 0) {
      console.log(`  ✗ dívida paga: ${passo} passou. Tire de tools/eval/ci-sem-dono.json para ela voltar a reprovar`);
      status ||= 1;
    } else console.log(`  dívida: ${passo} segue vermelho (${excecoes.divida[passo]})`);
  }
  return status;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pedido = process.argv.find((a) => a.startsWith('--lote='))?.slice('--lote='.length);
  const casa = /^([1-9]\d*)\/([1-9]\d*)$/.exec(pedido ?? '');
  if (process.argv.includes('--lista')) {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
    console.log(passosSemDono({ scripts, workflows: lerWorkflows(), excecoes: lerExcecoes() }).join('\n'));
  } else if (!casa || Number(casa[1]) > Number(casa[2])) {
    console.error(`uso: node ${ENTRADA_PROPRIA} --lista | --lote=<i>/<n>`);
    process.exit(2);
  } else process.exit(rodarLote(Number(casa[1]), Number(casa[2])));
}
