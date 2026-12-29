#!/usr/bin/env node
/* juncao.mjs — A STAGING CONTINUA VERDE DEPOIS DESTE MERGE?

   POR QUE EXISTE (28/12/2026): cada PR é testado sozinho, e 160 de 220 entraram com a staging já diferente
   da que testaram. O #1606 com o #1611 a deixaram vermelha por 95 min, e o #1904 com o #1900, de novo. Os dois
   casos eram de régua rápida, então esta roda só as rápidas, sem mutantes: minutos, não a bateria inteira.

   O QUE RODA: os passos de `fast`, `deploy` e do ci.yml, menos o que exige navegador ou placa, o que tem
   dívida declarada e o que está em passos-lentos.json. Lá só mora passo MEDIDO acima do limite ou que não
   mede nesta rodada, com motivo; passo novo não está lá, então roda.

   O QUE NÃO VÊ: navegador, passo lento, mutante, as famílias do invariants.mjs e o passo do ci.yml que depende
   de variável do GitHub. Quem cobre é a bateria do PR do staging para a main.

   uso: npm run check:juncao -- [--jobs=6] [--prazo=<s>] [--arvore=<pasta>] [--plano] [--json-out=<arquivo>]
        npm run check:juncao -- --mede --jobs=2   (mede de novo os lentos que podem ter voltado a caber)
        node tools/eval/juncao.mjs --anota=<relatório>   (põe em passos-lentos.json quem passou do limite)
   Sai 0 só com todos os passos escolhidos medidos e verdes; 1 se algum reprovou; 78 se faltou medir algum. */
import './lib/node-minimo.mjs';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lerExcecoes } from './ci-sem-dono.mjs';
import { CI, unidadesDoCi } from './lotes-do-diff.mjs';
import { EH_MUTANTE } from './mutantes-do-diff.mjs';
import { SAIDA_SKIP } from './sonda-filho.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const LENTOS = path.join(AQUI, 'passos-lentos.json');

const partes = (comando) => comando.split(/\n|&&/).map((parte) => parte.trim()).filter((parte) => parte && !parte.startsWith('#'));
/* Só o que mede: um passo do ci.yml também instala programa e mexe no git, e isto roda na máquina de quem chama. */
const MEDE = /^(?:node|python3|bash -n) (?!.*\$)/;

/* As linhas do ci.yml que nenhum passo com nome npm roda. Cada uma é um passo, e o nome dela é o próprio comando:
   assim a parte lenta de um passo não leva a rápida junto. */
export function soltos({ ci, scripts }, conhecidos) {
  const cobertas = new Set(conhecidos.flatMap((passo) => partes(scripts[passo] ?? '')));
  return [...new Set(unidadesDoCi({ ci, scripts }).filter((u) => !u.regua && !u.familia).flatMap((u) => {
    const todas = partes(u.comando), normais = todas.filter((x) => !EH_MUTANTE.test(x));
    return (normais.length ? normais : todas).filter((x) => MEDE.test(x) && !cobertas.has(x));
  }))];
}

/* Todo passo que o pr-fast conhece pelo nome e que roda em node puro. */
export function candidatos({ suites, ci, scripts, excecoes }) {
  const doCi = unidadesDoCi({ ci, scripts }).flatMap((u) => (u.regua ? [u.nome] : [...u.comando.matchAll(/^\s*npm run ([\w:.-]+)\s*$/gm)].map((m) => m[1])));
  const fora = new Set(['gpu', 'local', 'navegador', 'divida'].flatMap((tipo) => Object.keys(excecoes[tipo] ?? {})));
  return [...new Set([...suites.fast, ...suites.deploy, ...doCi])].filter((passo) => !fora.has(passo));
}

export const escolhe = (passos, lentos) => passos.filter((passo) => !(lentos.segundos[passo] > lentos.limite) && !Object.hasOwn(lentos.fora, passo));

/* Passo que não terminou não conta como verde, e rodada sem passo nenhum reprova. */
export function veredito({ escolhidos, relatorio, saida }) {
  const por = new Map((relatorio?.resultados ?? []).map((r) => [r.passo, r.status]));
  const falhou = escolhidos.filter((p) => por.get(p) === 'FALHOU'), verdes = escolhidos.filter((p) => por.get(p) === 'ok');
  const semMedida = escolhidos.filter((p) => !falhou.includes(p) && !verdes.includes(p));
  const conta = `${verdes.length} de ${escolhidos.length} passos verdes`;
  if (falhou.length) return { codigo: 1, texto: `VERMELHA: ${conta}; falhou: ${falhou.join(', ')}${semMedida.length ? `; não medidos: ${semMedida.join(', ')}` : ''}` };
  if (!verdes.length) return { codigo: 1, texto: `VERMELHA: nenhum passo rodou (${escolhidos.length} escolhidos)` };
  if (semMedida.length) return { codigo: SAIDA_SKIP, texto: `SEM VEREDITO: ${conta}; não medidos: ${semMedida.join(', ')}` };
  if (saida !== 0) return { codigo: 1, texto: `VERMELHA: ${conta}, mas o runner saiu ${saida}` };
  return { codigo: 0, texto: `VERDE: ${conta}` };
}

