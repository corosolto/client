#!/usr/bin/env node
/* mutantes-do-diff-check.mjs — O PR PULA SÓ O MUTANTE QUE NÃO PODIA MUDAR DE VEREDITO?

   Régua do mutantes-do-diff.mjs, que tira do PR os mutantes que o diff não alcança. O risco é ela
   pular demais e a régua que o PR cegou entrar calada.
     MD1 ESCOLHA  no package.json real: mexer no arquivo de uma régua, num módulo dela, no fonte que
                  ela cita, na pasta que ela varre ou no comando dela põe os mutantes dela na lista;
                  documento que ninguém cita não põe; mexer no runner põe todos
     MD2 RUNNER   fora da lista roda só a régua, e ela ainda reprova; na lista, sem lista ou com lista
                  ilegível roda tudo; passo que é só mutante nunca é pulado; a lista é do
                  runner, e nenhum passo a herda
                  --roda decide igual para o passo que o job de navegador chama sozinho
     MD3 CI       a lista só nasce em PR para o staging, some se o cálculo falhar e chega aos jobs,
                  no pr-fast e nos jobs portao-armas e portao-sem-dono

   MUTANTES: sem-import, sem-citacao, sem-pasta, carimbo-conta, comando-ignorado (MD1), ilegivel-pula,
   ignora-a-lista, lista-vaza, roda-sem-lista (MD2), lista-na-main, falha-calada, armas-na-main,
   armas-sem-lista, sem-dono-na-main, sem-dono-sem-lista (MD3).
   uso: node tools/eval/mutantes-do-diff-check.mjs [--mutante=<nome>|--mutantes] */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
process.chdir(path.resolve(AQUI, '../..'));
const nome = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10) || '';
const MUTANTES = {
  'sem-import': ['MD1', 'mutantes-do-diff.mjs', 'fila.push(path.posix.join(path.posix.dirname(arquivo), m[1].split(\'?\')[0]));', ';'],
  'sem-citacao': ['MD1', 'mutantes-do-diff.mjs', 'texto.includes(path.posix.basename(arquivo))', 'false'],
  'sem-pasta': ['MD1', 'mutantes-do-diff.mjs', 'pastas(arquivo).some(', '[].some('],
  'carimbo-conta': ['MD1', 'mutantes-do-diff.mjs', "arquivo !== CARIMBO || !arvore.has('tools/eval/serve.mjs')", 'true'],
  'comando-ignorado': ['MD1', 'mutantes-do-diff.mjs', 'if (scriptMudou(nome, scriptsAntes, scripts)) return true;', ''],
  'ilegivel-pula': ['MD2', 'mutantes-do-diff.mjs', '  return null;\n}\n\n/* Um passo só', '  return new Set();\n}\n\n/* Um passo só'],
  'ignora-a-lista': ['MD2', 'runner.mjs', '!comMutantes.has(p) && ', ''],
  'lista-vaza': ['MD2', 'runner.mjs', 'delete process.env.MUTANTES_DO_DIFF;', ''],
  'roda-sem-lista': ['MD2', 'mutantes-do-diff.mjs', 'lista && !lista.has(passo) ? comandoCurto(scripts, passo) : null', 'null'],
  'lista-na-main': ['MD3', 'ci.yml', "if: github.event_name == 'pull_request' && github.base_ref == 'staging'\n        run: |", "if: github.event_name == 'pull_request'\n        run: |"],
  'falha-calada': ['MD3', 'ci.yml', '|| { rm -f "$lista"; echo \'::warning::', '|| { echo \'::warning::'],
  'perde-pre-e-post': ['MD2', 'mutantes-do-diff.mjs', 'scripts[`pre${passo}`] || scripts[`post${passo}`] ? null : ', ''],
  'armas-na-main': ['MD3', 'portao-browser.yml', "if: github.event_name == 'pull_request' && github.base_ref == 'staging'", "if: github.event_name == 'pull_request'", 'portao-armas'],
  'armas-sem-lista': ['MD3', 'portao-browser.yml', '&& echo "MUTANTES_DO_DIFF=$lista" >> "$GITHUB_ENV" ', '', 'portao-armas'],
  'sem-dono-na-main': ['MD3', 'portao-browser.yml', "if: github.event_name == 'pull_request' && github.base_ref == 'staging'", "if: github.event_name == 'pull_request'", 'portao-sem-dono'],
  'sem-dono-sem-lista': ['MD3', 'portao-browser.yml', '&& echo "MUTANTES_DO_DIFF=$lista" >> "$GITHUB_ENV" ', '', 'portao-sem-dono'],
};

