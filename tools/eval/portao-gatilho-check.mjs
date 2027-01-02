#!/usr/bin/env node
/* ============================================================================
   portao-gatilho-check.mjs — O GATILHO DO PORTÃO COBRE O QUE O PORTÃO MEDE
   ----------------------------------------------------------------------------
   MEDIDO EM 14/10/2026: em 48 h, 13 PRs de jogo passaram sem o portão de navegador
   (#886 e #871 em net.js, #877 em netgame.js, #867 em community.js). O `paths:` do
   portao-browser.yml listava arquivo por arquivo e ninguém lembrava de acrescentar
   o módulo novo. O mesmo filtro também some, sem aviso, em PR com mais de 300
   arquivos, e quando não casa não deixa check nenhum.

   O filtro agora mora em scripts/ci/gatilho.mjs e é chamado por um job `decide`.
   Esta régua mede esse arquivo contra o que os jobs realmente executam:

   PG1 · todo arquivo do FECHO DE IMPORT do que o job roda casa com o gatilho. As
         entradas são os scripts `node` dos passos, a página que o boot abre
         (src/pages/index.astro), o astro.config.mjs, o public/js/main.js, a rota
         /api que o jogo chama no boot e os JSON que os arnêses leem. O fecho segue
         import estático, `import()` literal, `export … from` e `new URL(…,
         import.meta.url)`; caminho absoluto (`/js/x.js`) resolve em public/.
   PG2 · todo `npm run`/`node`/spec dos workflows resolve para ponto de entrada
         conhecido: o `npm run X` está em `passos` do gatilho, o `node arquivo` e o
         spec casam com o gatilho, e todo script que o job usa (aninhado, pre/post,
         ciclo de vida do `npm ci`) aponta para arquivo que casa. E o contrário:
         passo declarado que o workflow não roda mais é vermelho (passo que sumiu).
   PG3 · o `decide` falha FECHADO: `set -euo pipefail`, erro do `git diff` manda
         rodar, evento que não é PR roda sempre, só `rodar=false` exato pula, e todo
         job real tem `needs: decide` + `if:` na saída dele. Nada de `paths:` no `on:`.
   PG4 · a decisão em si: lista vazia roda, docs não acordam, net.js acorda, script
         novo no package.json não acorda, dependência nova acorda, JSON quebrado roda.

         O diff sai com `-c core.quotePath=false -z`: com o padrão, nome com acento vem
         entre aspas em octal, nada casa e o job é pulado. A CLI é provada com nome
         acentuado cru (NUL) e na forma entre aspas.

   PG5 · portão e smoke NÃO escutam `merge_group`: não são obrigatórios, já rodaram no
         PR e, no lote, só disputariam runner com os checks obrigatórios.

   PG6 · pacote público e assert nominal antecedem serve/medição; erro não é ignorado.
         Fetch, assert e imports precisam acordar o portão.

   PG7 · rascunho: o `on.pull_request.types` traz os três padrões + `ready_for_review`
         (sem ele o `gh pr ready` não roda o pesado no SHA). O passo `rascunho` do decide
         é EXECUTADO em bash, com `gh` de mentira: só `pull_request` com draft `true` no
         evento E agora emite `pronto=false`. O evento guarda o estado da hora do push; no
         #1949 o `gh pr ready` saiu 3 s antes e o pesado não rodou no head. API fora do ar,
         push, dispatch, draft `false` ou ausente emitem `pronto=true`. Todo job fora de
         GATILHOS[alvo].leves exige `pronto != 'false'` (saída ausente roda); job leve
         não olha o `pronto`.

   PG8 · a prévia: o decide do cf-preview lê o rascunho como o PG7 manda e usa o filtro
         único (scripts/ci/gatilho.mjs SITE)
         e o smoke-cf roda DEPOIS dela. Quem chama é o cf-preview-deploy, na branch do PR,
         com a URL publicada. Os dois passos são EXECUTADOS em bash com `gh` e `curl` de
         mentira: publicação que falhou reprova o smoke-cf, PR que andou não é chamado e
         ninguém espera num runner. O job que chama não tem checkout nem segredo.

   Mutantes: tira-caminho (PG1), passo-novo (PG2), diff-aberto e quotepath-volta (PG3),
   portao-na-fila (PG5), sem-fetch/sem-dono-sem-fetch/fetch-tarde/assert-sem-pack/fetch-ignorado/
   fetch-fora-gatilho, early-exit, errexit-desligado, heredoc, indent-escape e
   shell-sem-errexit (PG6), ready-sumiu, rascunho-aberto, rascunho-do-evento,
   pesado-no-rascunho e leve-pulado (PG7), previa-do-evento, filtro-divergente, cf-espera, cf-na-main, cf-sha-solto,
   cf-falha-some, cf-vazio-passa, cf-chama-velho, cf-erro-calado, cf-com-codigo-do-pr e
   cf-com-segredo (PG8). Aplicação
   ausente/ambígua sai78; mutante sobrevivente sai4.
   Uso: node tools/eval/portao-gatilho-check.mjs [--mutante=<nome>]
   ============================================================================ */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { parse } from 'yaml';
import { GATILHOS, casa, decidir, decidirSite, scriptsUsados } from '../../scripts/ci/gatilho.mjs';

const MUT = process.argv.find((a) => a.startsWith('--mutante='))?.slice('--mutante='.length) || '';
const MUTANTES = {
  'tira-caminho': 'PG1', 'passo-novo': 'PG2', 'diff-aberto': 'PG3', 'quotepath-volta': 'PG3',
  'portao-na-fila': 'PG5',
  'sem-fetch': 'PG6', 'sem-dono-sem-fetch': 'PG6', 'fetch-tarde': 'PG6', 'assert-sem-pack': 'PG6',
  'fetch-ignorado': 'PG6', 'fetch-fora-gatilho': 'PG6',
  'early-exit': 'PG6', 'errexit-desligado': 'PG6', 'heredoc': 'PG6',
  'indent-escape': 'PG6', 'shell-sem-errexit': 'PG6',
  'ready-sumiu': 'PG7', 'rascunho-aberto': 'PG7', 'rascunho-do-evento': 'PG7', 'pesado-no-rascunho': 'PG7', 'leve-pulado': 'PG7',
  'previa-do-evento': 'PG8',
  'filtro-divergente': 'PG8', 'cf-espera': 'PG8', 'cf-na-main': 'PG8', 'cf-sha-solto': 'PG8',
  'cf-falha-some': 'PG8', 'cf-vazio-passa': 'PG8', 'cf-chama-velho': 'PG8', 'cf-erro-calado': 'PG8',
  'cf-com-codigo-do-pr': 'PG8', 'cf-com-segredo': 'PG8',
};
if (MUT && !MUTANTES[MUT]) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }

