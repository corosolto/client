#!/usr/bin/env node
/* juncao-check.mjs — A RODADA DA JUNÇÃO ESCOLHE O QUE DEVE, NÃO FICA VERDE SEM MEDIR E APONTA OS SUSPEITOS CERTOS?
   Mede juncao.mjs, passos-lentos.json, merges-desde-a-verde.mjs e juncao-staging.yml.
     JN1 passo sem tempo medido entra; só sai quem está medido acima do limite ou tem motivo.
     JN2 passo que só o ci.yml chama entra, com nome npm ou não; navegador, placa, local e dívida ficam fora, e nada que
         instale programa ou dependa de variável do GitHub roda na máquina de quem chama.
     JN3 passos-lentos.json não tem nome morto, tempo que cabe no limite nem motivo vazio.
     JN4 as réguas dos dois casos reais rodam: eval:camadas (#1606 com #1611) e eval:launchwatchdog (#1904 com #1900).
     JN5 veredito: um vermelho reprova; faltou medir não é verde; zero passo reprova; runner com erro não é verde.
     JN6 rodando de verdade: a falha não esconde os outros passos e mostra o motivo, o preso é cortado, relatório velho e lista
         de PR não contam, e a última linha é o veredito.
     JN7 merges: só o primeiro pai, todas as páginas, squash junto, só verde que vem antes do commit, e sem ela ele diz que não sabe.
     JN8 workflow: push da staging, uma rodada por vez sem matar a que roda, permissões mínimas, lista só na falha.
     JN9 passo que abre navegador, mesmo por uma biblioteca, roda depois dos outros e sozinho, dentro do mesmo prazo e relatório.
   uso: node tools/eval/juncao-check.mjs [--mutantes] */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ALVO = { juncao: 'tools/eval/juncao.mjs', merges: 'scripts/ci/merges-desde-a-verde.mjs', fluxo: '.github/workflows/juncao-staging.yml', lentos: 'tools/eval/passos-lentos.json' };
const fontes = Object.fromEntries(Object.entries(ALVO).map(([k, a]) => [k, readFileSync(a, 'utf8')]));

/* O módulo a partir do texto, para o mutante não escrever no repositório. */
const solta = (texto, arquivo) => {
  const url = pathToFileURL(path.resolve(arquivo)).href;
  return texto.replace(/(from |import )'(\.[^']+)'/g, (_, antes, alvo) => `${antes}'${new URL(alvo, url).href}'`).replaceAll('import.meta.url', JSON.stringify(url));
};
const carrega = (texto, arquivo) => import(`data:text/javascript;base64,${Buffer.from(solta(texto, arquivo)).toString('base64')}`);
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
      - name: Sem nome npm
        run: |
          # comentário
          node tools/a.mjs --mutantes
          node tools/a.mjs
      - name: Já coberto
        run: node tools/b.mjs
      - name: Instala
        run: bash scripts/ci/instala.sh
      - name: Do GitHub
        run: node tools/c.mjs "$GITHUB_SHA"
