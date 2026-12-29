import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { SUITES, passosDaSuite } from '../tools/eval/suites.mjs';
import { lerExcecoes } from '../tools/eval/ci-sem-dono.mjs';
import { SO_LOCAL, comandosDoRunner, selecionarPorArquivos } from '../tools/eval/selecao-pre-push.mjs';
import { problemaDoNode } from '../tools/eval/lib/node-minimo.mjs';

// No PR o CI exporta as listas do diff; os runners simulados aqui usam a suíte inteira.
delete process.env.MUTANTES_DO_DIFF;
delete process.env.LOTES_DO_DIFF;

/* Os passos de cada portão e a ordem deles em 29/12/2026, presos por sha256. É catraca: perder, reordenar ou
 * duplicar um deles reprova; passo novo entra em qualquer posição sem editar este arquivo. */
const BASELINE_SHA256 = {
  fast: '3138ec3a1e3e93074cbf7a13fad84e9ed4d56446d9b3c72c36fa11ee19ff4bb0',
  deploy: '49f6e05add80ce4e44e44ab4b08524a013540ce5c0f2b43d472bd7252c5bb2b1',
};
const FIXTURE_BASELINE = 'tests/fixtures/eval-suites-baseline.json';
const BASELINE = JSON.parse(readFileSync(new URL(`../${FIXTURE_BASELINE}`, import.meta.url), 'utf8'));
const { fora: FORA } = JSON.parse(readFileSync(new URL('../tools/eval/ci-sem-dono.json', import.meta.url), 'utf8'));
const semAposentados = (passos) => passos.filter((passo) => !FORA[passo]);
const assinatura = (passos) => createHash('sha256').update(passos.join('\n')).digest('hex');

function violacoesDaBaseline(nome, baseline, atual) {
  const erros = [];
  const vezes = new Map();
  for (const passo of atual) vezes.set(passo, (vezes.get(passo) || 0) + 1);
  for (const [passo, n] of vezes) {
    if (n > 1) erros.push(`${passo} aparece ${n}× em check:${nome} — deixe uma só entrada em tools/eval/suites.mjs`);
  }
  let i = 0;
  for (const passo of atual) if (i < baseline.length && passo === baseline[i]) i++;
  if (i < baseline.length) {
    const passo = baseline[i];
    if (atual.includes(passo)) {
      erros.push(`${passo} saiu da ordem migrada de check:${nome} (vinha logo depois de ${baseline[i - 1] ?? '(início)'}) — devolva-o à posição em tools/eval/suites.mjs`);
    } else {
      erros.push(`${passo} sumiu de check:${nome} — devolva-o em tools/eval/suites.mjs; se a remoção é decisão, tire-o de ${FIXTURE_BASELINE} e troque BASELINE_SHA256.${nome} por ${assinatura(baseline.filter((p) => p !== passo))}`);
    }
  }
  return erros;
}

for (const nome of Object.keys(BASELINE_SHA256)) {
  test(`check:${nome}: baseline legível é a mesma congelada no sha256`, () => {
    assert.equal(assinatura(BASELINE[nome]), BASELINE_SHA256[nome], `${FIXTURE_BASELINE} foi editado sem trocar BASELINE_SHA256.${nome}`);
  });

  test(`check:${nome} preserva a sequência migrada, em ordem e sem passo repetido`, () => {
    const erros = violacoesDaBaseline(nome, semAposentados(BASELINE[nome]), SUITES[nome]);
    assert.deepEqual(erros, [], erros.join('\n'));
  });

  test(`catraca de ${nome}: passo novo passa; perda, reordenação e duplicata reprovam`, () => {
    const base = semAposentados(BASELINE[nome]);
    const atual = [...SUITES[nome]];
    const comNovo = [...atual];
    comNovo.splice(Math.floor(atual.length / 2), 0, 'eval:passo-novo-sem-registro');
    assert.deepEqual(violacoesDaBaseline(nome, base, comNovo), []);

    for (const passo of base) {
      const [sumiu, ...resto] = violacoesDaBaseline(nome, base, atual.filter((p) => p !== passo));
      assert.ok(sumiu?.startsWith(`${passo} sumiu de check:${nome}`) && !resto.length, `perder ${passo} não reprova`);
      const [repetido] = violacoesDaBaseline(nome, base, [...atual, passo]);
      assert.ok(repetido?.startsWith(`${passo} aparece 2×`), `repetir ${passo} não reprova`);
    }

    const reordenado = [...atual];
    const [a, b] = [reordenado.indexOf(base[3]), reordenado.indexOf(base[19])];
    [reordenado[a], reordenado[b]] = [reordenado[b], reordenado[a]];
    assert.match(violacoesDaBaseline(nome, base, reordenado).join('\n'), /saiu da ordem migrada/);
  });
}

