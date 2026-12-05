#!/usr/bin/env node
/* ============================================================================
   watcher-publish-check.mjs — O CHECK PUBLICADO REPRESENTA O QUE FOI AVALIADO
   ----------------------------------------------------------------------------
   Parecer do Capitão Caveira (revisão 6169604509 do PR 1531, 03/12/2026): o
   passo de publicação dos watchers relia apenas `.head.sha`. Título/corpo
   (english) e título/rótulos/base (hotfix-ancestry) podem ser editados SEM
   push — a head continua igual — e um sucesso antigo passava a certificar
   texto/entrada que nenhum run avaliou.

   Esta regressão executa os blocos `run` REAIS dos passos de publicação (lidos
   do YAML, com os caminhos /tmp redirecionados para um sandbox) contra um `gh`
   controlado que serve o PR atual fixo e registra cada publicação:

     english        · controle (texto intacto)    → publica success na head avaliada
                    · texto trocado, MESMA head   → REAVALIA e publica o veredito do texto atual
                    · head nova + texto trocado    → não publica nada (uma única leitura)
                    · head andou                  → não publica nada (fica para o próximo run)
     hotfix-ancestry· controle (entrada intacta)  → publica o veredito avaliado
                    · título vira "hotfix:"       → publica failure (fail-closed; sweep reavalia)
                    · rótulo novo, MESMA head     → publica failure
                    · head nova + entrada trocada  → não publica nada (uma única leitura)
                    · head andou                  → não publica nada
   Em todos os cenários o log do duplo é inspecionado: o bloco não pode voltar
   a consultar a head em resposta separada da que alimenta a decisão.

   Uso: node tools/eval/watcher-publish-check.mjs
   ============================================================================ */
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseWorkflow, jobsDe, passosDe, runDe } from './workflow-yaml.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(RAIZ, '.github/workflows');
const HEAD_AVALIADA = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const HEAD_NOVA = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

const falhas = [];
function verificar(nome, condicao, detalhe) {
  if (!condicao) falhas.push(`${nome}${detalhe ? ` · ${detalhe}` : ''}`);
  console.log(`  ${condicao ? 'ok  ' : 'FALHOU'} ${nome}${detalhe ? ` · ${detalhe}` : ''}`);
}

function blocoPublicacao(arquivo, nomePasso) {
  const workflow = parseWorkflow(readFileSync(join(DIR, arquivo), 'utf8'), arquivo);
  for (const job of Object.values(jobsDe(workflow))) {
    for (const passo of passosDe(job)) {
      if ((passo.name || '').startsWith(nomePasso)) {
        /* os caminhos /tmp do bloco são redirecionados ao sandbox, como na
           verificação do Capitão; nenhum outro texto é alterado. */
        return runDe(passo).replaceAll('/tmp/', '"$SANDBOX"/');
      }
    }
  }
  throw new Error(`${arquivo}: passo de publicação "${nomePasso}" não encontrado`);
}

const GH_DOUBLE = String.raw`
printf '%s\n' "$*" >> "$GH_DOUBLE_LOG"
case "$*" in
  *"-X POST"*) exit 0 ;;
  *"--jq .head.sha"*) printf '%s\n' "$GH_DOUBLE_HEAD" ;;
  *"pr view "*) cat "$GH_DOUBLE_PR_VIEW_JSON" ;;
  *"pulls/"*) cat "$GH_DOUBLE_PR_JSON" ;;
  *) echo "gh-double: invocação inesperada: $*" >&2; exit 9 ;;
esac
`;

function escreverJson(caminho, objeto) {
  writeFileSync(caminho, JSON.stringify(objeto, null, 2));
}