function erroInstrumento(nome, detalhe) {
  console.error(`INSTRUMENTO ${nome}: ${detalhe}`);
  process.exit(78);
}
function escaparRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function substituirUma(texto, padrao, depois, nome) {
  const re = typeof padrao === 'string' ? new RegExp(escaparRegex(padrao), 'g') : new RegExp(padrao.source, padrao.flags.includes('g') ? padrao.flags : padrao.flags + 'g');
  const matches = [...texto.matchAll(re)];
  if (matches.length !== 1) erroInstrumento(nome, `substituição exige um alvo, encontrados ${matches.length}`);
  const m = matches[0], novo = typeof depois === 'function' ? depois(m[0]) : depois;
  if (novo === m[0]) erroInstrumento(nome, 'substituição não alterou o alvo');
  return texto.slice(0, m.index) + novo + texto.slice(m.index + m[0].length);
}

if (MUT === 'tira-caminho') {
  const antes = GATILHOS.portao.padroes;
  GATILHOS.portao.padroes = antes.filter((re) => !String(re).includes('module-cache'));
  if (antes.length - GATILHOS.portao.padroes.length !== 1) erroInstrumento(MUT, 'padrão do cache ausente ou ambíguo');
}

const ler = (p) => { try { return readFileSync(p, 'utf8'); } catch { return ''; } };
const ehArquivo = (p) => { try { return statSync(p).isFile(); } catch { return false; } };
const pkg = JSON.parse(ler('package.json'));
const falhas = [];
if (MUT === 'fetch-fora-gatilho') {
  const antes = GATILHOS.portao.padroes;
  GATILHOS.portao.padroes = antes.filter((p) => !String(p).includes('fetch-decals'));
  if (antes.length - GATILHOS.portao.padroes.length !== 1) erroInstrumento(MUT, 'padrão do fetch ausente ou ambíguo');
}