`;
const LADO = {
  suites: { fast: ['eval:novo', 'eval:lento', 'eval:limite', 'eval:navega'], deploy: ['eval:novo', 'eval:deve', 'eval:placa', 'eval:mac', 'eval:sem-packs'] }, ci: CI_FALSO, scripts: { 'eval:novo': 'node tools/b.mjs && node tools/b.mjs --mutantes' },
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
  const avulsos = J.soltos(LADO, todos);
  if (!igual(avulsos, ['node tools/a.mjs'])) falhas.push(`JN2 dos passos sem nome npm saiu ${JSON.stringify(avulsos)}`);
  const { todos: reais, comandos } = await J.daArvore(), rodam = J.escolhe(reais, tabela);
  if (!Object.keys(comandos).length || !Object.keys(comandos).every((p) => reais.includes(p))) falhas.push('JN2 os passos do ci.yml sem nome npm não chegaram à lista');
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
function naArvore(juncao, clausula, mede) {
  const falhas = [], pasta = mkdtempSync(path.join(tmpdir(), 'juncao-check-')), comando = path.join(pasta, 'comando.mjs');
  const rodada = (fast, prazo = 60) => {
    writeFileSync(path.join(pasta, 'tools/eval/suites.mjs'), `export const SUITES = { fast: ${JSON.stringify(fast)}, deploy: [] };`);
    const env = { ...process.env, LOTES_DO_DIFF: path.join(pasta, 'lotes.json') };
    const r = spawnSync(process.execPath, [comando, `--arvore=${pasta}`, '--jobs=3', `--prazo=${prazo}`], { encoding: 'utf8', timeout: 60_000, env });
    return { ...r, ultima: r.stdout.trim().split('\n').at(-1) };
  };
  try {
    for (const d of ['tools/eval', '.github/workflows']) mkdirSync(path.join(pasta, d), { recursive: true });
    const guarda = solta(juncao, ALVO.juncao), direto = guarda.replace(/^if \(process\.argv\[1\] && .*\{$/m, '{');
    if (direto === guarda) return [`${clausula} não achei a entrada do comando para rodar`];
    writeFileSync(comando, direto);
    writeFileSync(path.join(pasta, 'lotes.json'), '{"completo":false,"fora":["bom"]}');
    writeFileSync(path.join(pasta, 'tools/eval/ci-sem-dono.json'), '{"gpu":{},"local":{},"partes":{},"divida":{}}');
    writeFileSync(path.join(pasta, 'tools/eval/ci-navegador.json'), '{}');
    mede({ falhas, pasta, rodada });
  } finally { rmSync(pasta, { recursive: true, force: true }); }
  return falhas;
}

const deVerdade = ({ juncao }) => naArvore(juncao, 'JN6', ({ falhas, pasta, rodada }) => {
  writeFileSync(path.join(pasta, '.github/workflows/ci.yml'), "jobs:\n  lote:\n    needs: setup\n    steps:\n      - name: Passo avulso\n        run: node -e 0\n");
  writeFileSync(path.join(pasta, 'package.json'), JSON.stringify({ scripts: { ruim: 'echo o-motivo; exit 1', bom: 'true', curto: 'true && node nao-existe.mjs --mutantes', preso: 'sleep 9' } }));
  const vermelha = rodada(['ruim', 'bom', 'curto', 'sumiu']);
  if (vermelha.status !== 1 || !/VERMELHA: 3 de 5 passos verdes; falhou: ruim, sumiu/.test(vermelha.ultima) || !/^o-motivo$/m.test(vermelha.stdout)) falhas.push(`JN6 falha, passo sem script ou mutante: saiu ${vermelha.status} com "${vermelha.ultima}"`);
  const verde = rodada(['bom', 'curto']);
  if (verde.status !== 0 || !/VERDE: 3 de 3/.test(verde.ultima)) falhas.push(`JN6 rodada boa: saiu ${verde.status} com "${verde.ultima}"`);
  const presa = rodada(['bom', 'preso'], 2);
  if (presa.status !== 78 || !/SEM VEREDITO: 2 de 3 .*não medidos: preso/.test(presa.ultima)) falhas.push(`JN6 passo preso: saiu ${presa.status} com "${presa.ultima}"`);
  writeFileSync(path.join(pasta, 'tools/eval/out/juncao.json'), JSON.stringify({ resultados: ['bom', 'Passo avulso'].map((passo) => ({ passo, status: 'ok' })) }));
  const morto = rodada(['bom'], 'nada');
  if (morto.status !== 1 || !/nenhum passo rodou/.test(morto.ultima)) falhas.push(`JN6 runner que não rodou, com relatório velho no lugar: saiu ${morto.status} com "${morto.ultima}"`);
  writeFileSync(path.join(pasta, '.github/workflows/ci.yml'), 'jobs:\n');
  const vazia = rodada([]);
  if (vazia.status !== 1 || !/nenhum passo rodou/.test(vazia.ultima)) falhas.push(`JN6 lista vazia: saiu ${vazia.status} com "${vazia.ultima}"`);
});

const sozinho = ({ juncao }) => naArvore(juncao, 'JN9', ({ falhas, pasta, rodada }) => {
  const diario = path.join(pasta, 'diario.txt'), anota = (nome, ms) => `import { appendFileSync } from 'node:fs'; appendFileSync('diario.txt', '+${nome} '); await new Promise((ok) => setTimeout(ok, ${ms})); appendFileSync('diario.txt', '-${nome} ');`;
  writeFileSync(path.join(pasta, '.github/workflows/ci.yml'), 'jobs:\n');
  mkdirSync(path.join(pasta, 'lib'));
  for (const [arquivo, texto] of [['lib/tela.mjs', "export const abre = () => import('playwright');"], ['direto.mjs', `export const abre = (raiz) => import(\`\${raiz}/playwright/index.js\`);\n${anota('direto', 500)}`],
    ['por-lib.mjs', `import './lib/tela.mjs';\n${anota('por-lib', 500)}`], ['puro.mjs', anota('puro', 500)], ['demora.mjs', anota('demora', 3000)], ['longo.mjs', `import './lib/tela.mjs';\n${anota('longo', 1800)}`]]) writeFileSync(path.join(pasta, arquivo), texto);
  writeFileSync(path.join(pasta, 'package.json'), JSON.stringify({ scripts: Object.fromEntries(['direto', 'por-lib', 'puro', 'demora', 'longo'].map((n) => [n, `node ${n}.mjs`])) }));
  const r = rodada(['direto', 'por-lib', 'puro']), ordem = readFileSync(diario, 'utf8').trim();
  if (ordem !== '+puro -puro +direto -direto +por-lib -por-lib') falhas.push(`JN9 a ordem foi "${ordem}"`);
  const medidos = JSON.parse(readFileSync(path.join(pasta, 'tools/eval/out/juncao.json'), 'utf8')).resultados.map((x) => x.passo);
  if (r.status !== 0 || !/VERDE: 3 de 3/.test(r.ultima) || !igual(medidos, ['puro', 'direto', 'por-lib'])) falhas.push(`JN9 as duas partes: saiu ${r.status} com "${r.ultima}", e o relatório tem ${medidos.join(', ')}`);
  const curta = rodada(['demora', 'longo'], 4);
  if (curta.status !== 78 || !/não medidos: .*longo/.test(curta.ultima)) falhas.push(`JN9 o prazo recomeçou na segunda parte: saiu ${curta.status} com "${curta.ultima}"`);
});