/* Executa um cenário. `prAvaliado` vira o snapshot avaliado no sandbox
   (/tmp/pr.json ou /tmp/hotfix-ancestry-pr.json do bloco); `prAtual` é o que o
   duplo devolve na ÚNICA releitura feita pelo passo de publicação — head e
   dados de decisão vêm dessa mesma resposta (parecer 7169604509: duas leituras
   separadas deixariam a head andar entre elas). O duplo só serve head por
   --jq se o bloco regredir para uma consulta separada — e então devolve head
   NOVA, que o cenário denuncia pelo log. */
function cenario({ nome, bloco, tipo, prAvaliado, prAtual, prViewAtual, envExtra = {} }) {
  const sandbox = mkdtempSync(join(tmpdir(), 'watcher-publish-'));
  const dir = join(sandbox, 'd');
  mkdirSync(dir);
  const log = join(sandbox, 'gh.log');
  const nomeAvaliado = tipo === 'english' ? 'pr.json' : 'hotfix-ancestry-pr.json';
  escreverJson(join(dir, nomeAvaliado), prAvaliado);
  escreverJson(join(dir, 'pr-current-source.json'), prAtual);
  escreverJson(join(dir, 'pr-view-source.json'), prViewAtual);
  writeFileSync(join(sandbox, 'gh'), `#!/bin/sh\n${GH_DOUBLE}\n`, { mode: 0o755 });
  const env = {
    ...process.env,
    PATH: `${sandbox}:${process.env.PATH}`,
    SANDBOX: dir,
    REPO: 'corosolto/client',
    PR_NUMBER: '1531',
    GH_TOKEN: 'token-do-duplo',
    GITHUB_SERVER_URL: 'https://github.com',
    GITHUB_REPOSITORY: 'corosolto/client',
    GITHUB_RUN_ID: '47000000001',
    GH_DOUBLE_LOG: log,
    GH_DOUBLE_HEAD: HEAD_NOVA,
    GH_DOUBLE_PR_JSON: join(dir, 'pr-current-source.json'),
    GH_DOUBLE_PR_VIEW_JSON: join(dir, 'pr-view-source.json'),
    ...envExtra,
  };
  const resultado = spawnSync('bash', ['-c', bloco], { env, cwd: RAIZ, encoding: 'utf8' });
  const logLines = existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean) : [];
  const publicacoes = logLines.filter((l) => l.includes('-X POST'));
  rmSync(sandbox, { recursive: true, force: true });
  return { nome, codigo: resultado.status, saida: `${resultado.stdout}\n${resultado.stderr}`, publicacoes, logLines };
}

function resumo(publicacoes) {
  const post = publicacoes[0] || '';
  return {
    total: publicacoes.length,
    nome: /-f name=([a-z-]+)/.exec(post)?.[1] || '',
    head: /-f head_sha=([a-f0-9]+)/.exec(post)?.[1] || '',
    conclusao: /-f conclusion=([a-z]+)/.exec(post)?.[1] || '',
    post,
  };
}


