/* ============================================================================
   runner.mjs — RODA TODOS OS PASSOS, NÃO PARA NO PRIMEIRO ERRO. (T4 do DevEx)
   ----------------------------------------------------------------------------
   POR QUE EXISTE

   `check:fast` era uma cadeia de **14 `&&`**. Numa cadeia, o passo que falha
   esconde os treze seguintes: você conserta um, roda de novo (5 min), descobre o
   próximo, conserta, roda de novo. O custo não é o tempo de um erro — é o tempo de
   um erro multiplicado por quantos erros existirem.

   O sintoma já estava no próprio `package.json`: `anims:check` e `feet:check`
   tinham sido EMPURRADOS PARA O FIM da cadeia porque instabilidade neles escondia
   tudo que vinha depois. Isso é remendo — trata o sintoma da cadeia mantendo a
   cadeia.

   Aqui todo passo roda. No fim sai um placar com tempo por passo, e o código de
   saída é ≠ 0 se qualquer um falhar. Quem está consertando vê a lista inteira de
   uma vez e decide a ordem.

   ── DUAS DECISÕES QUE PARECEM DETALHE ───────────────────────────────────────
   1. A saída do passo que FALHOU é impressa; a do que passou, não. Portão que
      cospe 400 linhas de sucesso treina todo mundo a não ler nenhuma.
   2. O placar mostra o TEMPO de cada passo. É assim que se descobre qual passo
      não vale o que custa — e o `check:fast` tem 14 candidatos.

   Uso:
     node tools/eval/runner.mjs syntax arch:check docs:check
     node tools/eval/runner.mjs --suite=fast
     node tools/eval/runner.mjs --suite=core --jobs=2
     node tools/eval/runner.mjs --jobs=6 --independentes a b c   (quem chama garante que os passos não se atrapalham)
     node tools/eval/runner.mjs --comandos=<json> 'Nome do passo'   ({ nome: comando } do que não é script npm)
     node tools/eval/runner.mjs --suite=core --json-out=/tmp/core.json
     node tools/eval/runner.mjs --suite=fast --shard=1/4
     node tools/eval/runner.mjs --suite=fast --shard=off  (ignora o manifesto)
     node tools/eval/runner.mjs --npm syntax audio:check      (padrão: são scripts npm)
     node tools/eval/runner.mjs --prazo=90 syntax             (aos 90 s encerra o que roda e diz o que faltou)
     node tools/eval/runner.mjs --plano --jobs=2 syntax       (valida os argumentos e lista os passos, sem rodar)
     MUTANTES_DO_DIFF=<json> node tools/eval/runner.mjs …     (só os mutantes que mutantes-do-diff.mjs listou)
     LOTES_DO_DIFF=<json> node tools/eval/runner.mjs …        (sem os passos que lotes-do-diff.mjs pôs fora do diff)
   ============================================================================ */
import './lib/node-minimo.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, resolve as resolver } from 'node:path';
import { HOOK, SUITES, passosDaSuite } from './suites.mjs';
import { SAIDA_SKIP, causaNaoMedivel } from './sonda-filho.mjs';
import { carregarDuracoes, selecionarShard } from './lib/duration-shards.mjs';
import { comandoCurto, lerLista } from './mutantes-do-diff.mjs';
import { lerFora } from './fora-do-diff.mjs';
import { encerrarArvores } from './lib/encerrar-arvores.mjs';

