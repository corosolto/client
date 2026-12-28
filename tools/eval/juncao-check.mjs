#!/usr/bin/env node
/* juncao-check.mjs — A RODADA DA JUNÇÃO ESCOLHE O QUE DEVE, NÃO FICA VERDE SEM MEDIR E APONTA OS SUSPEITOS CERTOS?
   Mede juncao.mjs, passos-lentos.json, merges-desde-a-verde.mjs e juncao-staging.yml.
     JN1 passo sem tempo medido entra; só sai quem está medido acima do limite ou tem motivo.
     JN2 passo chamado pelo ci.yml fora das suítes entra; navegador, placa, local e dívida ficam fora.
     JN3 passos-lentos.json não tem nome morto, tempo que cabe no limite nem motivo vazio.
     JN4 as réguas dos dois casos reais rodam: eval:camadas (#1606 com #1611) e eval:launchwatchdog (#1904 com #1900).
     JN5 veredito: um vermelho reprova; faltou medir não é verde; zero passo reprova; runner com erro não é verde.
     JN6 rodando de verdade: a falha não esconde os outros passos, o preso é cortado, e a última linha é o veredito.
     JN7 merges: só o primeiro pai, todas as páginas, squash junto, e sem rodada verde ele diz que não sabe.
     JN8 workflow: push da staging, uma rodada por vez sem matar a que roda, permissões mínimas, lista só na falha.
   uso: node tools/eval/juncao-check.mjs [--mutantes] */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ALVO = { juncao: 'tools/eval/juncao.mjs', merges: 'scripts/ci/merges-desde-a-verde.mjs', fluxo: '.github/workflows/juncao-staging.yml', lentos: 'tools/eval/passos-lentos.json' };
const fontes = Object.fromEntries(Object.entries(ALVO).map(([k, a]) => [k, readFileSync(a, 'utf8')]));

/* O módulo a partir do texto, para o mutante não escrever no repositório. */
const carrega = (texto, arquivo) => {
  const url = pathToFileURL(path.resolve(arquivo)).href;
  const solto = texto.replace(/(from |import )'(\.[^']+)'/g, (_, antes, alvo) => `${antes}'${new URL(alvo, url).href}'`).replaceAll('import.meta.url', JSON.stringify(url));
  return import(`data:text/javascript;base64,${Buffer.from(solto).toString('base64')}`);
};
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const CI_FALSO = `jobs:
  lote-a:
    needs: setup
    steps:
      - name: Um
        run: npm run eval:so-no-ci
      # - name: Dois
      #   run: npm run eval:comentado
      - name: Três
        run: node tools/eval/runner.mjs eval:do-runner eval:navega --json-out=x.json
`;
const LADO = {
  suites: { fast: ['eval:novo', 'eval:lento', 'eval:limite', 'eval:navega'], deploy: ['eval:novo', 'eval:deve', 'eval:placa', 'eval:mac', 'eval:sem-packs'] }, ci: CI_FALSO, scripts: {},
  excecoes: { gpu: { 'eval:placa': 'x' }, local: { 'eval:mac': 'x' }, navegador: { 'eval:navega': {} }, divida: { 'eval:deve': 'x' }, partes: {} },
};
const LENTOS_FALSO = { limite: 5, segundos: { 'eval:lento': 6, 'eval:limite': 5 }, fora: { 'eval:sem-packs': 'x' } };