/* ---- classify: o Fetch só libera roteamento com PIN, head igual e OPEN ---- */
{
  /* O caminho /tmp/pr.json do bloco é reapontado ao diretório mkdtemp desta
     execução: no bash, '"$SANDBOX"/pr.json' expande $SANDBOX e o python recebe
     a mesma string entre aspas — leitura e escrita isoladas, sem tocar no /tmp
     global (nada de apagar arquivo de outro processo nem misturar snapshots
     de execuções paralelas). */
  const workflowCls = parseWorkflow(readFileSync(join(DIR, 'csbrasil-bot-pr-classify.yml'), 'utf8'), 'classify');
  let bloco = null;
  for (const job of Object.values(jobsDe(workflowCls))) {
    for (const passo of passosDe(job)) {
      if ((passo.name || '') === 'Fetch PR metadata') bloco = runDe(passo);
    }
  }
  if (!bloco) throw new Error('Fetch PR metadata não encontrado');
  /* A expressão de token é do runner: no bash de teste vira o token do duplo.
     O redirect do shell é reapontado ao diretório do cenário; o caminho chega
     ao python como DADO (PR_JSON no ambiente), nunca interpolado em aspas —
     diretório com espaço não muda a estrutura do python3 -c. */
  bloco = bloco.replaceAll('${{ github.token }}', 'token-do-duplo');
  bloco = bloco.replace('> /tmp/pr.json', '> "$SANDBOX"/pr.json');
  for (const de of [
    `python3 -c "import json; print(json.load(open('/tmp/pr.json'))['headRefOid'])"`,
    `python3 -c "import json; print(json.load(open('/tmp/pr.json'))['state'])"`,
    `python3 -c "import json; d=json.load(open('/tmp/pr.json')); assert 'headRefOid' in d and 'state' in d"`,
  ]) {
    bloco = bloco.replaceAll(de, de.replaceAll("'/tmp/pr.json'", "os.environ['PR_JSON']")
      .replace('import json;', 'import json, os;'));
  }
  const run = (prView, pin, baseTmp = tmpdir()) => {
    const sandbox = mkdtempSync(join(baseTmp, 'watcher-publish-'));
    const dir = join(sandbox, 'd');
    mkdirSync(dir);
    const log = join(sandbox, 'gh.log');
    const out = join(sandbox, 'github-output');
    writeFileSync(out, '');
    escreverJson(join(dir, 'pr-view-source.json'), prView);
    writeFileSync(join(sandbox, 'gh'), `#!/bin/sh\n${GH_DOUBLE}\n`, { mode: 0o755 });
    const env = {
      ...process.env,
      PATH: `${sandbox}:${process.env.PATH}`,
      SANDBOX: dir,
      REPO: 'corosolto/client',
      PR_NUMBER: '1531',
      GH_TOKEN: 'token-do-duplo',
      GITHUB_REPOSITORY: 'corosolto/client',
      GITHUB_OUTPUT: out,
      GH_DOUBLE_LOG: log,
      GH_DOUBLE_HEAD: HEAD_NOVA,
      GH_DOUBLE_PR_JSON: join(dir, 'pr-current-source.json'),
      GH_DOUBLE_PR_VIEW_JSON: join(dir, 'pr-view-source.json'),
      PIN: pin,
      PR_JSON: join(dir, 'pr.json'),
    };
    const resultado = spawnSync('bash', ['-c', bloco], { env, cwd: RAIZ, encoding: 'utf8' });
    const escreveuOk = readFileSync(out, 'utf8').includes('ok=1');
    const posts = (existsSync(log) ? readFileSync(log, 'utf8') : '').split('\n').filter((l) => l.includes('-X POST'));
    rmSync(sandbox, { recursive: true, force: true });
    return { codigo: resultado.status, escreveuOk, posts, saida: `${resultado.stdout}\n${resultado.stderr}`, err: resultado.stderr || '' };
  };
  const prAberto = { headRefOid: HEAD_AVALIADA, state: 'OPEN' };
  /* A recusa tem de vir da RAZÃO certa (notice específica, exit 0): erro de
     leitura do snapshot NÃO pode passar por recusa nem o controle por verde. */
  const conferir = (nome, r, esperadoOk, motivo) => verificar(
    nome,
    r.codigo === 0 && r.escreveuOk === esperadoOk && r.posts.length === 0
      && r.err === '' /* recusa tem stderr LIMPO: KeyError não passa por aviso */
      && (!esperadoOk ? r.saida.includes(motivo) : !r.saida.includes('::notice::')),
    `exit ${r.codigo}, ok=${r.escreveuOk}, posts ${r.posts.length}, err=${r.err.slice(0, 80)}`,
  );
  /* Snapshot incompleto é ERRO DE LEITURA, distinto de recusa: exit 1, ::error::,
     sem ok=1 — não o aviso de head movida/PR fechado. */
  const conferirErro = (nome, r) => verificar(
    nome,
    r.codigo !== 0 && !r.escreveuOk && r.posts.length === 0 && r.saida.includes('::error::snapshot unreadable or incomplete'),
    `exit ${r.codigo}, ok=${r.escreveuOk}, posts ${r.posts.length}, saida ${r.saida.split('\n')[0]}`,
  );
  conferir('classify · fetch com PR aberto e pin igual libera ok', run(prAberto, HEAD_AVALIADA), true);
  conferir('classify · fetch com PR fechado (mesma head) NÃO libera roteamento', run({ headRefOid: HEAD_AVALIADA, state: 'closed' }, HEAD_AVALIADA), false, 'pull request closed before the snapshot');
  conferir('classify · fetch com head movida NÃO libera roteamento', run({ headRefOid: HEAD_NOVA, state: 'OPEN' }, HEAD_AVALIADA), false, 'head moved before the snapshot');
  conferir('classify · fetch sem PIN não valida opcionalmente: NÃO libera', run(prAberto, ''), false, 'no head pin from the resolver');

  conferirErro('classify · fetch com snapshot sem headRefOid é ERRO, não recusa', run({ state: 'OPEN' }, HEAD_AVALIADA));
  conferirErro('classify · fetch com snapshot sem state é ERRO, não recusa', run({ headRefOid: HEAD_AVALIADA }, HEAD_AVALIADA));

  /* TMPDIR com espaço: mesma régua, caminho como dado — o controle segue
     emitindo ok=1 (prova que a leitura não quebrou pela estrutura de aspas). */
  const baseEspaco = mkdtempSync(join(tmpdir(), 'watcher publish espaco-'));
  conferir('classify · fetch com PR aberto e pin igual libera ok (TMPDIR com espaço)', run(prAberto, HEAD_AVALIADA, baseEspaco), true);
  conferir('classify · fetch com PR fechado NÃO libera (TMPDIR com espaço)', run({ headRefOid: HEAD_AVALIADA, state: 'closed' }, HEAD_AVALIADA, baseEspaco), false, 'pull request closed before the snapshot');
  rmSync(baseEspaco, { recursive: true, force: true });
}