const FONTE_SUITES = readFileSync(new URL('../tools/eval/suites.mjs', import.meta.url), 'utf8');
const LISTA = /const (\w+) = lista\(`\n([\s\S]*?)\n`\)/g;
const foraDaForma = (fonte) => [...fonte.matchAll(LISTA)].flatMap(([, nome, texto]) => {
  const linhas = texto.split('\n');
  return linhas.flatMap((linha, i) => {
    if (!/^\S+$/.test(linha)) return [`${nome}: ponha uma régua por linha em tools/eval/suites.mjs ("${linha.slice(0, 60)}")`];
    return linhas.indexOf(linha) === i ? [] : [`${nome}: ${linha} aparece duas vezes em tools/eval/suites.mjs`];
  });
});

test('cada lista tem uma régua por linha, sem repetir', () => {
  assert.equal(FONTE_SUITES.match(/= lista\(/g).length, [...FONTE_SUITES.matchAll(LISTA)].length, 'há uma lista fora do formato, que este teste não lê');
  assert.deepEqual(foraDaForma(FONTE_SUITES), []);
});

test('régua repetida, em qualquer linha de qualquer lista, reprova; duas na mesma linha também', () => {
  for (const [bloco, nome, texto] of FONTE_SUITES.matchAll(LISTA)) {
    const linhas = texto.split('\n');
    const com = (novas) => foraDaForma(bloco.replace(texto, novas.join('\n')));
    for (const [i, passo] of linhas.entries()) assert.deepEqual(com(linhas.toSpliced(i, 0, passo)), [`${nome}: ${passo} aparece duas vezes em tools/eval/suites.mjs`]);
    assert.match(com([`${linhas[0]} ${linhas[1]}`, ...linhas.slice(2)]).join(), /ponha uma régua por linha/);
  }
});

test('dois PRs com réguas novas em pontos diferentes juntam sem conflito; com a lista numa linha só, conflitam', () => {
  const [a, b] = [['eval:mapid', 'eval:mapa-novo'], ['eval:nick', 'eval:nick-novo']];
  const depoisDe = (fonte, [vizinha, nova]) => {
    const com = fonte.replace(`\n${vizinha}\n`, `\n${vizinha}\n${nova}\n`);
    assert.notEqual(com, fonte, `${vizinha} saiu da fast: escolha outra vizinha`);
    return com;
  };
  const junta = (base, nosso, deles) => {
    const dir = mkdtempSync(join(tmpdir(), 'junta-suites-'));
    try {
      const arquivos = Object.entries({ nosso, base, deles }).map(([nome, texto]) => { const arquivo = join(dir, nome); writeFileSync(arquivo, texto); return arquivo; });
      return spawnSync('git', ['merge-file', '-p', ...arquivos], { encoding: 'utf8' });
    } finally { rmSync(dir, { recursive: true, force: true }); }
  };
  const r = junta(FONTE_SUITES, depoisDe(FONTE_SUITES, a), depoisDe(FONTE_SUITES, b));
  assert.equal(r.status, 0);
  assert.equal(r.stdout, depoisDe(depoisDe(FONTE_SUITES, a), b));
  const numaLinha = (fonte) => fonte.replace(LISTA, (_, nome, texto) => `const ${nome} = lista(\`\n${texto.replaceAll('\n', ' ')}\n\`)`);
  assert.equal(junta(...[FONTE_SUITES, depoisDe(FONTE_SUITES, a), depoisDe(FONTE_SUITES, b)].map(numaLinha)).status, 1);
});

test('fast adds staging, Studio, rig checks, season-pass and production-crash checks without deleting migrated steps', () => {
  assert.ok(SUITES.fast.includes('eval:portalembed'));
  assert.ok(SUITES.fast.includes('eval:lixo'));
  assert.ok(SUITES.fast.includes('eval:envruntime'));
  assert.ok(SUITES.fast.includes('eval:servertraffic'));
  assert.ok(SUITES.fast.includes('eval:rig-census'));
  assert.ok(SUITES.fast.includes('eval:pesos-braco-perna'));
  assert.ok(SUITES.fast.includes('eval:rigmaos'));
  assert.ok(SUITES.fast.includes('eval:shareorigin'));
  assert.ok(SUITES.fast.includes('eval:estados3p'));
  assert.ok(SUITES.fast.includes('eval:rede3p'));
  assert.ok(SUITES.fast.includes('eval:emotes-mocap'));

  assert.ok(SUITES.fast.includes('eval:vm-enquadramento-placar'));
  assert.ok(SUITES.fast.includes('eval:pintura-fabrica'));
  assert.ok(SUITES.fast.includes('eval:passe'));
  assert.ok(SUITES.fast.includes('eval:packpublish'));
  assert.ok(SUITES.fast.includes('eval:cfborda'));
  assert.ok(SUITES.fast.includes('eval:prodcrash'));
  assert.ok(SUITES.deploy.includes('eval:dispose'));
});

test('release de personagem do Studio entra na fast logo depois do characterkit', () => {
  const i = SUITES.fast.indexOf('eval:characterkit');
  assert.equal(SUITES.fast[i + 1], 'eval:studiochar');
});

test('rede3p permanece uma vez no fast integrado', () => {
  assert.equal(SUITES.fast.filter((passo) => passo === 'eval:rede3p').length, 1);
});

test('suites temáticas só reutilizam passos existentes, sem duplicar execução', () => {
  const conhecidos = new Set([...SUITES.fast, ...SUITES.deploy]);
  for (const nome of ['core', 'maps', 'ui', 'audio', 'browser', 'network', 'vm']) {
    assert.ok(SUITES[nome].length > 0, `${nome} vazia`);
    assert.equal(new Set(SUITES[nome]).size, SUITES[nome].length, `${nome} duplicada`);
    for (const passo of SUITES[nome]) assert.ok(conhecidos.has(passo), `${nome}: passo novo ${passo}`);
    const expandido = passosDaSuite(nome);
    assert.deepEqual(expandido, SUITES[nome]);
    expandido.pop();
    assert.equal(SUITES[nome].length > expandido.length, true, 'expansão precisa devolver uma cópia');
  }
});

test('runner rejeita suite inválida antes de executar npm', () => {
  const r = spawnSync(process.execPath, ['tools/eval/runner.mjs', '--suite=nao-existe'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /suite desconhecida: nao-existe/);
  assert.match(r.stderr, /fast, deploy, core, jogo, maps, ui, audio, browser, network, vm/);
});

test('runner não confunde saída verbosa de passo aprovado com infraestrutura quebrada', () => {
  const dir = mkdtempSync(join(tmpdir(), 'runner-buffer-'));
  try {
    writeFileSync(join(dir, 'npm'), `#!${process.execPath}
process.stdout.write('x'.repeat(1_200_000));
`, { mode: 0o755 });
    const r = spawnSync(process.execPath, ['tools/eval/runner.mjs', 'passo-verboso'], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}` },
    });
    assert.equal(r.error, undefined);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /1\/1 passaram/);
    assert.doesNotMatch(r.stdout + r.stderr, /ENOBUFS|PULOU|não medido/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runner expande suite e preserva duração, placar e exit 78 de não medido', () => {
  const dir = mkdtempSync(join(tmpdir(), 'runner-suite-'));
  try {
    writeFileSync(join(dir, 'npm'), '#!/bin/sh\nexit 78\n', { mode: 0o755 });
    const r = spawnSync(process.execPath, ['tools/eval/runner.mjs', '--suite=core'], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}` },
    });
    assert.equal(r.status, 78);
    assert.match(r.stdout, /PULOU/);
    assert.match(r.stdout, /\d+\.\d+s/);
    assert.match(r.stdout, new RegExp(`0/${SUITES.core.length} passaram`));
    assert.match(r.stdout, /não medido:/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runner jobs=2 sobrepõe dois npm e preserva ordem, exit 78 e JSON completo', () => {
  const dir = mkdtempSync(join(tmpdir(), 'runner-paralelo-'));
  try {
    const log = join(dir, 'eventos.jsonl');
    const jsonOut = join(dir, 'relatorios', 'core.json');
    writeFileSync(log, '');
    writeFileSync(join(dir, 'npm'), `#!${process.execPath}
const fs = require('node:fs');
const passo = process.argv[process.argv.length - 1];
const inicio = Date.now();
fs.appendFileSync(process.env.FAKE_NPM_LOG, JSON.stringify({ evento: 'inicio', passo, t: inicio }) + '\\n');
let distintos = 0;
const limite = inicio + 5000;
while (Date.now() < limite) {
  const eventos = fs.readFileSync(process.env.FAKE_NPM_LOG, 'utf8').trim().split('\\n').filter(Boolean);
  distintos = new Set(eventos.map((linha) => JSON.parse(linha)).filter((e) => e.evento === 'inicio').map((e) => e.passo)).size;
  if (distintos >= 2) break;
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
}
if (distintos >= 2) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
fs.appendFileSync(process.env.FAKE_NPM_LOG, JSON.stringify({ evento: 'fim', passo, t: Date.now() }) + '\\n');
console.log('saida sensivel de ' + passo);
process.exit(distintos >= 2 ? 78 : 97);
`, { mode: 0o755 });
    const r = spawnSync(process.execPath, [
      'tools/eval/runner.mjs', '--jobs=2', '--suite=core', `--json-out=${jsonOut}`,
    ], {
      encoding: 'utf8',
      timeout: 60000,
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, FAKE_NPM_LOG: log },
    });
    assert.equal(r.status, 78, r.stderr);

    const eventos = readFileSync(log, 'utf8').trim().split('\n').map((linha) => JSON.parse(linha));
    const [a, b] = SUITES.core;
    const instante = (evento, passo) => eventos.find((e) => e.evento === evento && e.passo === passo)?.t;
    assert.ok(Number.isFinite(instante('inicio', a)) && Number.isFinite(instante('inicio', b)));
    assert.ok(Math.max(instante('inicio', a), instante('inicio', b)) < Math.min(instante('fim', a), instante('fim', b)),
      'os timestamps do npm fake precisam comprovar overlap dos dois primeiros passos');

    let posicaoAnterior = -1;
    for (const passo of SUITES.core) {
      const posicao = r.stdout.indexOf(`  ${passo} … `);
      assert.ok(posicao > posicaoAnterior, `${passo} saiu fora da ordem de entrada`);
      posicaoAnterior = posicao;
    }

    const relatorio = JSON.parse(readFileSync(jsonOut, 'utf8'));
    assert.deepEqual(relatorio.suites, ['core']);
    assert.deepEqual(relatorio.passos, SUITES.core);
    assert.equal(relatorio.exitFinal, 78);
    assert.ok(Number.isFinite(Date.parse(relatorio.inicio)) && Number.isFinite(Date.parse(relatorio.fim)));
    assert.ok(relatorio.duracaoTotal >= 0);
    assert.deepEqual(relatorio.resultados.map((resultado) => resultado.passo), SUITES.core);
    for (const resultado of relatorio.resultados) {
      assert.equal(resultado.status, 'PULOU');
      assert.equal(resultado.exit, 78);
      assert.equal(typeof resultado.duracao, 'number');
      assert.ok(Object.hasOwn(resultado, 'causa'));
      assert.equal(Object.hasOwn(resultado, 'stdout'), false);
      assert.equal(Object.hasOwn(resultado, 'saida'), false);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runner jobs=2 rejeita categoria não-core antes de executar npm', () => {
  const dir = mkdtempSync(join(tmpdir(), 'runner-rejeita-paralelo-'));
  try {
    const marca = join(dir, 'npm-executou');
    writeFileSync(join(dir, 'npm'), `#!${process.execPath}
require('node:fs').writeFileSync(process.env.FAKE_NPM_MARCA, 'executou');
`, { mode: 0o755 });
    const r = spawnSync(process.execPath, ['tools/eval/runner.mjs', '--jobs=2', '--suite=maps'], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, FAKE_NPM_MARCA: marca },
    });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /--jobs=2 aceita somente passos da suite core/);
    assert.equal(existsSync(marca), false, 'npm não pode ser chamado para uma seleção não-core');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runner acima de dois por vez só com --independentes', () => {
  const plano = (...args) => spawnSync(process.execPath, ['tools/eval/runner.mjs', '--plano', ...args, 'syntax', 'eval:mapid'], { encoding: 'utf8' });
  const sem = plano('--jobs=4'), com = plano('--jobs=4', '--independentes'), demais = plano('--jobs=9', '--independentes');
  assert.equal(sem.status, 2);
  assert.match(sem.stderr, /exige --independentes/);
  assert.equal(com.status, 0, com.stderr);
  assert.equal(com.stdout.trim(), 'syntax\neval:mapid');
  assert.equal(demais.status, 2);
});

