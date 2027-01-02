#!/usr/bin/env node
/* lotes-do-diff-check.mjs — O PR SÓ PULA O QUE NÃO PODE QUEBRAR

   O pr-fast roda só os lotes que o diff alcança (lotes-do-diff.mjs). Dependência esquecida no mapa
   é régua que não roda e defeito que entra no staging em silêncio.

   LD1 o mapa acha a dependência por import, citação, pasta, teste em curinga e mapa sob demanda, e
       não arrasta quem não depende.
   LD2 na dúvida roda tudo: arquivo desconhecido, lista vazia, ambiente, qualquer workflow e script que
       vale para outros passos; passo novo ou com o comando mudado roda.
   LD3 sem lista ou com lista ilegível o runner e o lote dos sem dono rodam tudo; os lotes calculados
       cobrem todos os passos sem dono que ficaram.
   LD4 no ci.yml a seleção só existe em PR para o staging, todo lote olha a chave com o próprio nome
       e toda chave de passo é de um passo do mesmo lote que depende de tudo o que ele depende.
   LD5 o passo do `setup`, executado aqui, não deixa lista nem chave quando a etiqueta pede tudo ou algo falha.
   LD6 os testes que o ci.yml chama direto e que lançam o runner ou o gancho passam com as duas listas
       exportadas, também no teste que só vale no Linux.

   uso: node tools/eval/lotes-do-diff-check.mjs [--mutante=<nome> | --mutantes] */
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
process.chdir(path.resolve(AQUI, '../..'));
const nome = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10) || '';
const SELECAO = 'lotes-do-diff.mjs', MAPA = 'mapa-de-dependencia.mjs', PR_STAGING = "        if: github.event_name == 'pull_request' && github.base_ref == 'staging'\n        env:\n";
const MUTANTES = {
  'sem-import': ['LD1', MAPA, 'preguicosos.has(v))) fila.push(v);', 'preguicosos.has(v))) ;'],
  'bloco-cortado': ['LD1', MAPA, 'b[1] === familia).map((b) => b[0])', 'b[1] === familia).map((b) => b[0].split(/^function /m)[0])'],
  'familia-so-simula': ['LD1', MAPA, '[...raizes, ...executa]', 'raizes'],
  'familia-sem-comando': ['LD1', MAPA, "f ? expande(comando).replaceAll(INVARIANTES, '')", "f ? ''"],
  'familia-mistura-passos': ['LD1', MAPA, "`${familia ?? ''}\\0${comando}`", 'familia ?? comando'],
  'sem-citacao': ['LD1', MAPA, 'if (citaArquivo(c, arquivo, a)) return', 'if (false) return'],
  'sem-pasta': ['LD1', MAPA, 'if (c.varre) return', 'if (false) return'],
  'lista-vira-caminho': ['LD1', MAPA, 'if (emLista(em)) itens.push(', 'if (false) itens.push('],
  'join-vira-lista': ['LD1', MAPA, 'if (emLista(em)) itens.push(', 'if (true) itens.push('],
  'git-grep-sem-pastas': ['LD1', MAPA, 'itens.push(...m[1].trim().split(/\\s+/));', ';'],
  'git-grep-nao-varre': ['LD1', MAPA, '|ls-files|git grep|', '|ls-files|'],
  'raiz-esquecida': ['LD1', MAPA, 'andaNaRaiz(t) || ', ''],
  'pagina-varre-o-site': ['LD1', 'pagina-do-jogo.mjs', "import { readFileSync } from 'node:fs';", "import { readFileSync, readdirSync } from 'node:fs';"],
  'relativa-esquecida': ['LD1', MAPA, '[...c.pastas, ...relativas(a)]', 'c.pastas'],
  'sem-curinga': ['LD1', MAPA, 'rastreados.filter((a) => path.matchesGlob(a, m[0]))', '[]'],
  'sem-manifesto': ['LD1', MAPA, 'if (citaArquivo(citaDe(j), arquivo, j)) return', 'if (false) return'],
  'sem-site': ['LD1', MAPA, 'if (ENTRA_NO_SITE.test(arquivo) && f.site) return', 'if (false) return'],
  'sem-pre-e-post': ['LD1', MAPA, '[`pre${nome}`, nome, `post${nome}`]', '[nome]'],
  'mapa-esquecido': ['LD1', MAPA, 'if (percorre || ids.has(id)) for (const a of doMapa.get(id)) arquivos.add(a);', ';'],
  'mapa-arrasta-todos': ['LD1', MAPA, 'if (percorre || ids.has(id))', 'if (true)'],
  'desconhecido-pula': ['LD2', SELECAO, 'if (!conhecido) return', 'if (false) return'],
  'vazia-pula': ['LD2', SELECAO, 'if (!arquivos.length) return', 'if (false) return'],
  'ambiente-pula': ['LD2', SELECAO, 'if (comum) return', 'if (false) return'],
  'workflow-pula': ['LD2', MAPA, '(?:actions|workflows)', '(?:actions)'],
  'pre-e-post-pula': ['LD2', SELECAO, 'if (deTodos) return', 'if (false) return'],
  'build-pula': ['LD2', SELECAO, '(DO_SETUP.test(n) &&', '(false &&'],
  'passo-novo-pula': ['LD2', SELECAO, "marca(u, 'passo novo ou com o comando mudado')", 'void 0'],
  'ilegivel-pula': ['LD3', 'fora-do-diff.mjs', "  console.error(`lista de lotes ilegível em ${caminho}; todos os passos rodam`);\n  return new Set();", "  return new Set(['a', 'b']);"],
  'ignora-a-lista': ['LD3', 'runner.mjs', 'lerFora(process.env.LOTES_DO_DIFF)', 'new Set()'],
  'lista-vaza': ['LD3', 'runner.mjs', 'delete process.env.LOTES_DO_DIFF;', ''],
  'lote-a-menos': ['LD3', SELECAO, 'Array.from({ length: n }, (_, i) => i + 1)', 'Array.from({ length: n - 1 }, (_, i) => i + 1)'],
  'lista-na-main': ['LD4', 'ci.yml', PR_STAGING, PR_STAGING.replace(" && github.base_ref == 'staging'", '')],
  'chave-de-outro-lote': ['LD4', 'ci.yml', "lotes_fora, '[soundscape]'", "lotes_fora, '[mapas-e-site]'"],
  'chave-alheia-com-script': ['LD4', 'ci.yml', 'run: node tools/eval/vm-mint-audit.mjs', 'run: npm run eval:vm'],
  'chave-sem-passo': ['LD4', 'ci.yml', "passos_fora, '[Câmera, atalhos e HUD com mutantes]'", "passos_fora, '[Câmera, atalhos e HUD]'"],
  'chave-de-quem-ve-menos': ['LD4', 'ci.yml', "passos_fora, '[Câmera, atalhos e HUD com mutantes]'", "passos_fora, '[TRETA$ da partida segue o CS e não toca a carteira do menu]'"],
  'etiqueta-ignorada': ['LD5', 'ci.yml', '! grep -qx ci-completo', 'true || ! grep -qx ci-completo'],
  'falha-calada': ['LD5', 'ci.yml', "|| { rm -f \"$lista\"; echo '::notice::", "|| { echo '::notice::"],
  'chave-antes-da-hora': ['LD5', 'ci.yml', '--gha="$chaves"', '--gha="$GITHUB_OUTPUT"'],
  'falha-no-cano': ['LD5', 'ci.yml', '          set -o pipefail\n          lista="$RUNNER_TEMP/pr-fast-dist/lotes.json";', '          lista="$RUNNER_TEMP/pr-fast-dist/lotes.json";'],
  'suites-herda-lotes': ['LD6', 'eval-suites.test.mjs', 'delete process.env.LOTES_DO_DIFF;', ''],
  'suites-herda-mutantes': ['LD6', 'eval-suites.test.mjs', 'delete process.env.MUTANTES_DO_DIFF;', ''],
  'duracao-herda-lotes': ['LD6', 'eval-duration-shards.test.mjs', 'delete process.env.LOTES_DO_DIFF;', ''],
};

