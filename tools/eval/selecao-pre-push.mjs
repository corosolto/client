#!/usr/bin/env node
/* O que o pre-push local roda: a lista fixa do HOOK (suites.mjs), que aos ORCAMENTO_HOOK_S é encerrada e deixa o
 * resto para o CI, e o que o CI não consegue rodar, quando o diff toca o que ele mede, cada um com limite próprio. */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { donoNoCI, lerExcecoes, lerWorkflows } from './ci-sem-dono.mjs';
import { HOOK, ORCAMENTO_HOOK_S } from './suites.mjs';

const SAIDA = 'tools/eval/out';
/* Encerrar os processos e escrever o relatório também cabe no prazo. */
const FOLGA_S = 3;
const ZERO = '0000000000000000000000000000000000000000';

/* Sem dono no CI: rodam aqui quando o diff toca o que medem. `segundos` é o maior tempo medido da régua, e
 * `comMutantes` o dela com os mutantes; o limite é o dobro (cobrado em hook-orcamento-check.mjs). */
export const SO_LOCAL = Object.freeze({
  'eval:operacao-flavio:browser-gate': { quando: /operacao[-_]flavio|flavio-boarding|\/tp\/flavio/, mede: 'a operação Flávio na placa de vídeo', segundos: 120 },
  'eval:bootorcamento': { quando: /^public\/js\/(?:main|boot[^/]*)\.js$|(?:^|\/)boot-|poster|splash/, mede: 'o orçamento de boot', segundos: 22, comMutantes: 71 },
});

export const limiteLocal = (passo, comMutantes = []) => 2 * (comMutantes.includes(passo) ? SO_LOCAL[passo].comMutantes ?? SO_LOCAL[passo].segundos : SO_LOCAL[passo].segundos);

const arquivosDaRegua = (script = '') => [...script.matchAll(/[\w./-]+\.mjs\b/g)].map(([arquivo]) => arquivo);