/* Entra quem passou do limite, sai quem voltou a caber. Só passo verde tem tempo que vale. */
export function anota(lentos, relatorio) {
  const segundos = { ...lentos.segundos };
  for (const { passo, status, duracao } of relatorio.resultados) {
    if (status !== 'ok') continue;
    if (duracao > lentos.limite) segundos[passo] = Math.ceil(duracao); else delete segundos[passo];
  }
  return { ...lentos, segundos: Object.fromEntries(Object.entries(segundos).sort(([a], [b]) => a.localeCompare(b))) };
}

export const lerLentos = () => JSON.parse(readFileSync(LENTOS, 'utf8'));
const lerRelatorio = (arquivo) => { try { return JSON.parse(readFileSync(arquivo, 'utf8')); } catch { return null; } };

/* Lê a árvore em que o processo está: a pasta do --arvore, que pode não ter este arquivo ainda. */
export async function daArvore() {
  const { SUITES } = await import(pathToFileURL(path.resolve('tools/eval/suites.mjs')).href);
  const lado = { suites: SUITES, ci: readFileSync(CI, 'utf8'), scripts: JSON.parse(readFileSync('package.json', 'utf8')).scripts, excecoes: lerExcecoes() };
  const nomeados = candidatos(lado), avulsos = soltos(lado, nomeados);
  return { todos: [...nomeados, ...avulsos], comandos: Object.fromEntries(avulsos.map((x) => [x, x])) };
}

function commit() {
  try { return execFileSync('git', ['describe', '--always', '--dirty', '--exclude=*'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return 'sem git'; }
}

function roda(escolhidos, { comandos, jobs, prazo, saida }) {
  const pasta = mkdtempSync(path.join(tmpdir(), 'juncao-')), lista = path.join(pasta, 'mutantes.json'), avulsos = path.join(pasta, 'comandos.json');
  // Relatório velho não pode responder por esta rodada.
  rmSync(saida, { force: true });
  try {
    writeFileSync(lista, JSON.stringify({ comMutantes: [] }));
    writeFileSync(avulsos, JSON.stringify(comandos));
    const { LOTES_DO_DIFF, ...env } = process.env;
    const r = spawnSync(process.execPath, [path.join(AQUI, 'runner.mjs'), `--jobs=${jobs}`, '--independentes', `--comandos=${avulsos}`, `--prazo=${prazo}`, `--json-out=${saida}`, ...escolhidos], { stdio: 'inherit', env: { ...env, MUTANTES_DO_DIFF: lista } });
    return { relatorio: lerRelatorio(saida), saida: r.status ?? r.signal };
  } finally { rmSync(pasta, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const opcao = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
  const conhecida = /^--(?:(?:jobs|prazo|arvore|json-out|anota)=.+|plano|mede)$/, estranha = process.argv.slice(2).find((a) => !conhecida.test(a));
  if (estranha) { console.error(`juncao: não conheço ${estranha}; uso: --jobs=<n> --prazo=<s> --arvore=<pasta> --json-out=<arquivo> --plano --mede --anota=<relatório>`); process.exit(2); }
  const lentos = lerLentos();
  const grava = (relatorio) => {
    const novo = anota(lentos, relatorio);
    writeFileSync(LENTOS, `${JSON.stringify(novo, null, 2)}\n`);
    console.log(`juncao: ${Object.keys(novo.segundos).length} passos acima de ${novo.limite} s em ${path.relative('.', LENTOS)}`);
  };
  if (opcao('anota')) { grava(JSON.parse(readFileSync(opcao('anota'), 'utf8'))); process.exit(0); }
  const saida = path.resolve(opcao('json-out') ?? path.join(opcao('arvore') ?? '.', 'tools/eval/out/juncao.json'));
  process.chdir(opcao('arvore') ?? '.');
  // Passo de mais de quatro vezes o limite não volta a caber por acaso: medir de novo só gasta.
  const mede = process.argv.includes('--mede'), volta = (passo) => lentos.segundos[passo] <= 4 * lentos.limite;
  const { todos, comandos } = await daArvore(), escolhidos = mede ? todos.filter(volta) : escolhe(todos, lentos), arvore = commit();
  if (process.argv.includes('--plano')) { console.log(escolhidos.join('\n')); process.exit(escolhidos.length ? 0 : 1); }
  const jobs = Number(opcao('jobs') ?? Math.max(1, Math.min(6, Math.floor(availableParallelism() / 2)))), inicio = Date.now();
  console.log(`juncao: ${escolhidos.length} de ${todos.length} passos em ${arvore}, ${jobs} por vez, sem mutantes`);
  const r = escolhidos.length ? roda(escolhidos, { comandos, jobs, prazo: Number(opcao('prazo') ?? 900), saida }) : { relatorio: null, saida: 0 };
  if (mede && r.relatorio) grava(r.relatorio);
  const caros = mede ? [] : (r.relatorio?.resultados ?? []).filter((x) => x.status === 'ok' && x.duracao > 2 * lentos.limite);
  if (caros.length) console.log(`juncao: passaram do dobro de ${lentos.limite} s: ${caros.map((x) => `${x.passo} ${Math.round(x.duracao)}s`).join(', ')}. Se for sempre assim: --anota=${path.relative('.', saida)}`);
  const v = veredito({ escolhidos, ...r });
  console.log(`\njuncao ${arvore} ${v.texto} (${Math.round((Date.now() - inicio) / 1000)} s)`);
  process.exit(v.codigo);
}