if (process.argv.includes('--mutantes')) {
  const cegos = Object.keys(MUTANTES).filter((m) => spawnSync(process.execPath, [fileURLToPath(import.meta.url), `--mutante=${m}`], { stdio: 'inherit' }).status !== 0);
  process.exit(cegos.length ? 1 : 0);
}
if (nome && !MUTANTES[nome]) throw new Error(`mutante desconhecido: ${nome}`);

const tmp = mkdtempSync(path.join(tmpdir(), 'mutantes-do-diff-'));
const [quer, alvo, de, para, job] = MUTANTES[nome] ?? [];
const fonte = (arquivo, caminho) => {
  const texto = readFileSync(caminho, 'utf8');
  if (arquivo !== alvo) return texto;
  const blocos = job ? texto.split(/\n(?= {2}[\w-]+:\n)/) : [texto], i = job ? blocos.findIndex((bloco) => bloco.startsWith(`  ${job}:`)) : 0;
  if (blocos[i]?.split(de).length !== 2) throw new Error(`MUTANTE NÃO APLICOU: ${de}`);
  return blocos.with(i, blocos[i].replace(de, () => para)).join('\n');
};
const falhas = [];
const cobra = (id, ok, texto) => { if (!ok) falhas.push(id); if (!ok || !nome) console.log(`${ok ? '✓' : '✗'} ${id} · ${texto}`); };

