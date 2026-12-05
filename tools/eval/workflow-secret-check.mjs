#!/usr/bin/env node
/* ============================================================================
   workflow-secret-check.mjs — PORTÃO QUE NÃO PODE MEDIR NÃO VOTA
   ----------------------------------------------------------------------------
   MEDIDO EM 21/08/2026, nos últimos 29 PRs: `classify` vermelho em 11 dos 14 PRs
   vindos de FORK e em 0 dos 15 de casa. A causa não era o código de ninguém.

   A regra do GitHub: um workflow disparado por `pull_request`, `pull_request_review`
   ou `pull_request_review_comment` a partir de um FORK roda SEM os secrets do
   repositório. Só `pull_request_target`, `workflow_dispatch`, `schedule` e
   `workflow_run` correm no contexto base e enxergam secret.

   Um job que (a) escuta um desses gatilhos cegos e (b) sai com erro quando o secret
   está vazio, reprova todo PR externo por um motivo que o autor não tem como
   consertar - e ainda ensina o time a ignorar vermelho, que é o dano caro.

   O QUE ESTA RÉGUA EXIGE: se o job pode ser disparado por gatilho cego, ele precisa
   de um `if:` que o exclua desse caso. O guard de secret continua podendo existir e
   continuar falhando alto onde o secret DEVERIA estar lá.
   A defesa é medida POR JOB (14/10/2026): lida no arquivo inteiro, o `if:` de outro job
   cobria o job sem defesa, e os mutantes guard-sem-if e gatilho-cego-novo saíam verdes
   (o vermelho deles vinha só da trava de mutação cega).

   WSEC2 · o csbrasil-bot-automerge sem CSBRASIL_BOT_TOKEN avisa (`::warning` "Bot
           inerte") e pula num PASSO de guarda, não num job separado. O job `bot-token`
           existia só para ler o secret e subia um runner a mais em cada disparo. Todo
           passo depois da guarda obedece a ela (`if: env.pular != '1'`). E o automerge
           só acorda por `workflow_dispatch` (17/11/2026): o classify o despacha depois de
           aplicar as labels, na versão do default branch. O fan-in de `workflow_run`, o
           cron e o `pull_request_target` de volta multiplicam runs sem decidir nada novo.

   Uso: node tools/eval/workflow-secret-check.mjs [--mutante=<nome>]
   ============================================================================ */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gatilhosDe, ifDe, jobsDe, parseWorkflow, passosDe, runDe } from './workflow-yaml.mjs';

const DIR = '.github/workflows';
const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
const MUTANTES = { 'guard-sem-if': 'WSEC1', 'gatilho-cego-novo': 'WSEC1', 'guarda-em-job': 'WSEC2', 'passo-fura-guarda': 'WSEC2', 'guarda-muda': 'WSEC2', 'fan-in-volta': 'WSEC2', 'resolve-volta-ao-pat': 'WSEC3', 'resolve-com-escrita': 'WSEC3', 'resolve-sem-repo': 'WSEC3', 'resolve-sem-id': 'WSEC3', 'resolve-id-numerico': 'WSEC3', 'resolve-pr-fechado': 'WSEC3', 'check-na-head-nova': 'WSEC4', 'texto-trocado': 'WSEC5', 'entrada-trocada': 'WSEC5', 'head-do-avaliado': 'WSEC5' };
if (MUT && !MUTANTES[MUT]) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }

/* Gatilhos que, num PR de fork, chegam sem secret. `pull_request` entra na lista
   porque é o caso clássico; os outros dois foram os que sangraram aqui. */
const CEGOS = ['pull_request', 'pull_request_review', 'pull_request_review_comment'];

const arquivos = readdirSync(DIR).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'));
const falhas = [];

function estrutura(nome, texto, clausula) {
  try {
    return parseWorkflow(texto, nome);
  } catch (error) {
    falhas.push(`${clausula} ${error.message}`);
    return null;
  }
}

const fontes = arquivos.map((nome) => [nome, readFileSync(join(DIR, nome), 'utf8')]);
/* gatilho-cego-novo: um workflow novo escuta review de PR e reprova sem o secret,
   sem `if:` que exclua o fork. É a forma exata do vermelho do classify em 21/08. */
