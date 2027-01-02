#!/usr/bin/env node
/* jobs-navegador-check.mjs — O JOB DE NAVEGADOR PULADO É O QUE O DIFF NÃO ALCANÇA?

   scripts/ci/jobs-navegador.mjs diz quais jobs do portao-browser e do smoke-web um PR para o staging pula.
     JN1 · na árvore real, cada tipo de arquivo solta e prende os jobs certos; o desconhecido roda todos
     JN2 · as regras escritas à mão (NAO_MEDEM) apontam jobs e arquivos que existem
     JN3 · árvore de mentira: citação vence regra, quem abre o jogo vale o jogo inteiro, quem percorre o registro vale todos os mapas
     JN4 · o índice de assets vale pelas linhas trocadas; qualquer outra mudança nele roda todos
     JN5 · workflows: cada job olha só a própria chave, o passo só escolhe no PR para o staging, erro roda todos,
           e o agregador só aceita o pulo que o decide nomeou
     JN6 · os mutantes do passe rodam quando muda a régua, o comando dela ou o arquivo que ela quebra
     JN7 · a regra escrita à mão só vale com o arquivo dos dois lados e os mesmos imports e exports
     JN8 · PR para a main, etiqueta ci-completo e etiqueta ilegível rodam tudo, com o filtro de caminho dizendo não;
           mudar o comando de um mutante do render no package.json traz os lotes dele

   uso: node tools/eval/jobs-navegador-check.mjs [--mutante=<nome> | --mutantes] */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { criaMapa } from './mapa-de-dependencia.mjs';

const MODULO = 'scripts/ci/jobs-navegador.mjs', PORTAO = '.github/workflows/portao-browser.yml', SMOKE = '.github/workflows/smoke-web.yml', MUTANTES_DIFF = 'tools/eval/mutantes-do-diff.mjs';
const MUTANTES = {
  'mapa-ignorado': ['JN1', MODULO, 'new RegExp(`\\\\b${id}\\\\b`).test(texto)', 'false'],
  'sem-mapa-padrao': ['JN1', MODULO, 'for (const id of semEscolha) mapas.add(id);', ';'],
  'desconhecido-pula': ['JN1', MODULO, '(conhecido && !quem.some', '(!quem.some'],
  'servidor-pula': ['JN1', MODULO, ' || doServidor.has(arquivo)) return', ') return'],
  'ferramenta-solta-pula': ['JN1', MODULO, 'semUso.length < todos.length ?', 'true ?'],
  'um-arquivo-decide': ['JN1', MODULO, 'porArquivo.every((r)', 'porArquivo.some((r)'],
  'lote-esquecido': ['JN1', MODULO, ".replace(/node tools\\/eval\\/lote-navegador\\.mjs/g, () => ", ".replace(/(?!)/g, () => "],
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
  'etiqueta-ignorada': ['JN8', SMOKE, '! grep -qx ci-completo', 'true || ! grep -qx ci-completo'],
  'main-escolhe': ['JN8', PORTAO, ' && [ "$DESTINO" != "main" ]', ''],
  'filtro-vence-a-etiqueta': ['JN8', PORTAO, 'if [ "$COMPLETO" != "false" ]; then', 'if false; then'],
  'render-limitado-na-main': ['JN8', PORTAO, '[ "$COMPLETO" = "false" ] && [ -s "$lista" ]', '[ -s "$lista" ]'],
  'comando-do-render-ignorado': ['JN8', PORTAO, 'node scripts/ci/jobs-navegador.mjs portao --comando-igual=portao-render < "$lista"', 'true'],
  'comando-do-passe-ignorado': ['JN6', MODULO, "(arquivos.includes('package.json') && comandoMuda()) || ", ''],
  'parado-entra-na-fila': ['JN3', MODULO, '.filter((m) => !m.parado)', ''],
  'pre-do-comando-ignorado': ['JN6', MUTANTES_DIFF, '`pre${atual}`, `post${atual}`, ', ''],
  'export-tirado': ['JN7', MODULO, 'return s !== null && s === superficie(antes);', 'return true;'],
  'arquivo-apagado': ['JN7', MODULO, 'if (antes === null || depois === null) return false;', 'if (antes === null || depois === null) return true;'],
  'segundo-nome-ignorado': ['JN7', MODULO, "if (fundo === 0 && c === ',') espera = true;", "if (fundo === 0 && c === ',') espera = false;"],
  'regra-sem-prova': ['JN7', MODULO, 'escrita && regraVale(arquivo) ? escrita', 'escrita ? escrita'],
  'sem-permissao': ['JN5', PORTAO, '  pull-requests: read\n', ''],
  'agregador-aceita-pulo': ['JN5', PORTAO, ' and "["+k+"]" in (n["decide"]["outputs"].get("fora") or "")', ''],
  'mutante-do-passe-some': ['JN6', MODULO, '|| selecao.cita(job, a)', ''],
};