try {
  mkdirSync(path.join(tmp, 'lib'));
  for (const arquivo of ['mutantes-do-diff.mjs', 'runner.mjs']) writeFileSync(path.join(tmp, arquivo), fonte(arquivo, path.join(AQUI, arquivo)));
  for (const arquivo of ['suites.mjs', 'fora-do-diff.mjs', 'sonda-filho.mjs', 'lib/node-minimo.mjs', 'lib/duration-shards.mjs', 'lib/encerrar-arvores.mjs']) symlinkSync(path.join(AQUI, arquivo), path.join(tmp, arquivo));
  const { passosComMutantes, semMutantes, fecho, leitor } = await import(pathToFileURL(path.join(tmp, 'mutantes-do-diff.mjs')));

  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
  const le = leitor();
  const escolhe = (arquivos, scriptsAntes = scripts) => passosComMutantes({ arquivos, scripts, scriptsAntes, le });
  const candidatos = Object.keys(scripts).filter((passo) => !passo.startsWith('//') && semMutantes(scripts[passo]));
  const proprios = candidatos.filter((passo) => {
    const so = { [passo]: scripts[passo] }, arquivos = [...scripts[passo].matchAll(/[\w./-]+\.(?:mjs|js|cjs|py|sh)\b/g)].map((m) => path.posix.normalize(m[0]));
    return !arquivos.length || arquivos.some((arquivo) => !passosComMutantes({ arquivos: [arquivo], scripts: so, scriptsAntes: so, le }).length);
  });
  cobra('MD1', candidatos.length > 100 && !proprios.length, `mexer em qualquer arquivo do comando das ${candidatos.length} réguas roda os mutantes dela${proprios.length ? `; faltou ${proprios.slice(0, 3).join(', ')}` : ''}`);
  for (const [arquivo, passo, porque] of [
    ['public/js/glbchars.js', 'eval:tpcotovelo', 'é o fonte que a régua quebra'],
    ['public/js/game.js', 'eval:tp-identity', 'é o fonte que a régua quebra'],
    ['tools/eval/lib/cotovelo.mjs', 'eval:tpcotovelo', 'a régua importa'],
    [`launch-media/${'z'.repeat(12)}.txt`, null, 'ninguém cita'],
    ['public/models/skins/manifest.json', 'eval:tpcotovelo', 'a régua lê'],
  ]) {
    const lista = escolhe([arquivo]);
    cobra('MD1', passo ? lista.includes(passo) : !lista.length, `${arquivo} (${porque}): ${passo ?? 'nenhum passo'}, ${lista.length} na lista`);
  }
  const texto = { 'tools/eval/a.mjs': "import './b.mjs'; readdirSync('src/pages')", 'tools/eval/b.mjs': 'export {}' };
  const falso = (arquivos, antes) => passosComMutantes({ arquivos, scripts: { 'eval:a': 'node tools/eval/a.mjs && node tools/eval/a.mjs --mutante=x' }, scriptsAntes: antes, le: (a) => texto[a] ?? null }).length;
  const servidor = { 'tools/eval/serve.mjs': "import '../../scripts/module-cache.mjs'", 'scripts/module-cache.mjs': "readdirSync('public/js')", 'tools/eval/a.mjs': "import './serve.mjs'", 'tools/eval/c.mjs': "import '../../scripts/module-cache.mjs'" };
  const pelaPasta = (regua) => { const so = { 'eval:a': `node tools/eval/${regua}.mjs && node tools/eval/${regua}.mjs --mutante=x` }; return passosComMutantes({ arquivos: ['public/js/x.js'], scripts: so, scriptsAntes: so, le: (a) => servidor[a] ?? null }).length; };
  cobra('MD1', pelaPasta('a') === 0 && pelaPasta('c') === 1, 'o carimbo de cache do servidor não conta como fonte trocado; a régua que mede o carimbo conta');
  const igual = { 'eval:a': 'node tools/eval/a.mjs && node tools/eval/a.mjs --mutante=x' };
  cobra('MD1', falso(['tools/eval/b.mjs'], igual) === 1, 'módulo importado pela régua');
  cobra('MD1', falso(['src/pages/nova.astro'], igual) === 1 && falso(['src/lib/x.ts'], igual) === 0, 'arquivo novo na pasta que a régua varre, e só nela');
  cobra('MD1', falso(['LEIA.txt'], { 'eval:a': 'node tools/eval/a.mjs' }) === 1 && falso(['LEIA.txt'], igual) === 0, 'comando da régua mudou no package.json');
  cobra('MD1', escolhe(['tools/eval/runner.mjs']).length === candidatos.length, 'mexer no runner roda todos');
  cobra('MD1', fecho(scripts['eval:tpcotovelo']).has('tools/eval/character-model-node.mjs'), 'o fecho segue os imports da régua');

  const caixa = path.join(tmp, 'caixa');
  mkdirSync(caixa);
  writeFileSync(path.join(caixa, 'regua.mjs'), `import { appendFileSync } from 'node:fs'; appendFileSync('rastro', (process.argv[2] ?? 'regua') + (process.env.MUTANTES_DO_DIFF ? '+lista' : '')); process.exit(process.env.REPROVA && !process.argv[2] ? 1 : 0);`);
  writeFileSync(path.join(caixa, 'package.json'), JSON.stringify({ scripts: { a: 'node regua.mjs && node regua.mjs --mutante=x', soMutante: 'node regua.mjs --mutantes', c: 'node regua.mjs && node regua.mjs --mutante=x', prec: 'exit 19' } }));
  writeFileSync(path.join(caixa, 'boa.json'), '{"comMutantes":[]}');
  writeFileSync(path.join(caixa, 'lotes.json'), '{"completo":false,"fora":[]}');
  const roda = (passo, lista, env = {}, comando = [path.join(tmp, 'runner.mjs'), passo]) => {
    writeFileSync(path.join(caixa, 'rastro'), '');
    if (typeof lista === 'string') writeFileSync(path.join(caixa, 'lista.json'), lista);
    const { MUTANTES_DO_DIFF: _, ...limpo } = process.env;
    const r = spawnSync(process.execPath, comando, { cwd: caixa, encoding: 'utf8', env: { ...limpo, ...env, ...(typeof lista === 'string' && { MUTANTES_DO_DIFF: path.join(caixa, 'lista.json') }) } });
    return `${readFileSync(path.join(caixa, 'rastro'), 'utf8')} ${r.status}`;
  };
  const sozinho = (lista, env) => roda('a', lista, env, [path.join(tmp, 'mutantes-do-diff.mjs'), '--roda', 'a']);
  for (const [caso, feito, esperado] of [
    ['fora da lista', roda('a', '{"comMutantes":[]}'), 'regua 0'],
    ['fora da lista, com a régua vermelha', roda('a', '{"comMutantes":[]}', { REPROVA: '1' }), 'regua 1'],
    ['na lista', roda('a', '{"comMutantes":["a"]}'), 'regua--mutante=x 0'],
    ['sem lista', roda('a'), 'regua--mutante=x 0'],
    ['lista ilegível', roda('a', '{'), 'regua--mutante=x 0'],
    ['passo que é só mutante', roda('soMutante', '{"comMutantes":[]}'), '--mutantes 0'],
    ['com pre que reprova e as duas listas', roda('c', '{"comMutantes":[]}', { LOTES_DO_DIFF: path.join(caixa, 'lotes.json') }), ' 1'],
    ['--roda com pre que reprova', roda('c', '{"comMutantes":[]}', {}, [path.join(tmp, 'mutantes-do-diff.mjs'), '--roda', 'c']), ' 19'],
    ['--roda fora da lista', sozinho('{"comMutantes":[]}'), 'regua 0'],
    ['--roda fora da lista, com a régua vermelha', sozinho('{"comMutantes":[]}', { REPROVA: '1' }), 'regua 1'],
    ['--roda na lista', sozinho('{"comMutantes":["a"]}'), 'regua--mutante=x 0'],
    ['--roda sem lista', sozinho(), 'regua--mutante=x 0'],
  ]) cobra('MD2', feito === esperado, `${caso}: rodou e saiu "${feito}"${feito === esperado ? '' : `, devia ser "${esperado}"`}`);
  const vazia = path.join(tmp, 'vazia');
  mkdirSync(vazia);
  const semPacote = spawnSync(process.execPath, [path.join(tmp, 'runner.mjs'), 'a'], { cwd: vazia, encoding: 'utf8', env: { ...process.env, MUTANTES_DO_DIFF: path.join(caixa, 'boa.json') } });
  cobra('MD2', /0\/1 passaram/.test(semPacote.stdout), 'com lista, em pasta sem package.json: o runner ainda roda o passo e conta o resultado');

  const ci = fonte('ci.yml', '.github/workflows/ci.yml'), acao = readFileSync('.github/actions/setup-ci-environment/action.yml', 'utf8');
  const passo = ci.split(/\n(?= {6}- )/).find((bloco) => bloco.includes('mutantes-do-diff.mjs --base')) ?? '';
  cobra('MD3', /^ {8}if: github\.event_name == 'pull_request' && github\.base_ref == 'staging'$/m.test(passo), 'a lista só nasce em PR para o staging: o PR para a main roda todos os mutantes');
  cobra('MD3', passo.includes('--base=HEAD^1') && /\|\| \{ rm -f "\$lista"; echo '::warning::/.test(passo), 'cálculo que falha apaga a lista e avisa');
  const portao = fonte('portao-browser.yml', '.github/workflows/portao-browser.yml').split(/\n(?= {2}[\w-]+:\n)/);
  const [armas, semDono] = ['portao-armas', 'portao-sem-dono'].map((nome) => portao.find((bloco) => bloco.startsWith(`  ${nome}:`)) ?? '');
  for (const [nome, bloco] of Object.entries({ 'portao-armas': armas, 'portao-sem-dono': semDono })) {
    const passoLista = bloco.split(/\n(?= {6}- )/).find((parte) => parte.includes('mutantes-do-diff.mjs --base')) ?? '';
    cobra('MD3', /^ {8}if: github\.event_name == 'pull_request' && github\.base_ref == 'staging'$/m.test(passoLista) && passoLista.includes('--base=HEAD^1')
      && /&& echo "MUTANTES_DO_DIFF=\$lista" >> "\$GITHUB_ENV" \\\n\s*\|\| echo '::warning::/.test(passoLista), `${nome}: a lista só nasce em PR para o staging e só vale quando o cálculo termina`);
  }
  cobra('MD3', ['eval:vm-maos-mobile-desktop', 'eval:fumaca-ao'].every((nome) => armas.includes(`run: node tools/eval/mutantes-do-diff.mjs --roda ${nome}\n`)), 'portao-armas: os dois passos caros recebem a lista');
  cobra('MD3', /if \[ -f "\$lista" \]; then echo "MUTANTES_DO_DIFF=\$lista" >> "\$GITHUB_ENV"; fi/.test(acao), 'a lista chega aos jobs');
} finally { rmSync(tmp, { recursive: true, force: true }); }

const caiu = [...new Set(falhas)];
if (nome) {
  const certo = caiu.length === 1 && caiu[0] === quer;
  console.log(certo ? `MUTANTE ${nome} REPROVADO em ${quer}` : `RÉGUA CEGA: ${nome} devia cair em ${quer} e caiu em ${caiu.join(', ') || 'nada'}`);
  process.exit(certo ? 0 : 1);
}
if (caiu.length) console.error('MUTANTES DO DIFF VERMELHO: o PR pode pular a prova de uma régua que ele mesmo mudou (tools/eval/mutantes-do-diff.mjs).');
process.exit(caiu.length ? 1 : 0);