async function escolha({ juncao, lentos }) {
  const falhas = [], J = await carrega(juncao, ALVO.juncao), tabela = JSON.parse(lentos);
  const todos = J.candidatos(LADO), dentro = J.escolhe(todos, LENTOS_FALSO);
  if (!dentro.includes('eval:novo')) falhas.push('JN1 passo novo, sem tempo medido, ficou de fora');
  if (dentro.includes('eval:lento') || dentro.includes('eval:sem-packs')) falhas.push('JN1 passo acima do limite ou com motivo entrou');
  if (!dentro.includes('eval:limite')) falhas.push('JN1 passo que cabe no limite ficou de fora');
  if (!dentro.includes('eval:so-no-ci') || !dentro.includes('eval:do-runner')) falhas.push('JN2 passo que só o ci.yml chama ficou de fora');
  for (const p of ['eval:comentado', 'eval:navega', 'eval:placa', 'eval:mac', 'eval:deve']) if (todos.includes(p)) falhas.push(`JN2 ${p} não podia ser candidato`);
  const reais = await J.daArvore(), rodam = J.escolhe(reais, tabela);
  for (const p of [...Object.keys(tabela.segundos), ...Object.keys(tabela.fora)]) if (!reais.includes(p)) falhas.push(`JN3 ${p} está em passos-lentos.json e não é mais candidato: tire de lá`);
  for (const [p, s] of Object.entries(tabela.segundos)) if (!(s > tabela.limite)) falhas.push(`JN3 ${p} está em passos-lentos.json com ${s} s e cabe no limite de ${tabela.limite} s`);
  for (const [p, motivo] of Object.entries(tabela.fora)) if (!(motivo?.length > 20)) falhas.push(`JN3 ${p} fica fora sem motivo escrito`);
  for (const p of ['eval:camadas', 'eval:launchwatchdog']) if (!rodam.includes(p)) falhas.push(`JN4 ${p} não roda na junção, e foi ela que ficou vermelha no caso real`);
  const nova = J.anota({ limite: 5, segundos: { a: 9, b: 9, c: 9 }, fora: {} }, { resultados: [{ passo: 'a', status: 'ok', duracao: 2 }, { passo: 'b', status: 'FALHOU', duracao: 1 }, { passo: 'd', status: 'ok', duracao: 7.2 }] });
  if (!igual(nova.segundos, { b: 9, c: 9, d: 8 })) falhas.push(`JN1 --anota gravou ${JSON.stringify(nova.segundos)}`);
  return falhas;
}

async function veredito({ juncao }) {
  const falhas = [], { veredito: V } = await carrega(juncao, ALVO.juncao);
  const rel = (...status) => ({ resultados: status.map((s, i) => ({ passo: 'abc'[i], status: s })) });
  const casos = [
    ['tudo verde', V({ escolhidos: ['a', 'b'], relatorio: rel('ok', 'ok'), saida: 0 }), 0, /^VERDE: 2 de 2/],
    ['um vermelho', V({ escolhidos: ['a', 'b'], relatorio: rel('ok', 'FALHOU'), saida: 1 }), 1, /falhou: b/],
    ['vermelho e pulado', V({ escolhidos: ['a', 'b', 'c'], relatorio: rel('FALHOU', 'PULOU', 'ok'), saida: 1 }), 1, /falhou: a; não medidos: b/],
    ['cortado no prazo', V({ escolhidos: ['a', 'b'], relatorio: rel('ok', 'PRAZO'), saida: 78 }), 78, /^SEM VEREDITO.*não medidos: b/],
    ['passo sumiu do relatório', V({ escolhidos: ['a', 'b'], relatorio: rel('ok'), saida: 0 }), 78, /não medidos: b/],
    ['nenhum escolhido', V({ escolhidos: [], relatorio: null, saida: 0 }), 1, /nenhum passo rodou/],
    ['runner sem relatório', V({ escolhidos: ['a'], relatorio: null, saida: 2 }), 1, /nenhum passo rodou/],
    ['runner saiu com erro', V({ escolhidos: ['a'], relatorio: rel('ok'), saida: 1 }), 1, /runner saiu 1/],
  ];
  for (const [nome, v, codigo, texto] of casos) if (v.codigo !== codigo || !texto.test(v.texto)) falhas.push(`JN5 ${nome}: saiu ${v.codigo} com "${v.texto}"`);
  return falhas;
}