async function suspeitos({ merges }) {
  const falhas = [], M = await carrega(merges, ALVO.merges);
  const c = (sha, pais, message) => ({ sha, parents: pais.map((p) => ({ sha: p })), commit: { message } });
  // v ← m1 (PR 1, com a staging mesclada dentro) ← s (squash) ← m2 (PR 2)
  const commits = [c('p1', ['v'], 'Um'), c('interno', ['p1', 'v'], "Merge remote-tracking branch 'origin/staging'"), c('m1', ['v', 'interno'], 'Merge pull request #1 from x/a\n\nPrimeiro'),
    c('s', ['m1'], 'Terceiro (#3)'), c('p2', ['v'], 'Dois'), c('m2', ['s', 'p2'], 'Merge pull request #2 from x/b\n\nSegundo')];
  const pedidos = [];
  const api = (...verdes) => (caminho) => {
    pedidos.push(caminho);
    if (caminho.includes('/runs?')) return { workflow_runs: verdes.map((head_sha) => ({ head_sha })) };
    if (caminho.includes('/compare/novo...')) return { status: 'behind', total_commits: 0, commits: [] };
    const pagina = Number(/[?&]page=(\d+)/.exec(caminho)[1]);
    return { status: 'ahead', total_commits: commits.length, commits: commits.slice((pagina - 1) * 4, pagina * 4) };
  };
  const pede = (...verdes) => M.resumo(M.consulta({ api: api(...verdes), repo: 'x/y', workflow: 'j.yml', branch: 'staging', head: 'm2' }));
  const linhas = pede('novo', 'v').split('\n').filter((l) => l.startsWith('- '));
  if (!igual(linhas, ['- m2 #2: Segundo', '- s Terceiro (#3)', '- m1 #1: Primeiro'])) falhas.push(`JN7 a lista de merges saiu ${JSON.stringify(linhas)}`);
  if (!pedidos[0].includes('/workflows/j.yml/runs?branch=staging&status=success')) falhas.push(`JN7 a última verde veio de ${pedidos[0]}`);
  if (!/não sei listar/.test(pede()) || !/não sei listar/.test(pede('novo'))) falhas.push('JN7 sem rodada verde anterior ele não disse que não sabe');
  if (!/já ficou verde/.test(pede('m2'))) falhas.push('JN7 mesma árvore já verde: não apontou passo instável');
  let parou = false;
  try { M.consulta({ api: (x) => (x.includes('/runs?') ? { workflow_runs: [{ head_sha: 'v' }] } : { status: 'ahead', total_commits: 9, commits: [] }), repo: 'x/y', workflow: 'j', branch: 's', head: 'm2' }); } catch { parou = true; }
  if (!parou) falhas.push('JN7 comparação incompleta virou lista');
  return falhas;
}

