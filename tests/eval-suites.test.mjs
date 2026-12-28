import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { CAROS, SUITES, passosDaSuite } from '../tools/eval/suites.mjs';
import { lerExcecoes } from '../tools/eval/ci-sem-dono.mjs';
import { SO_LOCAL, comandosDoRunner, ficaNoCI, selecionarPorArquivos, validarMapaWorkflows } from '../tools/eval/selecao-pre-push.mjs';
import { problemaDoNode } from '../tools/eval/lib/node-minimo.mjs';

// No PR o CI exporta a lista do diff; os runners simulados aqui usam a suíte inteira.
delete process.env.MUTANTES_DO_DIFF;

/* Baseline congelado das duas linhas que existiam antes do manifesto, legível em
 * tests/fixtures/eval-suites-baseline.json e preso ao MESMO sha256 de sempre (a lista não
 * mudou, só deixou de ser opaca). A regra é catraca: a baseline tem de ser subsequência
 * ORDENADA da suite atual e nenhum passo roda duas vezes. Perder, reordenar ou duplicar um
 * passo migrado reprova; passo novo entra em qualquer posição sem editar este arquivo.
 * Antes, cada passo novo exigia somar o nome num registro NOVOS e a contagem total batia
 * por igualdade: 19 dos 27 commits deste arquivo entre 18/10 e 17/11 eram essa soma, e 5 PRs
 * reprovaram só por esquecê-la (runs 42580952308, 42623503905, 42635380158, 42735202297,
 * 42749663123 — "339 !== 338"). */
const BASELINE_SHA256 = {
  fast: '05c5d2027a8229f379a4556ee991daf1bc0e9f45b04ee3515d4e458259d6bfdf',
  deploy: '97c0ba3d2ba2a738f14a87865e0c96af7eeabd500136463e566adf6b6b6ee316',
};
const FIXTURE_BASELINE = 'tests/fixtures/eval-suites-baseline.json';
const BASELINE = JSON.parse(readFileSync(new URL(`../${FIXTURE_BASELINE}`, import.meta.url), 'utf8'));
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
    const erros = violacoesDaBaseline(nome, BASELINE[nome], SUITES[nome]);
    assert.deepEqual(erros, [], erros.join('\n'));
  });

  test(`catraca de ${nome}: passo novo passa; perda, reordenação e duplicata reprovam`, () => {
    const base = BASELINE[nome];
    const atual = [...SUITES[nome]];
    const comNovo = [...atual];
    comNovo.splice(Math.floor(atual.length / 2), 0, 'eval:passo-novo-sem-registro');
    assert.deepEqual(violacoesDaBaseline(nome, base, comNovo), []);

    const semPasso = atual.filter((passo) => passo !== base[17]);
    assert.match(violacoesDaBaseline(nome, base, semPasso).join('\n'), new RegExp(`${base[17]} sumiu`));

    const reordenado = [...atual];
    const [a, b] = [reordenado.indexOf(base[3]), reordenado.indexOf(base[19])];
    [reordenado[a], reordenado[b]] = [reordenado[b], reordenado[a]];
    assert.match(violacoesDaBaseline(nome, base, reordenado).join('\n'), /saiu da ordem migrada/);

    assert.match(violacoesDaBaseline(nome, base, [...atual, base[5]]).join('\n'), new RegExp(`${base[5]} aparece 2×`));
  });
}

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

test('sem diff ou com documentação, o pre-push mantém os checks centrais baratos', () => {
  for (const arquivos of [[], ['docs/ARCH.md']]) {
    const r = selecionarPorArquivos(arquivos);
    assert.deepEqual(r.transversal, []);
    assert.deepEqual(r.suites, ['core']);
    assert.deepEqual(r.passos, SUITES.core);
    for (const passo of ['syntax', 'arch:check', 'docs:check', 'travessao:check']) assert.ok(r.passos.includes(passo));
  }
});

test('skills de agente, markdown em qualquer pasta e mídia de lançamento são só core (09/11: caíam na suíte completa)', () => {
  for (const arquivo of ['.agents/skills/game-3d-assets/SKILL.md', '.claude/agents/revisor.md', 'public/docs/estado/nota.md', 'launch-media/2026-11-09/post.png', 'plans/landing-app.md', 'scripts/ci/cf_preview_comment.py']) {
    const r = selecionarPorArquivos([arquivo]);
    assert.deepEqual(r.transversal, [], arquivo);
    assert.deepEqual(r.suites, ['core'], arquivo);
  }
});