test('passo que o CI não consegue rodar tem gatilho no hook', () => {
  const { gpu, local } = lerExcecoes();
  for (const passo of Object.keys({ ...gpu, ...local })) assert.ok(SO_LOCAL[passo], `${passo} não roda em lugar nenhum`);
  for (const [arquivo, passo] of [
    ['public/js/mode_operacao_flavio.js', 'eval:operacao-flavio:browser-gate'],
    ['public/js/main.js', 'eval:bootorcamento'],
  ]) {
    assert.ok(selecionarPorArquivos([arquivo]).passos.includes(passo), `${arquivo} não chama ${passo}`);
    assert.equal(selecionarPorArquivos(['public/js/game.js']).passos.includes(passo), false);
  }
});

test('os do HOOK rodam primeiro, dois a dois, e cada um que só roda aqui vai sozinho', () => {
  const comandos = comandosDoRunner(['eval:bootorcamento', 'syntax', 'eval:operacao-flavio:browser-gate']);
  assert.deepEqual(comandos.map((args) => args.filter((arg) => !arg.startsWith('--json-out='))), [['--jobs=2', 'syntax'], ['eval:bootorcamento'], ['eval:operacao-flavio:browser-gate']]);
  assert.deepEqual(comandosDoRunner([]), []);
});