const passos = [];
const suites = [];
let jobs = 1;
let independentes = false;
let comandos = {};
let shard = null;
let prazo = null;
let soPlano = false;
let caminhoDuracoes = 'tools/eval/out/durations.json';
let jsonOut = 'tools/eval/out/runner-latest.json';
try {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--suite=')) {
      const nome = arg.slice('--suite='.length);
      passos.push(...passosDaSuite(nome));
      suites.push(nome);
    } else if (arg === '--suite') throw new Error('use --suite=<nome>');
    else if (arg.startsWith('--jobs=')) {
      const valor = arg.slice('--jobs='.length);
      if (!/^[1-8]$/.test(valor)) throw new Error('--jobs deve ser de 1 a 8');
      jobs = Number(valor);
    } else if (arg === '--jobs') throw new Error('use --jobs=<n>');
    else if (arg === '--independentes') independentes = true;
    else if (arg.startsWith('--comandos=')) comandos = JSON.parse(readFileSync(arg.slice('--comandos='.length), 'utf8'));
    else if (arg.startsWith('--shard=')) {
      const valor = arg.slice('--shard='.length);
      if (valor === 'off') { shard = null; continue; }
      const casamento = /^([1-9]\d*)\/([1-9]\d*)$/.exec(valor);
      if (!casamento) throw new Error('--shard deve ser i/n ou off');
      shard = { indice: Number(casamento[1]), total: Number(casamento[2]) };
      if (!Number.isSafeInteger(shard.indice) || !Number.isSafeInteger(shard.total)) {
        throw new Error('--shard exige inteiros seguros');
      }
    } else if (arg === '--shard') throw new Error('use --shard=i/n ou --shard=off');
    else if (arg.startsWith('--durations=')) {
      caminhoDuracoes = arg.slice('--durations='.length);
      if (!caminhoDuracoes) throw new Error('--durations exige um caminho');
    } else if (arg === '--durations') throw new Error('use --durations=<caminho>');
    else if (arg.startsWith('--json-out=')) {
      jsonOut = arg.slice('--json-out='.length);
      if (!jsonOut) throw new Error('--json-out exige um caminho');
    } else if (arg === '--json-out') throw new Error('use --json-out=<caminho>');
    else if (arg.startsWith('--prazo=')) {
      prazo = Number(arg.slice('--prazo='.length));
      if (!(prazo > 0)) throw new Error('--prazo exige segundos, acima de zero');
    } else if (arg === '--prazo') throw new Error('use --prazo=<segundos>');
    else if (arg === '--plano') soPlano = true;
    else if (!arg.startsWith('--')) passos.push(arg);
  }
  if (jobs > 2 && !independentes) throw new Error('--jobs acima de 2 exige --independentes');
  if (jobs === 2 && !independentes) {
    const core = new Set([...SUITES.core, ...Object.keys(HOOK)]);
    const foraDoCore = [...new Set(passos.filter((p) => !core.has(p)))];
    if (foraDoCore.length) {
      throw new Error(`--jobs=2 aceita somente passos da suite core e do HOOK; fora de core: ${foraDoCore.join(', ')}`);
    }
  }
} catch (erro) {
  console.error(`runner: ${erro.message}`);
  process.exit(2);
}
if (!passos.length) {
  console.error('uso: node tools/eval/runner.mjs [--suite=<nome>] [--jobs=<n> [--independentes]] [--shard=i/n|off] [--durations=<caminho>] [--json-out=<caminho>] [--prazo=<segundos>] [--plano] [<script npm> …]');
  process.exit(2);
}
if (soPlano) {
  console.log(passos.join('\n'));
  process.exit(0);
}
if (shard) {
  try {
    const duracoes = carregarDuracoes(caminhoDuracoes);
    const selecionados = selecionarShard(passos, duracoes, shard.indice, shard.total);
    passos.splice(0, passos.length, ...selecionados);
    console.log(`  shard ${shard.indice}/${shard.total}: ${passos.length} passos (${caminhoDuracoes})`);
  } catch (erro) {
    console.error(`runner: ${erro.message}; use --shard=off para execução completa sem manifesto`);
    process.exit(2);
  }
}

const doDiff = lerFora(process.env.LOTES_DO_DIFF);
delete process.env.LOTES_DO_DIFF;
const foraDoDiff = passos.filter((p) => doDiff.has(p));
if (foraDoDiff.length) {
  passos.splice(0, passos.length, ...passos.filter((p) => !doDiff.has(p)));
  console.log(`  fora do diff, não rodam: ${foraDoDiff.join(', ')} (tools/eval/lotes-do-diff.mjs)`);
}

/* O Node liga o grafo inteiro antes de executar: régua com `three` estático no fecho morre se nenhuma outra criou a ponte. */
const PONTE_THREE = 'tools/eval/three-node.mjs';
if (existsSync(PONTE_THREE)) {
  const ponte = spawnSync(process.execPath, [PONTE_THREE], { encoding: 'utf8' });
  if (ponte.status !== 0) {
    console.error(`runner: ${PONTE_THREE} não criou node_modules/three\n${ponte.stderr || ponte.error?.message || ''}`);
    process.exit(1);
  }
}

const VERM = '\x1b[31m', VERDE = '\x1b[32m', AMAR = '\x1b[33m', CINZA = '\x1b[90m', OFF = '\x1b[0m';
const MAX_BUFFER_PASSO = 16 * 1024 * 1024;
const inicioMs = Date.now();
const resultados = new Array(passos.length);
const comMutantes = lerLista(process.env.MUTANTES_DO_DIFF);
delete process.env.MUTANTES_DO_DIFF;
const scripts = comMutantes && existsSync('package.json') ? JSON.parse(readFileSync('package.json', 'utf8')).scripts : {};
const reduzidos = new Map(passos.filter((p) => comMutantes && !comMutantes.has(p) && scripts[p]).map((p) => [p, comandoCurto(scripts, p)]).filter(([, comando]) => comando));