if (process.argv.includes('--mutantes')) {
  const cegos = Object.keys(MUTANTES).filter((m) => spawnSync(process.execPath, [fileURLToPath(import.meta.url), `--mutante=${m}`], { stdio: 'inherit' }).status !== 0);
  process.exit(cegos.length ? 1 : 0);
}
if (nome && !MUTANTES[nome]) throw new Error(`mutante desconhecido: ${nome}`);

const [quer, alvo, de, para] = MUTANTES[nome] ?? [];
const tmp = mkdtempSync(path.join(tmpdir(), 'lotes-do-diff-'));
const fonte = (arquivo, caminho) => {
  const texto = readFileSync(caminho, 'utf8');
  if (arquivo !== alvo) return texto;
  if (texto.split(de).length !== 2) throw new Error(`MUTANTE NÃO APLICOU: ${de}`);
  return texto.replace(de, () => para);
};
const falhas = [];
const mede = (id) => !nome || quer === id;
const cobra = (id, ok, texto) => { if (!ok) falhas.push(id); if (!ok || !nome) console.log(`${ok ? '✓' : '✗'} ${id} · ${texto}`); };

try {
  const proprios = [SELECAO, MAPA, 'fora-do-diff.mjs', 'runner.mjs'];
  for (const arquivo of proprios) writeFileSync(path.join(tmp, arquivo), fonte(arquivo, path.join(AQUI, arquivo)));
  for (const arquivo of ['mutantes-do-diff.mjs', 'ci-sem-dono.mjs', 'suites.mjs', 'sonda-filho.mjs', 'lib']) symlinkSync(path.join(AQUI, arquivo), path.join(tmp, arquivo));
  const L = await import(pathToFileURL(path.join(tmp, SELECAO)));
  const { criaMapa } = await import(pathToFileURL(path.join(tmp, MAPA)));
  const { leitor } = await import('./mutantes-do-diff.mjs');
  const { LOTES, lerWorkflows, lote } = await import('./ci-sem-dono.mjs');
  const ci = fonte('ci.yml', L.CI), workflows = { ...lerWorkflows(), 'ci.yml': ci }, doDisco = leitor(), PAGINA = 'tools/eval/lib/pagina-do-jogo.mjs';
  const le = (arquivo) => (arquivo === PAGINA ? fonte('pagina-do-jogo.mjs', PAGINA) : doDisco(arquivo));
  const arvore = async () => {
    const rastreados = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean);
    const plano = JSON.parse(execFileSync(process.execPath, ['tools/eval/invariants.mjs', '--plano-json'], { encoding: 'utf8' }));
    const lado = { ...await L.lado(le), ci, workflows };
    return { lado, rastreados, mapa: criaMapa({ le, scripts: lado.scripts, familias: L.familiasDasInvariantes(plano), rastreados }), unidades: L.unidades(lado) };
  };

  if (mede('LD1')) {
    const { mapa, unidades } = await arvore();
    for (const [arquivo, passo, depende, porque] of [
      ['public/js/vmattach.js', 'Invariantes do viewmodel', true, 'simulação da família importa'],
      ['public/vendor/three.module.js', 'Invariantes do viewmodel', true, "`import 'three'`"],
      ['tools/eval/lib/glb-materiais.mjs', 'Invariantes do viewmodel', true, 'import da régua que o bloco da família executa'],
      ['tests/fresh-report.test.mjs', 'Seletores e invariantes de fonte', true, 'teste no mesmo passo da família'],
      ['tests/fresh-report.test.mjs', 'Invariantes do viewmodel', false, 'teste do passo de outra família'],
      ['tests/map-fauna-curated.test.mjs', 'Fauna curada no mapa e preload mobile', true, 'caminho montado com o nome'],
      ['public/models/skins/manifest.json', 'eval:tpcotovelo', true, 'a régua cita'],
      ['.github/workflows/portao-browser.yml', 'ops:test', true, 'um teste do curinga cita'],
      ['tools/personagens/fichas/tiradentes.json', 'eval:blueprint', true, 'pasta relativa ao próprio teste'],
      ['public/js/map_lajes_authored.js', 'eval:lajes-visual', true, 'a régua cita o id do mapa'],
      ['public/js/map_lajes_authored.js', 'Invariantes de mapas (mapas-rural)', false, 'mapa de outro id'],
      ['src/pages/armas.astro', 'Smoke do site (13 rotas, contrato + JSON-LD)', true, 'entra no site montado'],
      ['src/pages/armas.astro', 'Invariantes do viewmodel', false, 'página do site'],
      ['public/jogo/telas/hud.html', 'Invariantes do viewmodel', true, 'tela que a página do jogo embute'],
      ['docs/docs/stack.md', 'Invariantes do viewmodel', false, 'documento'],
      ['public/jogo/telas/hud.html', 'Texto público sem travessão', true, 'segunda pasta da lista de raízes'],
      ['src/pages/armas.astro', 'Texto público sem travessão', true, 'primeira pasta da lista de raízes'],
      ['scripts/pacote-jogo.mjs', 'eval:glbpeso', true, 'pasta do `git grep -- a b c`'],
    ]) {
      const u = unidades.find((x) => x.nome === passo);
      if (!u || !existsSync(arquivo)) { cobra('LD1', false, `alvo do teste sumiu: ${arquivo} ou ${passo}`); continue; }
      cobra('LD1', Boolean(mapa.motivo(u, arquivo)) === depende, `${arquivo} ${depende ? 'roda' : 'não roda'} "${passo}" (${porque})`);
    }
    cobra('LD1', !mapa.motivo({ comando: 'cat saida', familia: 'fonte' }, 'tests/fresh-report.test.mjs'), 'passo que só publica a família não herda o comando do outro');
    // Cada dependência aqui tem um caminho só, para o mutante daquele caminho não se esconder atrás de outro.
    const texto = {
      'scripts/kit.mjs': "const DIR = join(RAIZ, 'public', 'img', 'textures'); readdirSync(DIR)",
      'tools/eval/varre.mjs': "readdirSync('tools/pecas')", 'tools/eval/cita.mjs': "readFileSync('public/data/tabela.json')",
      'tools/eval/mapa.mjs': "import '../../public/js/maps.js'; sobe('vila')", 'public/js/maps.js': "const M = { vila: () => import('./map_vila.js'), praia: () => import('./map_praia.js') };",
      'tools/pers/monta.mjs': "readFileSync(new URL(`./fichas/${id}.json`, import.meta.url))",
      'tools/eval/lista.mjs': "readFileSync('public/kits/manifest.json')", 'public/kits/manifest.json': '{"a":"/pecas/porta-1f.glb"}',
      'public/js/map_vila.js': '', 'public/js/map_praia.js': '',
      'tools/eval/raizes.mjs': "const RAIZES = [limpa(/\\)/), 'src', 'public/telas', EXTRA]; RAIZES.flatMap((r) => readdirSync(r))", 'tools/eval/junta.mjs': "readdirSync(join(RAIZ, 'public', 'telas'))",
      'tools/eval/busca.mjs': 'execSync(`git grep -l ${nome} -- src scripts/ci .github`)', 'tools/eval/raiz.mjs': 'const RAIZ = process.cwd();\nfunction* anda(dir) {\n  for (const n of readdirSync(dir)) yield n;\n}\nfor (const a of anda(RAIZ)) le(a);',
    };
    const falso = criaMapa({ le: (a) => texto[a] ?? null, scripts: { 'kit:check': 'node scripts/kit.mjs --check', 'eval:p': 'echo', 'preeval:p': 'node tools/eval/cita.mjs' }, rastreados: Object.keys(texto) });
    for (const [comando, arquivo, outro, porque] of [
      ['npm run kit:check', 'public/img/textures/hd_novo/parede.webp', 'public/audio/tiro.mp3', 'textura nova de kit HD roda o portão que varre a pasta dos kits'],
      ['npm run eval:p', 'public/data/tabela.json', 'public/data/outra.json', 'arquivo citado pelo script pre'],
      ['node tools/eval/varre.mjs', 'tools/pecas/nova.mjs', 'tools/outra/nova.mjs', 'arquivo novo na pasta varrida'],
      ['node tools/eval/cita.mjs', 'public/data/tabela.json', 'public/data/outra.json', 'arquivo citado'],
      ['node tools/pers/monta.mjs', 'tools/pers/fichas/nova.json', 'tools/outra/fichas/nova.json', 'pasta relativa ao arquivo que a lê'],
      ['node tools/eval/lista.mjs', 'public/pecas/porta-1f.glb', 'public/pecas/outra.glb', 'arquivo listado no manifesto citado'],
      ['node tools/eval/mapa.mjs', 'public/js/map_vila.js', 'public/js/map_praia.js', 'mapa sob demanda, pelo id'],
      ['node tools/eval/raizes.mjs', 'src/pages/nova.astro', 'scripts/nova.mjs', 'primeira pasta de uma lista'],
      ['node tools/eval/raizes.mjs', 'public/telas/nova.html', 'public/audio/tiro.mp3', 'segunda pasta de uma lista'],
      ['node tools/eval/junta.mjs', 'public/telas/nova.js', 'public/js/nova.js', 'pedaços de um join são uma pasta só'],
      ['node tools/eval/busca.mjs', 'scripts/ci/nova.py', 'scripts/nova.mjs', 'pasta do git grep'],
    ]) cobra('LD1', Boolean(falso.motivo({ comando }, arquivo)) && !falso.motivo({ comando }, outro), `${porque}: ${arquivo} roda, ${outro} não`);
    for (const [arquivo, tudo] of [['tools/eval/raiz.mjs', true], ['tools/eval/raizes.mjs', false]]) cobra('LD1', falso.fecho({ comando: `node ${arquivo}` }).tudo === tudo, `${arquivo} ${tudo ? 'anda o repositório inteiro e roda sempre' : 'não anda o repositório inteiro'}`);
  }

  if (mede('LD2')) {
    const texto = { 'tools/eval/a.mjs': "import './b.mjs'", 'tools/eval/b.mjs': '', 'tools/eval/suites.mjs': '', 'tools/eval/c.mjs': "import './runner.mjs'; import './suites.mjs'; le('.github/workflows/portao-browser.yml')", 'tools/eval/runner.mjs': '', 'public/js/maps.js': '' };
    const passos = (a, extra = '') => `on:\n  push:\njobs:\n  um:\n    needs: setup\n    steps:\n      - name: A\n        run: ${a}\n      - name: C\n        run: npm run eval:c\n${extra}`;
    const lado = (fluxo, resto = {}, scripts = {}) => ({ ci: fluxo, scripts: { 'eval:c': 'node tools/eval/c.mjs', build: 'npm run copia', copia: 'cp', ...scripts }, pacote: { name: 'x', scripts: {}, ...resto }, suites: { fast: [], deploy: [] }, workflows: {}, excecoes: { gpu: {}, navegador: {}, partes: {}, divida: {} } });
    const base = lado(passos('node tools/eval/a.mjs'));
    const roda = (arquivos, depois = base) => {
      const r = L.selecionar({ arquivos, antes: base, depois, mapa: criaMapa({ le: (a) => texto[a] ?? null, scripts: depois.scripts, rastreados: Object.keys(texto) }) });
      return r.completo ? 'tudo' : r.dentro.map((u) => u.nome).join('+') || 'nada';
    };
    for (const [caso, feito, esperado] of [
      ['módulo de uma régua', roda(['tools/eval/b.mjs']), 'A'],
      ['documento', roda(['LEIA.md']), 'nada'],
      ['arquivo que nenhum passo conhece', roda(['tools/eval/b.mjs', 'tools/novo.bin']), 'tudo'],
      ['lista vazia', roda([]), 'tudo'],
      ['package-lock.json', roda(['package-lock.json']), 'tudo'],
      ['o runner, que só C importa', roda(['tools/eval/runner.mjs']), 'tudo'],
      ['ci.yml', roda([L.CI], lado(passos('node tools/eval/a.mjs --mais'))), 'tudo'],
      ['outro workflow', roda(['.github/workflows/portao-browser.yml']), 'tudo'],
      ['campo do package.json fora de scripts', roda(['package.json'], lado(base.ci, { type: 'module' })), 'tudo'],
      ['comando de um passo', roda(['package.json'], lado(base.ci, {}, { 'eval:c': 'node tools/eval/c.mjs --mais' })), 'C'],
      ['script que nenhum passo chama', roda(['package.json'], lado(base.ci, {}, { solto: 'exit 1' })), 'nada'],
      ['pre de um passo', roda(['package.json'], lado(base.ci, {}, { 'preeval:c': 'exit 1' })), 'tudo'],
      ['post de um passo', roda(['package.json'], lado(base.ci, {}, { 'posteval:c': 'exit 1' })), 'tudo'],
      ['script que o build do setup chama', roda(['package.json'], lado(base.ci, {}, { copia: 'exit 1' })), 'tudo'],
      ['postinstall', roda(['package.json'], lado(base.ci, {}, { postinstall: 'exit 1' })), 'tudo'],
      ['passo sem dono que nasceu', roda(['tools/eval/suites.mjs'], { ...base, suites: { fast: ['eval:z'], deploy: [] }, scripts: { ...base.scripts, 'eval:z': 'node z.mjs' } }), 'C+eval:z'],
    ]) cobra('LD2', feito === esperado, `${caso}: roda ${feito}${feito === esperado ? '' : `, devia rodar ${esperado}`}`);
  }

  if (mede('LD3')) {
    const caixa = path.join(tmp, 'caixa'), rastro = path.join(caixa, 'rastro');
    mkdirSync(caixa);
    writeFileSync(path.join(caixa, 'regua.mjs'), "import { appendFileSync } from 'node:fs'; appendFileSync('rastro', process.argv[2] + (process.env.LOTES_DO_DIFF ? '+lista' : ''));");
    writeFileSync(path.join(caixa, 'package.json'), JSON.stringify({ scripts: { a: 'node regua.mjs a', b: 'node regua.mjs b' } }));
    const { LOTES_DO_DIFF: _, MUTANTES_DO_DIFF: __, ...limpo } = process.env;
    const roda = (lista) => {
      writeFileSync(rastro, '');
      if (lista !== undefined) writeFileSync(path.join(caixa, 'lista.json'), lista);
      const r = spawnSync(process.execPath, [path.join(tmp, 'runner.mjs'), 'a', 'b'], { cwd: caixa, encoding: 'utf8', env: { ...limpo, ...(lista !== undefined && { LOTES_DO_DIFF: path.join(caixa, 'lista.json') }) } });
      return `${readFileSync(rastro, 'utf8')} ${r.status}${/\bb\b.*fora do diff|fora do diff.*\bb\b/.test(r.stdout) ? ' avisou' : ''}`;
    };
    for (const [caso, feito, esperado] of [
      ['b fora do diff', roda('{"completo":false,"fora":["b"]}'), 'a 0 avisou'],
      ['seleção completa', roda('{"completo":true,"fora":["b"]}'), 'ab 0'],
      ['sem lista', roda(), 'ab 0'],
      ['lista ilegível', roda('{'), 'ab 0'],
      ['lista de outro formato', roda('{"fora":["b"]}'), 'ab 0'],
    ]) cobra('LD3', feito === esperado, `${caso}: rodou "${feito}"${feito === esperado ? '' : `, devia ser "${esperado}"`}`);
    const { unidades } = await arvore(), semDono = unidades.filter((u) => u.job === L.SEM_DONO);
    for (const parte of [semDono, semDono.slice(0, 90), semDono.slice(0, 1)]) {
      const r = { completo: parte === semDono, dentro: parte, fora: [], pulados: [] };
      const indices = JSON.parse(/^sem_dono=(.*)$/m.exec(L.saidasDoGitHub(r))[1]), nomes = parte.map((u) => u.nome);
      const cobertos = new Set(indices.flatMap((i) => lote(nomes, i, indices.length)));
      cobra('LD3', cobertos.size === nomes.length && indices.length >= 1 && indices.length <= LOTES, `${nomes.length} passos sem dono em ${indices.length} lote(s): ${cobertos.size} cobertos`);
    }
  }

  if (mede('LD4')) {
    const jobs = [...ci.split(/^jobs:\n/m)[1].matchAll(/^  ([\w-]+):\n([\s\S]*?)(?=^  [\w-]+:\n|(?![\s\S]))/gm)].map(([, job, corpo]) => ({ job, corpo }));
    const setup = jobs.find((j) => j.job === 'setup').corpo;
    const passo = setup.split(/^      - /m).find((b) => b.includes(`${SELECAO} --base`)) ?? '';
    cobra('LD4', /^        if: github\.event_name == 'pull_request' && github\.base_ref == 'staging'$/m.test(passo) && passo.includes('--base=HEAD^1'), 'a seleção só nasce em PR para o staging: o PR para a main e o push rodam tudo');
    const lotes = jobs.filter(({ corpo }) => /^    needs: setup$/m.test(corpo) && !/^    if:.*github\.event_name == 'push'/m.test(corpo));
    const semChave = lotes.filter(({ job, corpo }) => !corpo.includes(`    if: \${{ !cancelled() && !contains(needs.setup.outputs.lotes_fora, '[${job}]') }}\n`)).map(({ job }) => job);
    cobra('LD4', lotes.length > 10 && !semChave.length, `os ${lotes.length} lotes olham a chave com o próprio nome${semChave.length ? `; errado em ${semChave.join(', ')}` : ''}`);
    const { mapa, rastreados, unidades } = await arvore(), errados = [];
    let chaves = 0;
    for (const { job, corpo } of lotes) for (const bloco of corpo.split(/^      - /m).slice(1)) {
      const chave = /passos_fora, '\[(.*?)\]'\)/.exec(bloco)?.[1], proprio = /^(?:        )?name: (.*)$/m.exec(bloco)?.[1];
      if (!chave) continue;
      chaves += 1;
      const donos = unidades.filter((u) => u.passo === chave), este = unidades.filter((u) => u.job === job && u.passo === proprio);
      // Só o que o workflow define por inteiro pode usar chave alheia: script mudado acenderia o passo, não a chave.
      if (chave !== proprio && /npm run|runner\.mjs/.test(bloco)) errados.push(`"${proprio}" usa chave alheia e roda script do package.json`);
      if (!donos.length || donos.some((u) => u.job !== job)) errados.push(`"${proprio}" usa a chave "${chave}", que não é de um passo só do lote ${job}`);
      else if (chave !== proprio && este.some((u) => rastreados.some((a) => mapa.motivo(u, a) && !donos.some((d) => mapa.motivo(d, a))))) errados.push(`"${proprio}" depende de arquivo que "${chave}" não vê`);
    }
    cobra('LD4', chaves > 0 && !errados.length, `${chaves} passos caros com chave de um passo que vê tudo o que eles veem${errados.length ? `; ${errados.join('; ')}` : ''}`);
    cobra('LD4', /if \[ -f "\$lista" \]; then echo "LOTES_DO_DIFF=\$lista" >> "\$GITHUB_ENV"; fi/.test(readFileSync('.github/actions/setup-ci-environment/action.yml', 'utf8')), 'a lista chega aos lotes');
  }

  if (mede('LD5')) {
    const passo = ci.split(/\n(?= {6}- )/).find((b) => b.includes(`${SELECAO} --base`)) ?? '';
    const script = (/^ {8}run: \|\n((?: {10}.*\n?)+)/m.exec(passo)?.[1] ?? '').replace(/^ {10}/gm, '');
    const roda = ({ etiquetas = '', gh = 0, git = 0, node = 0, tee = 0 }) => {
      const caixa = mkdtempSync(path.join(tmp, 'setup-')), bin = path.join(caixa, 'bin'), lista = path.join(caixa, 'pr-fast-dist/lotes.json');
      for (const pasta of [bin, path.dirname(lista)]) mkdirSync(pasta);
      for (const [comando, corpo] of Object.entries({ gh: `printf '%s' '${etiquetas}'; exit ${gh}`, git: `exit ${git}`, node: `echo '{}' > '${lista}'; for a; do case "$a" in --gha=*) echo 'lotes_fora=[a]' >> "\${a#--gha=}";; esac; done; echo relatorio; exit ${node}`, tee: `cat; exit ${tee}` })) {
        writeFileSync(path.join(bin, comando), `#!/bin/sh\n${corpo}\n`);
        chmodSync(path.join(bin, comando), 0o755);
      }
      const r = spawnSync('bash', ['-e', '-c', script], { encoding: 'utf8', env: { PATH: `${bin}:${process.env.PATH}`, RUNNER_TEMP: caixa, GITHUB_REPOSITORY: 'x/y', GITHUB_SHA: 'abc', GITHUB_OUTPUT: path.join(caixa, 'saida'), GITHUB_STEP_SUMMARY: path.join(caixa, 'resumo'), PR: '1' } });
      const chaves = existsSync(path.join(caixa, 'saida')) && readFileSync(path.join(caixa, 'saida'), 'utf8').includes('lotes_fora=[a]');
      return `${existsSync(lista) ? 'seleciona' : 'tudo'}${chaves ? ' com chave' : ''} ${r.status}`;
    };
    for (const [caso, feito, esperado] of [
      ['PR comum', roda({}), 'seleciona com chave 0'],
      ['outra etiqueta', roda({ etiquetas: 'ci-completo-nao\nbug' }), 'seleciona com chave 0'],
      ['etiqueta ci-completo', roda({ etiquetas: 'bug\nci-completo' }), 'tudo 0'],
      ['etiquetas ilegíveis', roda({ gh: 1 }), 'tudo 0'],
      ['git fetch falhou', roda({ git: 1 }), 'tudo 0'],
      ['seleção quebrou no meio', roda({ node: 1 }), 'tudo 0'],
      ['resumo que não gravou, depois das chaves', roda({ tee: 1 }), 'tudo 0'],
    ]) cobra('LD5', feito === esperado, `${caso}: ${feito}${feito === esperado ? '' : `, devia ser ${esperado}`}`);
  }

  if (mede('LD6')) {
    const { SUITES } = await import('./suites.mjs'), arvore6 = path.join(tmp, 'arvore'), pasta = path.join(arvore6, 'tests');
    mkdirSync(pasta, { recursive: true });
    for (const item of readdirSync('.')) if (item !== 'tests') symlinkSync(path.resolve(item), path.join(arvore6, item));
    for (const item of readdirSync('tests')) if (item.endsWith('.test.mjs')) writeFileSync(path.join(pasta, item), fonte(item, path.join('tests', item))); else symlinkSync(path.resolve('tests', item), path.join(pasta, item));
    writeFileSync(path.join(tmp, 'lotes.json'), JSON.stringify({ completo: false, fora: [...new Set(Object.values(SUITES).flat())] }));
    writeFileSync(path.join(tmp, 'mutantes.json'), JSON.stringify({ comMutantes: [] }));
    const env = { ...process.env, LOTES_DO_DIFF: path.join(tmp, 'lotes.json'), MUTANTES_DO_DIFF: path.join(tmp, 'mutantes.json'),
      // Fora do Linux o teste do Metal voltaria sem medir; a plataforma fingida vale também para os filhos dele.
      NODE_OPTIONS: "--import=data:text/javascript,Object.defineProperty(process,'platform',{value:'linux'})" };
    await Promise.all([
      ['eval-suites.test.mjs', ['runner jobs=2 sobrepõe dois npm e preserva ordem, exit 78 e JSON completo', 'Linux hook executes every selected step except Metal']],
      ['eval-duration-shards.test.mjs', ['runner preserva --jobs=2 depois do shard']],
    ].map(([arquivo, precisam]) => new Promise((pronto) => {
      execFile(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=/runner|hook/', path.join(pasta, arquivo)], { env, maxBuffer: 1 << 26 }, (erro, saida) => {
        const cairam = [...saida.matchAll(/^\s*not ok \d+ - (.*)$/gm)].map((m) => m[1]).filter((t) => !t.endsWith('.mjs')), sumiram = precisam.filter((t) => !saida.includes(`- ${t}\n`));
        cobra('LD6', !erro && !sumiram.length, `${arquivo} com as duas listas exportadas${cairam.length ? `; caiu: ${cairam.join(' · ')}` : ''}${sumiram.length ? `; não rodou: ${sumiram.join(' · ')}` : ''}`);
        pronto();
      });
    })));
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }

if (nome) {
  console.log(falhas.length ? `MUTANTE ${nome} REPROVADO em ${quer}` : `RÉGUA CEGA: ${nome} devia cair em ${quer} e passou`);
  process.exit(falhas.length ? 0 : 1);
}
if (falhas.length) console.error('LOTES DO DIFF VERMELHO: o PR pode pular um passo que ele mesmo quebra (tools/eval/lotes-do-diff.mjs).');
process.exit(falhas.length ? 1 : 0);