if (MUT === 'gatilho-cego-novo') {
  fontes.push(['mutante-cego.yml', "on:\n  pull_request_review:\n    types: [submitted]\njobs:\n  rotula:\n    runs-on: ubuntu-latest\n    env:\n      GH_TOKEN: ${{ secrets.CSBRASIL_BOT_TOKEN }}\n    steps:\n      - run: |\n          if [ -z \"$GH_TOKEN\" ]; then\n            exit 1\n          fi\n"]);
}

for (let [nome, texto] of fontes) {
  if (MUT === 'guard-sem-if' && nome === 'csbrasil-bot-pr-classify.yml') {
    texto = texto.replace(/    if: >-\n(?:      [^\n]*\n)+/, '');
  }

  const workflow = estrutura(nome, texto, 'WSEC1');
  if (!workflow) continue;
  const cegos = CEGOS.filter((gatilho) => gatilhosDe(workflow).includes(gatilho));
  if (!cegos.length) continue;

  /* Por JOB, não por arquivo: o `if:` de defesa tem de estar no job que tem a guarda.
     Lido no arquivo inteiro, o `if:` de OUTRO job (o sweep do classify) cobria o job sem
     defesa, e os dois mutantes desta régua ficavam verdes calados. */
  for (const [job, definicao] of Object.entries(jobsDe(workflow))) {
    /* Guarda de secret = o job aborta quando a variável de secret está vazia. O
       recorte shell continua conservador; o YAML só determina em qual job ele roda. */
    const corpo = passosDe(definicao).map(runDe).join('\n');
    const temGuard = /-z "\$GH_TOKEN"|-z "\$\{?[A-Z_]*TOKEN/.test(corpo) && /exit 1/.test(corpo);
    if (!temGuard) continue;
    /* A defesa aceita: um `if:` DE JOB que amarre o event_name ou compare o repo da
       head com o repositório - as duas formas de dizer "aqui eu tenho secret". */
    const ifJob = ifDe(definicao);
    if (!/github\.event_name\s*==|head\.repo\.full_name\s*==/.test(ifJob)) {
      falhas.push(`WSEC1 ${nome} · job \`${job}\`: guard de secret + gatilho cego (${cegos.join(', ')}) sem \`if:\` de job que exclua o caso de fork`);
    }
  }
}

/* ---- WSEC2: a guarda do token do automerge é passo, avisa, e manda nos seguintes ---- */
{
  let am = readFileSync(join(DIR, 'csbrasil-bot-automerge.yml'), 'utf8');
  if (MUT === 'guarda-em-job') am = am.replace(/^jobs:\n/m, 'jobs:\n  bot-token:\n    runs-on: ubuntu-latest\n    timeout-minutes: 5\n    steps:\n      - run: echo token\n');
  if (MUT === 'passo-fura-guarda') am = am.replace(/(- name: Fetch PR status\n)\s+if: env\.pular != '1'\n/, '$1');
  if (MUT === 'guarda-muda') am = am.replace(/::warning title=Bot inerte::/, '');
  if (MUT === 'fan-in-volta') am = am.replace(/^on:\n/m, 'on:\n  workflow_run:\n    workflows: [pr-fast]\n    types: [completed]\n');
  const workflow = estrutura('csbrasil-bot-automerge.yml', am, 'WSEC2');
  const jobs = jobsDe(workflow);
  const gatilhos = gatilhosDe(workflow);
  if (gatilhos.length !== 1 || gatilhos[0] !== 'workflow_dispatch') {
    falhas.push(`WSEC2 csbrasil-bot-automerge.yml acorda por [${gatilhos.join(', ')}] — esperado só workflow_dispatch (despachado pelo classify)`);
  }
  const ids = Object.keys(jobs);
  const esperados = ['automerge'];
  if (ids.length !== esperados.length || esperados.some((id) => !ids.includes(id))) {
    falhas.push(`WSEC2 csbrasil-bot-automerge.yml tem os jobs [${ids.join(', ')}] — esperados [${esperados.join(', ')}], cada um com guarda em passo`);
  }
  for (const id of esperados) {
    const passos = passosDe(jobs[id]);
    const guarda = runDe(passos[0]);
    if (!/-z "\$GH_TOKEN"/.test(guarda) || !/pular=1[^\n]*GITHUB_ENV/.test(guarda)) falhas.push(`WSEC2 o primeiro passo de ${id} não é a guarda do token (\`-z "$GH_TOKEN"\` → \`pular=1\` no GITHUB_ENV)`);
    if (!/::warning title=Bot inerte::/.test(guarda)) falhas.push(`WSEC2 a guarda de ${id} não avisa (\`::warning title=Bot inerte::\`) — bot inerte em silêncio`);
    if (/exit 1/.test(guarda)) falhas.push(`WSEC2 a guarda de ${id} reprova: sem PAT o job pula, não pinta o PR de vermelho`);
    passos.slice(1).forEach((passo, i) => {
      if (ifDe(passo).trim() !== "env.pular != '1'") falhas.push(`WSEC2 o passo ${i + 2} de ${id} (${passo.name || passo.uses?.split('@')[0] || '?'}) roda mesmo sem o token`);
    });
  }
}

