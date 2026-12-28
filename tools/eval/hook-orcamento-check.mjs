#!/usr/bin/env node
/* hook-orcamento-check.mjs — O HOOK DE PUSH CABE EM 2 MINUTOS

   Em 28/12/2026 o hook rodava até 134 passos, um push passou de 21 min e onze esperavam na mesma
   trava, que desiste em 40. Passo novo entrava pelo diff e ninguém somava.

   HO1 a soma dos tempos medidos do HOOK (suites.mjs), um passo por vez, cabe no ORCAMENTO_HOOK_S.
   HO2 seja qual for o diff, o plano é o HOOK, primeiro, e o que o CI não consegue rodar (SO_LOCAL).
   HO3 os erros bobos continuam pegos antes do CI, e o hook só chama o check:prepush.
   HO4 passo do core fora do hook está em fast ou deploy, onde o eval:ci-sem-dono cobra dono no CI;
       passo que pede GPU está em SO_LOCAL.
   HO6 cada passo que só roda aqui tem limite próprio, o dobro do tempo medido: o prazo do HOOK não o corta, e
       estourar o próprio barra, porque nenhum job do CI o cobre. Os dois tempos saem antes de começar.
   HO5 do que só roda aqui vai a régua; os mutantes dela rodam no push que mexe na régua ou no comando dela.

   HO7 passo sem veredito (78) avisa com o motivo e o push segue; reprovação e runner quebrado barram. Provado
       também com o .githooks/pre-push de verdade: o resumo dele diz o passo e o porquê, nunca a última linha do log.
   HO8 o runner de verdade aceita o plano que o hook manda.
   HO9 o prazo encerra os processos, netos inclusive, diz o que faltou e que job do CI cobre, e o push segue;
       falha vista antes dele barra; a espera na trava não conta.
   HO10 reprovação escrita ou código da régua barra, mesmo citando "Cannot find module".

   uso: node tools/eval/hook-orcamento-check.mjs [--mutante=<nome> | --mutantes] */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lerExcecoes } from './ci-sem-dono.mjs';
