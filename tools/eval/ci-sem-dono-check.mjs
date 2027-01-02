#!/usr/bin/env node
/* ============================================================================
   ci-sem-dono-check.mjs — O LOTE DOS SEM DONO NÃO PODE SUMIR DO CI
   ----------------------------------------------------------------------------
   O ci-sem-dono.mjs garante que passo sem job próprio rode no PR. Se o lote dele
   sair do ci.yml, centenas de passos voltam a rodar só no hook, em silêncio. Por
   isso esta régua tem passo próprio, fora do lote.

   Cláusulas:
     CSD1 um job do ci.yml roda o ci-sem-dono.mjs com TODOS os lotes de 1 a n quando o
          `setup` não calculou a lista do diff.
     CSD2 esse job está nos `needs` do agregador `build`, o contexto obrigatório.
     CSD3 exceção declarada existe nas suítes, tem motivo e ainda é necessária:
          passo que ganhou dono no CI sai da lista.
     CSD10 o portao-browser roda TODOS os lotes do ci-navegador.json, num job que o
          agregador `portao` espera; régua ali traz o tempo medido, e dívida, o motivo com o número.
     CSD11 passo que saiu das suítes migradas está em `fora`, com motivo e com a régua que
          barra no lugar dele rodando em PR.
     CSD8 `|| true` no fim do comando não conta como rodar: o grafite:ar passou
          meses "com dono" num passo que só tirava foto depois da falha.
     CSD9 no lote de navegador, dívida não barra pelo que declarou e barra por reprovação
          nova, por não ter medido, por outro comando vermelho e quando foi paga. Provado rodando o lote de verdade.
     CSD4 passo comentado no ci.yml volta para o lote. Provado comentando de fato
          a linha de um passo com dono e refazendo a conta.
     CSD5 rodar só o mutante de um passo não conta como rodar o passo: a linha
          `x.mjs --mutante=y` deixa o `x.mjs` no lote.
     CSD6 citar o passo num rótulo ou numa variável não conta como rodar. O
          ops:selftest ficou sem rodar inteiro porque um `name:` tinha o nome dele.
     CSD7 nenhum lote passa de 15% acima da média, pelos `segundos` do ci-sem-dono.json,
          e todo passo cronometrado ali ainda é sem dono. No de navegador, a régua longa
          fica sozinha, provado rodando a divisão de verdade.
     CSD12 tempo declarado longe do medido vira aviso no job. Em 02/01/2027 o brasilia_hd contava
          781 s e levava 130: um lote ficou vazio e outro morreu no limite de 30 min.

   Mutantes: lote-sumiu, fora-do-build, excecao-fantasma, saida-invisivel,
             so-o-mutante, so-o-nome, rodizio, navegador-em-rodizio, navegador-sem-tempo, navegador-sem-lote, navegador-fora-do-portao,
             divida-sem-numero, fora-sem-motivo, fora-calado, fora-sem-substituta, falha-engolida, divida-cega, divida-muda, divida-esconde, divida-paga-calada,
             tempo-velho-calado, tempo-velho-com-pulado.

   Uso: node tools/eval/ci-sem-dono-check.mjs [--mutante=<nome>]
        Com --mutante, sai 0 quando a cláusula esperada acende.
   ============================================================================ */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SUITES } from './suites.mjs';
import { LEVE, LOTES, donoNoCI, lerExcecoes, lerWorkflows, lote, passosSemDono } from './ci-sem-dono.mjs';

const MUTANTES = { 'lote-sumiu': 'CSD1', 'fora-do-build': 'CSD2', 'excecao-fantasma': 'CSD3', 'saida-invisivel': 'CSD4', 'so-o-mutante': 'CSD5', 'so-o-nome': 'CSD6', rodizio: 'CSD7', 'navegador-em-rodizio': 'CSD7', 'navegador-sem-tempo': 'CSD10', 'navegador-sem-lote': 'CSD10', 'navegador-fora-do-portao': 'CSD10', 'divida-sem-numero': 'CSD10', 'fora-sem-motivo': 'CSD11', 'fora-calado': 'CSD11', 'fora-sem-substituta': 'CSD11', 'falha-engolida': 'CSD8', 'divida-cega': 'CSD9', 'divida-muda': 'CSD9', 'divida-esconde': 'CSD9', 'divida-paga-calada': 'CSD9', 'tempo-velho-calado': 'CSD12', 'tempo-velho-com-pulado': 'CSD12' };
const mutante = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
if (mutante && !MUTANTES[mutante]) { console.error(`mutante desconhecido: ${mutante}`); process.exit(2); }