/* Uma árvore de mentira, com o comando de verdade. */
function deVerdade() {
  const falhas = [], pasta = mkdtempSync(path.join(tmpdir(), 'juncao-check-'));
  const rodada = (fast, prazo = 60) => {
    writeFileSync(path.join(pasta, 'tools/eval/suites.mjs'), `export const SUITES = { fast: ${JSON.stringify(fast)}, deploy: [] };`);
    const { LOTES_DO_DIFF, MUTANTES_DO_DIFF, ...env } = process.env;
    const r = spawnSync(process.execPath, [ALVO.juncao, `--arvore=${pasta}`, '--jobs=3', `--prazo=${prazo}`], { encoding: 'utf8', timeout: 60_000, env });
    return { ...r, ultima: r.stdout.trim().split('\n').at(-1) };
  };
  try {
    for (const d of ['tools/eval', '.github/workflows']) mkdirSync(path.join(pasta, d), { recursive: true });
    writeFileSync(path.join(pasta, '.github/workflows/ci.yml'), 'jobs:\n');
    writeFileSync(path.join(pasta, 'tools/eval/ci-sem-dono.json'), '{"gpu":{},"local":{},"partes":{},"divida":{}}');
    writeFileSync(path.join(pasta, 'tools/eval/ci-navegador.json'), '{}');
    writeFileSync(path.join(pasta, 'package.json'), JSON.stringify({ scripts: { ruim: 'exit 1', bom: 'true', curto: 'true && node nao-existe.mjs --mutantes', preso: 'sleep 40' } }));
    const vermelha = rodada(['ruim', 'bom', 'curto', 'sumiu']);
    if (vermelha.status !== 1 || !/VERMELHA: 2 de 4 passos verdes; falhou: ruim, sumiu/.test(vermelha.ultima)) falhas.push(`JN6 falha, passo sem script ou mutante: saiu ${vermelha.status} com "${vermelha.ultima}"`);
    const verde = rodada(['bom', 'curto']);
    if (verde.status !== 0 || !/VERDE: 2 de 2/.test(verde.ultima)) falhas.push(`JN6 rodada boa: saiu ${verde.status} com "${verde.ultima}"`);
    const presa = rodada(['bom', 'preso'], 3);
    if (presa.status !== 78 || !/SEM VEREDITO: 1 de 2 .*não medidos: preso/.test(presa.ultima)) falhas.push(`JN6 passo preso: saiu ${presa.status} com "${presa.ultima}"`);
    const vazia = rodada([]);
    if (vazia.status !== 1 || !/nenhum passo rodou/.test(vazia.ultima)) falhas.push(`JN6 lista vazia: saiu ${vazia.status} com "${vazia.ultima}"`);
  } finally { rmSync(pasta, { recursive: true, force: true }); }
  return falhas;
}

async function suspeitos({ merges }) {
  const falhas = [], M = await carrega(merges, ALVO.merges);
  const c = (sha, pais, message) => ({ sha, parents: pais.map((p) => ({ sha: p })), commit: { message } });
  // v ← m1 (PR 1, com a staging mesclada dentro) ← s (squash) ← m2 (PR 2)
  const commits = [c('p1', ['v'], 'Um'), c('interno', ['p1', 'v'], "Merge remote-tracking branch 'origin/staging'"), c('m1', ['v', 'interno'], 'Merge pull request #1 from x/a\n\nPrimeiro'),
    c('s', ['m1'], 'Terceiro (#3)'), c('p2', ['v'], 'Dois'), c('m2', ['s', 'p2'], 'Merge pull request #2 from x/b\n\nSegundo')];
  const pedidos = [];
  const api = (verde) => (caminho) => {
    pedidos.push(caminho);
    if (caminho.includes('/runs?')) return { workflow_runs: verde ? [{ head_sha: verde }] : [] };
    const pagina = Number(/[?&]page=(\d+)/.exec(caminho)[1]);
    return { total_commits: commits.length, commits: commits.slice((pagina - 1) * 4, pagina * 4) };
  };
  const pede = (verde) => M.resumo(M.consulta({ api: api(verde), repo: 'x/y', workflow: 'j.yml', branch: 'staging', head: 'm2' }));
  const linhas = pede('v').split('\n').filter((l) => l.startsWith('- '));
  if (!igual(linhas, ['- m2 #2: Segundo', '- s Terceiro (#3)', '- m1 #1: Primeiro'])) falhas.push(`JN7 a lista de merges saiu ${JSON.stringify(linhas)}`);
  if (!pedidos[0].includes('/workflows/j.yml/runs?branch=staging&status=success')) falhas.push(`JN7 a última verde veio de ${pedidos[0]}`);
  if (!/não sei listar/.test(pede(null))) falhas.push('JN7 sem rodada verde anterior ele não disse que não sabe');
  if (!/já ficou verde/.test(M.resumo({ head: 'v', verde: 'v', commits: [] }))) falhas.push('JN7 mesma árvore já verde: não apontou passo instável');
  let parou = false;
  try { M.consulta({ api: (x) => (x.includes('/runs?') ? { workflow_runs: [{ head_sha: 'v' }] } : { total_commits: 9, commits: [] }), repo: 'x/y', workflow: 'j', branch: 's', head: 'm2' }); } catch { parou = true; }
  if (!parou) falhas.push('JN7 comparação incompleta virou lista');
  return falhas;
}