/* ---------------------------------------------------------------- fecho ---- */
const CODIGO = /\.(m?js|cjs|ts|astro)$/;
const PADROES_IMPORT = [
  /\b(?:import|export)\s[^'"`;()]{0,400}?\sfrom\s*['"]([^'"\n]+)['"]/g,
  /\bimport\s*['"]([^'"\n]+)['"]/g,
  /\bimport\(\s*['"]([^'"\n]+)['"]\s*\)/g,
  /new URL\(\s*['"]([^'"\n]+)['"]\s*,\s*import\.meta\.url/g,
];
function resolve(de, spec) {
  const limpo = spec.split(/[?#]/)[0];
  let base;
  if (limpo.startsWith('/')) base = join('public', limpo);
  else if (limpo.startsWith('.')) base = normalize(join(dirname(de), limpo));
  else return null;                                   // node: e pacote: o package-lock cobre
  for (const c of [base, `${base}.js`, `${base}.mjs`, `${base}.ts`, `${base}.json`, join(base, 'index.js'), join(base, 'index.ts'), join(base, 'index.mjs')]) {
    if (ehArquivo(c)) return c.replace(/\\/g, '/');
  }
  return null;
}
function fecho(entradas) {
  const vistos = new Set();
  const fila = [...entradas];
  while (fila.length) {
    const f = fila.shift();
    if (vistos.has(f) || !ehArquivo(f)) continue;
    vistos.add(f);
    if (!CODIGO.test(f)) continue;
    const fonte = ler(f);
    for (const re of PADROES_IMPORT) {
      for (const m of fonte.matchAll(re)) {
        const r = resolve(f, m[1]);
        if (r && !vistos.has(r)) fila.push(r);
      }
    }
  }
  return vistos;
}

/* ------------------------------------------------- comandos do workflow ---- */
function comandos(fonte) {
  return fonte.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
}
function alvosNode(texto) {
  /* `node arquivo`, pulando flags (-e/-p/--test levam código ou outro alvo). */
  const out = [];
  for (const m of texto.matchAll(/(?:^|[\s;&|(])node\s+((?:--?[\w-]+(?:=\S+)?\s+)*)([^\s'"$;&|)]+)/g)) {
    if (/(^|\s)-(e|p|pe)\s/.test(`${m[1]} `) || /--test/.test(m[1])) continue;
    if (/\.(m?js|cjs)$/.test(m[2])) out.push(m[2]);
  }
  return out;
}

/* Jobs por indentação (id com 2 espaços dentro de `jobs:`), como a wftimeout. */
function jobsDe(fonte) {
  const blocos = {};
  let dentro = false;
  let atual = null;
  for (const linha of fonte.split('\n')) {
    if (/^jobs:\s*$/.test(linha)) { dentro = true; continue; }
    if (!dentro) continue;
    if (/^\S/.test(linha)) { dentro = false; continue; }
    const id = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(linha);
    if (id) { atual = id[1]; blocos[atual] = ''; continue; }
    if (atual) blocos[atual] += `${linha}\n`;
  }
  return blocos;
}

function passosRun(bloco) {
  return bloco.split(/^ {6}- /m).slice(1).map((corpo, step) => {
    const linhas = corpo.split('\n'), campos = [], comandos = [];
    let invalido = false;
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i];
      if (!l.trim() || l.trimStart().startsWith('#')) continue;
      const m = (i === 0 ? /^([^\s:]+):\s*(.*)$/ : /^ {8}([^\s:]+):\s*(.*)$/).exec(l);
      if (!m) { invalido = true; continue; }
      const campo = m[1].replace(/^(['"])(.*)\1$/, '$2');
      if (campos.includes(campo)) invalido = true;
      campos.push(campo);
      if (campo !== 'run') continue;
      if (m[2] === '|' || m[2] === '|-') {
        while (i + 1 < linhas.length && (!linhas[i + 1].trim() || linhas[i + 1].startsWith('          '))) {
          const cmd = linhas[++i].slice(10).trim();
          if (cmd && !cmd.startsWith('#')) comandos.push(cmd);
        }
      } else comandos.push(m[2].trim());
    }
    return { step, corpo, campos, comandos, invalido };
  });
}
const FETCH_DECALS = 'bash scripts/fetch-decals.sh';
const ASSERT_DECALS = 'node tools/eval/assets-check.mjs --so=decals';
const MEDEM_GRAFITE = [
  ['portao-core', (cmd) => cmd === 'npm run eval:grafite-atual'],
  ['portao-sem-dono', (cmd) => /^node tools\/eval\/lote-navegador\.mjs --lote=/.test(cmd)],
];
function conferirBootstrapDecals(wf) {
  /* O split paralelo (02/11) levou a cadeia decals+grafite para o job portao-core;
     o job `portao` virou agregador e carrega o gate do decide (PG3 cobre). */
  for (const [nome, mede] of MEDEM_GRAFITE) conferirBootstrapDoJob(wf, nome, mede);
  for (const f of ['scripts/fetch-decals.sh', 'tools/eval/assets-check.mjs']) if (!ehArquivo(f) || !casa('portao', f)) falhas.push(`PG6 ${f} precisa existir e acordar o portão`);
}
function conferirBootstrapDoJob(wf, nome, mede) {
  const job = jobsDe(wf)[nome];
  if (!job) { falhas.push(`PG6 job ${nome} ausente — bootstrap não medido`); return; }
  const passos = passosRun(job);
  const linhas = passos.flatMap((p) => p.comandos.map((cmd) => ({ cmd, passo: p })));
  const achar = (cmd) => linhas.flatMap((l, i) => l.cmd === cmd ? [i] : []);
  const fetch = achar(FETCH_DECALS), assert = achar(ASSERT_DECALS);
  const serve = linhas.findIndex((l) => /^npm run eval:serve(?:\s|$)/.test(l.cmd));
  const medir = linhas.findIndex((l) => mede(l.cmd));
  if (fetch.length !== 1) falhas.push(`PG6 fetch público deve executar uma vez no job ${nome} (encontrados ${fetch.length})`);
  if (assert.length !== 1) falhas.push(`PG6 assert nominal deve executar uma vez no job ${nome} (encontrados ${assert.length})`);
  if (serve < 0 || medir < 0) falhas.push(`PG6 serve/medição ausentes no job ${nome} — régua perdeu consumidor`);
  if (/^(?:defaults|["']defaults["']|<<|["']<<["'])\s*:/m.test(wf)
    || /^ {4}(?:defaults|["']defaults["']|<<|["']<<["'])\s*:/m.test(job)) falhas.push('PG6 defaults/merge não podem alterar a execução do bootstrap');
  if (fetch.length === 1 && assert.length === 1) {
    if (!(fetch[0] < assert[0] && assert[0] < serve && serve < medir)) falhas.push('PG6 ordem exigida: fetch → assert nominal → serve → medição');
    const f = linhas[fetch[0]].passo, a = linhas[assert[0]].passo;
    const esperados = f === a ? [[f, [FETCH_DECALS, ASSERT_DECALS]]] : [[f, [FETCH_DECALS]], [a, [ASSERT_DECALS]]];
    if (f !== a && a.step !== f.step + 1) falhas.push('PG6 fetch e assert devem formar um bloco adjacente');
    for (const [p, comandos] of esperados) {
      if (p.invalido || p.campos.some((c) => !['name', 'id', 'run'].includes(c))
        || JSON.stringify(p.comandos) !== JSON.stringify(comandos)) falhas.push('PG6 bootstrap exige somente os dois comandos diretos, sem controle, escape ou override');
    }
  }
}
function mudarComando(job, comando, linhas, nome) {
  const re = new RegExp(`^( *)(?:(?:- )?run:[ \\t]*)?${escaparRegex(comando)}[ \\t]*$`, 'gm');
  return substituirUma(job, re, (linha) => {
    if (/^ *(?:- )?run:/.test(linha)) return `${linha.slice(0, linha.indexOf('run:') + 4)} |\n${linhas.map((l) => `          ${l}`).join('\n')}`;
    const indent = linha.match(/^ */)[0];
    return linhas.map((l) => indent + l).join('\n');
  }, nome);
}
function mutarBootstrapDecals(wf) {
  if (MUT === 'fetch-fora-gatilho') return wf;
  const nome = MUT === 'sem-dono-sem-fetch' ? 'portao-sem-dono' : 'portao-core', job = jobsDe(wf)[nome];
  if (!job) erroInstrumento(MUT, `job ${nome} ausente`);
  let m = job;
  if (['sem-fetch', 'sem-dono-sem-fetch', 'fetch-tarde'].includes(MUT)) m = mudarComando(m, FETCH_DECALS, ['true'], MUT);
  if (MUT === 'fetch-tarde') m += '\n      - name: Fetch atrasado (mutante)\n        run: bash scripts/fetch-decals.sh\n';
  if (MUT === 'assert-sem-pack') m = mudarComando(m, ASSERT_DECALS, ['true'], MUT);
  if (MUT === 'fetch-ignorado') m = mudarComando(m, FETCH_DECALS, [`${FETCH_DECALS} || true`], MUT);
  if (MUT === 'early-exit') m = mudarComando(m, FETCH_DECALS, ['exit 0', FETCH_DECALS], MUT);
  if (MUT === 'errexit-desligado') {
    m = mudarComando(m, FETCH_DECALS, ['set +o errexit', FETCH_DECALS, 'echo ok'], MUT);
    m = mudarComando(m, ASSERT_DECALS, ['set +o errexit', ASSERT_DECALS, 'echo ok'], MUT);
  }
  if (MUT === 'heredoc') {
    m = mudarComando(m, FETCH_DECALS, ["cat <<'PG6_EOF'", FETCH_DECALS], MUT);
    m = mudarComando(m, ASSERT_DECALS, [ASSERT_DECALS, 'PG6_EOF'], MUT);
  }
  if (MUT === 'indent-escape') m = mudarComando(m, ASSERT_DECALS, ['  exit 0', ASSERT_DECALS], MUT);
  if (MUT === 'shell-sem-errexit') {
    const passo = passosRun(m).find((p) => p.comandos.includes(FETCH_DECALS));
    if (!passo) erroInstrumento(MUT, 'passo do fetch ausente');
    const n = passo.corpo.startsWith('run:') ? `${passo.corpo}\n        shell: bash {0}\n` : passo.corpo.replace('\n', '\n        shell: bash {0}\n');
    m = substituirUma(m, passo.corpo, n, MUT);
  }
  return substituirUma(wf, `  ${nome}:\n${job}`, `  ${nome}:\n${m}`, MUT);
}

const PERGUNTA_AO_VIVO = ' \\\n            && [ "$(gh api "repos/$GITHUB_REPOSITORY/pulls/$PR" --jq .draft)" = "true" ]; then';
const soOEvento = (wf) => substituirUma(wf, PERGUNTA_AO_VIVO, '; then', MUT);
function conferirRascunho(regra, workflow, decide) {
  if (!/^ {6}pronto: \$\{\{ steps\.rascunho\.outputs\.pronto \}\}$/m.test(decide)) falhas.push(`${regra} ${workflow}: o decide não exporta \`pronto\` do passo \`rascunho\``);
  const passo = passosRun(decide).find((p) => /^ {8}id: rascunho$/m.test(p.corpo));
  if (!passo) { falhas.push(`${regra} ${workflow}: o decide não tem o passo \`id: rascunho\``); return; }
  for (const [nome, valor] of [['EVENTO', 'github.event_name'], ['RASCUNHO', 'github.event.pull_request.draft'], ['PR', 'github.event.pull_request.number'], ['GH_TOKEN', 'github.token']]) {
    if (!passo.corpo.split('\n').includes(`          ${nome}: \${{ ${valor} }}`)) falhas.push(`${regra} ${workflow}: o passo \`rascunho\` não recebe ${nome} de ${valor}`);
  }
  const script = passo.comandos.join('\n');
  const dir = mkdtempSync(join(tmpdir(), 'rascunho-'));
  try {
    writeFileSync(join(dir, 'gh'), '#!/bin/sh\n[ "$*" = "api repos/o/r/pulls/7 --jq .draft" ] && [ "$GH_TOKEN" = t ] || { echo true; exit 2; }\n[ "$AGORA" = erro ] && exit 1\necho "$AGORA"\n', { mode: 0o755 });
    const casos = [
      ['pull_request', 'true', 'true', 'false'], ['pull_request', 'true', 'false', 'true'], ['pull_request', 'true', 'erro', 'true'],
      ['pull_request', 'false', 'true', 'true'], ['pull_request', '', 'true', 'true'], ['push', '', 'true', 'true'], ['workflow_dispatch', '', 'true', 'true'],
    ];
    casos.forEach(([evento, rascunho, agora, esperado], i) => {
      const saida = join(dir, `out-${i}`);
      const env = { PATH: `${dir}:${process.env.PATH}`, EVENTO: evento, RASCUNHO: rascunho, AGORA: agora, PR: '7', GH_TOKEN: 't', GITHUB_REPOSITORY: 'o/r', GITHUB_OUTPUT: saida };
      const r = spawnSync('bash', ['-c', script], { encoding: 'utf8', timeout: 5000, env });
      const linhas = ler(saida).split('\n').filter(Boolean);
      if (r.status !== 0 || linhas.length !== 1 || linhas[0] !== `pronto=${esperado}`) falhas.push(`${regra} ${workflow}: evento ${evento}, draft '${rascunho}' no evento e '${agora}' agora deu ${JSON.stringify(linhas)} (status ${r.status}), esperado pronto=${esperado}`);
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const ENTRADAS_FIXAS = [
  'astro.config.mjs', 'src/pages/index.astro', 'public/js/main.js',
  /* o jogo chama /api/* no boot (public/js/apibase.js); no astro dev quem responde é esta rota */
  'src/pages/api/[rota].ts',
];
const LIDOS = {
  /* arquivos que os arnêses leem por readFileSync: não são import, mas mudam o veredito */
  portao: ['tools/eval/select_inflate_debt.json', 'tools/eval/select_inflate.json', 'tools/eval/graffiti_audit.json', 'tools/eval/graffiti_census.json', 'public/models/ambient/sertao_cabra.glb'],
  smoke: ['playwright.smoke.config.mjs'],
};

for (const [alvo, g] of Object.entries(GATILHOS)) {
  let wf = ler(g.workflow);
  if (!wf) { falhas.push(`PG0 ${g.workflow} não existe — a régua perdeu o alvo`); continue; }
  if (MUT === 'passo-novo' && alvo === 'portao') {
    if (wf.includes('eval:passo-novo')) erroInstrumento(MUT, 'passo novo já existe');
    wf += '\n      - name: passo novo\n        if: ${{ !cancelled() }}\n        run: npm run eval:passo-novo\n';
  }
  if (MUT === 'diff-aberto' && alvo === 'portao') wf = substituirUma(wf, /if ! git [^\n]*diff[^\n]*\n(?:[^\n]*\n){0,2}?[^\n]*rodar=true/, (m) => m.replace(/rodar=true$/, 'rodar=false'), MUT);
  if (MUT === 'quotepath-volta' && alvo === 'smoke') wf = substituirUma(wf, 'git -c core.quotePath=false diff', 'git diff', MUT);
  if (MUT === 'portao-na-fila' && alvo === 'portao') wf = substituirUma(wf, '  pull_request:\n', '  pull_request:\n  merge_group:\n    types: [checks_requested]\n', MUT);
  if (MUT === 'ready-sumiu' && alvo === 'portao') wf = substituirUma(wf, ', ready_for_review]', ']', MUT);
  if (MUT === 'rascunho-aberto' && alvo === 'smoke') wf = substituirUma(wf, '[ "$RASCUNHO" = "true" ]', '[ "$RASCUNHO" != "false" ]', MUT);
  if (MUT === 'rascunho-do-evento' && alvo === 'portao') wf = soOEvento(wf);
  if (MUT === 'pesado-no-rascunho' && alvo === 'smoke') wf = substituirUma(wf, /( {4}if: needs\.decide\.outputs\.rodar == 'true') && needs\.decide\.outputs\.pronto != 'false'( && [^\n]*\n {4}runs-on: ubuntu-latest\n {4}timeout-minutes: 40\n)/, (m) => m.replace(" && needs.decide.outputs.pronto != 'false'", ''), MUT);
  if (MUT === 'leve-pulado' && alvo === 'smoke') wf = substituirUma(wf, /^ {4}if: needs\.decide\.outputs\.rodar == 'true'\n/m, "    if: needs.decide.outputs.rodar == 'true' && needs.decide.outputs.pronto == 'true'\n", MUT);
  if (alvo === 'portao' && MUTANTES[MUT] === 'PG6') wf = mutarBootstrapDecals(wf);
  const cmd = comandos(wf);
  if (alvo === 'portao') conferirBootstrapDecals(wf);

  /* ---- PG2: o que o workflow roda é conhecido ---- */
  const npmRun = [...cmd.matchAll(/(?:npm run|mutantes-do-diff\.mjs --roda)\s+([\w:.-]+)/g)].map((m) => m[1]);
  if (/lote-navegador\.mjs --lote=/.test(cmd)) npmRun.push(...Object.keys(JSON.parse(ler('tools/eval/ci-navegador.json'))));
  for (const s of new Set(npmRun)) {
    if (!g.passos.includes(s)) falhas.push(`PG2 ${g.workflow} roda \`npm run ${s}\`, que não está em GATILHOS.${alvo}.passos (scripts/ci/gatilho.mjs) — o gatilho não sabe o que esse passo carrega`);
    if (!pkg.scripts[s]) falhas.push(`PG2 ${g.workflow} roda \`npm run ${s}\`, que não existe em package.json`);
  }
  for (const s of g.passos) {
    if (!npmRun.includes(s)) falhas.push(`PG2 GATILHOS.${alvo}.passos declara \`${s}\`, que ${g.workflow} não roda mais — passo que sumiu do portão`);
  }
  const usados = scriptsUsados(alvo, pkg.scripts);
  const nodeAlvos = [...alvosNode(cmd), ...[...cmd.matchAll(/(?:^|[\s;&|])(?:bash|sh)\s+([^\s;&|]+\.sh)/g)].map((m) => m[1])];
  for (const s of usados) {
    const linha = pkg.scripts[s];
    if (!linha) continue;
    nodeAlvos.push(...alvosNode(linha));
    for (const m of linha.matchAll(/(?:^|[\s;&|])(?:bash|sh)\s+([^\s;&|]+\.sh)/g)) nodeAlvos.push(m[1]);
  }
  for (const a of new Set(nodeAlvos)) {
    if (!ehArquivo(a)) falhas.push(`PG2 ${alvo}: \`node ${a}\` aponta para arquivo que não existe`);
    else if (!casa(alvo, a)) falhas.push(`PG2 ${alvo}: \`${a}\` roda no job e não casa com o gatilho`);
  }
  const specs = [];
  for (const m of cmd.matchAll(/npx playwright test([^\n]*)/g)) {
    for (const t of m[1].split(/\s+/)) {
      const c = t.replace(/^--config=/, '');
      if (/\.(spec\.js|config\.mjs)$/.test(c)) specs.push(c);
    }
  }
  for (const s of specs) {
    if (!ehArquivo(s)) falhas.push(`PG2 ${alvo}: \`${s}\` não existe`);
    else if (!casa(alvo, s)) falhas.push(`PG2 ${alvo}: \`${s}\` roda no job e não casa com o gatilho`);
  }

  /* ---- PG1: o fecho casa ---- */
  const entradas = [...ENTRADAS_FIXAS, ...nodeAlvos.filter(ehArquivo), ...specs.filter(ehArquivo), ...(LIDOS[alvo] || [])];
  for (const e of LIDOS[alvo] || []) if (!existsSync(e)) falhas.push(`PG1 ${alvo}: \`${e}\` está em LIDOS e não existe — a régua perdeu o alvo`);
  const arquivos = fecho(entradas);
  const fora = [...arquivos].filter((f) => f !== 'package.json' && !casa(alvo, f));
  for (const f of fora) falhas.push(`PG1 ${alvo}: \`${f}\` está no fecho do que o job roda e não casa com o gatilho — PR que mexer nele passa sem ${alvo}`);
  if (arquivos.size < 20) falhas.push(`PG1 ${alvo}: o fecho tem só ${arquivos.size} arquivos — o resolvedor ficou cego`);
  g.medido = arquivos.size;

  /* ---- PG3: o decide falha fechado ---- */
  const on = (wf.match(/^on:\n([\s\S]*?)(?=^\S)/m) || [])[1] || '';
  if (/^\s+paths(-ignore)?:/m.test(on)) falhas.push(`PG3 ${g.workflow} ainda filtra por \`paths:\` no \`on:\` — sem check quando não casa e cego acima de 300 arquivos`);
  const blocos = jobsDe(cmd);
  const decide = blocos.decide || '';
  if (!decide) falhas.push(`PG3 ${g.workflow} não tem o job \`decide\``);
  else {
    if (!/set -euo pipefail/.test(decide)) falhas.push(`PG3 ${g.workflow}: o decide não tem \`set -euo pipefail\` — erro no meio do filtro vira pulo calado`);
    if (!/filter: blob:none/.test(decide)) falhas.push(`PG3 ${g.workflow}: o checkout do decide não é leve (\`filter: blob:none\`)`);
    if (!/git -c core\.quotePath=false diff --no-renames --name-only -z "\$BASE\.\.\.\$HEAD"/.test(decide)) falhas.push(`PG3 ${g.workflow}: o decide não lista o diff com \`git -c core.quotePath=false diff --no-renames --name-only -z "$BASE...$HEAD"\` — nome com acento sai entre aspas, não casa e o job é pulado`);
    if (!/if ! git [^\n]*diff[^\n]*\n(?:[^\n]*\n){0,2}?[^\n]*rodar=true[^\n]*\n[^\n]*exit 0/.test(decide)) falhas.push(`PG3 ${g.workflow}: erro do \`git diff\` não manda rodar — diff que falha vira pulo`);
    if (!/"\$EVENTO" != "pull_request"[^\n]*\n[^\n]*rodar=true/.test(decide)) falhas.push(`PG3 ${g.workflow}: evento que não é PR (push na main, dispatch) não roda sempre`);
    if (!new RegExp(`node scripts/ci/gatilho\\.mjs ${alvo}\\b`).test(decide)) falhas.push(`PG3 ${g.workflow}: o decide não chama \`scripts/ci/gatilho.mjs ${alvo}\` — fonte única quebrada`);
    if (!/grep -qx 'rodar=false'/.test(decide)) falhas.push(`PG3 ${g.workflow}: o pulo não exige \`rodar=false\` exato — saída vazia ou quebrada do gatilho pularia`);
  }
  /* ---- PG5: fora do lote da fila ---- */
  if (/^ {2}merge_group:/m.test(on)) falhas.push(`PG5 ${g.workflow} escuta \`merge_group\` — ${alvo} não é obrigatório e no lote só prende runner dos checks que são`);
  const jobs = Object.entries(blocos).filter(([nome]) => nome !== 'decide');
  if (!jobs.length) falhas.push(`PG3 ${g.workflow}: nenhum job real encontrado`);
  for (const [nome, corpo] of jobs) {
    if (!/^ {4}needs:\s*(?:decide|\[[^\]]*\bdecide\b[^\]]*\])\s*$/m.test(corpo)) falhas.push(`PG3 ${g.workflow}: o job \`${nome}\` não tem \`needs: decide\``);
    if (!/^ {4}if:[^\n]*needs\.decide\.outputs\.rodar == 'true'/m.test(corpo)) falhas.push(`PG3 ${g.workflow}: o job \`${nome}\` não obedece \`needs.decide.outputs.rodar == 'true'\``);
  }

  /* ---- PG7: rascunho pula só o pesado; ready_for_review roda tudo ---- */
  const blocoPr = /^ {2}pull_request:[^\n]*\n((?: {4}[^\n]*\n)*)/m.exec(on);
  const tipos = blocoPr && /^ {4}types:\s*\[([^\]]*)\]/m.exec(blocoPr[1]);
  if (!tipos) falhas.push(`PG7 ${g.workflow}: \`pull_request\` sem \`types:\` explícito — o padrão não traz \`ready_for_review\` e o draft que vira pronto fica sem o pesado`);
  else {
    const lista = tipos[1].split(',').map((t) => t.trim());
    for (const t of ['opened', 'synchronize', 'reopened', 'ready_for_review']) if (!lista.includes(t)) falhas.push(`PG7 ${g.workflow}: \`pull_request.types\` sem \`${t}\``);
  }
  conferirRascunho('PG7', g.workflow, decide);
  for (const leve of g.leves) if (!blocos[leve]) falhas.push(`PG7 GATILHOS.${alvo}.leves declara \`${leve}\`, que ${g.workflow} não tem`);
  for (const [nome, corpo] of jobs) {
    const se = (/^ {4}if:([^\n]*)$/m.exec(corpo) || [])[1] || '';
    if (g.leves.includes(nome)) {
      if (/outputs\.pronto/.test(se)) falhas.push(`PG7 ${g.workflow}: o job leve \`${nome}\` olha o \`pronto\` — sairia do draft`);
    } else if (!se.includes("needs.decide.outputs.pronto != 'false'") || /outputs\.pronto == 'true'/.test(se)) {
      falhas.push(`PG7 ${g.workflow}: o job \`${nome}\` não exige \`needs.decide.outputs.pronto != 'false'\` — roda no draft ou pula com saída ausente`);
    }
  }
}

/* ---- PG8: um filtro só para "toca o site?" e o smoke-cf depois da prévia ---- */
{
  let cf = ler('.github/workflows/cf-preview.yml');
  let publica = ler('.github/workflows/cf-preview-deploy.yml');
  let smoke = ler('.github/workflows/smoke-cf.yml');
  if (MUT === 'filtro-divergente') cf = substituirUma(cf, /node scripts\/ci\/gatilho\.mjs site < "\$RUNNER_TEMP\/arquivos\.txt" > "\$RUNNER_TEMP\/veredito\.txt"/, `{ grep -zEq '^(src/|public/)' "$RUNNER_TEMP/arquivos.txt" && echo rodar=true || echo rodar=false; } > "$RUNNER_TEMP/veredito.txt"`, MUT);
  if (MUT === 'previa-do-evento') cf = soOEvento(cf);
  if (MUT === 'cf-espera') smoke = substituirUma(smoke, '          case "$BASE_URL" in\n', '          for _ in $(seq 1 40); do [ -n "$BASE_URL" ] && break; sleep 10; done\n          case "$BASE_URL" in\n', MUT);
  if (MUT === 'cf-na-main') publica = substituirUma(publica, '--ref "$HEAD_REF"', '--ref main', MUT);
  if (MUT === 'cf-sha-solto') smoke = substituirUma(smoke, " || inputs.sha == github.sha", " || true", MUT);
  if (MUT === 'cf-falha-some') publica = substituirUma(publica, "!cancelled() && needs.deploy.result != 'skipped' && needs.deploy.outputs.modo != 'skip'", "needs.deploy.outputs.modo == 'deploy'", MUT);
  if (MUT === 'cf-vazio-passa') smoke = substituirUma(smoke, 'veja o run do cf-preview-deploy"; exit 1', 'veja o run do cf-preview-deploy"; exit 0', MUT);
  if (MUT === 'cf-chama-velho') publica = substituirUma(publica, 'smoke-cf não chamado"; exit 0', 'smoke-cf não chamado"', MUT);
  if (MUT === 'cf-erro-calado') publica = substituirUma(publica, 'ficou sem o resultado da prévia"; exit 1', 'ficou sem o resultado da prévia"; exit 0', MUT);
  if (MUT === 'cf-com-codigo-do-pr') publica = substituirUma(publica, '      - name: Chama o smoke-cf', '      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683\n      - name: Chama o smoke-cf', MUT);
  if (MUT === 'cf-com-segredo') smoke = substituirUma(smoke, '      BASE_URL: ${{ inputs.url }}', '      BASE_URL: ${{ inputs.url }}\n      TOKEN: ${{ secrets.CF_API_TOKEN }}', MUT);

  const cfJobs = jobsDe(comandos(cf));
  const cfDecide = cfJobs.decide || '';
  conferirRascunho('PG8', 'cf-preview.yml', cfDecide);
  if (!/node scripts\/ci\/gatilho\.mjs site\b/.test(cfDecide)) falhas.push('PG8 cf-preview.yml: o decide não chama `scripts/ci/gatilho.mjs site` — filtro do preview fora da fonte única');
  if (/grep -[a-zA-Z]*E/.test(cfDecide)) falhas.push('PG8 cf-preview.yml: o decide traz filtro de caminho próprio (grep -E)');
  if (!/grep -qx 'rodar=false'/.test(cfDecide)) falhas.push('PG8 cf-preview.yml: o pulo do preview não exige `rodar=false` exato');
  const preview = cfJobs.preview || '';
  for (const c of ["needs.decide.outputs.rodar == 'true'", "needs.decide.outputs.pronto != 'false'", 'github.event.pull_request.head.repo.full_name == github.repository']) {
    if (!preview.includes(c)) falhas.push(`PG8 cf-preview.yml: o job \`preview\` perdeu \`${c}\``);
  }

  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const docSmoke = parse(smoke) || {};
  const jobSmoke = docSmoke.jobs?.['smoke-cf'] || {};
  if (!igual(Object.keys(docSmoke.on || {}), ['workflow_dispatch'])) falhas.push('PG8 smoke-cf.yml: só o cf-preview-deploy (ou uma pessoa) pode chamar, por `workflow_dispatch`');
  if (jobSmoke.if !== "inputs.sha == '' || inputs.sha == github.sha") falhas.push('PG8 smoke-cf.yml: o job não exige o SHA da prévia — o resultado cairia em outro commit');
  if (!igual(docSmoke.permissions, { contents: 'read' }) || jobSmoke.permissions || /\bsecrets\b/.test(comandos(smoke))) falhas.push('PG8 smoke-cf.yml: roda código do PR, então só `contents: read` e nenhum segredo');
  if (jobSmoke['continue-on-error']) falhas.push('PG8 smoke-cf.yml: `continue-on-error` esconde a falha');
  if (/\bsleep\b|\bseq\b|\bwhile\b|\buntil\b/.test(comandos(smoke))) falhas.push('PG8 smoke-cf.yml: espera num runner; ele só pode ser chamado com a prévia no ar');
  if (!(jobSmoke.steps || []).some((p) => /playwright test .*web-smoke\.spec\.js .*web-assets\.spec\.js .*chat-sala\.spec\.js/.test(p.run || ''))) falhas.push('PG8 smoke-cf.yml: não roda os três specs do smoke');
  if (/smoke-cf|workers\.dev/.test(comandos(ler('.github/workflows/smoke-web.yml')))) falhas.push('PG8 smoke-web.yml: a prévia voltou a ser testada antes de existir');

  const docPublica = parse(publica) || {};
  const chama = docPublica.jobs?.smoke || {};
  if (!igual(docPublica.jobs?.deploy?.outputs, { modo: '${{ steps.artifact.outputs.modo }}', url: '${{ steps.upload.outputs.url }}' })) falhas.push('PG8 cf-preview-deploy.yml: o job `deploy` não entrega `modo` e `url`');
  if (chama.needs !== 'deploy' || chama.if !== "${{ !cancelled() && needs.deploy.result != 'skipped' && needs.deploy.outputs.modo != 'skip' }}") falhas.push('PG8 cf-preview-deploy.yml: publicação que falhou não chama o smoke-cf — a falha some do PR');
  if (!igual(chama.permissions, { actions: 'write', 'pull-requests': 'read' })) falhas.push('PG8 cf-preview-deploy.yml: o job que chama pede permissão a mais ou a menos');
  if ((chama.steps || []).some((p) => p.uses) || /\bsecrets\b/.test(JSON.stringify(chama))) falhas.push('PG8 cf-preview-deploy.yml: o job que chama não pode ter checkout, action nem segredo');
  if ((chama.steps || []).some((p) => /\$\{\{/.test(p.run || ''))) falhas.push('PG8 cf-preview-deploy.yml: valor do PR interpolado dentro do script');
  const envChama = chama.steps?.[0]?.env || {};
  for (const [nome, valor] of [['HEAD_REF', '${{ github.event.workflow_run.head_branch }}'], ['HEAD_SHA', '${{ github.event.workflow_run.head_sha }}'], ['PREVIEW_URL', '${{ needs.deploy.outputs.url }}']]) {
    if (envChama[nome] !== valor) falhas.push(`PG8 cf-preview-deploy.yml: ${nome} não vem de ${valor}`);
  }

  const dir = mkdtempSync(join(tmpdir(), 'pg8-'));
  try {
    writeFileSync(join(dir, 'gh'), '#!/bin/sh\nif [ "$1" = api ]; then echo "$PR_ATUAL"; exit 0; fi\nfor a in "$@"; do printf "%s\\n" "$a"; done > "$CHAMADA"\n[ -z "$ERRO" ] || { echo "$ERRO" >&2; exit 1; }\n', { mode: 0o755 });
    writeFileSync(join(dir, 'curl'), '#!/bin/sh\nexit "$CURL"\n', { mode: 0o755 });
    const roda = (script, env) => spawnSync('bash', ['-c', script || 'exit 99'], { encoding: 'utf8', timeout: 5000, env: { PATH: `${dir}:${process.env.PATH}`, ...env } });
    const url = 'https://abc-csb-preview.exemplo.workers.dev';
    const chamada = (u) => ['workflow', 'run', 'smoke-cf.yml', '--ref', 'feat/x', '-f', `url=${u}`, '-f', 'sha=abc'];
    const casosChama = [
      ['prévia publicada', { PREVIEW_URL: url }, 0, chamada(url)],
      ['publicação que falhou', { PREVIEW_URL: '' }, 0, chamada('')],
      ['PR com push novo', { PREVIEW_URL: url, PR_ATUAL: 'open def' }, 0, null],
      ['PR fechado', { PREVIEW_URL: url, PR_ATUAL: 'closed abc' }, 0, null],
      ['branch sem o workflow', { PREVIEW_URL: url, ERRO: "HTTP 422: Workflow does not have 'workflow_dispatch' trigger" }, 0, chamada(url)],
      ['chamada recusada', { PREVIEW_URL: url, ERRO: 'HTTP 403: Resource not accessible by integration' }, 1, chamada(url)],
    ];
    casosChama.forEach(([nome, env, status, esperado], i) => {
      const arquivo = join(dir, `chamada-${i}`);
      const r = roda(chama.steps?.[0]?.run, { GH_REPO: 'o/r', PR_NUM: '1', HEAD_REF: 'feat/x', HEAD_SHA: 'abc', PR_ATUAL: 'open abc', ERRO: '', CHAMADA: arquivo, ...env });
      const feita = existsSync(arquivo) ? ler(arquivo).replace(/\n$/, '').split('\n') : null;
      if (r.status !== status || !igual(feita, esperado)) falhas.push(`PG8 ${nome}: saiu ${r.status} com chamada ${JSON.stringify(feita)}, esperado ${status} com ${JSON.stringify(esperado)}`);
    });
    const confirma = (jobSmoke.steps || [])[0]?.run;
    for (const [nome, BASE_URL, CURL, passa] of [['URL no ar', url, '0', true], ['publicação que falhou', '', '0', false], ['prévia fora do ar', url, '22', false], ['host estranho', 'https://exemplo.com', '0', false]]) {
      const r = roda(confirma, { BASE_URL, CURL, GITHUB_STEP_SUMMARY: join(dir, 'resumo') });
      if ((r.status === 0) !== passa) falhas.push(`PG8 smoke-cf com ${nome}: saiu ${r.status ?? r.signal}, esperado ${passa ? 'passar' : 'reprovar'}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const casosSite = [[[], true], [['src/pages/index.astro'], true], [['CHANGELOG.md'], true], [['.github/workflows/smoke-web.yml', 'scripts/ci/gatilho.mjs'], false], [['tests/smoke/web-smoke.spec.js'], false]];
  for (const [lista, esperado] of casosSite) if (decidirSite(lista).rodar !== esperado) falhas.push(`PG8 site ${JSON.stringify(lista)}: esperado rodar=${esperado}`);
  const cli = (entrada) => spawnSync(process.execPath, ['scripts/ci/gatilho.mjs', 'site'], { input: entrada, encoding: 'utf8' }).stdout.trim();
  if (cli('docs/x.md\0') !== 'rodar=false' || cli('public/js/a.js\0') !== 'rodar=true') falhas.push('PG8 a CLI `gatilho.mjs site` não decide como decidirSite');
}

/* ---- PG3: a CLI lê nome com acento cru (NUL) e na forma entre aspas do git ---- */
{
  const roda = (entrada) => spawnSync(process.execPath, ['scripts/ci/gatilho.mjs', 'portao'], { input: entrada, encoding: 'utf8' }).stdout.trim();
  if (roda('public/img/ação.png\0docs/x.md\0') !== 'rodar=true') falhas.push('PG3 a CLI não acorda o portão com `public/img/ação.png` separado por NUL');
  if (roda('"public/img/a\\303\\247\\303\\243o.png"\n') !== 'rodar=true') falhas.push('PG3 a CLI não desfaz o nome entre aspas do git (`"public/img/a\\303\\247…"`) — com quotePath ligado o portão seria pulado');
  if (roda('"docs/a\\303\\247\\303\\243o.md"\0') !== 'rodar=false') falhas.push('PG3 a CLI acorda o portão com doc acentuado — o desaspa casou demais');
}

/* ---- PG4: a decisão ---- */
{
  const pacoteBase = ler('package.json');
  const comScript = JSON.stringify({ ...pkg, scripts: { ...pkg.scripts, 'eval:qualquer-novo': 'node x.mjs' } });
  const comDep = JSON.stringify({ ...pkg, dependencies: { ...(pkg.dependencies || {}), 'pacote-novo': '1.0.0' } });
  const comPasso = JSON.stringify({ ...pkg, scripts: { ...pkg.scripts, 'eval:boot': `${pkg.scripts['eval:boot']} --x` } });
  const leitor = (depois) => (lado) => (lado === 'BASE' ? pacoteBase : depois);
  const casos = [
    ['lista vazia roda', 'portao', [], leitor(pacoteBase), true],
    ['só docs não acorda', 'portao', ['docs/docs/comecando.md', 'public/docs/index.html'], leitor(pacoteBase), false],
    ['fetch público acorda o portão', 'portao', ['scripts/fetch-decals.sh'], leitor(pacoteBase), true],
    ['assert de decalques acorda o portão', 'portao', ['tools/eval/assets-check.mjs'], leitor(pacoteBase), true],
    ['net.js acorda o portão', 'portao', ['public/js/net.js'], leitor(pacoteBase), true],
    ['guarda do servidor acorda o portão', 'portao', ['tools/eval/lib/serve-parent.mjs'], leitor(pacoteBase), true],
    ['community.js acorda o smoke', 'smoke', ['public/js/community.js'], leitor(pacoteBase), true],
    ['script novo no package.json não acorda', 'portao', ['package.json'], leitor(comScript), false],
    ['dependência nova acorda', 'portao', ['package.json'], leitor(comDep), true],
    ['script usado pelo passo acorda', 'portao', ['package.json'], leitor(comPasso), true],
  ];
  for (const [nome, alvo, lista, lp, esperado] of casos) {
    if (decidir(alvo, lista, lp).rodar !== esperado) falhas.push(`PG4 ${nome}: esperado rodar=${esperado}`);
  }
  let jsonQuebrado;
  try { jsonQuebrado = decidir('portao', ['package.json'], leitor('{')).rodar; } catch { jsonQuebrado = 'lança'; }
  if (jsonQuebrado !== 'lança') falhas.push('PG4 package.json ilegível precisa lançar (a CLI converte em rodar=true), não decidir pular');
}

if (MUT && !falhas.some((f) => f.startsWith(MUTANTES[MUT]))) {
  console.error(`MUTANTE_SOBREVIVEU ${MUT}`);
  process.exit(4);
}
for (const f of falhas) console.log(`  \x1b[31m✗\x1b[0m ${f}`);
if (!falhas.length) console.log(`  \x1b[32m✓\x1b[0m PG o gatilho cobre o fecho (portão ${GATILHOS.portao.medido} arquivos, smoke ${GATILHOS.smoke.medido}), todo passo é conhecido e o decide falha fechado`);
process.exit(falhas.length ? 1 : 0);
