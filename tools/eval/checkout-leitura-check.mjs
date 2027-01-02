#!/usr/bin/env node
/* ============================================================================
   checkout-leitura-check.mjs — O JOB SÓ LÊ O QUE O CHECKOUT DELE TRAZ
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   Seis jobs de todo PR baixavam 1,1 GB para ler poucos arquivos, numa fase que o actions/checkout não repete:
   9 dos 33 checkouts travados de 15 a 29/12/2026 pararam nela. Com `sparse-checkout` cada um traz só o que lê, e o
   risco passa a ser outro: script que não acha um arquivo e segue calado, verde por falta de arquivo.

   Monta num repositório temporário a árvore que o `sparse-checkout` de cada job produz, roda nela os comandos que o
   workflow roda e anota tudo o que eles procuram (lib/rastro-de-leitura.mjs e lib/rastro-py/).

   CL4 · nenhum comando procura arquivo do git que ficou fora do disco, nem o shell o cita, e todos terminam bem.
   CL5 · os seis jobs têm `sparse-checkout`, e a régua encontrou o que eles rodam.
   CL6 · a seleção de jobs falha, em vez de pular job, quando um arquivo do jogo fica fora do disco.

   Uso: node tools/eval/checkout-leitura-check.mjs [--mutante=nome | --mutantes]
   ============================================================================ */
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { provaMutantes } from './lib/prova-mutantes.mjs';