import { semMutantes } from './mutantes-do-diff.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
process.chdir(path.resolve(AQUI, '../..'));
delete process.env.PREPUSH_INICIO;
delete process.env.PREPUSH_REFS;
const nome = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10) || '';
const SUITES_MJS = 'suites.mjs', SELECAO = 'selecao-pre-push.mjs', HOOK_SH = 'pre-push', RUNNER = 'runner.mjs', SONDA = 'sonda-filho.mjs', ENCERRA = 'lib/encerrar-arvores.mjs';
const MUTANTES = {
  'passo-caro': ['HO1', SUITES_MJS, "  syntax: 39,", "  syntax: 39, 'eval:sondafilho': 47,"],
  'sem-medida': ['HO1', SUITES_MJS, "'eval:camadas': 17", "'eval:camadas': 0"],
  'plano-do-core': ['HO2', SELECAO, 'passos: [...Object.keys(HOOK), ...soLocais]', "passos: [...Object.keys(HOOK), 'eval:sondafilho', ...soLocais]"],
  'so-local-esquecido': ['HO2', SELECAO, 'passos: [...Object.keys(HOOK), ...soLocais]', 'passos: Object.keys(HOOK)'],
  'so-local-na-frente': ['HO2', SELECAO, 'passos: [...Object.keys(HOOK), ...soLocais]', 'passos: [...soLocais, ...Object.keys(HOOK)]'],
  'sem-mapcontrato': ['HO3', SUITES_MJS, " 'eval:mapcontrato': 9,", ''],
  'portao-por-fora': ['HO3', HOOK_SH, 'for portao in check:prepush; do', 'for portao in eval:sondafilho check:prepush; do'],
  'core-sem-dono': ['HO4', SUITES_MJS, 'const CORE = lista(`\n', 'const CORE = lista(`\neval:fantasma '],
  'mutante-sempre': ['HO5', SELECAO, 'JSON.stringify({ comMutantes })', 'JSON.stringify({ comMutantes: args })'],
  'lista-perdida': ['HO5', SELECAO, 'env.MUTANTES_DO_DIFF = `${dir}/pre-push-mutantes.json`;', 'const env = { MUTANTES_DO_DIFF: `${dir}/pre-push-mutantes.json` };'],
  'mutante-sem-dono': ['HO5', SELECAO, 'arquivosDaRegua(scripts[passo]).some((arquivo) => caminhos.includes(arquivo))', 'false'],
  'comando-sem-dono': ['HO5', SELECAO, 'scripts[passo] !== scriptsAntes[passo] || ', ''],
  'local-sem-medida': ['HO6', SELECAO, 'segundos: 120 }', 'segundos: 0 }'],
  'mutantes-sem-medida': ['HO6', SELECAO, /, comMutantes: \d+ }/, ' }'],
  'local-no-prazo-do-hook': ['HO6', SELECAO, 'local ? limiteDe(doLote[0], comMutantes) : ', ''],
  'local-estourado-passa': ['HO6', SELECAO, '      status ||= 1;\n', ''],
  'limite-sem-folga': ['HO6', SELECAO, '=> 2 * (', '=> 1 * ('],
  'tempo-so-no-fim': ['HO6', HOOK_SH, 'node tools/eval/selecao-pre-push.mjs --anuncio 2>/dev/null', 'false'],
  'tempo-local-calado': ['HO6', SELECAO, ', em até ${limiteLocal(passo, comMutantes)}s', ''],
  'sem-veredito-barra': ['HO7', SELECAO, "if (r.status !== 78 || !semVeredito.length) status", 'status'],
  'sem-veredito-calado': ['HO7', SELECAO, ' Motivo: ${motivo}', ''],
  'resumo-sem-aviso': ['HO7', HOOK_SH, `grep '^pre-push: ' "$log" || true`, ':'],
  'runner-calado': ['HO7', SELECAO, 'if (!existsSync(relatorio)) console.log', 'if (false) console.log'],
  'reprovado-passa': ['HO7', SELECAO, "if (r.status !== 78 || !semVeredito.length) status", 'if (!semVeredito.length) status'],
  'runner-quebrado-passa': ['HO7', SELECAO, 'if (r.status !== 78 || !semVeredito.length) status ||= r.status ?? 78;', 'if (r.status !== 78) status ||= r.status ?? 0;'],
  'gpu-sem-lugar': ['HO4', SELECAO, "  'eval:operacao-flavio:browser-gate': {", "  'eval:operacao-flavio': {"],
  'fora-do-nucleo': ['HO8', SELECAO, '`--json-out=${dir}/pre-push-core.json`, ...leves', "`--json-out=${dir}/pre-push-core.json`, ...leves, 'eval:mapid'"],
  'runner-recusa-o-hook': ['HO8', RUNNER, '[...SUITES.core, ...Object.keys(HOOK)]', 'SUITES.core'],
  'prazo-sem-efeito': ['HO9', RUNNER, 'prazo * 1000', 'prazo * 100000'],
  'neto-vivo': ['HO9', ENCERRA, 'const pids = arvoreDe(raizes);', 'const pids = raizes;'],
  'corte-calado': ['HO9', SELECAO, '  avisarPrazo(cortados);\n', ''],
  'corte-sem-dono': ['HO9', SELECAO, 'dono(passo) ??', 'null ??'],
  'falha-antes-do-prazo': ['HO9', RUNNER, 'const exitFinal = ruins.length ? 1', "const exitFinal = ruins.length && !resultados.some((r) => r.status === 'PRAZO') ? 1"],
  'trava-conta': ['HO9', HOOK_SH, 't0=$(date +%s)', 't0=${CSBRASIL_PREPUSH_FILA:-$(date +%s)}'],
  'infra-por-texto': ['HO10', SONDA, 'if (resultado.status > 1 || REPROVOU.test(texto)) return null;', ''],
  'so-o-codigo': ['HO10', SONDA, 'resultado.status > 1 || REPROVOU.test(texto)', 'resultado.status > 1'],
};
if (process.argv.includes('--mutantes')) {
  const fila = Object.keys(MUTANTES);
  let cegos = 0;
  const prova = async () => {
    for (let m = fila.shift(); m; m = fila.shift()) {
      cegos += await new Promise((resolve) => spawn(process.execPath, [fileURLToPath(import.meta.url), `--mutante=${m}`], { stdio: 'inherit' }).on('close', (status) => resolve(status !== 0)));
    }
  };
  await Promise.all([prova(), prova(), prova(), prova()]);
  process.exit(cegos ? 1 : 0);
}
if (nome && !MUTANTES[nome]) throw new Error(`mutante desconhecido: ${nome}`);