function workflow({ fluxo }) {
  const falhas = [], y = fluxo.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  const topo = (nome) => new RegExp(`^${nome}:\\n((?:[ ].*\\n|\\n)+)`, 'm').exec(y)?.[1].trimEnd() ?? '';
  if (topo('on') !== '  push:\n    branches: [staging]\n  workflow_dispatch:') falhas.push(`JN8 gatilho: ${topo('on')}`);
  if (topo('permissions') !== '  contents: read\n  actions: read' || (y.match(/permissions:/g) ?? []).length !== 1) falhas.push('JN8 permissões além de contents: read e actions: read');
  if (topo('concurrency') !== '  group: juncao-staging\n  cancel-in-progress: false') falhas.push('JN8 merge novo tem que esperar a rodada, numa fila só');
  const passos = y.split(/^      - /m).slice(1), roda = passos.find((p) => p.includes('check:juncao')), lista = passos.find((p) => p.includes('merges-desde-a-verde.mjs'));
  if (!roda || /continue-on-error|\|\| true/.test(y) || !/set -o pipefail/.test(roda)) falhas.push('JN8 o vermelho do comando não chega ao job');
  const prazo = Number(/--prazo=(\d+)/.exec(roda ?? '')?.[1]), teto = Number(/timeout-minutes: (\d+)/.exec(y)?.[1]);
  if (!(prazo <= (teto - 5) * 60)) falhas.push(`JN8 prazo de ${prazo} s não cabe no limite de ${teto} min do job: passo preso mataria o veredito`);
  if (!lista || !/^        if: failure\(\)$/m.test(lista) || !/GITHUB_STEP_SUMMARY/.test(lista) || !lista.includes('--workflow=juncao-staging.yml --branch=staging')) falhas.push('JN8 a lista de merges tem que sair no resumo, só quando reprova');
  if ((y.match(/^  [\w-]+:$/gm) ?? []).filter((l) => l !== '  push:' && l !== '  workflow_dispatch:').length !== 1) falhas.push('JN8 a junção é um job só');
  return falhas;
}

const BLOCOS = { escolha, veredito, suspeitos, workflow };
const falhas = [...(await Promise.all(Object.values(BLOCOS).map((b) => b(fontes)))).flat(), ...deVerdade()];