function workflow({ fluxo }) {
  const falhas = [], y = fluxo.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  const topo = (nome) => new RegExp(`^${nome}:\\n((?:[ ].*\\n|\\n)+)`, 'm').exec(y)?.[1].trimEnd() ?? '';
  if (topo('on') !== '  push:\n    branches: [staging]\n  workflow_dispatch:') falhas.push(`JN8 gatilho: ${topo('on')}`);
  if (topo('permissions') !== '  contents: read\n  actions: read' || (y.match(/permissions:/g) ?? []).length !== 1) falhas.push('JN8 permissões além de contents: read e actions: read');
  if (topo('concurrency') !== '  group: juncao-staging-${{ github.ref }}\n  cancel-in-progress: false') falhas.push('JN8 merge novo tem que esperar a rodada, numa fila só');
  const passos = y.split(/^      - /m).slice(1), roda = passos.find((p) => p.includes('check:juncao')), lista = passos.find((p) => p.includes('merges-desde-a-verde.mjs'));
  if (!roda || /continue-on-error|\|\| true/.test(y) || !/set -o pipefail/.test(roda)) falhas.push('JN8 o vermelho do comando não chega ao job');
  const prazo = Number(/--prazo=(\d+)/.exec(roda ?? '')?.[1]), teto = Number(/timeout-minutes: (\d+)/.exec(y)?.[1]);
  if (!(prazo <= (teto - 5) * 60)) falhas.push(`JN8 prazo de ${prazo} s não cabe no limite de ${teto} min do job: passo preso mataria o veredito`);
  if (!lista || !lista.includes("\n        if: ${{ failure() && steps.juncao.outcome == 'failure' }}\n") || !/^        id: juncao$/m.test(roda ?? '') || !/GITHUB_STEP_SUMMARY/.test(lista) || !lista.includes('--workflow=juncao-staging.yml --branch="$GITHUB_REF_NAME"')) falhas.push('JN8 a lista de merges tem que sair no resumo, só quando reprova');
  for (const x of ['uses: ./.github/actions/studio-packs', 'run: bash scripts/ci/instala-ffmpeg.sh']) if (!y.includes(x)) falhas.push(`JN8 sem "${x}" há passo que reprova sempre no runner do GitHub`);
  if (!/SEM VEREDITO: o job parou antes/.test(y)) falhas.push('JN8 job que parou antes dos passos tem que dizer que nada foi medido');
  if ((y.match(/^  [\w-]+:$/gm) ?? []).filter((l) => l !== '  push:' && l !== '  workflow_dispatch:').length !== 1) falhas.push('JN8 a junção é um job só');
  return falhas;
}

const BLOCOS = { escolha, veredito, deVerdade, sozinho, suspeitos, workflow };
const falhas = (await Promise.all(Object.values(BLOCOS).map((b) => b(fontes)))).flat();