/* ---- english (pr-language.yml) ---- */
{
  const bloco = blocoPublicacao('pr-language.yml', 'Publish the english check');
  const ingles = { title: 'fix: repair lobby reconnect', body: 'Repair the reconnect handling for the lobby player.', head: { sha: HEAD_AVALIADA }, state: 'open' };
  const portugues = { title: 'fix: correção do lobby', body: 'Corrige o erro quando o jogador entra no mapa.', head: { sha: HEAD_AVALIADA }, state: 'open' };
  const portuguesHeadNova = { ...portugues, head: { sha: HEAD_NOVA } };
  const envSucesso = { CONCLUSION: 'success', SUMMARY: 'PR title and description are in English' };

  const controle = cenario({
    nome: 'english · texto intacto publica o veredito avaliado',
    bloco, tipo: 'english', prAvaliado: ingles, prAtual: ingles, prViewAtual: ingles,
    envExtra: envSucesso,
  });
  const r = resumo(controle.publicacoes);
  verificar(controle.nome, controle.codigo === 0, `exit ${controle.codigo}`);
  verificar(`${controle.nome} · publica`, r.total === 1 && r.nome === 'english' && r.head === HEAD_AVALIADA, r.post);
  verificar(`${controle.nome} · success`, r.conclusao === 'success', r.conclusao);
  verificar(`${controle.nome} · uma única leitura (sem consulta separada de head)`, !controle.logLines.some((l) => l.includes('--jq .head.sha')), 'bloco voltou a ler a head em resposta separada');

  /* texto trocado SEM push: a head continua a avaliada e o texto atual (lido
     na publicação, na MESMA resposta que traz a head) é o que o validador real
     reprova — o sucesso avaliado não pode representar este texto. */
  const textoEditado = cenario({
    nome: 'english · texto trocado na MESMA head reavalia e reprova',
    bloco, tipo: 'english', prAvaliado: ingles, prAtual: portugues, prViewAtual: portugues,
    envExtra: envSucesso,
  });
  const r2 = resumo(textoEditado.publicacoes);
  verificar(textoEditado.nome, textoEditado.codigo === 0, `exit ${textoEditado.codigo}`);
  verificar(`${textoEditado.nome} · publica failure`, r2.total === 1 && r2.conclusao === 'failure' && r2.head === HEAD_AVALIADA, r2.post);
  verificar(`${textoEditado.nome} · marca reavaliação`, /re-evaluated/.test(r2.post), r2.post);

  /* head andou E o texto mudou na mesma resposta: a head nova encerra antes
     de qualquer reavaliação — texto da head nova nunca é publicado na antiga. */
  const headETexto = cenario({
    nome: 'english · head nova com texto trocado não publica',
    bloco, tipo: 'english', prAvaliado: ingles, prAtual: portuguesHeadNova, prViewAtual: portuguesHeadNova,
    envExtra: envSucesso,
  });
  const rHead = resumo(headETexto.publicacoes);
  verificar(headETexto.nome, headETexto.codigo === 0 && rHead.total === 0, `exit ${headETexto.codigo}, posts ${rHead.total}`);

  const headAndou = cenario({
    nome: 'english · head andou não publica',
    bloco, tipo: 'english', prAvaliado: ingles, prAtual: { ...ingles, head: { sha: HEAD_NOVA } }, prViewAtual: ingles,
    envExtra: envSucesso,
  });
  const fechado = cenario({
    nome: 'english · PR fechado na mesma head não publica',
    bloco, tipo: 'english', prAvaliado: ingles, prAtual: { ...ingles, state: 'closed' }, prViewAtual: { ...ingles, state: 'closed' },
    envExtra: envSucesso,
  });
  const r3 = resumo(headAndou.publicacoes);
  verificar(headAndou.nome, headAndou.codigo === 0 && r3.total === 0, `exit ${headAndou.codigo}, posts ${r3.total}`);
  const rFech = resumo(fechado.publicacoes);
  verificar(fechado.nome, fechado.codigo === 0 && rFech.total === 0, `exit ${fechado.codigo}, posts ${rFech.total}`);
}

