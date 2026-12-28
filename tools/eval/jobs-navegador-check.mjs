#!/usr/bin/env node
/* jobs-navegador-check.mjs — O JOB DE NAVEGADOR PULADO É O QUE O DIFF NÃO ALCANÇA?

   scripts/ci/jobs-navegador.mjs diz quais jobs do portao-browser e do smoke-web um PR para o staging pula.
     JN1 · na árvore real, cada tipo de arquivo solta e prende os jobs certos; o desconhecido roda todos
     JN2 · as regras escritas à mão (NAO_MEDEM) apontam jobs e arquivos que existem
     JN3 · árvore de mentira: citação vence regra, quem abre o jogo vale o jogo inteiro, quem percorre o registro vale todos os mapas
     JN4 · o índice de assets vale pelas linhas trocadas; qualquer outra mudança nele roda todos
     JN5 · workflows: cada job olha só a própria chave, o passo só escolhe no PR para o staging, etiqueta e erro
           rodam todos, e o agregador só aceita o pulo que o decide nomeou
     JN6 · os mutantes do passe rodam quando muda a régua ou o arquivo que ela quebra

   uso: node tools/eval/jobs-navegador-check.mjs [--mutante=<nome> | --mutantes] */
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { criaMapa } from './mapa-de-dependencia.mjs';

const MODULO = 'scripts/ci/jobs-navegador.mjs', PORTAO = '.github/workflows/portao-browser.yml', SMOKE = '.github/workflows/smoke-web.yml';
const MUTANTES = {
  'mapa-ignorado': ['JN1', MODULO, 'new RegExp(`\\\\b${id}\\\\b`).test(texto)', 'false'],
  'sem-mapa-padrao': ['JN1', MODULO, 'for (const id of semEscolha) mapas.add(id);', ';'],
  'desconhecido-pula': ['JN1', MODULO, '(conhecido && !quem.some', '(!quem.some'],
  'servidor-pula': ['JN1', MODULO, ' || doServidor.has(arquivo)) return', ') return'],
  'ferramenta-solta-pula': ['JN1', MODULO, 'semUso.length < todos.length ?', 'true ?'],
  'um-arquivo-decide': ['JN1', MODULO, 'porArquivo.every((r)', 'porArquivo.some((r)'],
  'preview-pula-sempre': ['JN1', MODULO, '!relevantes.some((a) => SO_NO_PREVIEW.test(a))', 'true'],
  'pagina-vale-o-jogo': ['JN1', MODULO, 'if (!paginas.length ||', 'if (true ||'],
  'regra-morta': ['JN2', MODULO, "jobs: ['portao-praca', 'portao-render', 'sertao']", "jobs: ['portao-praca', 'portao-rende', 'sertao']"],
  'citacao-perde': ['JN3', MODULO, '&& !/ cita |é dele/.test(cita(j, arquivo))', ''],
  'jogo-passa-por-pagina': ['JN3', MODULO, "/goto\\(\\s*[`'\"][^`'\"]*?\\/(?:\\?|[`'\"])/.test(texto) ||", ''],
  'import-na-pagina-ignorado': ['JN3', MODULO, '[...importados(texto), ', '['],
  'lista-ignorada': ['JN3', MODULO, ', ...delas.flat()]', ']'],
  'registro-inteiro-ignorado': ['JN3', MODULO, 'PERCORRE.test(texto) || ', ''],
  'indice-cego': ['JN4', MODULO, 'trocadas.every(Boolean)', 'true'],
  'chave-de-outro-job': ['JN5', PORTAO, "fora, '[portao-fauna]')", "fora, '[portao-armas]')"],
  'escolhe-na-main': ['JN5', PORTAO, " && github.base_ref == 'staging'", ''],
  'etiqueta-ignorada': ['JN5', SMOKE, '! grep -qx ci-completo', 'true || ! grep -qx ci-completo'],
  'sem-permissao': ['JN5', PORTAO, '  pull-requests: read\n', ''],
  'agregador-aceita-pulo': ['JN5', PORTAO, ' and "["+k+"]" in (n["decide"]["outputs"].get("fora") or "")', ''],
  'mutante-do-passe-some': ['JN6', MODULO, '|| selecao.cita(job, a)', ''],
};

const nome = process.argv.find((a) => a.startsWith('--mutante='))?.split('=')[1];
if (process.argv.includes('--mutantes')) {
  const cegos = Object.keys(MUTANTES).filter((m) => spawnSync(process.execPath, [fileURLToPath(import.meta.url), `--mutante=${m}`], { stdio: 'inherit' }).status !== 0);
  process.exit(cegos.length ? 1 : 0);
}
if (nome && !MUTANTES[nome]) throw new Error(`mutante desconhecido: ${nome}`);
const [quer, alvoDoMutante, de, para] = MUTANTES[nome] ?? [];
const fonte = (arquivo) => {
  const texto = readFileSync(arquivo, 'utf8');
  if (arquivo !== alvoDoMutante) return texto;
  if (!texto.includes(de)) throw new Error(`MUTANTE NÃO APLICOU: ${de}`);
  return texto.replace(de, () => para);
};
const falhas = [];
const cobra = (id, ok, texto) => { if (!ok) falhas.push(id); if (!ok || !nome) console.log(`${ok ? '✓' : '✗'} ${id} · ${texto}`); };