test('contagem de borda é network, não transversal', () => {
  const r = selecionarPorArquivos(['src/lib/server-traffic.mjs', 'tools/eval/server-traffic-check.mjs']);
  assert.deepEqual(r.transversal, []);
  assert.deepEqual(r.suites, ['core', 'network']);
});

test('as duas bordas de contagem (middleware da Vercel e do Workers) são network, não transversal', () => {
  const r = selecionarPorArquivos(['middleware.js', 'src/middleware.ts']);
  assert.deepEqual(r.transversal, []);
  assert.deepEqual(r.suites, ['core', 'network']);
});

const CASOS = [
  ['public/js/map_campo.js', 'maps', 'eval:mapcontrato'],
  ['src/components/Lobby.astro', 'ui', 'eval:ui-v3'],
  ['public/jogo/telas/hud.html', 'ui', 'eval:ui-v3'],
  ['public/audio/manifest.json', 'audio', 'audio:check'],
  ['public/js/transporte.js', 'network', 'eval:netcode'],
  ['tools/eval/lib/vm-enquadramento.mjs', 'vm', 'eval:vm-enquadramento-placar'],
  ['tools/fabrica/fabrica-candidates.json', 'vm', 'eval:vm-enquadramento-placar'],
  ['public/models/viewmodels/coro/p90-hires.glb', 'vm', 'eval:vm-enquadramento-placar'],
];
for (const [arquivo, suite, passo] of CASOS) {
  test(`diff de ${suite} seleciona core + ${suite}`, () => {
    const r = selecionarPorArquivos([arquivo]);
    assert.deepEqual(r.transversal, []);
    assert.deepEqual(r.suites, ['core', suite]);
    assert.ok([...r.passos, ...r.adiados].includes(passo), `${suite} perdeu ${passo}`);
    assert.ok(r.regras[0].includes(arquivo));
  });
}

test('mapa seleciona só contratos genéricos e estruturais do próprio mapa', () => {
  const r = selecionarPorArquivos(['public/js/map_campo.js']);
  assert.deepEqual(r.transversal, []);
  assert.ok(r.passos.includes('eval:campo-contract'));
  for (const pesado of ['eval:operacao-flavio', 'eval:map-material-finish', 'eval:campo-uv', 'eval:mansao']) {
    assert.equal(r.passos.includes(pesado), false, `${pesado} pertence ao CI completo`);
  }
});

test('categorias múltiplas formam união ordenada e sem passos repetidos', () => {
  const r = selecionarPorArquivos(['public/js/map_campo.js', 'public/js/audio.js']);
  assert.deepEqual(r.transversal, []);
  assert.deepEqual(r.suites, ['core', 'maps', 'audio']);
  assert.equal(new Set(r.passos).size, r.passos.length);
  assert.deepEqual(r.passos.slice(0, SUITES.core.length), SUITES.core);
});

const exigeTransversal = (r, motivo) => {
  assert.match(r.transversal.join('\n'), motivo);
  for (const passo of [...SUITES.core, ...SUITES.jogo]) assert.ok(r.passos.includes(passo), `transversal perdeu ${passo}`);
};

test('caminho desconhecido roda core e jogo, e explica o motivo', () => {
  const r = selecionarPorArquivos(['src/lib/contrato-transversal.ts']);
  exigeTransversal(r, /sem regra de seleção/);
});

for (const arquivo of [
  'package-lock.json',
  'yarn.lock',
  'public/js/game.js',
  'public/js/main.js',
  'public/js/bootstrap.js',
  'public/js/netgame.js',
  'tools/eval/runner.mjs',
]) {
  test(`mudança transversal em ${arquivo} roda core e jogo, sem perder a suite do outro arquivo`, () => {
    const r = selecionarPorArquivos(['public/js/map_campo.js', arquivo]);
    exigeTransversal(r, /transversal/);
    assert.ok(r.suites.includes('maps'));
  });
}

const manifesto = (scripts, extras = {}) => ({ name: 'coro-solto', version: '1.0.0', ...extras, scripts });
const blobsPackage = (antes, depois) => new Map([['package.json', {
  antes: typeof antes === 'string' ? antes : JSON.stringify(antes),
  depois: typeof depois === 'string' ? depois : JSON.stringify(depois),
}]]);
const selecaoPackage = (antes, depois) => selecionarPorArquivos(['package.json'], blobsPackage(antes, depois));