const [quer, alvo, de, para] = MUTANTES[nome] ?? [];
const fonte = (arquivo, caminho) => {
  const texto = readFileSync(caminho, 'utf8');
  if (arquivo !== alvo) return texto;
  if (texto.split(de).length !== 2) throw new Error(`MUTANTE NÃO APLICOU: ${de}`);
  return texto.replace(de, () => para);
};
const falhas = [];
const cobra = (id, ok, texto) => { if (!ok) falhas.push(id); if (!ok || !nome) console.log(`${ok ? '✓' : '✗'} ${id} · ${texto}`); };

/* Uma árvore com as ferramentas de verdade (e a mutada), onde o runner e o hook rodam com passos de mentira. */
const tmp = mkdtempSync(path.join(tmpdir(), 'hook-orcamento-')), eval_ = path.join(tmp, 'tools/eval');
try {
  cpSync('tools/eval/lib', path.join(eval_, 'lib'), { recursive: true });
  cpSync('.github/workflows', path.join(tmp, '.github/workflows'), { recursive: true });
  for (const arquivo of ['mutantes-do-diff.mjs', 'fora-do-diff.mjs', 'ci-sem-dono.mjs', 'ci-sem-dono.json', 'ci-navegador.json']) cpSync(path.join(AQUI, arquivo), path.join(eval_, arquivo));
  for (const arquivo of [SUITES_MJS, SELECAO, RUNNER, SONDA, ENCERRA]) writeFileSync(path.join(eval_, arquivo), fonte(arquivo, path.join(AQUI, arquivo)));
  const { HOOK, ORCAMENTO_HOOK_S, SUITES } = await import(pathToFileURL(path.join(eval_, SUITES_MJS)));
  const { SO_LOCAL, comandosDoRunner, executar, selecionarPorArquivos } = await import(pathToFileURL(path.join(eval_, SELECAO)));
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
  const comDono = new Set([...SUITES.fast, ...SUITES.deploy]), passos = Object.keys(HOOK);

  const soma = Object.values(HOOK).reduce((a, b) => a + b, 0), semTempo = passos.filter((p) => !(HOOK[p] > 0));
  cobra('HO1', ORCAMENTO_HOOK_S <= 120 && soma <= ORCAMENTO_HOOK_S, `${passos.length} passos somam ${soma} s de ${ORCAMENTO_HOOK_S} s${soma > ORCAMENTO_HOOK_S ? '; deixe o mais caro para o CI' : ''}`);
  cobra('HO1', !semTempo.length, `todo passo do hook tem tempo medido${semTempo.length ? `; falta em ${semTempo.join(', ')}` : ''}`);

  const tudo = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean);
  const pior = selecionarPorArquivos(tudo).passos, esperado = [...passos, ...Object.keys(SO_LOCAL)];
  cobra('HO2', JSON.stringify(pior) === JSON.stringify(esperado), `um diff com o repositório inteiro roda ${pior.length} passos: o HOOK, primeiro, e os ${Object.keys(SO_LOCAL).length} que só rodam aqui`);
  cobra('HO2', JSON.stringify(selecionarPorArquivos(['docs/x.md']).passos) === JSON.stringify(passos), 'um diff de documento roda só o HOOK');

  const bobos = ['syntax', 'eval:modgraph', 'eval:camadas', 'docs:check', 'arch:check', 'eval:mapcontrato'].filter((p) => !passos.includes(p));
  cobra('HO3', !bobos.length, `sintaxe, grafo, camadas, blocos gerados e contrato de mapa param o push${bobos.length ? `; falta ${bobos.join(', ')}` : ''}`);
  const hook = fonte(HOOK_SH, '.githooks/pre-push');
  cobra('HO3', /^for portao in check:prepush; do$/m.test(hook) && scripts['check:prepush'] === `node tools/eval/${SELECAO}`, 'o hook não roda portão por fora do orçamento');

  const orfaos = [...SUITES.core, ...passos].filter((p) => !comDono.has(p) || !scripts[p]);
  cobra('HO4', !orfaos.length, `o que saiu do hook está em fast ou deploy${orfaos.length ? `; sem dono: ${orfaos.join(', ')}` : ''}`);
  const { gpu, local, navegador, divida } = lerExcecoes();
  const barra = passos.filter((p) => [gpu, local, navegador, divida].some((lista) => Object.hasOwn(lista, p)));
  cobra('HO4', !barra.length, `vermelho já declarado no staging não barra o push de quem não o causou${barra.length ? `; no hook: ${barra.join(', ')}` : ''}`);
  const semLugar = Object.keys({ ...gpu, ...local }).filter((p) => !SO_LOCAL[p]);
  cobra('HO4', !semLugar.length, `passo que o CI não consegue rodar roda no hook${semLugar.length ? `; em lugar nenhum: ${semLugar.join(', ')}` : ''}`);

  const comMutante = Object.keys(SO_LOCAL).filter((p) => semMutantes(scripts[p]));
  const semMedida = Object.entries(SO_LOCAL).filter(([p, { segundos, comMutantes }]) => !(segundos > 0) || (comMutante.includes(p) && !(comMutantes > segundos))).map(([p]) => p);
  cobra('HO6', !semMedida.length, `o que só roda aqui tem tempo medido, com e sem os mutantes${semMedida.length ? `; falta em ${semMedida.join(', ')}` : ''}`);
  const limites = [];
  for (const comMutantes of [[], comMutante]) {
    const falar = console.log; console.log = () => {};
    try { executar({ passos: Object.keys(SO_LOCAL), soLocais: Object.keys(SO_LOCAL), comMutantes }, { dir: tmp, inicio: 0, roda: (_, args) => { limites.push([args.at(-1), comMutantes.includes(args.at(-1)), Number(args.find((a) => a.startsWith('--prazo='))?.slice(8))]); return { status: 0 }; } }); }
    finally { console.log = falar; }
  }
  const medido = ([p, mutantes]) => (mutantes ? SO_LOCAL[p].comMutantes : SO_LOCAL[p].segundos);
  cobra('HO6', limites.length === 2 * Object.keys(SO_LOCAL).length && limites.every((l) => l[2] === 2 * medido(l)), `cada um recebe o dobro do medido, com o prazo do HOOK já vencido: ${limites.map(([p, m, s]) => `${p}${m ? ' com mutantes' : ''} ${s} s`).join(', ')}`);
  writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ scripts }));
  const anuncio = spawnSync(process.execPath, [`tools/eval/${SELECAO}`, '--anuncio', '--files=public/js/mode_operacao_flavio.js'], { cwd: tmp, encoding: 'utf8' }).stdout;
  const [metal] = Object.keys(SO_LOCAL), anuncia = hook.indexOf(`node tools/eval/${SELECAO} --anuncio`);
  cobra('HO6', anuncia > 0 && anuncia < hook.indexOf('for portao in') && anuncio.includes(`em até ${ORCAMENTO_HOOK_S}s`) && anuncio.includes(`${metal}, em até ${2 * SO_LOCAL[metal].segundos}s`), `o hook diz os dois tempos antes de começar: ${anuncio.trim().replaceAll('\n', ' | ')}`);
  const recebe = (comMutantes) => {
    let lista = null;
    const falar = console.log; console.log = () => {};
    try { executar({ passos: comMutante, soLocais: comMutante, comMutantes }, { dir: tmp, roda: (_, args, { env }) => { if (args.includes(comMutante[0]) && env.MUTANTES_DO_DIFF) lista = JSON.parse(readFileSync(env.MUTANTES_DO_DIFF, 'utf8')).comMutantes; return { status: 0 }; } }); }
    finally { console.log = falar; }
    return lista;
  };
  const soRegua = recebe([]);
  cobra('HO5', soRegua && !comMutante.some((p) => soRegua.includes(p)), 'quando o push não mexe na régua, o runner recebe a ordem de pular os mutantes');
  const semDono = comMutante.filter((p) => {
    const arquivo = scripts[p].match(/[\w./-]+-check\.mjs/)[0];
    return !recebe(selecionarPorArquivos([arquivo], { scripts }).comMutantes)?.includes(p)
      || !recebe(selecionarPorArquivos(['package.json'], { scripts, scriptsAntes: { ...scripts, [p]: '' } }).comMutantes)?.includes(p);
  });
  cobra('HO5', comMutante.length && !semDono.length, `os mutantes de ${comMutante.join(' e ')} rodam quando a régua ou o comando dela muda${semDono.length ? `; sem dono: ${semDono.join(', ')}` : ''}`);

  const termina = (relatorio, status) => {
    const linhas = [], falar = console.log; console.log = (linha) => linhas.push(linha);
    try {
      const saiu = executar({ passos: comMutante, soLocais: comMutante, comMutantes: [] }, { dir: tmp, roda: (_, args) => {
        if (relatorio) writeFileSync(args.find((a) => a.startsWith('--json-out=')).slice(11), JSON.stringify(relatorio));
        return { status };
      } });
      return `${saiu ? 'barra' : 'segue'}${linhas.some((l) => l.startsWith('pre-push: ') && l.includes(`${SO_LOCAL[comMutante[0]].mede} NÃO foi medido`) && l.includes('proxy caiu')) ? ' com motivo' : ''}`;
    } finally { console.log = falar; }
  };
  const mudo = { passo: comMutante[0], status: 'PULOU', motivo: 'proxy caiu' };
  for (const [caso, feito, certo] of [
    ['passo sem veredito', termina({ exitFinal: 78, resultados: [mudo] }, 78), 'segue com motivo'],
    ['um sem veredito e outro reprovado', termina({ exitFinal: 1, resultados: [mudo, { passo: 'x', status: 'FALHOU' }] }, 1), 'barra'],
    ['runner que saiu 78 sem relatório', termina(null, 78), 'barra'],
    ['runner que não abriu', termina(null, null), 'barra'],
    ['tudo verde', termina({ exitFinal: 0, resultados: [] }, 0), 'segue'],
  ]) cobra('HO7', feito === certo, `${caso}: o push ${feito}${feito === certo ? '' : `, devia: ${certo}`}`);

  const recusas = comandosDoRunner(pior, 'x').map((args) => spawnSync(process.execPath, ['tools/eval/runner.mjs', '--prazo=117.0', '--plano', ...args], { cwd: tmp, encoding: 'utf8' }));
  const aceitos = recusas.flatMap((r) => (r.status === 0 ? r.stdout.trim().split('\n') : []));
  cobra('HO8', JSON.stringify([...aceitos].sort()) === JSON.stringify([...pior].sort()), `o runner aceita os ${pior.length} passos do plano${recusas.map((r) => r.stderr.trim()).filter(Boolean).map((m) => `; ${m}`).join('')}`);

  /* `inicio` atrasado põe o hook no fim do prazo sem esperar por ele. */
  const roda = (scriptsFalsos, restam, limite) => new Promise((resolve) => {
    const cwd = mkdtempSync(path.join(tmp, 'caso-')), comeco = Date.now();
    for (const pasta of ['tools', '.github']) cpSync(path.join(tmp, pasta), path.join(cwd, pasta), { recursive: true });
    writeFileSync(path.join(cwd, 'package.json'), JSON.stringify({ scripts: { ...scripts, ...scriptsFalsos } }));
    writeFileSync(path.join(cwd, 'preso.mjs'), `import { spawn } from 'node:child_process'; import { writeFileSync } from 'node:fs';
process.on('SIGTERM', () => {}); setTimeout(() => process.exit(0), 20000);
const neto = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], { detached: true, stdio: 'ignore' }); writeFileSync('neto-' + process.argv[2], String(neto.pid));`);
    const codigo = `const { executar } = await import(${JSON.stringify(pathToFileURL(path.join(cwd, 'tools/eval', SELECAO)).href)});
process.exit(executar({ passos: ${JSON.stringify(Object.keys(scriptsFalsos))}, soLocais: [], comMutantes: [] }, { ${limite ? `limiteDe: () => ${limite}, ` : ''}inicio: Date.now() - (${ORCAMENTO_HOOK_S} - 3 - ${restam}) * 1000 }));`;
    const filho = spawn(process.execPath, ['--input-type=module', '-e', codigo], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let saida = '';
    for (const canal of [filho.stdout, filho.stderr]) canal.on('data', (parte) => { saida += parte; });
    filho.on('close', (status) => {
      const netos = ['a', 'b'].map((n) => path.join(cwd, `neto-${n}`)).filter(existsSync).map((arquivo) => Number(readFileSync(arquivo, 'utf8')));
      const vivos = netos.filter((pid) => { try { process.kill(pid, 0); return true; } catch { return false; } });
      for (const pid of vivos) process.kill(pid, 'SIGKILL');
      resolve({ status, saida, segundos: (Date.now() - comeco) / 1000, netos: netos.length, vivos: vivos.length });
    });
  });
  const linhaDe = (r, passo) => r.saida.split('\n').find((l) => l.startsWith(`pre-push:   ${passo}: `)) ?? '';
  const reprova = "echo 'FAIL Cannot find module test'; exit 19";
  if (!nome || quer === 'HO9') {
    const presos = { 'docs:check': 'node preso.mjs a', 'arch:check': 'node preso.mjs b', 'media:check': 'echo nunca' };
    const [soPreso, comFalha, semTempo] = await Promise.all([roda(presos, 5), roda({ syntax: 'echo quebrou; exit 1', ...presos }, 5), roda({ syntax: 'exit 1' }, -1)]);
    cobra('HO9', soPreso.segundos < 14 && soPreso.netos === 2 && !soPreso.vivos, `com 5 s de sobra, dois passos presos terminaram em ${soPreso.segundos.toFixed(0)} s; netos vivos: ${soPreso.vivos} de ${soPreso.netos}`);
    cobra('HO9', soPreso.status === 0 && Object.keys(presos).every((p) => /: pr-fast \/ [\w-]+/.test(linhaDe(soPreso, p))), `o push segue (${soPreso.status}) e o aviso traz o job: ${linhaDe(soPreso, 'media:check').trim() || 'sem aviso'}`);
    cobra('HO9', comFalha.status === 1 && linhaDe(comFalha, 'media:check') !== '', `a falha vista antes do prazo barra (${comFalha.status})`);
    cobra('HO9', semTempo.status === 0 && linhaDe(semTempo, 'syntax') !== '', `sem tempo nenhum, nada roda e tudo é listado (${semTempo.status})`);
    const t0 = hook.indexOf('\nt0=$(date +%s)\n');
    cobra('HO9', t0 > hook.lastIndexOf('exec lockf') && t0 > hook.lastIndexOf('exec flock') && hook.includes('PREPUSH_INICIO="$t0" npm run'), 'o prazo começa depois da trava');
  }
  if (!nome || quer === 'HO6') {
    const local = comMutante[0];
    const [verde, preso] = await Promise.all([roda({ syntax: 'exit 1', [local]: 'echo mediu > mediu.txt' }, -1), roda({ [local]: 'node preso.mjs a' }, 60, 4)]);
    cobra('HO6', verde.status === 0 && linhaDe(verde, 'syntax') !== '' && !linhaDe(verde, local) && !verde.saida.includes('não terminou'), `prazo do HOOK vencido corta o HOOK e não corta ${local} (${verde.status})`);
    cobra('HO6', preso.status === 1 && preso.saida.includes(`falhou: ${local} não terminou em 4s`) && preso.netos === 1 && !preso.vivos, `${local} preso além do próprio limite barra (${preso.status}), e nada fica vivo: ${preso.vivos} de ${preso.netos}`);
  }
  if (!nome || quer === 'HO7') {
    const comHook = (scriptsFalsos, estraga = (cwd) => cwd) => new Promise((resolve) => {
      const cwd = mkdtempSync(path.join(tmp, 'hook-'));
      for (const pasta of ['tools', '.github']) cpSync(path.join(tmp, pasta), path.join(cwd, pasta), { recursive: true });
      writeFileSync(path.join(cwd, 'pre-push'), hook);
      writeFileSync(path.join(cwd, 'package.json'), JSON.stringify({ scripts: { ...scripts, ...Object.fromEntries(passos.map((p) => [p, 'true'])), ...scriptsFalsos } }));
      spawnSync('git', ['init', '-q'], { cwd });
      estraga(cwd);
      const filho = spawn('bash', ['pre-push', 'origin', 'x'], { cwd, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, CSBRASIL_PREPUSH_LOCKED: '1' } });
      let saida = '';
      for (const canal of [filho.stdout, filho.stderr]) canal.on('data', (parte) => { saida += parte; });
      filho.on('close', (status) => resolve({ status, saida }));
    });
    const [mudo, quebrado] = await Promise.all([
      comHook({ syntax: "echo 'proxy caiu'; exit 78" }),
      comHook({}, (cwd) => writeFileSync(path.join(cwd, 'tools/eval/runner.mjs'), "console.log('pre-push: eval:x levou 36s'); process.exit(78);")),
    ]);
    const aviso = mudo.saida.split('\n').find((l) => l.includes('SEM VEREDITO')) ?? '';
    cobra('HO7', mudo.status === 0 && aviso.includes('syntax NÃO foi medido') && aviso.includes('proxy caiu'), `o hook só com passo sem veredito segue (${mudo.status}) e diz qual e por quê: ${aviso || 'nada'}`);
    const motivo = quebrado.saida.split('\n').find((l) => l.startsWith('    x ')) ?? '';
    cobra('HO7', quebrado.status === 1 && /o runner saiu 78 antes de dar resultado/.test(motivo), `o hook com o runner quebrado barra (${quebrado.status}) e diz isso: ${motivo.trim().slice(0, 110) || 'nada'}`);
  }
  if (!nome || quer === 'HO10') {
    const [codigo, texto, infra] = await Promise.all([reprova, "echo \"✗ X1 citou Cannot find package 'y'\"; exit 1", "echo \"Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'y'\"; exit 1"].map((script) => roda({ syntax: script }, 60)));
    cobra('HO10', codigo.status === 1, `régua que sai 19 citando módulo ausente barra (${codigo.status})`);
    cobra('HO10', texto.status === 1, `régua que escreve ✗ citando pacote ausente barra (${texto.status})`);
    cobra('HO10', infra.status === 0 && infra.saida.includes('SEM VEREDITO'), `pacote que falta de verdade segue com aviso (${infra.status})`);
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }

if (nome) {
  const certo = falhas.length > 0 && falhas.every((f) => f === quer);
  console.log(certo ? `MUTANTE ${nome} REPROVADO em ${quer}` : `RÉGUA CEGA: ${nome} devia cair em ${quer} e caiu em ${falhas.join(', ') || 'nada'}`);
  process.exit(certo ? 0 : 1);
}
if (falhas.length) console.error('HOOK FORA DO ORÇAMENTO: tire o passo do HOOK (tools/eval/suites.mjs); o CI roda todos.');
process.exit(falhas.length ? 1 : 0);