function chamada(p) {
  const comando = Object.hasOwn(comandos, p) ? comandos[p] : reduzidos.get(p);
  if (!comando) return ['npm', ['run', '--silent', p], {}];
  return ['sh', ['-c', comando], { env: { ...process.env, PATH: `${resolver('node_modules/.bin')}${delimiter}${process.env.PATH}` } }];
}

function classificar(p, r, s) {
  if (r.prazo) {
    const causa = s ? `encerrado no prazo, com ${s.toFixed(0)}s de trabalho` : 'o prazo acabou antes de ele começar';
    return { p, ok: false, pulou: true, s, causa, saida: ((r.stdout || '') + (r.stderr || '')).trim(), status: 'PRAZO', exit: null };
  }
  const saida = ((r.stdout || '') + (r.stderr || '')).trim();
  /* 78 = EX_CONFIG: nada foi medido — nem verde, nem vermelho (o conteúdo
     não foi julgado). Terceira cor, contagem própria. A causa decide ANTES
     do status (docs/docs/sonda-processos.md): o npm pode tratar SIGTERM e
     sair 0 com ENOBUFS e saída parcial — status 0 aí não é veredito. */
  const causa = causaNaoMedivel(r);
  const pulou = !!causa || r.status === SAIDA_SKIP;
  const ok = !pulou && r.status === 0;
  return {
    p, ok, pulou, s, causa: pulou ? causa : null, saida: ok ? '' : saida,
    status: pulou ? 'PULOU' : ok ? 'ok' : 'FALHOU',
    exit: r.status ?? null,
  };
}

function imprimir(r) {
  const nota = reduzidos.has(r.p) ? ` ${CINZA}sem os mutantes${OFF}` : '';
  console.log((r.pulou ? `${AMAR}${r.status}${OFF} ${CINZA}${r.s.toFixed(1)}s${OFF}`
    : r.ok ? `${VERDE}ok${OFF} ${CINZA}${r.s.toFixed(1)}s${OFF}`
      : `${VERM}FALHOU${OFF} ${CINZA}${r.s.toFixed(1)}s${OFF}`) + nota);
}

const vivos = new Map();
let acabouEm = 0;
async function encerrarTudo() {
  acabouEm = Date.now();
  await encerrarArvores([...vivos.keys()]);
}
/* Com prazo, cada passo é um grupo próprio, fora do Ctrl-C do terminal: o sinal que chega aqui vai a todos. */
if (prazo) for (const [sinal, codigo] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) {
  process.on(sinal, async () => { await encerrarTudo(); process.exit(codigo); });
}

function spawnAssincrono(p) {
  return new Promise((resolve) => {
    const [programa, args, opcoes] = chamada(p);
    const filho = spawn(programa, args, { ...opcoes, detached: Boolean(prazo), stdio: ['ignore', 'pipe', 'pipe'] });
    if (prazo && filho.pid) vivos.set(filho.pid, () => concluir({ prazo: true, status: null, signal: null }));
    let stdout = '', stderr = '', resolvido = false;
    filho.stdout.setEncoding('utf8');
    filho.stderr.setEncoding('utf8');
    filho.stdout.on('data', (parte) => { stdout += parte; });
    filho.stderr.on('data', (parte) => { stderr += parte; });
    const concluir = (r) => {
      if (resolvido) return;
      resolvido = true;
      vivos.delete(filho.pid);
      resolve({ stdout, stderr, ...r });
    };
    filho.on('error', (error) => concluir({ error, status: null, signal: null }));
    filho.on('close', (status, signal) => concluir(acabouEm ? { prazo: true, status: null, signal: null } : { status, signal }));
  });
}