test('package.json com um script real alterado executa core e esse passo', () => {
  const r = selecaoPackage(
    manifesto({ 'eval:release': 'node antes.mjs' }),
    manifesto({ 'eval:release': 'node depois.mjs' }),
  );
  assert.deepEqual(r.transversal, []);
  assert.deepEqual(r.suites, ['core']);
  assert.deepEqual(r.passos, [...SUITES.core, 'eval:release']);
  assert.ok(r.passos.length > 0);
});

test('package.json com múltiplos scripts faz união deduplicada após core', () => {
  const r = selecaoPackage(
    manifesto({ syntax: 'node antes.mjs', 'eval:release': 'node antes.mjs', 'eval:edgecache': 'node mesmo.mjs' }),
    manifesto({ syntax: 'node depois.mjs', 'eval:release': 'node depois.mjs', 'eval:edgecache': 'node depois.mjs' }),
  );
  assert.deepEqual(r.transversal, []);
  assert.deepEqual(r.suites, ['core']);
  assert.deepEqual(r.passos.slice(0, SUITES.core.length), SUITES.core);
  assert.equal(r.passos.filter((passo) => passo === 'syntax').length, 1);
  assert.ok(r.passos.includes('eval:release') && r.passos.includes('eval:edgecache'));
  assert.equal(new Set(r.passos).size, r.passos.length);
});

const PACKAGE_FULL = [
  ['dependencies', manifesto({ syntax: 'node a.mjs' }), manifesto({ syntax: 'node a.mjs' }, { dependencies: { astro: '1.0.0' } })],
  ['version', manifesto({ syntax: 'node a.mjs' }), { ...manifesto({ syntax: 'node a.mjs' }), version: '2.0.0' }],
  ['name', manifesto({ syntax: 'node a.mjs' }), { ...manifesto({ syntax: 'node a.mjs' }), name: 'outro-nome' }],
  ['agregador', manifesto({ 'check:fast': 'node antes.mjs' }), manifesto({ 'check:fast': 'node depois.mjs' })],
  ['script removido', manifesto({ 'eval:release': 'node a.mjs' }), manifesto({})],
  ['build fora das suites', manifesto({ build: 'node antes.mjs' }), manifesto({ build: 'node depois.mjs' })],
  ['nome alterado divergente', manifesto({ 'eval:release': 'node a.mjs' }), manifesto({ 'eval:edgecache': 'node a.mjs' })],
];
for (const [nome, antes, depois] of PACKAGE_FULL) {
  test(`package.json com ${nome} é transversal`, () => {
    const r = selecaoPackage(antes, depois);
    exigeTransversal(r, /./);
  });
}

test('package.json agregador dentro das suites também é transversal', () => {
  const r = selecaoPackage(
    manifesto({ 'eval:release': 'npm run eval:outro' }),
    manifesto({ 'eval:release': 'npm run eval:novo' }),
  );
  exigeTransversal(r, /agregador/);
});

for (const [nome, antes, depois] of [
  ['base', '{', JSON.stringify(manifesto({}))],
  ['head', JSON.stringify(manifesto({})), '{'],
]) {
  test(`package.json com JSON inválido na ${nome} é transversal`, () => {
    const r = selecaoPackage(antes, depois);
    exigeTransversal(r, /inválido/);
  });
}

test('--files=package.json sem blobs injetados é transversal', () => {
  const r = selecionarPorArquivos(['package.json']);
  exigeTransversal(r, /blobs antes\/depois/);
});

test('lock real continua transversal ao lado de um package.json seguro', () => {
  const blobs = blobsPackage(
    manifesto({ 'eval:release': 'node antes.mjs' }),
    manifesto({ 'eval:release': 'node depois.mjs' }),
  );
  exigeTransversal(selecionarPorArquivos(['package.json', 'package-lock.json'], blobs), /package-lock/);
});

const WORKFLOWS = [
  ['ci.yml', ['eval:operacao-flavio', 'eval:release']],
  ['release.yml', ['eval:release']],
  ['cf-prod-deploy.yml', ['eval:edgecache', 'eval:release']],
  ['prod-watch.yml', ['eval:edgecache', 'eval:wfpurge', 'ops:test']],
  ['ops-diag.yml', ['ops:test']],
  ['vigia-cron-deploy.yml', ['ops:test']],
  ['preview-bot.yml', []],
  ['portao-browser.yml', []],
  ['smoke-web.yml', []],
  ['cf-preview.yml', []],
  ['cf-preview-deploy.yml', []],
  ['smoke-cf.yml', []],
  ['autofix.yml', []],
  ['cache-limpeza.yml', []],
  ['eval-duration-calibration.yml', []],
];
for (const [arquivo, extras] of WORKFLOWS) {
  test(`workflow mapeado ${arquivo} seleciona core e suas réguas`, () => {
    const r = selecionarPorArquivos([`.github/workflows/${arquivo}`]);
    assert.deepEqual(r.transversal, []);
    assert.deepEqual(r.suites, ['core']);
    assert.deepEqual(r.passos, [...new Set([...SUITES.core, ...extras])].filter((passo) => !ficaNoCI(passo)));
    assert.deepEqual(r.adiados, extras.filter(ficaNoCI));
    assert.ok(r.passos.length > 0);
  });
}