if (process.argv.includes('--mutantes')) {
  const MUTANTES = [
    ['passo novo fica de fora', 'escolha', 'JN1', 'juncao', '!(lentos.segundos[passo] > lentos.limite)', 'lentos.segundos[passo] <= lentos.limite'],
    ['o limite não corta', 'escolha', 'JN1', 'juncao', '!(lentos.segundos[passo] > lentos.limite) && ', ''],
    ['falha vira tempo', 'escolha', 'JN1', 'juncao', "if (status !== 'ok') continue;", ''],
    ['só as suítes', 'escolha', 'JN2', 'juncao', '...suites.deploy, ...doCi', '...suites.deploy'],
    ['navegador entra', 'escolha', 'JN2', 'juncao', "'local', 'navegador', ", "'local', "],
    ['dívida entra', 'escolha', 'JN2', 'juncao', ", 'divida'", ''],
    ['nome morto na tabela', 'escolha', 'JN3', 'lentos', '"segundos": {', '"segundos": {"eval:nao-existe": 9,'],
    ['camadas vira lenta', 'escolha', 'JN4', 'lentos', '"segundos": {', '"segundos": {"eval:camadas": 13,'],
    ['faltou medir vira verde', 'veredito', 'JN5', 'juncao', /  if \(semMedida\.length\) return.*\n/, ''],
    ['zero passo vira verde', 'veredito', 'JN5', 'juncao', /  if \(!verdes\.length\) return.*\n/, ''],
    ['vermelho some', 'veredito', 'JN5', 'juncao', /  if \(falhou\.length\) return.*\n/, ''],
    ['erro do runner some', 'veredito', 'JN5', 'juncao', /  if \(saida !== 0\) return.*\n/, ''],
    ['lista todo merge', 'suspeitos', 'JN7', 'merges', 'const entradas = entradasDesde(head, commits)', 'const entradas = commits.filter((c) => c.parents.length > 1)'],
    ['só a primeira página', 'suspeitos', 'JN7', 'merges', 'total = r.total_commits;', ''],
    ['segue o segundo pai', 'suspeitos', 'JN7', 'merges', 'c.parents[0]?.sha', 'c.parents.at(-1)?.sha'],
    ['verde de qualquer branch', 'suspeitos', 'JN7', 'merges', 'branch=${branch}&', ''],
    ['compara com a última, não com a última verde', 'suspeitos', 'JN7', 'merges', '&status=success', ''],
    ['merge novo mata a rodada', 'workflow', 'JN8', 'fluxo', 'cancel-in-progress: false', 'cancel-in-progress: true'],
    ['uma fila por commit', 'workflow', 'JN8', 'fluxo', 'group: juncao-staging', 'group: juncao-staging-${{ github.sha }}'],
    ['pode comentar em PR', 'workflow', 'JN8', 'fluxo', '  actions: read\n', '  actions: read\n  pull-requests: write\n'],
    ['o tee engole o vermelho', 'workflow', 'JN8', 'fluxo', 'set -o pipefail\n', 'true\n'],
    ['lista só no sucesso', 'workflow', 'JN8', 'fluxo', 'if: failure()', 'if: success()'],
    ['prazo maior que o job', 'workflow', 'JN8', 'fluxo', '--prazo=900', '--prazo=1800'],
  ];
  for (const [nome, bloco, clausula, fonte, de, para] of MUTANTES) {
    const texto = fontes[fonte].replace(de, () => para);
    if (texto === fontes[fonte]) { falhas.push(`mutante "${nome}" não aplicou em ${ALVO[fonte]}`); continue; }
    let novas;
    try { novas = await BLOCOS[bloco]({ ...fontes, [fonte]: texto }); } catch (erro) { falhas.push(`mutante "${nome}" quebrou em vez de reprovar: ${erro.message}`); continue; }
    if (novas.some((f) => f.startsWith(clausula) && !falhas.includes(f))) console.log(`  mutante "${nome}": ${clausula} acendeu`);
    else falhas.push(`mutante "${nome}" não acendeu ${clausula}: régua cega`);
  }
}
for (const f of falhas) console.log(`  \x1b[31m✗\x1b[0m ${f}`);
if (falhas.length) process.exit(1);
console.log('  \x1b[32m✓\x1b[0m a junção roda os passos rápidos, só fica verde medindo todos e lista os merges certos');