const JOB = 'sem-dono';
const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
const workflows = lerWorkflows();
const excecoes = lerExcecoes();
const falhas = [];

function troca(texto, de, para) {
  const novo = texto.replace(de, para);
  if (novo === texto) { console.log(`  ✗ MUTANTE ${mutante || 'interno'} NÃO APLICOU: ${de}`); process.exit(4); }
  return novo;
}
if (mutante === 'lote-sumiu') workflows['ci.yml'] = troca(workflows['ci.yml'], /\|\| '\[1, /, "|| '[");
if (mutante === 'fora-do-build') workflows['ci.yml'] = troca(workflows['ci.yml'], new RegExp(`, ${JOB}(?=[,\\]])`), '');
const PORTAO = 'portao-browser.yml', JOB_NAVEGADOR = 'portao-sem-dono';
if (mutante === 'navegador-sem-lote') workflows[PORTAO] = troca(workflows[PORTAO], /lote: \[1, /, 'lote: [');
if (mutante === 'navegador-fora-do-portao') workflows[PORTAO] = troca(workflows[PORTAO], new RegExp(`, ${JOB_NAVEGADOR}(?=[,\\]])`), '');
if (mutante === 'divida-sem-numero') Object.values(excecoes.navegador)[0].divida = { motivo: 'está vermelho', falha: 'FALHA', aceitas: ['X1'] };
if (mutante === 'navegador-sem-tempo') delete Object.values(excecoes.navegador)[0].segundos;
const [aposentada] = Object.keys(excecoes.fora);
if (mutante === 'fora-sem-motivo') delete excecoes.fora[aposentada].motivo;
if (mutante === 'fora-calado') delete excecoes.fora[aposentada];
if (mutante === 'fora-sem-substituta') workflows[PORTAO] = troca(workflows[PORTAO], new RegExp(`^(\\s*)(run: npm run ${excecoes.fora[aposentada].emVez})$`, 'm'), '$1# $2');
if (mutante === 'excecao-fantasma') excecoes.gpu['eval:nao-existe'] = 'fantasma';

const ci = workflows['ci.yml'];
const bloco = (job, texto = ci) => texto.match(new RegExp(`^  ${job}:\\n([\\s\\S]*?)(?=^  [\\w-]+:|$(?![\\s\\S]))`, 'm'))?.[1] ?? '';
const vivo = (texto) => texto.split('\n').filter((linha) => !/^\s*#/.test(linha)).join('\n');

function lotesDe(job, programa) {
  const total = Number(job.match(new RegExp(`${programa}\\.mjs --lote=\\$\\{\\{ matrix\\.lote \\}\\}/(\\d+)`))?.[1] ?? 0);
  const declarados = (job.match(/lote: \[([^\]]*)\]/)?.[1] ?? '').split(',').map(Number);
  const esperados = Array.from({ length: total }, (_, i) => i + 1);
  return { total, declarados, esperados, inteiro: total > 0 && JSON.stringify(declarados) === JSON.stringify(esperados) };
}
const espera = (agregador, texto) => (vivo(bloco(agregador, texto)).match(/needs: \[([^\]]*)\]/)?.[1] ?? '').split(',').map((n) => n.trim());

const jobSemDono = vivo(bloco(JOB));
const total = /ci-sem-dono\.mjs --lote=\$\{\{ matrix\.lote \}\}\/\$\{\{ strategy\.job-total \}\}/.test(jobSemDono) ? LOTES : 0;
const declarados = (jobSemDono.match(/lote: \$\{\{ fromJSON\(needs\.setup\.outputs\.sem_dono \|\| '\[([^\]]*)\]'\) \}\}/)?.[1] ?? '').split(',').map(Number);
const esperados = Array.from({ length: total }, (_, i) => i + 1);
if (!total || JSON.stringify(declarados) !== JSON.stringify(esperados)) {
  falhas.push(`CSD1 o job ${JOB} do ci.yml precisa rodar os lotes ${esperados.join(', ') || '1 a n'}; declarados: ${declarados.join(', ')}. Lote ausente = passos que ninguém roda`);
}
if (/continue-on-error/.test(jobSemDono)) falhas.push(`CSD1 o job ${JOB} engole a falha com continue-on-error`);
if (!espera('build', ci).includes(JOB)) falhas.push(`CSD2 o agregador build não espera o job ${JOB}: vermelho nele não seguraria o merge`);

const jobNavegador = vivo(bloco(JOB_NAVEGADOR, workflows[PORTAO])), lotesNavegador = lotesDe(jobNavegador, 'lote-navegador');
if (!lotesNavegador.inteiro || /continue-on-error/.test(jobNavegador)) falhas.push(`CSD10 o job ${JOB_NAVEGADOR} do ${PORTAO} precisa rodar os lotes ${lotesNavegador.esperados.join(', ') || '1 a n'} e deixar a falha aparecer; declarados: ${lotesNavegador.declarados.join(', ')}`);
if (!espera('portao', workflows[PORTAO]).includes(JOB_NAVEGADOR)) falhas.push(`CSD10 o agregador portao não espera o job ${JOB_NAVEGADOR}`);
for (const [passo, { mede, segundos, divida }] of Object.entries(excecoes.navegador)) {
  if (!mede) falhas.push(`CSD10 ${passo} não diz o que mede no ci-navegador.json`);
  if (!(segundos > 0)) falhas.push(`CSD10 ${passo} não diz os \`segundos\` medidos no ci-navegador.json: sem eles o lote não reparte`);
  if (divida && !(/\d/.test(divida.motivo) && divida.falha && divida.aceitas?.length)) falhas.push(`CSD10 a dívida de ${passo} precisa do número medido em \`motivo\`, de \`falha\` e de \`aceitas\``);
}

const nasSuites = new Set([...SUITES.fast, ...SUITES.deploy]);
const semNada = passosSemDono({ scripts, workflows, excecoes: { gpu: {}, local: {}, navegador: {}, partes: {}, divida: {} } });
for (const tipo of ['gpu', 'local', 'navegador', 'divida']) {
  for (const [passo, motivo] of Object.entries(excecoes[tipo])) {
    if (!nasSuites.has(passo)) falhas.push(`CSD3 ${tipo}: ${passo} não está em fast nem em deploy`);
    else if (!semNada.includes(passo)) falhas.push(`CSD3 ${tipo}: ${passo} já tem dono no CI; tire de ci-sem-dono.json`);
    if (!motivo) falhas.push(`CSD3 ${tipo}: ${passo} sem motivo`);
  }
}

const migrados = JSON.parse(readFileSync('tests/fixtures/eval-suites-baseline.json', 'utf8')), dono = donoNoCI({ scripts, workflows, excecoes });
for (const passo of new Set([...migrados.fast, ...migrados.deploy])) {
  if (!nasSuites.has(passo) && !Object.hasOwn(excecoes.fora, passo)) falhas.push(`CSD11 ${passo} saiu das suítes sem estar em \`fora\` no ci-sem-dono.json`);
}
for (const [passo, { motivo, emVez }] of Object.entries(excecoes.fora)) {
  if (!scripts[passo] || nasSuites.has(passo) || dono(passo)) falhas.push(`CSD11 ${passo} está em \`fora\`, mas não existe ou ainda roda; tire de um dos dois lados`);
  if (!motivo) falhas.push(`CSD11 ${passo} está fora do CI sem motivo`);
  if (!emVez || !dono(emVez)) falhas.push(`CSD11 ${passo} está fora do CI e ${emVez ?? 'nenhuma régua'} não barra em PR no lugar dela`);
}

const COM_DONO = 'eval:mapcontrato';
const semALinha = mutante === 'saida-invisivel' ? ci
  : troca(ci, new RegExp(`^(\\s*)(run: npm run ${COM_DONO})$`, 'm'), '$1# $2');
const semDono = passosSemDono({ scripts, workflows, excecoes });
const depois = passosSemDono({ scripts, workflows: { ...workflows, 'ci.yml': semALinha }, excecoes });
if (semDono.includes(COM_DONO) || !depois.includes(COM_DONO)) {
  falhas.push(`CSD4 ${COM_DONO} saiu do ci.yml e a conta não o devolveu para o lote`);
}
const comSufixo = mutante === 'so-o-mutante' ? ci
  : troca(ci, new RegExp(`^(\\s*)run: npm run ${COM_DONO}$`, 'm'), `$1run: ${scripts[COM_DONO]} --mutante=x`);
if (!passosSemDono({ scripts, workflows: { ...workflows, 'ci.yml': comSufixo }, excecoes }).includes(COM_DONO)) {
  falhas.push(`CSD5 o ci.yml roda só o mutante de ${COM_DONO} e a conta deu o passo como coberto`);
}
for (const chave of ['- name', 'X']) {
  const soCita = mutante === 'so-o-nome' ? ci
    : troca(ci, new RegExp(`^(\\s*)run: npm run ${COM_DONO}$`, 'm'), `$1${chave}: ${COM_DONO}`);
  if (!passosSemDono({ scripts, workflows: { ...workflows, 'ci.yml': soCita }, excecoes }).includes(COM_DONO)) {
    falhas.push(`CSD6 o ci.yml só cita ${COM_DONO} em \`${chave}:\` e a conta deu o passo como coberto`);
  }
}
const lotes = esperados.map((i) => (mutante === 'rodizio' ? lote(semDono, i, total, {}) : lote(semDono, i, total))), repartidos = lotes.flat();
const cargas = lotes.map((passos) => passos.reduce((soma, passo) => soma + (excecoes.segundos[passo] ?? LEVE), 0)), media = cargas.reduce((a, b) => a + b, 0) / (total || 1);
if (Math.max(0, ...cargas) > media * 1.15) falhas.push(`CSD7 lotes desiguais: ${cargas.join(', ')} s; o maior passa de 15% acima da média e bate no limite do job`);
for (const passo of Object.keys(excecoes.segundos)) if (!semDono.includes(passo)) falhas.push(`CSD7 ${passo} tem tempo em ci-sem-dono.json e já não é sem dono; tire de lá`);
let fonteDoAviso = readFileSync('tools/eval/ci-sem-dono.mjs', 'utf8').replaceAll("from './", `from '${new URL('./', import.meta.url).href}`);
if (mutante === 'tempo-velho-calado') fonteDoAviso = troca(fonteDoAviso, ' || duracao < declarado / 2', '');
if (mutante === 'tempo-velho-com-pulado') fonteDoAviso = troca(fonteDoAviso, " && mutantes !== 'pulados'", '');
const { envelhecidos } = await import(`data:text/javascript,${encodeURIComponent(fonteDoAviso)}`);
const medida = (passo, duracao, resto = {}) => ({ passo, duracao, status: 'ok', ...resto });
const velhos = envelhecidos([medida('encolheu', 130), medida('cresceu', 245), medida('sem-tempo', 68), medida('em-dia', 130), medida('curto', 12),
  medida('sem-mutantes', 36, { mutantes: 'pulados' }), medida('vermelho', 1, { status: 'falhou' })], { encolheu: 781, cresceu: 141, 'em-dia': 120, 'sem-mutantes': 130, vermelho: 200 }).map(({ passo }) => passo).join(' ');
if (velhos !== 'encolheu cresceu sem-tempo') falhas.push(`CSD12 o job avisaria de "${velhos}"; eram para aparecer só os tempos que mudaram de verdade: encolheu cresceu sem-tempo`);
const engolida = mutante === 'falha-engolida' ? ci : troca(ci, new RegExp(`^(\\s*run: npm run ${COM_DONO})$`, 'm'), '$1 || true');
if (!passosSemDono({ scripts, workflows: { ...workflows, 'ci.yml': engolida }, excecoes }).includes(COM_DONO)) {
  falhas.push(`CSD8 o ci.yml engole a falha de ${COM_DONO} com \`|| true\` e a conta deu o passo como coberto`);
}
if (total && new Set(repartidos).size !== semDono.length) falhas.push('CSD4 a soma dos lotes não cobre todos os passos sem dono');

const tmp = mkdtempSync(join(tmpdir(), 'lote-navegador-'));
try {
  let fonteDoLote = readFileSync('tools/eval/lote-navegador.mjs', 'utf8');
  if (mutante === 'divida-cega') fonteDoLote = troca(fonteDoLote, 'if (!mudos.length && !novas.length)', 'if (!mudos.length)');
  if (mutante === 'divida-muda') fonteDoLote = troca(fonteDoLote, 'if (!mudos.length && !novas.length)', 'if (!novas.length)');
  if (mutante === 'divida-paga-calada') fonteDoLote = troca(fonteDoLote, 'return divida ?', 'return false ?');
  if (mutante === 'navegador-em-rodizio') fonteDoLote = troca(fonteDoLote, 'planejarShards(Object.keys(lista), segundos, total)[indice - 1]', 'Object.keys(lista).filter((_, i) => i % total === indice - 1)');
  if (mutante === 'divida-esconde') fonteDoLote = troca(fonteDoLote, ".split('&&')", ".split('&&').slice(0, 1)");
  writeFileSync(join(tmp, 'lote-navegador.mjs'), fonteDoLote);
  copyFileSync('tools/eval/mutantes-do-diff.mjs', join(tmp, 'mutantes-do-diff.mjs'));
  mkdirSync(join(tmp, 'lib')); copyFileSync('tools/eval/lib/duration-shards.mjs', join(tmp, 'lib/duration-shards.mjs'));
  const divida = { motivo: 'EP5 mede 0,39 m para um mínimo de 0,8 m', falha: '^FALHA', aceitas: ['EP5'] };
  for (const [caso, script, declarada, certo] of [
    ['régua verde', 'echo ok', null, 0],
    ['régua vermelha', 'echo FALHA EP5; exit 1', null, 1],
    ['dívida declarada', 'echo FALHA EP5 0,39; exit 1', divida, 0],
    ['reprovação nova na régua com dívida', 'printf "FALHA EP5\\nFALHA EP2\\n"; exit 1', divida, 1],
    ['cláusula nova na linha da dívida', 'echo FALHA EP5 0,39 EP2; exit 1', { ...divida, aceitas: ['EP5 [\\d,]+$'] }, 1],
    ['segundo comando vermelho atrás da dívida', 'sh -c "echo FALHA EP5; exit 1" && sh -c "echo quebrou; exit 1"', divida, 1],
    ['segundo comando verde atrás da dívida', 'sh -c "echo FALHA EP5; exit 1" && echo ok', divida, 0],
    ['dívida que não mediu', 'echo o navegador não abriu; exit 1', divida, 1],
    ['dívida paga', 'echo ok', divida, 1],
  ]) {
    writeFileSync(join(tmp, 'package.json'), JSON.stringify({ scripts: { x: script } }));
    writeFileSync(join(tmp, 'lista.json'), JSON.stringify({ x: { mede: 'x', segundos: 1, ...(declarada && { divida: declarada }) } }));
    const { status } = spawnSync(process.execPath, ['lote-navegador.mjs', '--lote=1/1', '--lista=lista.json'], { cwd: tmp, encoding: 'utf8' });
    if (status !== certo) falhas.push(`CSD9 ${caso}: o lote saiu ${status}, devia ${certo}`);
  }
  const tempos = { longo: 9, a: 2, b: 2, c: 2 };
  writeFileSync(join(tmp, 'package.json'), JSON.stringify({ scripts: Object.fromEntries(Object.keys(tempos).map((passo) => [passo, 'true'])) }));
  writeFileSync(join(tmp, 'lista.json'), JSON.stringify(Object.fromEntries(Object.entries(tempos).map(([passo, segundos]) => [passo, { mede: passo, segundos }]))));
  const repartido = [1, 2].map((i) => spawnSync(process.execPath, ['lote-navegador.mjs', `--lote=${i}/2`, '--lista=lista.json'], { cwd: tmp, encoding: 'utf8' }).stdout.split('\n')[0].split(': ')[1]);
  if (repartido.join(' | ') !== 'longo | a, b, c') falhas.push(`CSD7 o lote de navegador não reparte pelo tempo: ${repartido.join(' | ')}; a régua longa devia ficar sozinha`);
} finally { rmSync(tmp, { recursive: true, force: true }); }

for (const falha of falhas) console.log(`  \x1b[31m✗\x1b[0m ${falha}`);
if (mutante) {
  const mordeu = falhas.some((f) => f.startsWith(`${MUTANTES[mutante]} `));
  console.log(mordeu ? `  mutante ${mutante}: ${MUTANTES[mutante]} acendeu` : `  ✗ mutante ${mutante} não acendeu ${MUTANTES[mutante]}: régua cega`);
  process.exit(mordeu ? 0 : 1);
}
if (falhas.length) process.exit(1);
const conta = (tipo) => Object.keys(excecoes[tipo]).length;
console.log(`  \x1b[32m✓\x1b[0m ${semDono.length} passos sem job próprio rodam em ${total} lotes · dívida ${conta('divida')} · navegador ${conta('navegador')} · gpu ${conta('gpu')} · fora ${conta('fora')}`);