const JOBS = [['ci.yml', 'dco'], ['pr-gates.yml', 'ratchet'], ['portao-browser.yml', 'decide'], ['smoke-web.yml', 'decide'], ['ui-regression.yml', 'classify'], ['cf-preview.yml', 'decide']];
/* arquivo, trecho, troca, job que mede (ou CL6) */
const MUTANTES = {
  'le-fora-em-python': ['scripts/ci/dco_check.py', 'import json\n', 'import json\nimport pathlib\npathlib.Path("src/middleware.ts").exists()\n', 'dco'],
  'le-fora-em-node': ['scripts/ci/gatilho.mjs', "import { fileURLToPath } from 'node:url';\n", "import { fileURLToPath } from 'node:url';\ntry { readFileSync('public/img/reticle-pu.png'); } catch {}\n", 'smoke-web.yml'],
  'lista-pasta-fora': ['tools/eval/ratchet-check.mjs', "import { readFileSync } from 'node:fs';\n", "import { readFileSync, readdirSync } from 'node:fs';\nreaddirSync('tools/eval');\n", 'ratchet'],
  'lista-curta': ['.github/workflows/portao-browser.yml', '            !*.mp4\n', '            !*.mp4\n            !*.json\n', 'portao-browser.yml'],
  'filtro-sem-lista-de-reguas': ['.github/workflows/cf-preview.yml', '            /tools/eval/ci-navegador.json\n', '', 'cf-preview.yml'],
  'npm-sem-arvore': ['.github/workflows/ui-regression.yml', '          set -o pipefail\n', '          set -o pipefail\n          npm run syntax\n', 'classify'],
  'sem-lista': ['.github/workflows/pr-gates.yml', '          sparse-checkout: |\n            /tools/eval/ratchet-check.mjs\n            /tools/eval/KNOWN-RED.json\n          sparse-checkout-cone-mode: false\n', '', 'ratchet'],
  'le-fora-no-shell': ['.github/workflows/pr-gates.yml', '          node tools/eval/ratchet-check.mjs ', '          grep -q name package.json || true\n          node tools/eval/ratchet-check.mjs ', 'ratchet'],
  'script-sem-medida': ['.github/workflows/smoke-web.yml', '          node scripts/ci/gatilho.mjs smoke ', '          bash scripts/fetch-decals.sh\n          node scripts/ci/gatilho.mjs smoke ', 'smoke-web.yml'],
  'ausente-calado': ['tools/eval/mutantes-do-diff.mjs', '(fora ??= foraDoDisco()).has(', '(fora ??= new Set()).has(', 'CL6'],
};
provaMutantes(import.meta.url, {
  'le-fora-em-python': /✗ CL4 ci\.yml · dco: .* procura src\/middleware\.ts/,
  'le-fora-em-node': /✗ CL4 smoke-web\.yml · decide: .* procura public\/img\/reticle-pu\.png/,
  'lista-pasta-fora': /✗ CL4 pr-gates\.yml · ratchet: .* lista a pasta tools\/eval/,
  'lista-curta': /✗ CL4 portao-browser\.yml · decide: .* saiu/,
  'filtro-sem-lista-de-reguas': /✗ CL4 cf-preview\.yml · decide: .* procura tools\/eval\/ci-navegador\.json/,
  'npm-sem-arvore': /✗ CL4 ui-regression\.yml · classify: `npm run syntax/,
  'sem-lista': /✗ CL5 pr-gates\.yml · ratchet: /,
  'le-fora-no-shell': /✗ CL4 pr-gates\.yml · ratchet: o shell cita package\.json/,
  'script-sem-medida': /✗ CL4 smoke-web\.yml · decide: o shell roda scripts\/fetch-decals\.sh/,
  'ausente-calado': /✗ CL6 /,
});
const mutante = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
if (mutante && !MUTANTES[mutante]) { console.error(`mutante desconhecido: ${mutante}`); process.exit(2); }
const alvo = MUTANTES[mutante], mede = (...nomes) => !alvo || nomes.includes(alvo[3]);

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), TMP = realpathSync(mkdtempSync(path.join(tmpdir(), 'checkout-leitura-')));
process.on('exit', () => rmSync(TMP, { recursive: true, force: true }));
const EU = { GIT_AUTHOR_NAME: 'régua', GIT_AUTHOR_EMAIL: 'regua@localhost', GIT_COMMITTER_NAME: 'régua', GIT_COMMITTER_EMAIL: 'regua@localhost' };
const git = (cwd, args, { env = {}, input } = {}) => execFileSync('git', args, { cwd, input, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, ...EU, ...env } }).trim();
const linhas = (texto) => texto.split('\0').filter(Boolean);

/* A árvore de trabalho vira um commit sem pai num repositório à parte, que empresta os objetos deste. */
const REPO = path.join(TMP, 'repo');
git(TMP, ['init', '-q', REPO]);
appendFileSync(path.join(REPO, '.git/objects/info/alternates'), `${path.resolve(RAIZ, git(RAIZ, ['rev-parse', '--git-path', 'objects']))}\n`);
const INDICE = { GIT_INDEX_FILE: path.join(TMP, 'indice'), GIT_OBJECT_DIRECTORY: path.join(REPO, '.git/objects') };
copyFileSync(path.resolve(RAIZ, git(RAIZ, ['rev-parse', '--git-path', 'index'])), INDICE.GIT_INDEX_FILE);
const comAlternativa = { ...INDICE, GIT_ALTERNATE_OBJECT_DIRECTORIES: path.resolve(RAIZ, git(RAIZ, ['rev-parse', '--git-path', 'objects'])) };
git(RAIZ, ['add', '-A'], { env: comAlternativa });
if (alvo) {
  const [arquivo, trecho, troca] = alvo, texto = readFileSync(path.join(RAIZ, arquivo), 'utf8');
  if (texto.split(trecho).length !== 2) { console.error(`mutante ${mutante} não casou em ${arquivo}`); process.exit(2); }
  const blob = git(RAIZ, ['hash-object', '-w', '--stdin'], { env: comAlternativa, input: texto.replace(trecho, () => troca) });
  git(RAIZ, ['update-index', '--cacheinfo', `100644,${blob},${arquivo}`], { env: comAlternativa });
}
const COMMIT = git(REPO, ['commit-tree', '-m', 'árvore medida', git(RAIZ, ['write-tree'], { env: comAlternativa })]);
const TODOS = linhas(git(REPO, ['ls-tree', '-r', '--name-only', '-z', COMMIT])), doCommit = (arquivo) => git(REPO, ['show', `${COMMIT}:${arquivo}`]);

const arvores = new Map();
function arvore(padroes, cone) {
  const chave = `${cone}\n${padroes.join('\n')}`;
  if (!arvores.has(chave)) {
    const pasta = path.join(TMP, `arvore-${arvores.size}`);
    git(TMP, ['init', '-q', pasta]);
    appendFileSync(path.join(pasta, '.git/objects/info/alternates'), `${path.join(REPO, '.git/objects')}\n`);
    git(pasta, ['update-ref', '--no-deref', 'HEAD', COMMIT]);
    git(pasta, ['sparse-checkout', 'set', cone ? '--cone' : '--no-cone', '--stdin'], { input: `${padroes.join('\n')}\n` });
    git(pasta, ['checkout', '-q', '--detach', COMMIT]);
    arvores.set(chave, { pasta, fora: linhas(git(pasta, ['ls-files', '-t', '-z'])).filter((l) => l.startsWith('S ')).map((l) => l.slice(2)) });
  }
  return arvores.get(chave);
}

/* Um arquivo por pasta e extensão: passa por todas as regras da seleção sem listar o repositório inteiro. */
const AMOSTRA = [...new Map(TODOS.map((a) => [`${path.posix.dirname(a)} ${path.posix.extname(a)}`, a])).values()].map((a) => `${a}\0`).join('');
const PR = JSON.stringify({ baseRefOid: COMMIT, headRefOid: COMMIT });
const ENTRADA = { 'gatilho.mjs': AMOSTRA, 'jobs-navegador.mjs': AMOSTRA, 'dco_check.py': PR, 'agente_check.py': PR };

function roda(comando, { pasta }) {
  const saida = path.join(TMP, 'rastro.txt'), script = path.basename(/\S+\.(?:mjs|js|py)/.exec(comando)?.[0] ?? '');
  writeFileSync(saida, '');
  const r = spawnSync('bash', ['-c', comando], { cwd: pasta, input: ENTRADA[script] ?? '', encoding: 'utf8', timeout: 60_000, maxBuffer: 1 << 28, env: { ...process.env, BASE: COMMIT, HEAD: COMMIT, PR_BODY: '',
    RASTRO_RAIZ: pasta, RASTRO_SAIDA: saida, PYTHONDONTWRITEBYTECODE: '1', PYTHONPATH: path.join(RAIZ, 'tools/eval/lib/rastro-py'), NODE_OPTIONS: `--import=${path.join(RAIZ, 'tools/eval/lib/rastro-de-leitura.mjs')}` } });
  return { ...r, lidos: [...new Set(readFileSync(saida, 'utf8').split('\n').filter(Boolean))].map((l) => [l[0], l.slice(2)]) };
}

const passosDo = (fonte, job) => new RegExp(`^  ${job}:\\n((?:(?! {2}[\\w-]+:\\s*$).*\\n)*)`, 'm').exec(`${fonte}\n`)?.[1].split(/^(?= {6}- )/m).slice(1) ?? [];
/* Comentário fora, linha continuada numa só. O que vem depois de `|`, `>`, `<`, `;` ou `&` não é do comando. */
const semComentario = (passo) => passo.replace(/^\s*#.*$/gm, '').replace(/\\\n\s*/g, ' ');
const comandosDe = (passo) => [...semComentario(passo).matchAll(/(?:^|[;&|({]|\$\(|\bif|\bthen|\bdo|run:)[ \t]*((?:node|python3?|npm|npx)[ \t]+[^\n|;&<>)]+)/gm)].map((m) => m[1].trim());
/* O rastro só vê node e python: no resto do passo, arquivo do git citado tem de estar no disco, e `.sh` não é medido. */
const citadosNoShell = (passo) => comandosDe(passo).reduce((texto, comando) => texto.replace(comando, () => ' '), semComentario(passo))
  .split(/[\s"'`=()<>;|&]+/).map((t) => t.replace(/^(?:\.|\$\{?GITHUB_WORKSPACE\}?)\//, ''));

let falhas = 0, medidos = 0;
const reprova = (texto) => { falhas += 1; console.log(`✗ ${texto}`); };
for (const [arquivo, job] of JOBS.filter(([a, j]) => mede(a, j))) {
  const nome = `${arquivo} · ${job}`, passos = passosDo(doCommit(`.github/workflows/${arquivo}`), job), checkout = passos.find((p) => /uses: actions\/checkout@/.test(p)) ?? '';
  const [, bloco, linha] = /^ {10}sparse-checkout: (?:\|\n((?: {12}.*\n)+)|([^|\s].*)$)/m.exec(checkout) ?? [];
  if (!bloco && !linha) { reprova(`CL5 ${nome}: o checkout não tem sparse-checkout e baixa a árvore inteira, numa fase que ninguém repete`); continue; }
  const lugar = arvore((bloco ?? linha).split('\n').map((l) => l.trim()).filter(Boolean), !/^ {10}sparse-checkout-cone-mode: false$/m.test(checkout)), fora = new Set(lugar.fora);
  const completa = passos.findIndex((p) => /git sparse-checkout disable/.test(p)), antes = completa < 0 ? passos : passos.slice(0, completa), comandos = antes.flatMap(comandosDe);
  if (!comandos.length && completa < 0) reprova(`CL5 ${nome}: não achei nenhum comando para medir`);
  let lidos = 0;
  const ruins = comandos.flatMap((comando) => {
    if (/^np[mx]\b/.test(comando)) return [`\`${comando}\` antes de a árvore estar completa: a régua não sabe o que ele lê`];
    const r = roda(comando, lugar), erros = [];
    medidos += 1; lidos += r.lidos.length;
    if (!r.lidos.length) erros.push(`\`${comando}\` não deixou rastro: a régua não o mediu`);
    if (r.status !== 0) erros.push(`\`${comando}\` saiu ${r.status ?? r.signal} na árvore do job: ${`${r.stderr}${r.stdout}`.split('\n').filter((l) => /rror|✗|erro/.test(l))[0]?.trim().slice(0, 160) ?? 'sem mensagem'}`);
    for (const [tipo, a] of r.lidos) {
      if (fora.has(a)) erros.push(`\`${comando}\` procura ${a}, que está no git e fora do checkout`);
      else if (tipo === 'd') { const f = lugar.fora.find((x) => path.posix.dirname(x) === (a || '.')); if (f) erros.push(`\`${comando}\` lista a pasta ${a || '.'}, sem ${path.posix.basename(f)}`); }
    }
    return erros;
  });
  for (const a of antes.filter((p) => p !== checkout).flatMap(citadosNoShell)) {
    if (fora.has(a)) ruins.push(`o shell cita ${a}, que está no git e fora do checkout`);
    else if (a.endsWith('.sh') && TODOS.includes(a)) ruins.push(`o shell roda ${a}, e a régua não sabe o que ele lê`);
  }
  for (const erro of [...new Set(ruins)]) reprova(`CL4 ${nome}: ${erro}. Ponha o que falta no sparse-checkout do job`);
  if (!ruins.length) console.log(`✓ CL4 ${nome}: ${comandos.length} comando(s), ${lidos} caminhos procurados, ${TODOS.length - lugar.fora.length} de ${TODOS.length} arquivos no disco`);
}

if (mede('CL6')) {
  const falta = 'public/js/bloom.js', r = roda('node scripts/ci/jobs-navegador.mjs portao', arvore(['/*', '!*.png', '!*.glb', '!*.webp', '!*.webm', '!*.jpg', '!*.mp4', `!/${falta}`], false));
  if (r.status !== 0 && r.stderr.includes(`${falta} está no git e fora do sparse-checkout`)) console.log(`✓ CL6 sem ${falta} no disco a seleção falha, e o workflow roda todos os jobs`);
  else reprova(`CL6 sem ${falta} no disco a seleção saiu ${r.status} e respondeu "${r.stdout.trim().slice(0, 80)}": quem depende dele seria pulado`);
}
console.log(falhas ? `REPROVADO: ${falhas}` : `APROVADO: ${medidos} comandos só leem o que o checkout traz`);
process.exit(falhas ? 1 : 0);