if (process.argv.includes('--mutantes')) {
  const MUTANTES = [
    ['passo novo fica de fora', 'escolha', 'JN1', 'juncao', '!(lentos.segundos[passo] > lentos.limite)', 'lentos.segundos[passo] <= lentos.limite'],
    ['o limite não corta', 'escolha', 'JN1', 'juncao', '!(lentos.segundos[passo] > lentos.limite) && ', ''],
    ['falha vira tempo', 'escolha', 'JN1', 'juncao', "if (status !== 'ok') continue;", ''],
    ['só as suítes', 'escolha', 'JN2', 'juncao', '...suites.deploy, ...doCi', '...suites.deploy'],
    ['navegador entra', 'escolha', 'JN2', 'juncao', "'local', 'navegador', ", "'local', "],
    ['dívida entra', 'escolha', 'JN2', 'juncao', ", 'divida'", ''],
    ['sem nome npm fica de fora', 'escolha', 'JN2', 'juncao', '...nomeados, ...avulsos', '...nomeados'],
    ['instala programa no Mac', 'escolha', 'JN2', 'juncao', 'python3|bash -n', 'python3|bash'],
    ['roda com variável vazia', 'escolha', 'JN2', 'juncao', '(?!.*\\$)', ''],
    ['repete o que já roda', 'escolha', 'JN2', 'juncao', ' && !cobertas.has(x)', ''],
    ['avulso com mutante', 'escolha', 'JN2', 'juncao', '(normais.length ? normais : todas)', 'todas'],
    ['nome morto na tabela', 'escolha', 'JN3', 'lentos', '"segundos": {', '"segundos": {"eval:nao-existe": 9,'],
    ['camadas vira lenta', 'escolha', 'JN4', 'lentos', '"segundos": {', '"segundos": {"eval:camadas": 13,'],
    ['faltou medir vira verde', 'veredito', 'JN5', 'juncao', /  if \(semMedida\.length\) return.*\n/, ''],
    ['zero passo vira verde', 'veredito', 'JN5', 'juncao', /  if \(!verdes\.length\) return.*\n/, ''],
    ['vermelho some', 'veredito', 'JN5', 'juncao', /  if \(falhou\.length\) return.*\n/, ''],
    ['erro do runner some', 'veredito', 'JN5', 'juncao', /  if \(saida !== 0\) return.*\n/, ''],
    ['relatório velho responde', 'deVerdade', 'JN6', 'juncao', '      rmSync(saida, { force: true });\n', ''],
    ['lista de PR tira passo', 'deVerdade', 'JN6', 'juncao', 'const { LOTES_DO_DIFF, ...env } = process.env;', 'const env = process.env;'],
    ['motivo da falha some', 'deVerdade', 'JN6', 'juncao', "stdio: 'inherit', env", "stdio: 'ignore', env"],
    ['mutante roda junto', 'deVerdade', 'JN6', 'juncao', 'MUTANTES_DO_DIFF: lista', 'MUTANTES_DO_DIFF: undefined'],
    ['passo preso não é cortado', 'deVerdade', 'JN6', 'juncao', '`--prazo=${resto}`, ', ''],
    ['navegador divide a máquina', 'sozinho', 'JN9', 'juncao', "abreNavegador(comandos[passo] ?? scripts[passo] ?? '')", 'false'],
    ['playwright por caminho escapa', 'sozinho', 'JN9', 'juncao', `['"/]playwright`, `['"]playwright`],
    ['navegadores ao mesmo tempo', 'sozinho', 'JN9', 'juncao', '[sozinhos, 1]', '[sozinhos, jobs]'],
    ['navegador na biblioteca escapa', 'sozinho', 'JN9', 'juncao', '.some((m) => abre(path.join(', '.some((m) => false && abre(path.join('],
    ['prazo recomeça', 'sozinho', 'JN9', 'juncao', 'Math.ceil((fim - Date.now()) / 1000)', 'prazo'],
    ['relatório perde uma parte', 'sozinho', 'JN9', 'juncao', 'junta(lidos)', 'lidos.at(-1)'],
    ['sai 0 sempre', 'deVerdade', 'JN6', 'juncao', 'process.exit(v.codigo)', 'process.exit(0)'],
    ['verde mais nova que o commit', 'suspeitos', 'JN7', 'merges', "if (status !== 'ahead') continue;", ''],
    ['lista todo merge', 'suspeitos', 'JN7', 'merges', 'const entradas = entradasDesde(head, commits)', 'const entradas = commits.filter((c) => c.parents.length > 1)'],
    ['só a primeira página', 'suspeitos', 'JN7', 'merges', 'commits.length < total', 'false'],
    ['segue o segundo pai', 'suspeitos', 'JN7', 'merges', 'c.parents[0]?.sha', 'c.parents.at(-1)?.sha'],
    ['verde de qualquer branch', 'suspeitos', 'JN7', 'merges', 'branch=${branch}&', ''],
    ['compara com a última, não com a última verde', 'suspeitos', 'JN7', 'merges', '&status=success', ''],
    ['merge novo mata a rodada', 'workflow', 'JN8', 'fluxo', 'cancel-in-progress: false', 'cancel-in-progress: true'],
    ['uma fila por commit', 'workflow', 'JN8', 'fluxo', 'juncao-staging-${{ github.ref }}', 'juncao-staging-${{ github.sha }}'],
    ['pode comentar em PR', 'workflow', 'JN8', 'fluxo', '  actions: read\n', '  actions: read\n  pull-requests: write\n'],
    ['o tee engole o vermelho', 'workflow', 'JN8', 'fluxo', 'set -o pipefail\n', 'true\n'],
    ['lista só no sucesso', 'workflow', 'JN8', 'fluxo', 'failure() && ', 'success() && '],
    ['suspeito sem ter medido', 'workflow', 'JN8', 'fluxo', " && steps.juncao.outcome == 'failure'", ''],
    ['sem os packs do Studio', 'workflow', 'JN8', 'fluxo', 'uses: ./.github/actions/studio-packs', 'run: true'],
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