/* `comMutantes`: o mutante prova a régua, não o jogo; aqui ele só roda quando o push mexe na própria régua. */
export function selecionarPorArquivos(arquivos, { scripts = {}, scriptsAntes = scripts } = {}) {
  const caminhos = arquivos.map((bruto) => bruto.trim().replaceAll('\\', '/').replace(/^\.\//, '')).filter(Boolean);
  const comMutantes = Object.keys(SO_LOCAL).filter((passo) => scripts[passo] !== scriptsAntes[passo] || arquivosDaRegua(scripts[passo]).some((arquivo) => caminhos.includes(arquivo)));
  const soLocais = Object.entries(SO_LOCAL).filter(([passo, { quando }]) => comMutantes.includes(passo) || caminhos.some((arquivo) => quando.test(arquivo))).map(([passo]) => passo);
  return { passos: [...Object.keys(HOOK), ...soLocais], soLocais, comMutantes };
}

function git(args) {
  const r = spawnSync('git', args, { encoding: 'utf8' });
  if (r.error || r.status !== 0) throw new Error((r.stderr || r.error?.message || `git saiu ${r.status}`).trim());
  return r.stdout;
}

function nomesDoDiff(base, head) {
  return git(['diff', '--name-only', '--no-renames', `${base}...${head}`]).split('\n').filter(Boolean);
}

const ehAncestral = (velho, novo) => spawnSync('git', ['merge-base', '--is-ancestor', velho, novo]).status === 0;

/* Branch nova aberta de staging comparada com main arrasta o staging inteiro para o diff
   (09/11: 691 arquivos, fallback completo). Entre main e staging, fica a base mais perto de HEAD. */
function baseDeIntegracao(sha, remoto) {
  let melhor = '';
  for (const ref of [`${remoto}/main`, `${remoto}/staging`]) {
    let candidata = '';
    try { candidata = git(['merge-base', sha, ref]).trim(); } catch { continue; }
    if (!candidata) continue;
    if (!melhor || ehAncestral(melhor, candidata)) melhor = candidata;
  }
  return melhor;
}

export function arquivosDoPush(env = process.env) {
  const remoto = env.PREPUSH_REMOTE || 'origin';
  const entrada = env.PREPUSH_REFS || '';
  const arquivos = new Set();
  const linhas = entrada.split('\n').filter((linha) => linha.trim());
  if (!linhas.length) {
    const base = baseDeIntegracao('HEAD', remoto) || `${remoto}/main`;
    return nomesDoDiff(base, 'HEAD');
  }

  for (const linha of linhas) {
    const [, localSha, remoteRef, remoteSha] = linha.trim().split(/\s+/);
    if (!localSha || localSha === ZERO) continue;
    const nova = !remoteSha || remoteSha === ZERO;
    const integracao = baseDeIntegracao(localSha, remoto);
    if (nova && !integracao) throw new Error(`sem merge-base entre ${localSha} e ${remoto}/main ou ${remoto}/staging (${remoteRef || 'ref nova'})`);
    /* Push que trouxe staging junto: o que só o staging mudou já passou no CI dele. */
    const trouxeStaging = !nova && integracao && !ehAncestral(integracao, remoteSha);
    const base = nova || trouxeStaging ? integracao : remoteSha;
    const doPush = trouxeStaging ? new Set(nomesDoDiff(remoteSha, localSha)) : null;
    const nomes = nomesDoDiff(base, localSha).filter((nome) => !doPush || doPush.has(nome));
    for (const arquivo of nomes) arquivos.add(arquivo);
  }
  return [...arquivos];
}

function comandosDoPush(arquivos) {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
  if (!arquivos.includes('package.json')) return { scripts };
  const base = baseDeIntegracao('HEAD', process.env.PREPUSH_REMOTE || 'origin');
  return { scripts, scriptsAntes: JSON.parse(git(['show', `${base}:package.json`])).scripts };
}

export function planejarPrepushPlataforma(passos, plataforma, refs) {
  const metal = 'eval:operacao-flavio:browser-gate';
  if (plataforma !== 'linux' || !passos.includes(metal)) return { passos: [...passos], avisos: [] };
  const linhas = (refs || '').trim().split('\n').filter(Boolean);
  const shas = linhas.map(linha => linha.trim().split(/\s+/)).map(campos => campos.length === 4 ? campos[1] : '');
  if (!shas.length || shas.some(sha => !/^[0-9a-f]{40}$/.test(sha) || sha === ZERO) || new Set(shas).size !== 1) {
    throw new Error('pre-push Linux exige uma única head identificável para adiar o gate Metal');
  }
  return { passos: passos.filter(passo => passo !== metal), avisos: [`metal: pendente no Mac @ ${shas[0]}`] };
}

/* Os do HOOK são node puro, vão dois por vez e primeiro, para o prazo deles não esperar ninguém; os locais, um a um. */
export function comandosDoRunner(passos, dir = SAIDA) {
  const leves = passos.filter((passo) => !Object.hasOwn(SO_LOCAL, passo)), navegador = passos.filter((passo) => Object.hasOwn(SO_LOCAL, passo));
  return [
    ...(leves.length ? [['--jobs=2', `--json-out=${dir}/pre-push-core.json`, ...leves]] : []),
    ...navegador.map((passo, i) => [`--json-out=${dir}/pre-push-local-${i + 1}.json`, passo]),
  ];
}

function avisarLentos() {
  let resultados = [];
  try { ({ resultados } = JSON.parse(readFileSync(`${SAIDA}/pre-push-core.json`, 'utf8'))); } catch { return; }
  for (const { passo, status, duracao } of resultados) {
    if (status !== 'PRAZO' && duracao >= 5 && duracao >= 2 * HOOK[passo]) console.log(`pre-push: ${passo} levou ${Math.round(duracao)}s e o HOOK (suites.mjs) conta ${HOOK[passo]}s; se for sempre assim, tire dali e o CI cuida`);
  }
}

function lerResultados(relatorio) {
  try { return JSON.parse(readFileSync(relatorio, 'utf8')).resultados; } catch { return []; }
}

function avisarPrazo(cortados) {
  if (!cortados.length) return;
  let dono = () => 'não consegui ler os workflows';
  try { dono = donoNoCI({ scripts: JSON.parse(readFileSync('package.json', 'utf8')).scripts, workflows: lerWorkflows(), excecoes: lerExcecoes() }); } catch { /* o aviso sai mesmo assim */ }
  console.log(`pre-push: ⚠ PRAZO de ${ORCAMENTO_HOOK_S}s: ${cortados.length} passo(s) sem terminar, e o push segue`);
  for (const passo of cortados) console.log(`pre-push:   ${passo}: ${dono(passo) ?? `NENHUM job do CI cobre; rode npm run ${passo} antes do merge`}`);
}

function planejar({ passos, soLocais, comMutantes }) {
  if (process.platform !== 'linux' || !process.env.PREPUSH_REFS) return { passos, soLocais, comMutantes, avisos: [] };
  const plano = planejarPrepushPlataforma(passos, process.platform, process.env.PREPUSH_REFS);
  return { ...plano, soLocais: soLocais.filter((passo) => plano.passos.includes(passo)), comMutantes };
}

function anunciar({ passos, soLocais, comMutantes, avisos }) {
  for (const aviso of avisos) console.log(`pre-push: ${aviso}`);
  console.log(`pre-push: ${passos.length - soLocais.length} passos do HOOK, em até ${ORCAMENTO_HOOK_S}s; o CI roda os outros`);
  for (const passo of soLocais) {
    console.log(`pre-push: mais ${passo}, em até ${limiteLocal(passo, comMutantes)}s${comMutantes.includes(passo) ? ' com os mutantes, porque o push mexe na régua' : ''}; nenhum job do CI mede ${SO_LOCAL[passo].mede}`);
  }
}

/* `inicio` vem do hook, contado depois da trava: esperar a vez não gasta o prazo. */
export function executar(selecao, { roda = spawnSync, dir = SAIDA, limiteDe = limiteLocal, inicio = Number(process.env.PREPUSH_INICIO) * 1000 || Date.now(), limite = ORCAMENTO_HOOK_S } = {}) {
  const plano = planejar(selecao), { comMutantes } = plano;
  if (!process.env.PREPUSH_ANUNCIADO) anunciar(plano);
  let status = 0;
  const cortados = [];
  mkdirSync(dir, { recursive: true });
  for (const args of comandosDoRunner(plano.passos, dir)) {
    const doLote = args.filter((arg) => !arg.startsWith('--')), local = Object.hasOwn(SO_LOCAL, doLote[0]);
    const resta = local ? limiteDe(doLote[0], comMutantes) : limite - FOLGA_S - (Date.now() - inicio) / 1000;
    if (resta <= 0) { cortados.push(...doLote); continue; }
    const relatorio = args.find((arg) => arg.startsWith('--json-out=')).slice(11);
    rmSync(relatorio, { force: true });
    const { MUTANTES_DO_DIFF: _, ...env } = process.env;
    if (local) {
      env.MUTANTES_DO_DIFF = `${dir}/pre-push-mutantes.json`;
      writeFileSync(env.MUTANTES_DO_DIFF, JSON.stringify({ comMutantes }));
    }
    const r = roda(process.execPath, ['tools/eval/runner.mjs', `--prazo=${resta.toFixed(1)}`, ...args], { stdio: 'inherit', env });
    if (r.error) console.error(`pre-push: não foi possível executar o runner: ${r.error.message}`);
    /* 78: ninguém reprovou e alguém não mediu. Sem o relatório, o runner é que quebrou, e isso barra. */
    const semVeredito = lerResultados(relatorio).filter((resultado) => ['PULOU', 'PRAZO'].includes(resultado.status));
    const mudos = r.status === 78 ? semVeredito.filter((resultado) => resultado.status === 'PULOU') : [];
    const presos = semVeredito.filter((resultado) => resultado.status === 'PRAZO').map(({ passo }) => passo);
    if (!local) cortados.push(...presos);
    else if (presos.length) {
      console.log(`falhou: ${presos[0]} não terminou em ${resta}s, e nenhum job do CI cobre; rode npm run ${presos[0]}`);
      status ||= 1;
    }
    for (const { passo, motivo } of mudos) console.log(`pre-push: ⚠ SEM VEREDITO, o push segue: ${SO_LOCAL[passo]?.mede ?? passo} NÃO foi medido neste push, e ${SO_LOCAL[passo] ? 'o CI não mede' : 'fica para o CI'}. Repita com npm run ${passo}. Motivo: ${motivo}`);
    if (!existsSync(relatorio)) console.log(`falhou: o runner saiu ${r.status ?? 'sem código'} antes de dar resultado, em ${doLote.join(', ')}`);
    if (r.status !== 78 || !semVeredito.length) status ||= r.status ?? 78;
  }
  avisarPrazo(cortados);
  return status;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let arquivos = [], comandos = {};
  try {
    const explicitos = process.argv.find((arg) => arg.startsWith('--files='));
    arquivos = explicitos ? explicitos.slice('--files='.length).split(',') : arquivosDoPush();
    comandos = comandosDoPush(arquivos);
  } catch (erro) {
    if (!process.env.PREPUSH_ANUNCIADO) console.log(`pre-push: não foi possível ler o diff (${erro.message}); confira à mão o que só roda aqui: ${Object.keys(SO_LOCAL).join(', ')}`);
  }
  const selecao = selecionarPorArquivos(arquivos, comandos);
  if (process.argv.includes('--anuncio')) { anunciar(planejar(selecao)); process.exit(0); }
  const status = executar(selecao);
  avisarLentos();
  process.exit(status);
}