test('push que trouxe staging mede só o que a branch mudou', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'pre-push-diff-'));
  const seletor = new URL('../tools/eval/selecao-pre-push.mjs', import.meta.url).href;
  const env = { ...process.env, GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' };
  for (const nome of Object.keys(env)) if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|PREFIX)$/.test(nome)) delete env[nome];
  const git = (...args) => {
    const r = spawnSync('git', args, { cwd: pasta, encoding: 'utf8', env });
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const grava = (mensagem, ...arquivos) => {
    for (const arquivo of arquivos) writeFileSync(join(pasta, arquivo), mensagem);
    git('add', '-A'); git('commit', '-qm', mensagem);
    return git('rev-parse', 'HEAD');
  };
  const doPush = (local, remoto) => {
    const script = `const { arquivosDoPush } = await import(${JSON.stringify(seletor)}); console.log(JSON.stringify(arquivosDoPush(process.env).sort()));`;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: pasta, encoding: 'utf8', env: { ...env, PREPUSH_REMOTE: 'origin', PREPUSH_REFS: `refs/heads/b ${local} refs/heads/b ${remoto}` },
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
  };
  try {
    git('init', '-q', '-b', 'staging');
    const base = grava('base', 'comum.js', 'do-staging.js');
    git('update-ref', 'refs/remotes/origin/staging', base);
    git('switch', '-q', '-c', 'b');
    const noServidor = grava('primeiro push', 'da-branch.js');
    const semStaging = grava('segundo push', 'outro.js');
    assert.deepEqual(doPush(semStaging, noServidor), ['outro.js'], 'sem staging, só o commit novo');
    git('switch', '-q', 'staging');
    git('update-ref', 'refs/remotes/origin/staging', grava('staging andou', 'do-staging.js', 'novo-do-staging.js'));
    git('switch', '-q', 'b');
    git('merge', '-q', '--no-edit', 'staging');
    const comStaging = grava('depois do merge', 'comum.js');
    assert.deepEqual(doPush(comStaging, noServidor), ['comum.js', 'outro.js'], 'o que só o staging mudou fica fora, e o que já subiu também');
    assert.deepEqual(doPush(comStaging, '0'.repeat(40)), ['comum.js', 'da-branch.js', 'outro.js'], 'branch nova leva tudo o que é dela');
  } finally { rmSync(pasta, { recursive: true, force: true }); }
});