for (const arquivo of ['.github/workflows/issues-bot.yml', '.github/workflows/ci.yaml', '.github/CODEOWNERS']) {
  test(`arquivo GitHub sem mapa seguro ${arquivo} é transversal`, () => {
    exigeTransversal(selecionarPorArquivos([arquivo]), /transversal/);
  });
}

test('workflow e categoria temática mistos unem réguas sem duplicatas', () => {
  const r = selecionarPorArquivos(['public/js/map_campo.js', '.github/workflows/ci.yml']);
  assert.deepEqual(r.transversal, []);
  assert.deepEqual(r.suites, ['core', 'maps']);
  assert.ok(r.adiados.includes('eval:operacao-flavio'));
  for (const passo of ['eval:campo-contract', 'eval:release']) {
    assert.ok(r.passos.includes(passo), `perdeu ${passo}`);
  }
  assert.equal(new Set(r.passos).size, r.passos.length);
});

test('transversal continua valendo misto com workflow mapeado', () => {
  exigeTransversal(selecionarPorArquivos(['.github/workflows/ci.yml', 'yarn.lock']), /yarn\.lock/);
});

test('passo demorado só sai do hook se o CI tem quem o rode', () => {
  const semCI = lerExcecoes();
  for (const passo of CAROS) {
    assert.ok([...SUITES.fast, ...SUITES.deploy].includes(passo), `${passo} não existe nas suites`);
    assert.equal(SUITES.core.includes(passo), false, `${passo} é core e roda sempre`);
    for (const tipo of ['gpu', 'navegador']) assert.equal(Object.hasOwn(semCI[tipo], passo), false, `${passo} sairia do hook sem dono no CI`);
  }
  const r = selecionarPorArquivos(['public/js/map_piscina_treta.js']);
  assert.ok(r.adiados.includes('eval:piscina-trim'));
  assert.equal(r.passos.includes('eval:piscina-trim'), false);
});

test('vermelho declarado no staging não barra o push de quem não o causou', () => {
  const r = selecionarPorArquivos(['tools/eval/vm-presence-check.mjs']);
  assert.ok(r.passos.includes('eval:vm-presence'));
  assert.ok(r.adiados.includes('eval:vm-enquadramento-placar'));
  for (const passo of Object.keys(lerExcecoes().divida)) assert.equal(r.passos.includes(passo), false, passo);
});

test('passo que o CI não consegue rodar tem gatilho no hook', () => {
  for (const passo of Object.keys(lerExcecoes().gpu)) assert.ok(SO_LOCAL[passo], `${passo} não roda em lugar nenhum`);
  for (const [arquivo, passo] of [
    ['public/js/mode_operacao_flavio.js', 'eval:operacao-flavio:browser-gate'],
    ['public/js/tp/lobby.js', 'eval:ui-v3:lobby-flavio:gate'],
    ['public/js/glbchars.js', 'eval:tpanim3p'],
    ['public/js/main.js', 'eval:bootorcamento'],
  ]) {
    assert.ok(selecionarPorArquivos([arquivo]).passos.includes(passo), `${arquivo} não chama ${passo}`);
    assert.equal(selecionarPorArquivos(['public/js/game.js']).passos.includes(passo), false);
  }
});

test('core roda dois a dois e o resto em sequência', () => {
  const comandos = comandosDoRunner(['syntax', 'eval:release']);
  assert.deepEqual(comandos.map((args) => args.filter((arg) => !arg.startsWith('--json-out='))), [['--jobs=2', 'syntax'], ['eval:release']]);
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

test('mapa de workflows rejeita passo fantasma fora de fast e deploy', () => {
  assert.throws(
    () => validarMapaWorkflows({ '.github/workflows/ci.yml': ['eval:passo-fantasma'] }),
    /passo fantasma/,
  );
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