async function executarParalelo() {
  const brutos = new Array(passos.length);
  let proximoPasso = 0;
  let proximoPlacar = 0;
  const imprimirProntos = () => {
    /* Um passo que termina depois nunca ultrapassa seu antecessor no placar. */
    while (proximoPlacar < brutos.length && brutos[proximoPlacar]) {
      const bruto = brutos[proximoPlacar];
      const r = classificar(bruto.p, bruto.r, bruto.s);
      resultados[proximoPlacar] = r;
      process.stdout.write(`  ${r.p} … `);
      imprimir(r);
      proximoPlacar += 1;
    }
  };
  const trabalhador = async () => {
    while (proximoPasso < passos.length) {
      const indice = proximoPasso++;
      const p = passos[indice];
      const t = Date.now();
      const r = acabouEm ? { prazo: true } : await spawnAssincrono(p);
      brutos[indice] = { p, r, s: r.prazo && acabouEm <= t ? 0 : (Date.now() - t) / 1000 };
      imprimirProntos();
    }
  };
  const relogio = prazo && setTimeout(async () => {
    const presos = [...vivos.values()];
    await encerrarTudo();
    for (const solta of presos) solta();
  }, prazo * 1000);
  await Promise.all(Array.from({ length: jobs }, trabalhador));
  clearTimeout(relogio);
}

if (jobs > 1 || prazo) {
  await executarParalelo();
} else {
  for (const [indice, p] of passos.entries()) {
    process.stdout.write(`  ${p} … `);
    const t = Date.now();
    const [programa, args, opcoes] = chamada(p);
    const r = spawnSync(programa, args, {
      ...opcoes,
      encoding: 'utf8',
      maxBuffer: MAX_BUFFER_PASSO,
    });
    const resultado = classificar(p, r, (Date.now() - t) / 1000);
    resultados[indice] = resultado;
    imprimir(resultado);
  }
}

const pulados = resultados.filter((r) => r.pulou);
const ruins = resultados.filter((r) => !r.ok && !r.pulou);

/* A saída de quem falhou vem DEPOIS do placar, junta, pra não se perder no meio
   dos passos que ainda estavam rodando. */
for (const r of [...ruins, ...pulados]) {
  const cor = r.pulou ? AMAR : VERM;
  console.log(`\n${cor}── ${r.p} ${'─'.repeat(Math.max(0, 60 - r.p.length))}${OFF}`);
  if (r.pulou && r.causa) console.log(`${AMAR}não medido:${OFF} ${r.causa}`);
  const linhas = r.saida.split('\n');
  // O `node --test` termina com a contagem: o teste que falhou fica acima do rabo.
  const falhou = linhas.findIndex((linha) => /^\s*not ok /.test(linha));
  if (falhou >= 0 && falhou < linhas.length - 25) console.log([...linhas.slice(falhou, falhou + 25), '…'].join('\n'));
  console.log(linhas.slice(-25).join('\n'));
}

const exitFinal = ruins.length ? 1 : pulados.length ? SAIDA_SKIP : 0;
const fimMs = Date.now();
const relatorio = {
  suites,
  passos,
  ...(foraDoDiff.length && { foraDoDiff }),
  inicio: new Date(inicioMs).toISOString(),
  fim: new Date(fimMs).toISOString(),
  duracaoTotal: (fimMs - inicioMs) / 1000,
  resultados: resultados.map((r) => ({
    passo: r.p,
    status: r.status,
    duracao: r.s,
    exit: r.exit,
    causa: r.causa,
    ...(r.pulou && { motivo: r.causa ?? r.saida.split('\n').at(-1) }),
    ...(reduzidos.has(r.p) && { mutantes: 'pulados' }),
  })),
  exitFinal,
};
try {
  mkdirSync(dirname(jsonOut), { recursive: true });
  writeFileSync(jsonOut, `${JSON.stringify(relatorio, null, 2)}\n`);
} catch (erro) {
  console.error(`runner: não foi possível gravar ${jsonOut}: ${erro.message}`);
  process.exit(1);
}
console.log(`\n  ${resultados.length - ruins.length - pulados.length}/${resultados.length} passaram `
  + `${CINZA}(${relatorio.duracaoTotal.toFixed(1)}s no total)${OFF}`);
if (reduzidos.size) {
  console.log(`  ${CINZA}${reduzidos.size} passo(s) sem os mutantes: o diff não toca a régua nem o que ela quebra (tools/eval/mutantes-do-diff.mjs)${OFF}`);
}
if (pulados.length) {
  console.log(`  ${AMAR}não medido:${OFF} ${pulados.map((r) => r.p).join(', ')}`);
}
if (ruins.length) {
  console.log(`  ${VERM}falhou:${OFF} ${ruins.map((r) => r.p).join(', ')}`);
}
/* Pulado não vira verde: um portão que não mediu nada não aprovou nada. Sai com
   o próprio 78 quando ninguém reprovou, pra diferenciar de reprovação real. */
if (exitFinal) process.exit(exitFinal);
console.log('');