/* ---- WSEC3: metadata usa token de leitura com escopos de checks/statuses ---- */
function falhasMetadata(texto) {
  const locais = [];
  let workflow;
  try {
    workflow = parseWorkflow(texto, 'csbrasil-bot-pr-classify.yml');
  } catch (error) {
    return [`YAML inválido: ${error.message}`];
  }
  const permissoes = workflow.permissions || {};
  if (permissoes.checks !== 'read') locais.push('token do repositório sem checks: read');
  if (permissoes.statuses !== 'read') locais.push('token do repositório sem statuses: read');
  const camposView = 'title,body,labels,files,additions,deletions,changedFiles,baseRefName,baseRefOid,mergeStateStatus,headRefName,headRefOid,headRepository,author,assignees,statusCheckRollup,latestReviews,reviewRequests,reviewDecision,state'.split(',').sort();
  const camposList = 'number,title,body,isDraft,baseRefName,baseRefOid,mergeStateStatus,assignees,labels,headRefName,headRefOid,headRepository,statusCheckRollup,latestReviews,reviewRequests,reviewDecision'.split(',').sort();
  const jobs = jobsDe(workflow);
  for (const id of ['classify', 'sweep']) {
    if (jobs[id]?.env?.GH_TOKEN !== '${{ secrets.CSBRASIL_BOT_TOKEN }}') {
      locais.push(`job ${id} não herda o PAT do bot para escritas`);
    }
  }
  const passos = Object.entries(jobs).flatMap(([job, definicao]) =>
    passosDe(definicao).map((passo) => ({
      job,
      run: runDe(passo),
      env: passo?.env || {},
    })));
  const leituras = [];
  passos.forEach(({ job, run, env }) => {
    const normalizado = run.replace(/\\\n\s*/g, ' ');
    const comandos = [...normalizado.matchAll(
      /\bgh pr (view|list)\b|python3 scripts\/ci\/bot_sweep\.py --list-open\b/g,
    )];
    const overrides = [...normalizado.matchAll(/(?:^|[;\n]\s*)(?:export\s+)?GH_TOKEN\s*=/g)];
    const tokenRead = /GH_TOKEN="\$\{\{ github\.token \}\}"/.test(normalizado);
    const hasWrite = /\bgh api\b|\bgh workflow run\b|\bgh pr (?:edit|comment|review|merge)\b/.test(normalizado);
    /* Passo de RESOLUÇÃO (watcher): o workflow_run traz o PR pela associação do
       run (gh pr view --repo, validando estado e head) ou, sem associação (fork),
       pelo lookup pela head (gh pr list --repo) — caminhos mutuamente exclusivos
       no mesmo passo. Leitura mínima de roteamento com o token do repositório no
       ENV do passo, sem override no run e sem escrita. Não é leitura de metadata
       de decisão, então não pede o conjunto completo — e sem --repo o gh falha
       antes do checkout. */
    if (/gh pr list --repo "\$REPO" --state open[\s\S]*--json number,headRefOid,headRefName,headRepository/.test(normalizado)) {
      const temAssociacao = /gh pr view "\$RUN_PR" --repo "\$REPO" --json state,headRefOid,headRefName,headRepository/.test(normalizado);
      /* Identidade de origem por node_id: gh pr view/list entregam headRepository.id
         como STRING (R_kgDO...); workflow_run.head_repository.id é NUMÉRICO e nunca
         casa. O que coincide é head_repository.node_id — a fonte tem de ser essa, e
         a comparação por .headRepository.id precisa existir NOS DOIS caminhos
         (associação do run e lookup de fork). */
      const identidadePorId = normalizado.includes('RUN_REPO_ID')
        && (normalizado.match(/\.headRepository\.id/g) || []).length >= 2
        && texto.includes('workflow_run.head_repository.node_id');
      /* Dispatch traz o PR pelo input: o resolve TEM de validar que o PR segue
         ABERTO — job contra PR fechado decide nada e o Estraga mediu isso como
         major (revisão 6200056128 do #1531). */
      const validaAberto = /gh pr view "\$PR_NUMBER" --repo "\$REPO" --json state,headRefOid/.test(normalizado)
        && /if \[ "\$STATE_INPUT" = "OPEN" \]; then/.test(normalizado);
      if (env.GH_TOKEN !== '${{ github.token }}' || overrides.length !== 0 || hasWrite || !temAssociacao || !identidadePorId || !validaAberto) {
        locais.push(`job ${job} resolve o PR fora do desenho (token, override, escrita, sem associação do run, sem identidade por ID ou sem validar PR aberto no dispatch)`);
      }
      return;
    }
    if (comandos.length > 1) {
      locais.push(`job ${job} mistura ${comandos.length} leituras de metadata no mesmo passo`);
      return;
    }
    if (comandos.length === 1) {
      const helper = comandos[0][1] ? null : 'bot_sweep';
      if (helper
        ? (!tokenRead || overrides.length !== 1 || hasWrite)
        : (Object.hasOwn(env, 'GH_TOKEN') || overrides.length !== 1 || hasWrite)) {
        locais.push(`job ${job} mistura escrita ou override extra no passo de leitura`);
      }
      leituras.push({ job, run: normalizado, comando: helper || comandos[0][1] });
      return;
    }
    if (Object.hasOwn(env, 'GH_TOKEN') || /(?:^|\s)(?:export\s+)?GH_TOKEN\s*=/.test(run)) {
      locais.push(`job ${job} sobrescreve o PAT fora de uma leitura`);
    }
  });
  if (leituras.length !== 3) locais.push(`esperava 3 leituras de metadata, encontrou ${leituras.length}`);
  leituras.forEach(({ run, comando }, i) => {
    if (!/GH_TOKEN="\$\{\{ github\.token \}\}"/.test(run)) {
      locais.push(`leitura ${i + 1} não usa github.token`);
    }
    if (comando === 'bot_sweep') return;
    const campos = /--json\s+([A-Za-z,]+)/.exec(run)?.[1]?.split(',').sort();
    const esperados = comando === 'list' ? camposList : camposView;
    if (!campos || campos.join(',') !== esperados.join(',')) {
      locais.push(`leitura ${i + 1} (${comando || '?'}) não pede o conjunto completo de metadata`);
    }
  });
  return locais;
}
{
  const bruto = readFileSync(join(DIR, 'csbrasil-bot-pr-classify.yml'), 'utf8');
  /* --mutante resolve-*: aplica a mutação ao texto LIDO, como WSEC1/WSEC2 fazem
     com as fontes, para a régua base acender (o dict abaixo prova que ela morde). */
  const cmdLookup = 'gh pr list --repo "$REPO" --state open \\\n              --json number,headRefOid,headRefName,headRepository --limit 300';
  const mutacoesResolve = {
    'resolve-volta-ao-pat': ['GH_TOKEN: ${{ github.token }}', 'GH_TOKEN: ${{ secrets.CSBRASIL_BOT_TOKEN }}'],
    'resolve-com-escrita': [cmdLookup, 'gh api repos/x --jq .number; ' + cmdLookup],
    'resolve-sem-repo': [cmdLookup, cmdLookup.replace(' --repo "$REPO"', '')],
    'resolve-sem-id': ['.headRepository.id', '.headRepository.full_name', true],
    'resolve-id-numerico': ['workflow_run.head_repository.node_id', 'workflow_run.head_repository.id'],
    'resolve-pr-fechado': ['if [ "$STATE_INPUT" = "OPEN" ]; then', 'if true; then'],
  };
  const texto = (MUT && mutacoesResolve[MUT])
    ? (mutacoesResolve[MUT][2]
        ? bruto.replaceAll(mutacoesResolve[MUT][0], mutacoesResolve[MUT][1])
        : bruto.replace(mutacoesResolve[MUT][0], mutacoesResolve[MUT][1]))
    : bruto;
  falhasMetadata(texto).forEach((falha) => falhas.push(`WSEC3 ${falha}`));
  const mutantes = {
    'sem-checks-read': texto.replace('  checks: read\n', ''),
    'sem-statuses-read': texto.replace('  statuses: read\n', ''),
    'metadata-volta-ao-pat': texto.replace('GH_TOKEN="${{ github.token }}" gh pr view', 'gh pr view'),
    'metadata-incompleta': texto.replace(',reviewDecision,state > /tmp/pr.json', ',state > /tmp/pr.json'),
    'metadata-dupla': texto.replace(' > /tmp/pr.json', ' > /tmp/pr.json; gh pr view "$PR_NUMBER" --json title > /tmp/pr.json'),
    'escrita-com-token-do-repo': texto.replace('run: python3 scripts/ci/ensure_labels.py', 'run: GH_TOKEN="${{ github.token }}" python3 scripts/ci/ensure_labels.py'),
    'escrita-com-env-do-repo': texto.replace('      - name: Ensure labels exist\n', '      - name: Ensure labels exist\n        env:\n          GH_TOKEN: ${{ github.token }}\n'),
    'leitura-com-escrita-do-repo': texto.replace(' > /tmp/pr.json', ' > /tmp/pr.json; GH_TOKEN="${{ github.token }}" gh api -X POST repos/x/issues/1/labels -f labels[]=x'),
    'resolve-volta-ao-pat': bruto.replace('GH_TOKEN: ${{ github.token }}', 'GH_TOKEN: ${{ secrets.CSBRASIL_BOT_TOKEN }}'),
    'resolve-com-escrita': bruto.replace('gh pr list --repo "$REPO" --state open \\\n              --json number,headRefOid,headRefName,headRepository --limit 300', 'gh api repos/x --jq .number; gh pr list --repo "$REPO" --state open \\\n              --json number,headRefOid,headRefName,headRepository --limit 300'),
    'resolve-sem-repo': bruto.replace('gh pr list --repo "$REPO" --state open \\\n              --json number,headRefOid,headRefName,headRepository --limit 300', 'gh pr list --state open \\\n              --json number,headRefOid,headRefName,headRepository --limit 300'),
  };
  for (const [nome, mutado] of Object.entries(mutantes)) {
    if (!falhasMetadata(mutado).length) falhas.push(`WSEC3 mutante ${nome} não foi detectado`);
  }
}