const nome = process.argv.find((a) => a.startsWith('--mutante='))?.split('=')[1];
if (process.argv.includes('--mutantes')) {
  const fila = Object.keys(MUTANTES);
  let cegos = 0;
  const prova = async () => {
    for (let m = fila.shift(); m; m = fila.shift()) cegos += await new Promise((resolve) => spawn(process.execPath, [fileURLToPath(import.meta.url), `--mutante=${m}`], { stdio: 'inherit' }).on('close', (status) => resolve(status !== 0)));
  };
  await Promise.all([prova(), prova(), prova(), prova()]);
  process.exit(cegos ? 1 : 0);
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
  mkdirSync(path.join(tmp, 'tools/eval'), { recursive: true });
  for (const arquivo of ['mapa-de-dependencia.mjs', 'mutantes-do-diff.mjs']) writeFileSync(path.join(tmp, 'tools/eval', arquivo), fonte(`tools/eval/${arquivo}`));
  symlinkSync(path.resolve('scripts/ci/gatilho.mjs'), path.join(tmp, 'scripts/ci/gatilho.mjs'));
  writeFileSync(path.join(tmp, MODULO), fonte(MODULO));
  const S = await import(pathToFileURL(path.join(tmp, MODULO)));
  const selecao = { portao: S.selecaoDaArvore('portao'), smoke: S.selecaoDaArvore('smoke') };
  const todos = { portao: [...selecao.portao.jobs.keys()], smoke: [...selecao.smoke.jobs.keys()] };
  const fora = (alvo, arquivos, mais) => S.selecionarJobs({ alvo, arquivos, selecao: selecao[alvo], regraVale: () => true, ...mais }).fora;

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
    ['portao', ['tools/eval/postura-check.mjs'], ['portao-armas', 'portao-praca', 'sertao'], ['portao-sem-dono']],
    ['portao', ['public/js/map_mansao.js'], ['portao-armas', 'sertao'], ['portao-sem-dono']],
    ['portao', ['tools/eval/passe-browser.mjs'], ['portao-armas', 'sertao'], ['portao-passe']],
    ['portao', ['public/js/map_brasilia_hd.js', 'public/js/map_escadao_hd.js'], ['portao-armas'], ['portao-praca', 'portao-render']],
    ['portao', ['docs/x.md', 'public/js/map_brasilia_hd.js'], ['portao-armas'], ['portao-praca']],
    ...['public/js/modulo-novo.js', 'public/vendor/three.module.js', 'public/style.css', 'src/pages/index.astro', 'tools/eval/serve.mjs', 'tools/ops/novo.mjs', 'scripts/ci/gatilho.mjs', PORTAO, 'package.json', 'package-lock.json']
      .map((a) => ['portao', ['public/js/map_brasilia_hd.js', a], [], 'todos']),
    ['smoke', ['public/js/game.js'], [], ['chat-desktop']],
    ['smoke', ['public/js/map_brasilia_hd.js'], ['chat-desktop'], []],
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
      'public/js/maps.js': "const M = { vila: () => import('./map_vila.js'), praia: () => import('./map_praia.js') };\nexport const MAPS = {\n  vila: { name: 'V' },\n  praia: { name: 'P' },\n};\nconst DEFAULT_MAP = 'vila';", 'public/jogo/catalogo.json': '{"mapas":[{"id":"vila"},{"id":"praia","parado":true}]}',
      'public/js/map_vila.js': 'a', 'public/js/map_praia.js': "carrega('/kits/porta-1f.glb'); carrega('/kits/janela-1f.glb')", 'public/mapview.html': "import { x } from './js/maps.js'", 'tools/eval/serve.mjs': 'serve',
      'tools/eval/pagina.mjs': 'await page.goto(`${BASE}/mapview.html?map=vila`)', 'tools/eval/mista.mjs': 'await page.goto(`${BASE}/mapview.html?map=vila`); await page.goto(`${BASE}/?map=vila`)',
      'tools/eval/importa.mjs': "await page.goto(`${BASE}/mapview.html?map=vila`); await page.evaluate(async () => (await import('/js/main.js')))",
      'tools/eval/registro.mjs': "import { MAP_IDS } from '../../public/js/maps.js'; page.goto(`${BASE}/?map=${MAP_IDS[0]}`)", 'tools/eval/cita.mjs': "page.goto(`${BASE}/?map=vila`); troca('/js/vmhands.js')",
      'tools/eval/padrao.mjs': 'page.goto(`${BASE}/`)',
    };
    const jobs = { 'job-pagina': 'pagina', 'job-misto': 'mista', 'job-importa': 'importa', 'job-registro': 'registro', 'job-padrao': 'padrao', 'portao-passe': 'cita' };
    const workflow = `jobs:\n${Object.entries(jobs).map(([j, t]) => `  ${j}:\n    steps:\n      - run: node tools/eval/${t}.mjs\n`).join('')}`;
    const falsa = S.criaSelecao({ alvo: 'portao', workflow, rastreados: Object.keys(arvore), mapa: criaMapa({ le: (a) => arvore[a] ?? null, scripts: {}, rastreados: Object.keys(arvore) }) });
    const dispensa = (a) => falsa.pulam(a, () => true).jobs.join(' ');
    cobra('JN3', dispensa('public/js/vmhands.js') === 'job-pagina', `regra dispensaria o passe, mas a régua dele cita o arquivo: pulam ${dispensa('public/js/vmhands.js') || 'nenhum'}`);
    cobra('JN3', dispensa('public/js/game.js') === 'job-pagina', `quem também abre o jogo vale o jogo inteiro: pulam ${dispensa('public/js/game.js') || 'nenhum'}`);
    cobra('JN3', !falsa.pulam('public/js/game.js').jobs.includes('job-importa'), 'módulo importado por dentro da página leva junto o que ele importa');
    cobra('JN3', dispensa('public/kits/porta-1f.glb') === 'job-pagina' && dispensa('public/kits/janela-1f.glb').includes('job-misto'), 'o asset que uma lista do jogo cita vale para quem lê a lista, não só para o mapa que o cita');
    cobra('JN3', !falsa.pulam('public/js/map_praia.js').jobs.includes('job-registro'), 'quem percorre o registro roda com qualquer mapa');
    cobra('JN3', falsa.pulam('public/js/map_praia.js').jobs.includes('job-padrao') && !falsa.pulam('public/js/map_vila.js').jobs.includes('job-padrao'), 'quem abre o jogo sem escolher mapa roda com o padrão, nunca com um mapa parado');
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
      && /^ {8}if: github\.event_name == 'pull_request' && github\.base_ref == 'staging' && steps\.completo\.outputs\.completo == 'false' && steps\.filtro\.outputs\.rodar == 'true'$/m.test(passo), `${alvo}: só escolhe no PR para o staging, sem a etiqueta`);
    const script = passo.split(/^ {8}run: \|\n/m)[1]?.replace(/^ {10}/gm, '') ?? 'exit 9';
    /* Roda o `run:` de um passo do decide com os comandos de fora trocados; devolve o que ele escreveu na saída. */
    const passoDo = (id) => decide.split(/^ {6}- /m).find((p) => new RegExp(`^ {8}id: ${id}$`, 'm').test(p))?.split(/^ {8}run: \|\n/m)[1]?.replace(/^ {10}/gm, '') ?? 'exit 9';
    const roda = (corpoDoPasso, comandos, env = {}) => {
      const caixa = mkdtempSync(path.join(tmp, 'passo-')), saida = path.join(caixa, 'saida');
      for (const [comando, corpo] of Object.entries(comandos)) { writeFileSync(path.join(caixa, comando), `#!/bin/sh\n${corpo}\n`); chmodSync(path.join(caixa, comando), 0o755); }
      writeFileSync(path.join(caixa, 'arquivos.txt'), 'docs/a.md');
      const r = spawnSync('bash', ['-e', '-c', corpoDoPasso], { encoding: 'utf8', env: { PATH: `${caixa}:/usr/bin:/bin`, RUNNER_TEMP: caixa, GITHUB_OUTPUT: saida, GITHUB_REPOSITORY: 'a/b', PR: '1', ...env } });
      return r.status === 0 ? (existsSync(saida) ? readFileSync(saida, 'utf8') : '') : `saiu ${r.status}`;
    };
    for (const [caso, node, seleciona] of [['PR comum', 'echo "fora=[x]"', true], ['seleção quebrou no meio', 'echo "fora=[x]"; exit 1', false]])
      cobra('JN5', roda(script, { node }) === (seleciona ? 'fora=[x]\n' : ''), `${alvo}, ${caso}: ${seleciona ? 'escolhe' : 'rodam todos'}`);
    for (const [caso, gh, EVENTO, DESTINO, completo] of [['PR comum', 'echo bug', 'pull_request', 'staging', false], ['PR sem etiqueta', 'true', 'pull_request', 'staging', false], ['etiqueta ci-completo', 'echo bug; echo ci-completo', 'pull_request', 'staging', true],
      ['etiquetas ilegíveis', 'exit 1', 'pull_request', 'staging', true], ['PR para a main', 'echo bug', 'pull_request', 'main', true], ['push', 'echo bug', 'push', '', true]]) {
      const lido = roda(passoDo('completo'), { gh }, { EVENTO, DESTINO }).trim(), COMPLETO = lido.split('=')[1];
      const filtro = EVENTO === 'pull_request' ? roda(passoDo('filtro'), { git: 'echo docs/a.md', node: 'echo rodar=false' }, { EVENTO, COMPLETO, BASE: 'a', HEAD: 'b' }).trim() : 'rodar=true';
      cobra('JN8', lido === `completo=${completo}` && filtro === `rodar=${completo}`, `${alvo}, ${caso} só com docs/a.md: ${filtro}`);
      if (alvo !== 'portao') continue;
      const RENDER = /^ {10}RENDER: '(.*)'$/m.exec(decide)[1], lotes = (node) => JSON.parse(roda(passoDo('render'), { node }, { COMPLETO, RENDER }).split('=')[1] ?? '[]').length;
      cobra('JN8', completo ? lotes('exit 0') > 1 : lotes('exit 0') === 1 && lotes('exit 1') > 1, `${caso}: ${completo ? 'todos os lotes do render' : 'só a medição do render, e os lotes todos quando o comando deles muda'}`);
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
  {
    const de = JSON.parse(readFileSync('package.json', 'utf8')).scripts, passo = 'eval:passe:browser:mutantes', outro = 'eval:brasilia_hd_placa';
    const { passosComMutantes } = await import(pathToFileURL(path.join(tmp, MUTANTES_DIFF)));
    const acorda = (gancho) => passosComMutantes({ arquivos: ['package.json'], scripts: { ...de, [gancho]: 'exit 19' }, scriptsAntes: de }).includes('eval:vm-maos-mobile-desktop');
    cobra('JN6', acorda('preeval:vm-maos-mobile-desktop') && acorda('posteval:vm-maos-mobile-desktop') && !acorda(`pre${outro}`), 'no portao-armas, mudar o pre ou o post do passo acorda os mutantes dele');
    const muda = (depois) => S.mutantesDe('portao-passe', { arquivos: ['package.json'], selecao: selecao.portao, comandoMuda: () => S.passoMudou('portao-passe', selecao.portao, de, { ...de, ...depois }) });
    cobra('JN6', muda({ [passo]: 'exit 19' }) && muda({ [`pre${passo}`]: 'exit 19' }) && muda({ [`post${passo}`]: 'exit 19' }) && !muda({ [outro]: 'exit 19' }), 'mudar o comando dos mutantes do passe, o pre ou o post acorda esses mutantes; o comando de outro job, não');
  }
  {
    const le = (a) => readFileSync(a, 'utf8'), recoil = le('public/js/recoil.js'), M = S.mesmaSuperficie;
    const semExport = recoil.replace(/^export (?=(?:const|function|class)\b)/m, '');
    cobra('JN7', M(recoil, `${recoil}\nconst dentro = 1;\n`) && semExport !== recoil && !M(recoil, semExport), 'recoil.js: mudança por dentro mantém a superfície; tirar um export, não');
    cobra('JN7', !M(recoil, null) && !M(null, recoil), 'recoil.js apagado ou com nome novo não tem superfície para comparar');
    cobra('JN7', !M('export const a = { x: [1, 2] },\n  b = 2;', 'export const a = { x: [1, 2] },\n  c = 2;') && M('export const a = [1,\n  2], b = 2;', 'export const a = [3,\n  4], b = 5;'), 'o segundo nome do mesmo export conta; o valor, não');
    cobra('JN7', !M("import { a } from './x.js';", "import { b } from './x.js';") && !M('f(); export const a = 1;', 'f(); export const a = 1;'), 'trocar um import muda a superfície; export que não sei ler também');
    const valendo = fora('portao', ['public/js/recoil.js']), semProva = fora('portao', ['public/js/recoil.js'], { regraVale: () => false });
    cobra('JN7', valendo.includes('portao-passe') && !semProva.includes('portao-passe'), `recoil.js com export tirado ou apagado: roda o portao-passe, que o importa pelo jogo (pulam ${semProva.join(' ') || 'nenhum'})`);
    const jogo = new Set(selecao.portao.jobs.get('portao-passe').modulos);
    cobra('JN7', S.NAO_MEDEM.every((r) => [...jogo].filter((a) => r.arquivos.test(a)).every((a) => !fora('portao', [a], { regraVale: () => false }).includes('portao-passe'))), 'sem a prova, nenhuma das quatro regras dispensa quem importa o arquivo');
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }

if (nome) {
  const mordeu = falhas.includes(quer);
  console.log(mordeu ? `✓ ${nome}: ${quer} reprovou` : `✗ ${nome} SOBREVIVEU (${quer})`);
  process.exit(mordeu ? 0 : 1);
}
process.exit(falhas.length ? 1 : 0);