/* ---- hotfix-ancestry (hotfix-ancestry.yml) ---- */
{
  const bloco = blocoPublicacao('hotfix-ancestry.yml', 'Publish the hotfix-ancestry check');
  const avaliado = {
    title: 'Add feature for the lobby',
    labels: [{ name: 'area: ci' }],
    baseRefName: 'staging',
    baseRefOid: '1111111111111111111111111111111111111111',
    headRefOid: HEAD_AVALIADA,
    state: 'OPEN',
  };
  const envSucesso = { CONCLUSION: 'success', SUMMARY: 'Hotfix ancestry is main-only; complete diff and head/base OIDs are attested.' };
  const mesmaEntrada = { title: avaliado.title, labels: avaliado.labels, baseRefName: avaliado.baseRefName, baseRefOid: avaliado.baseRefOid, headRefOid: HEAD_AVALIADA, state: 'OPEN' };

  const controle = cenario({
    nome: 'ancestry · entrada intacta publica o veredito avaliado',
    bloco, tipo: 'ancestry', prAvaliado: avaliado, prAtual: mesmaEntrada, prViewAtual: mesmaEntrada,
    envExtra: envSucesso,
  });
  const r = resumo(controle.publicacoes);
  verificar(controle.nome, controle.codigo === 0, `exit ${controle.codigo}`);
  verificar(`${controle.nome} · publica`, r.total === 1 && r.nome === 'hotfix-ancestry' && r.head === HEAD_AVALIADA && r.conclusao === 'success', r.post);
  verificar(`${controle.nome} · uma única leitura (sem consulta separada de head)`, !controle.logLines.some((l) => l.includes('--jq .head.sha')), 'bloco voltou a ler a head em resposta separada');

  const corridaTitulo = cenario({
    nome: 'ancestry · título vira hotfix na MESMA head',
    bloco, tipo: 'ancestry', prAvaliado: avaliado,
    prAtual: { ...mesmaEntrada, title: 'hotfix: urgent fix for the release' },
    prViewAtual: { ...mesmaEntrada, title: 'hotfix: urgent fix for the release' },
    envExtra: envSucesso,
  });
  const r2 = resumo(corridaTitulo.publicacoes);
  verificar(corridaTitulo.nome, corridaTitulo.codigo === 0, `exit ${corridaTitulo.codigo}`);
  verificar(`${corridaTitulo.nome} · publica failure`, r2.total === 1 && r2.conclusao === 'failure' && r2.head === HEAD_AVALIADA, r2.post);

  const corridaRotulo = cenario({
    nome: 'ancestry · rótulo hotfix aparece na MESMA head',
    bloco, tipo: 'ancestry', prAvaliado: avaliado,
    prAtual: { ...mesmaEntrada, labels: [{ name: 'area: ci' }, { name: 'hotfix' }] },
    prViewAtual: { ...mesmaEntrada, labels: [{ name: 'area: ci' }, { name: 'hotfix' }] },
    envExtra: envSucesso,
  });
  const r3 = resumo(corridaRotulo.publicacoes);
  verificar(corridaRotulo.nome, corridaRotulo.codigo === 0 && r3.total === 1 && r3.conclusao === 'failure', r3.post);

  /* head nova E entrada trocada na mesma resposta: encerra sem POST — a
     entrada da head nova nunca decide um check publicado na head antiga. */
  const headEEntrada = cenario({
    nome: 'ancestry · head nova com entrada trocada não publica',
    bloco, tipo: 'ancestry', prAvaliado: avaliado,
    prAtual: { ...mesmaEntrada, title: 'hotfix: urgent fix for the release', headRefOid: HEAD_NOVA },
    prViewAtual: { ...mesmaEntrada, title: 'hotfix: urgent fix for the release', headRefOid: HEAD_NOVA },
    envExtra: envSucesso,
  });
  const rHead = resumo(headEEntrada.publicacoes);
  verificar(headEEntrada.nome, headEEntrada.codigo === 0 && rHead.total === 0, `exit ${headEEntrada.codigo}, posts ${rHead.total}`);

  const fechadoAnc = cenario({
    nome: 'ancestry · PR fechado na mesma head não publica',
    bloco, tipo: 'ancestry', prAvaliado: avaliado,
    prAtual: { ...mesmaEntrada, state: 'closed' }, prViewAtual: { ...mesmaEntrada, state: 'closed' },
    envExtra: envSucesso,
  });
  const rFechado = resumo(fechadoAnc.publicacoes);
  verificar(fechadoAnc.nome, fechadoAnc.codigo === 0 && rFechado.total === 0, `exit ${fechadoAnc.codigo}, posts ${rFechado.total}`);

  const headAndou = cenario({
    nome: 'ancestry · head andou não publica',
    bloco, tipo: 'ancestry', prAvaliado: avaliado, prAtual: { ...mesmaEntrada, headRefOid: HEAD_NOVA }, prViewAtual: { ...mesmaEntrada, headRefOid: HEAD_NOVA },
    envExtra: envSucesso,
  });
  const r4 = resumo(headAndou.publicacoes);
  verificar(headAndou.nome, headAndou.codigo === 0 && r4.total === 0, `exit ${headAndou.codigo}, posts ${r4.total}`);
}

if (falhas.length) {
  console.log(`\n  \x1b[31m✗\x1b[0m ${falhas.length} verificação(ões) falharam`);
  process.exit(1);
}
console.log('\n  \x1b[32m✓\x1b[0m watcher-publish: o check publicado sempre representa texto/entrada avaliada neste run (english reavalia; ancestry reprova na corrida; head andada não publica)');