/* ---- WSEC4: check exigido só sobe na head que foi avaliada ---- */
{
  /* fonteHead: a head atual sai da MESMA leitura que alimenta a decisão
     (parecer 7169604509: duas leituras separadas deixam texto da head nova
     avaliado e publicado na head antiga). */
  const publicadores = [
    ['hotfix-ancestry.yml', 'EVALUATED_SHA=$(jq -r .headRefOid /tmp/hotfix-ancestry-pr.json)', 'head_sha=$EVALUATED_SHA', 'HEAD_SHA=$(jq -r .headRefOid /tmp/hotfix-ancestry-current.json)'],
    ['pr-language.yml', 'EVALUATED_SHA=$(jq -r .head.sha /tmp/pr.json)', 'head_sha=$EVALUATED_SHA', 'HEAD_SHA=$(jq -r .head.sha /tmp/pr-current.json)'],
  ];
  for (const [nome, marcaAvaliada, marcaPost, fonteHead] of publicadores) {
    let texto = readFileSync(join(DIR, nome), 'utf8');
    /* mutante: a comparação antes do POST desaparece e o check sobe na head nova. */
    if (MUT === 'check-na-head-nova' && nome === 'hotfix-ancestry.yml') {
      texto = texto.replace('          if [ "$HEAD_SHA" != "$EVALUATED_SHA" ]; then\n            echo "::notice::head moved after evaluation (evaluated $EVALUATED_SHA, current $HEAD_SHA); check left absent for the next run"\n            exit 0\n          fi\n', '');
    }
    const idx = texto.indexOf(marcaAvaliada);
    if (idx < 0) { falhas.push(`WSEC4 ${nome} não captura a head avaliada antes de publicar o check`); continue; }
    const janela = texto.slice(Math.max(0, idx - 600), idx + 900);
    if (!janela.includes(fonteHead)) falhas.push(`WSEC4 ${nome} não relê a head atual (da mesma leitura que alimenta a decisão) antes de publicar`);
    if (!/if \[ "\$HEAD_SHA" != "\$EVALUATED_SHA" \]/.test(janela)) falhas.push(`WSEC4 ${nome} não compara a head atual com a avaliada antes do POST`);
    if (!texto.includes(marcaPost)) falhas.push(`WSEC4 ${nome} publica o check fora da head avaliada`);
  }
  const classifyTxt = readFileSync(join(DIR, 'csbrasil-bot-pr-classify.yml'), 'utf8');
  if (!/Fail if the head moved or the PR closed before effects/.test(classifyTxt)
      || !/HEAD_ATUAL.*HEAD_ATESTADA/.test(classifyTxt)
      || !/\[ "\$STATE_ATUAL" != "open" \]/.test(classifyTxt)
      || !/reviewDecision,state > \/tmp\/pr\.json/.test(classifyTxt)
      || !/\[ -z "\$PIN" \]; then/.test(classifyTxt)
      || !/pull request closed before (the|refreshed) snapshot/.test(classifyTxt)
      || !/gh api "repos\/\$GITHUB_REPOSITORY\/pulls\/\$PR_NUMBER"\s*\n?\s*HEAD_ATUAL|INFO_EFEITO=\$\(gh api "repos\/\$GITHUB_REPOSITORY\/pulls\/\$PR_NUMBER"\)/.test(classifyTxt)) {
    falhas.push('WSEC4 csbrasil-bot-pr-classify.yml perdeu a reconferência de head/estado antes de publicar rótulos e estado');
  }
}