const tmp = mkdtempSync(path.join(tmpdir(), 'jobs-navegador-'));
try {
  mkdirSync(path.join(tmp, 'scripts/ci'), { recursive: true });
  symlinkSync(path.resolve('tools'), path.join(tmp, 'tools'));
  symlinkSync(path.resolve('scripts/ci/gatilho.mjs'), path.join(tmp, 'scripts/ci/gatilho.mjs'));
  writeFileSync(path.join(tmp, MODULO), fonte(MODULO));
  const S = await import(pathToFileURL(path.join(tmp, MODULO)));
  const selecao = { portao: S.selecaoDaArvore('portao'), smoke: S.selecaoDaArvore('smoke') };
  const todos = { portao: [...selecao.portao.jobs.keys()], smoke: [...selecao.smoke.jobs.keys()] };
  const fora = (alvo, arquivos, mais) => S.selecionarJobs({ alvo, arquivos, selecao: selecao[alvo], ...mais }).fora;

  /* arquivos do diff, jobs que pulam, jobs que têm de rodar ('todos' = nenhum pula) */
  for (const [alvo, arquivos, pulam, rodam] of [
    ['portao', ['public/js/map_brasilia_hd.js'], ['portao-armas', 'portao-passe', 'sertao'], ['portao-praca']],
    ['portao', ['public/js/map_escadao_hd.js'], ['portao-armas', 'portao-praca'], ['portao-render', 'portao-fauna']],
    ['portao', ['public/js/map_velho_oeste.js'], ['portao-armas', 'portao-render'], ['sertao']],
    ['portao', ['public/js/map_piscina.js'], ['portao-praca', 'sertao'], ['portao-armas', 'portao-controles', 'portao-passe']],
    ['portao', ['public/models/brasilia-hd/muro-granito.glb'], ['portao-armas', 'sertao'], ['portao-praca']],
    ['portao', ['public/js/authoredvm.js'], ['portao-passe', 'portao-fauna', 'sertao'], ['portao-armas', 'portao-controles', 'portao-praca', 'portao-render']],
    ['portao', ['public/js/game.js'], ['portao-fauna'], ['sertao', 'portao-armas', 'portao-controles', 'portao-praca', 'portao-render', 'portao-passe']],
    ['portao', ['public/js/mapprops.js'], [], ['portao-fauna', 'sertao', 'portao-praca']],
    ['portao', ['public/js/tp/passe.js'], ['portao-render'], ['portao-passe']],
    ['portao', ['tools/eval/passe-browser.mjs'], ['portao-armas', 'sertao'], ['portao-passe']],
    ['portao', ['public/js/map_brasilia_hd.js', 'public/js/map_escadao_hd.js'], ['portao-armas'], ['portao-praca', 'portao-render']],
    ['portao', ['docs/x.md', 'public/js/map_brasilia_hd.js'], ['portao-armas'], ['portao-praca']],
    ...['public/js/modulo-novo.js', 'public/vendor/three.module.js', 'public/style.css', 'src/pages/index.astro', 'tools/eval/serve.mjs', 'tools/ops/novo.mjs', 'scripts/ci/gatilho.mjs', PORTAO, 'package.json', 'package-lock.json']
      .map((a) => ['portao', ['public/js/map_brasilia_hd.js', a], [], 'todos']),
    ['smoke', ['public/js/game.js'], ['smoke-cf'], ['chat-desktop']],
    ['smoke', ['public/js/map_brasilia_hd.js'], ['smoke-cf', 'chat-desktop'], []],
    ['smoke', ['src/pages/index.astro'], [], 'todos'],
  ]) {
    const f = fora(alvo, arquivos), presos = rodam === 'todos' ? todos[alvo] : rodam;
    cobra('JN1', pulam.every((j) => f.includes(j)) && !presos.some((j) => f.includes(j)), `${arquivos.join(' + ')}: pulam ${f.join(' ') || 'nenhum'}`);
  }

  const rastreados = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0');
  for (const r of S.NAO_MEDEM) cobra('JN2', r.jobs.every((j) => [...todos.portao, ...todos.smoke].includes(j)) && rastreados.some((a) => r.arquivos.test(a)), `regra "${r.nome}" aponta jobs e arquivos que existem`);

  {
    const arvore = {
      'public/js/main.js': "import './game.js'; import './maps.js'; import './vmhands.js';", 'public/js/game.js': "fetch('/kits/lista.json')", 'public/kits/lista.json': '{"a":"/kits/porta-1f.glb"}', 'public/kits/porta-1f.glb': '', 'public/kits/janela-1f.glb': '', 'public/js/vmhands.js': 'mao',
      'public/js/maps.js': "const M = { vila: () => import('./map_vila.js'), praia: () => import('./map_praia.js') };\nexport const MAPS = {\n  vila: { name: 'V' },\n  praia: { name: 'P' },\n};\nconst DEFAULT_MAP = 'vila';\nconst MAPAS_PARADOS = new Set([\n  'praia',\n]);",
      'public/js/map_vila.js': 'a', 'public/js/map_praia.js': "carrega('/kits/porta-1f.glb'); carrega('/kits/janela-1f.glb')", 'public/mapview.html': "import { x } from './js/maps.js'", 'tools/eval/serve.mjs': 'serve',
      'tools/eval/pagina.mjs': 'await page.goto(`${BASE}/mapview.html?map=vila`)', 'tools/eval/mista.mjs': 'await page.goto(`${BASE}/mapview.html?map=vila`); await page.goto(`${BASE}/?map=vila`)',
      'tools/eval/importa.mjs': "await page.goto(`${BASE}/mapview.html?map=vila`); await page.evaluate(async () => (await import('/js/main.js')))",
      'tools/eval/registro.mjs': "import { MAP_IDS } from '../../public/js/maps.js'; page.goto(`${BASE}/?map=${MAP_IDS[0]}`)", 'tools/eval/cita.mjs': "page.goto(`${BASE}/?map=vila`); troca('/js/vmhands.js')",
    };
    const jobs = { 'job-pagina': 'pagina', 'job-misto': 'mista', 'job-importa': 'importa', 'job-registro': 'registro', 'portao-passe': 'cita' };
    const workflow = `jobs:\n${Object.entries(jobs).map(([j, t]) => `  ${j}:\n    steps:\n      - run: node tools/eval/${t}.mjs\n`).join('')}`;
    const falsa = S.criaSelecao({ alvo: 'portao', workflow, rastreados: Object.keys(arvore), mapa: criaMapa({ le: (a) => arvore[a] ?? null, scripts: {}, rastreados: Object.keys(arvore) }) });
    const dispensa = (a) => falsa.pulam(a).jobs.join(' ');
    cobra('JN3', dispensa('public/js/vmhands.js') === 'job-pagina', `regra dispensaria o passe, mas a régua dele cita o arquivo: pulam ${dispensa('public/js/vmhands.js') || 'nenhum'}`);
    cobra('JN3', dispensa('public/js/game.js') === 'job-pagina', `quem também abre o jogo vale o jogo inteiro: pulam ${dispensa('public/js/game.js') || 'nenhum'}`);
    cobra('JN3', !falsa.pulam('public/js/game.js').jobs.includes('job-importa'), 'módulo importado por dentro da página leva junto o que ele importa');
    cobra('JN3', dispensa('public/kits/porta-1f.glb') === 'job-pagina' && dispensa('public/kits/janela-1f.glb').includes('job-misto'), 'o asset que uma lista do jogo cita vale para quem lê a lista, não só para o mapa que o cita');
    cobra('JN3', !falsa.pulam('public/js/map_praia.js').jobs.includes('job-registro'), 'quem percorre o registro roda com qualquer mapa');
  }

  {
    const indice = (corpo, fim = '});') => `export const ASSET_REV = Object.freeze({\n${corpo}\n${fim}\n`;
    const a = '  "models/brasilia-hd/muro-granito.glb": "0123456789",', b = '  "models/brasilia-hd/muro-granito.glb": "abcdef0123",';
    const linhas = S.assetsDoIndice(indice(a), indice(b)), outra = S.assetsDoIndice(indice(a), indice(b, '}); // outra coisa'));
    cobra('JN4', linhas?.join() === 'public/models/brasilia-hd/muro-granito.glb' && outra === null, 'linha trocada vira asset; outra mudança não é lida');
    const so = ['public/js/data/assetver.js'];
    cobra('JN4', fora('portao', so, { indice: () => linhas }).includes('portao-armas') && !fora('portao', so, { indice: () => null }).length, 'o índice solta o que o asset solta; sem leitura, todos rodam');
  }

  for (const [alvo, arquivo] of [['portao', PORTAO], ['smoke', SMOKE]]) {
    const y = fonte(arquivo), bloco = new Map([...y.split(/^jobs:\n/m)[1].matchAll(/^ {2}([\w-]+):\n([\s\S]*?)(?=^ {2}[\w-]+:\n|(?![\s\S]))/gm)].map((m) => [m[1], m[2]]));
    const errados = [...bloco].filter(([job, corpo]) => {
      const chaves = [...(/^ {4}if:.*$/m.exec(corpo)?.[0] ?? '').matchAll(/!contains\(needs\.decide\.outputs\.fora, '\[([\w-]+)\]'\)/g)].map((m) => m[1]);
      return S.SEMPRE[alvo].includes(job) ? chaves.length : chaves.join() !== job;
    }).map(([job]) => job);
    cobra('JN5', !errados.length, `${alvo}: cada job olha a própria chave ${errados.join(' ')}`);
    const decide = bloco.get('decide'), passo = decide.split(/^ {6}- /m).find((p) => /^ {8}id: jobs$/m.test(p)) ?? '';
    cobra('JN5', /^ {2}pull-requests: read$/m.test(y) && /^ {6}fora: \$\{\{ steps\.jobs\.outputs\.fora \}\}$/m.test(decide)
      && /^ {8}if: github\.event_name == 'pull_request' && github\.base_ref == 'staging' && steps\.filtro\.outputs\.rodar == 'true'$/m.test(passo), `${alvo}: só escolhe no PR para o staging, e lê a etiqueta`);
    const script = passo.split(/^ {8}run: \|\n/m)[1]?.replace(/^ {10}/gm, '') ?? 'exit 9';
    for (const [caso, gh, node, seleciona] of [['PR comum', 'echo bug', 'echo "fora=[x]"', true], ['etiqueta ci-completo', 'echo bug; echo ci-completo', 'echo "fora=[x]"', false],
      ['etiquetas ilegíveis', 'exit 1', 'echo "fora=[x]"', false], ['seleção quebrou no meio', 'echo bug', 'echo "fora=[x]"; exit 1', false]]) {
      const caixa = mkdtempSync(path.join(tmp, 'passo-')), saida = path.join(caixa, 'saida');
      for (const [comando, corpo] of [['gh', gh], ['node', node]]) { writeFileSync(path.join(caixa, comando), `#!/bin/sh\n${corpo}\n`); chmodSync(path.join(caixa, comando), 0o755); }
      writeFileSync(path.join(caixa, 'arquivos.txt'), 'a');
      const r = spawnSync('bash', ['-e', '-c', script], { encoding: 'utf8', env: { PATH: `${caixa}:/usr/bin:/bin`, RUNNER_TEMP: caixa, GITHUB_OUTPUT: saida, GITHUB_REPOSITORY: 'a/b', PR: '1' } });
      cobra('JN5', r.status === 0 && (existsSync(saida) && readFileSync(saida, 'utf8').includes('fora=[x]')) === seleciona, `${alvo}, ${caso}: ${seleciona ? 'escolhe' : 'rodam todos'}`);
    }
    if (alvo !== 'portao') continue;
    const agrega = /python3 -c '([\s\S]*?)' "\$STRING"/.exec(bloco.get('portao'))[1];
    const verde = (estado, chave) => spawnSync('python3', ['-c', agrega, JSON.stringify({ decide: { result: 'success', outputs: chave === undefined ? {} : { fora: chave } }, 'portao-fauna': { result: estado, outputs: {} } })]).status === 0;
    cobra('JN5', verde('success', '') && verde('skipped', '[portao-fauna]') && !verde('skipped', '') && !verde('skipped') && !verde('skipped', '[portao-armas]') && !verde('failure', '[portao-fauna]') && !verde('cancelled', '[portao-fauna]'), 'o agregador só aceita o pulo que o decide nomeou');
    const partes = JSON.parse(/lotes_passe \|\| '(\[.*?\])'/.exec(bloco.get('portao-passe'))?.[1] ?? '[]');
    cobra('JN6', partes[0] === 'medicao' && partes.length > 1 && /^ {6}lotes_passe: \$\{\{ steps\.jobs\.outputs\.lotes_passe \}\}$/m.test(decide), 'sem a escolha, medição e mutantes do passe rodam');
  }
  for (const [arquivo, roda] of [['public/js/tp/passe.js', true], ['public/js/passe-anuncio.js', true], ['public/js/main.js', true], ['tools/eval/passe-browser.mjs', true], [PORTAO, true], ['public/js/game.js', false], ['public/js/map_piscina.js', false]])
    cobra('JN6', S.mutantesDe('portao-passe', { arquivos: [arquivo], selecao: selecao.portao }) === roda, `${arquivo}: mutantes do passe ${roda ? 'rodam' : 'esperam a main'}`);
} finally { rmSync(tmp, { recursive: true, force: true }); }

if (nome) {
  const mordeu = falhas.includes(quer);
  console.log(mordeu ? `✓ ${nome}: ${quer} reprovou` : `✗ ${nome} SOBREVIVEU (${quer})`);
  process.exit(mordeu ? 0 : 1);
}
process.exit(falhas.length ? 1 : 0);
