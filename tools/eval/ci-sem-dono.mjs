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
     local     — o runner do GitHub não consegue medir; quem roda é o hook de push.
     fora      — régua aposentada: não está em suíte nem roda no CI. `emVez` é a que barra no lugar.
     partes    — o CI roda o passo fatiado; só vale se TODAS as fatias têm dono.
     divida    — vermelho conhecido. Roda mesmo assim: no dia em que passar, o lote
               reprova pedindo para tirar da lista. A lista só encolhe.
     segundos  — tempo no CI dos passos de 40 s ou mais; reparte os lotes por igual. Os tempos
               saem do artefato `sem-dono-tempos-*` do próprio job.

   A quarta exceção é o ci-navegador.json: exige servidor e Chromium, e o portao-browser roda todos em lotes.

   Uso: node tools/eval/ci-sem-dono.mjs --lista
        node tools/eval/ci-sem-dono.mjs --lote=1/2
   ============================================================================ */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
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
  const ler = (nome) => JSON.parse(readFileSync(`tools/eval/${nome}.json`, 'utf8'));
  return { ...ler('ci-sem-dono'), navegador: ler('ci-navegador') };
}

/* Só linha viva de workflow que dispara em pull_request conta: comentário não executa, e `|| true` não cobra. */
const conta = (linha) => !/^\s*#/.test(linha) && !/\|\| true\s*$/.test(linha);
export function comandosDePR(workflows) {
  return Object.values(workflows)
    .filter((texto) => /^ {2}pull_request:/m.test(texto))
    .flatMap((texto) => texto.split('\n').filter(conta));
}

/* A pergunta "estas linhas de workflow rodam o passo?", para a conta geral e para cada job. */
function quemCita(linhas, scripts) {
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
  return (passo) => palavras.has(passo) || (partes(passo).length > 0 && partes(passo).every(executa));
}

export function passosSemDono({ suites = SUITES, scripts, workflows, excecoes }) {
  const citado = quemCita(comandosDePR(workflows), scripts);
  const coberto = (passo) => citado(passo) || (excecoes.partes[passo]?.every(citado) ?? false);
  return [...new Set([...suites.fast, ...suites.deploy])]
    .filter((passo) => !coberto(passo) && !['gpu', 'local', 'navegador'].some((tipo) => Object.hasOwn(excecoes[tipo] ?? {}, passo)));
}

/* Para o aviso do hook: em que job do PR o passo roda. `null` = em nenhum. */
export function donoNoCI({ scripts, workflows, excecoes }) {
  const semDono = passosSemDono({ scripts, workflows, excecoes });
  const jobs = Object.entries(workflows).filter(([, texto]) => /^ {2}pull_request:/m.test(texto)).flatMap(([arquivo, texto]) => {
    const corpo = texto.slice(texto.search(/^jobs:/m)), workflow = texto.match(/^name: (.+)$/m)?.[1] ?? arquivo;
    return [...corpo.matchAll(/^ {2}([\w-]+):\n([\s\S]*?)(?=^ {2}[\w-]+:\n|$(?![\s\S]))/gm)]
      .map(([, job, bloco]) => ({ nome: `${workflow} / ${job}`, cita: quemCita(bloco.split('\n').filter(conta), scripts) }));
  });
  return (passo) => {
    if (semDono.includes(passo)) return 'pr-fast / sem-dono';
    if (Object.hasOwn(excecoes.navegador, passo)) return 'portao-browser / portao-sem-dono';
    const fatias = excecoes.partes[passo] ?? [passo];
    return [...new Set(fatias.flatMap((fatia) => jobs.find(({ cita }) => cita(fatia))?.nome ?? []))].join(', ') || null;
  };
}

/* Tempo médio de quem não está em `segundos`: 939 s em 253 passos no CI. */
export const LEVE = 4;

/* Um lote de 8 min cabe na conta de 15 min por PR; abaixo disso, job a mais só paga checkout. */
export const LOTES = 4;
const ALVO_S = 480;
export function quantosLotes(passos, segundos = lerExcecoes().segundos) {
  const total = passos.reduce((soma, passo) => soma + (segundos[passo] ?? LEVE), 0);
  return Math.max(1, Math.min(LOTES, passos.length, Math.ceil(total / ALVO_S)));
}

/* Reparte por tempo. No rodízio puro os dois passos mais caros caíram juntos e o lote bateu no limite do job (27/12/2026). */
export function lote(passos, indice, total, segundos = lerExcecoes().segundos) {
  return planejarShards(passos, Object.fromEntries(passos.map((passo) => [passo, segundos[passo] ?? LEVE])), total)[indice - 1];
}

/* Tempo declarado que já não é o real deixa um lote vazio e estoura outro: aviso no próprio job. */
export function envelhecidos(resultados, segundos = lerExcecoes().segundos) {
  return resultados.filter(({ status, mutantes }) => status === 'ok' && mutantes !== 'pulados').flatMap(({ passo, duracao }) => {
    const declarado = segundos[passo] ?? LEVE;
    return Math.max(duracao, declarado) >= 40 && (duracao > declarado * 1.5 || duracao < declarado / 2) ? [{ passo, declarado, medido: Math.round(duracao) }] : [];
  });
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
  const medidos = `tools/eval/out/ci-sem-dono-${indice}.json`;
  if (vivos.length && existsSync(medidos)) for (const { passo, declarado, medido } of envelhecidos(JSON.parse(readFileSync(medidos, 'utf8')).resultados)) {
    console.log(`::warning title=Tempo velho no lote::${passo} levou ${medido} s e a divisão conta ${declarado} s; atualize segundos em tools/eval/ci-sem-dono.json`);
  }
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