/* ---- WSEC5: o check publicado representa o texto/entrada que foi avaliada ----
   Head igual não prova entrada igual: título/corpo (english) e título/rótulos/
   base (hotfix-ancestry) podem mudar SEM push, e um sucesso antigo passaria a
   representar entrada nunca avaliada. O publicador relê a entrada atual antes
   do POST e, na divergência, reavalia (english) ou reprova (ancestry). A head
   e a entrada vêm da MESMA leitura: duas leituras separadas deixariam a head
   andar entre elas (parecer 7169604509). */
{
  const comparacaoTexto = 'if [ "$CURRENT_TEXT" != "$EVALUATED_TEXT" ]; then';
  const comparacaoEntrada = 'if [ "$ENTRADA_ATUAL" != "$ENTRADA_AVALIADA" ]; then';
  const headTexto = ['HEAD_SHA=$(jq -r .head.sha /tmp/pr-current.json)', 'HEAD_SHA=$(jq -r .head.sha /tmp/pr.json)'];
  const headEntrada = ['HEAD_SHA=$(jq -r .headRefOid /tmp/hotfix-ancestry-current.json)', 'HEAD_SHA=$(jq -r .headRefOid /tmp/hotfix-ancestry-pr.json)'];
  function falhasWsec5(nome, texto) {
    const f = [];
    const idx = texto.indexOf('EVALUATED_SHA=');
    if (idx < 0) return [`WSEC5 ${nome} não captura a head avaliada`];
    const janela = texto.slice(Math.max(0, idx - 600), idx + 2600);
    if (nome === 'pr-language.yml') {
      if (!/gh api "repos\/\$REPO\/pulls\/\$PR_NUMBER" > \/(tmp\/)?pr-current\.json/.test(janela)) f.push(`WSEC5 ${nome} não relê o PR atual antes de publicar`);
      if (!janela.includes(headTexto[0])) f.push(`WSEC5 ${nome} não extrai a head da MESMA leitura que alimenta a decisão — head e texto de snapshots diferentes`);
      if (!janela.includes("EVALUATED_TEXT=$(jq -S '{title: .title, body: .body}'") || !janela.includes("CURRENT_TEXT=$(jq -S '{title: .title, body: .body}'")) f.push(`WSEC5 ${nome} não projeta título/corpo avaliado e atual para comparação`);
      if (!janela.includes(comparacaoTexto)) f.push(`WSEC5 ${nome} não compara o texto atual com o avaliado antes do POST — texto trocado sem push herda o sucesso`);
      if (!/python3 scripts\/ci\/pr_language\.py/.test(janela)) f.push(`WSEC5 ${nome} não reavalia o texto atual quando ele mudou`);
      if (!/STATE_ATUAL=\$\(jq -r \.state \/tmp\/pr-current\.json\)/.test(janela) || !/\[ "\$STATE_ATUAL" != "open" \]/.test(janela)) f.push(`WSEC5 ${nome} não recusa publicação em PR fechado`);
      if (!janela.includes('-f "conclusion=$CONCLUSION_TO_PUBLISH"') || !janela.includes('-f "output[title]=$SUMMARY_TO_PUBLISH"')) f.push(`WSEC5 ${nome} publica conclusão/summary que não passam pela reavaliação do texto`);
    } else {
      if (!/gh pr view "\$PR_NUMBER" --repo "\$REPO" --json title,labels,baseRefName,baseRefOid,headRefOid,state > \/(tmp\/)?hotfix-ancestry-current\.json/.test(janela)) f.push(`WSEC5 ${nome} não relê a entrada de política atual (com headRefOid e estado) antes de publicar`);
      if (!/\[ "\$STATE_ATUAL" != "OPEN" \]/.test(janela)) f.push(`WSEC5 ${nome} não recusa publicação em PR fechado`);
      if (!janela.includes(headEntrada[0])) f.push(`WSEC5 ${nome} não extrai a head da MESMA leitura que alimenta a decisão — head e entrada de snapshots diferentes`);
      if (!janela.includes("ENTRADA_AVALIADA=$(jq -S") || !janela.includes("ENTRADA_ATUAL=$(jq -S")) f.push(`WSEC5 ${nome} não projeta a entrada de política (título/rótulos/base) avaliada e atual`);
      if (!janela.includes(comparacaoEntrada)) f.push(`WSEC5 ${nome} não compara a entrada atual com a avaliada antes do POST — corrida de título/rótulo/base herda o sucesso`);
      if (!/CONCLUSION_TO_PUBLISH=failure/.test(janela)) f.push(`WSEC5 ${nome} entrada divergente não reprova (fail-closed)`);
      if (!janela.includes('-f "conclusion=$CONCLUSION_TO_PUBLISH"') || !janela.includes('-f "output[title]=$SUMMARY_TO_PUBLISH"')) f.push(`WSEC5 ${nome} publica conclusão/summary que não passam pela guarda de entrada`);
    }
    return f;
  }
  const alvos = [
    ['pr-language.yml', { 'texto-trocado': [comparacaoTexto, 'if false; then'], 'head-do-avaliado': headTexto }],
    ['hotfix-ancestry.yml', { 'entrada-trocada': [comparacaoEntrada, 'if false; then'], 'head-do-avaliado': headEntrada }],
  ];
  for (const [nome, mutantes] of alvos) {
    let texto = readFileSync(join(DIR, nome), 'utf8');
    for (const [mutante, [de, para]] of Object.entries(mutantes)) {
      if (MUT === mutante) texto = texto.replace(de, para);
    }
    falhasWsec5(nome, texto).forEach((falha) => falhas.push(falha));
    for (const [mutante, [de, para]] of Object.entries(mutantes)) {
      const mutado = texto.replace(de, para);
      if (!falhasWsec5(nome, mutado).length) falhas.push(`WSEC5 mutante ${mutante} não foi detectado`);
    }
  }
}

for (const f of falhas) console.log(`  \x1b[31m✗\x1b[0m ${f}`);
if (!falhas.length) console.log(`  \x1b[32m✓\x1b[0m WSEC1 nenhum portão reprova PR de fork por secret que aquele gatilho não pode ter (${arquivos.length} workflows)`);
if (!falhas.length) console.log('  \x1b[32m✓\x1b[0m WSEC3 metadata completa usa github.token com checks/statuses read; escritas preservam o PAT; leitura de resolução tokenizada; 10/10 mutantes detectados');
if (!falhas.length) console.log('  \x1b[32m✓\x1b[0m WSEC5 o check publicado representa a entrada avaliada: texto relido/reavaliado (english) e entrada de política reprojeta/reprova (hotfix-ancestry); head e decisão da MESMA leitura; 3/3 mutantes detectados');
if (MUT && !falhas.length) {
  console.log(`  \x1b[31m✗\x1b[0m MUTAÇÃO '${MUT}' não acendeu nenhuma cláusula — portão cego`);
  falhas.push('mutacao-cega');   // prova que não morde é vermelho, não aviso (MC1)
}
process.exit(falhas.length ? 1 : 0);