const binarioAntigo = '/usr/local/bin/node';

test('Node antigo é reprovado com versão, binário e correção', () => {
  const mensagem = problemaDoNode({ versao: '16.13.0', temFetch: false, binario: binarioAntigo });
  assert.match(mensagem, /Node 16\.13\.0 \(\/usr\/local\/bin\/node\) é anterior ao 20/);
  assert.match(mensagem, /\/opt\/homebrew\/bin\/node/);
});

test('Node 18 com fetch experimental continua reprovado', () => {
  assert.match(problemaDoNode({ versao: '18.20.0', temFetch: true, binario: binarioAntigo }), /anterior ao 20/);
});

test('Node novo sem fetch global é reprovado', () => {
  assert.match(problemaDoNode({ versao: '22.11.0', temFetch: false, binario: binarioAntigo }), /não tem fetch global/);
});

test('Node novo com fetch passa', () => {
  assert.equal(problemaDoNode({ versao: '22.11.0', temFetch: true, binario: binarioAntigo }), null);
  assert.equal(problemaDoNode({ versao: '20.0.0', temFetch: true, binario: binarioAntigo }), null);
});

test('runner e prod-coherence importam a guarda de Node antes de qualquer outro módulo', () => {
  for (const arquivo of ['tools/eval/runner.mjs', 'tools/eval/prod-coherence.mjs']) {
    const primeiro = readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8').match(/^import .*$/m)?.[0];
    assert.equal(primeiro, "import './lib/node-minimo.mjs';", arquivo);
  }
});

import "./prepush-metal-platform.test.mjs";
