import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { GH_TOKEN_FALSO, githubFalso, REPO, tituloRun } from './api-falsa.mjs';
import { passo, roda, WORKFLOW } from './passos.mjs';
import { conferirTentativas } from '../tentativas.mjs';

const FERRAMENTAS = fileURLToPath(new URL('../../../..', import.meta.url));
const SHA = '0123456789abcdef0123456789abcdef01234567';
const OUTRO = 'fedcba9876543210fedcba9876543210fedcba98';
const run = (n, sha = OUTRO, extra = {}) => ({ id: 9000 + n, run_number: n, display_title: tituloRun(sha), status: 'completed', conclusion: 'failure', ...extra });

async function confere(t, runs, { proprio, ajusta, sha = SHA } = {}) {
  const gh = await githubFalso({ runs, ajusta });
  t.after(gh.fecha);
  const eu = proprio ?? gh.dispara(sha);
  const env = {
    PATH: process.env.PATH, FERRAMENTAS, SHA: sha, GH_TOKEN: GH_TOKEN_FALSO, GITHUB_API_URL: gh.url, GITHUB_REPOSITORY: REPO,
    GITHUB_RUN_ID: String(eu.id), GITHUB_RUN_NUMBER: String(eu.run_number),
  };
  const r = await roda(passo('Confere que o commit não teve outro run'), { cwd: process.cwd(), env });
  assert.ok(!r.saida.includes(GH_TOKEN_FALSO));
  return { ...r, gh };
}

test('primeiro run do commit, depois de runs de outros commits: passa e lê todas as páginas', async (t) => {
  const r = await confere(t, Array.from({ length: 250 }, (_, i) => run(i + 1)));
  assert.equal(r.codigo, 0, r.saida);
  assert.match(r.saida, /runs de cf-staging-version\.yml: 251, sem lacuna até o #251; nenhum anterior para 0123/);
  assert.deepEqual(r.gh.estado.trafego, [1, 2, 3].map((p) => `GET /repos/${REPO}/actions/workflows/cf-staging-version.yml/runs?per_page=100&page=${p}`));
});

test('run anterior do mesmo commit, em qualquer estado ou conclusão, recusa', async (t) => {
  for (const [status, conclusion] of [['completed', 'success'], ['completed', 'failure'], ['completed', 'cancelled'], ['completed', 'skipped'],
    ['queued', null], ['in_progress', null], ['waiting', null], ['pending', null]]) {
    const runs = [run(1), run(2, SHA, { status, conclusion }), ...Array.from({ length: 150 }, (_, i) => run(i + 3))];
    const r = await confere(t, runs);
    assert.equal(r.codigo, 1, r.saida);
    assert.match(r.saida, new RegExp(`o commit ${SHA} já teve o run #2 \\(${status}, ${conclusion ?? 'sem conclusão'}\\); uma tentativa por commit aprovado`), status);
  }
});

test('título que só contém o commit não é tentativa dele: aquela entrada parou antes do token', async (t) => {
  for (const titulo of [`cf-staging-version ${OUTRO} ${SHA}`, `cf-staging-version ${SHA.toUpperCase()}`, `cf-staging-version ${SHA} `, `outro nome ${SHA}`]) {
    const r = await confere(t, [run(1, OUTRO, { display_title: titulo })]);
    assert.equal(r.codigo, 0, `${titulo}: ${r.saida}`);
  }
});

test('um run posterior do mesmo commit, ainda na fila, não barra o anterior', async (t) => {
  const gh = [run(1)];
  const eu = run(2, SHA, { status: 'in_progress', conclusion: null });
  const r = await confere(t, [...gh, eu, run(3, SHA, { status: 'pending', conclusion: null })], { proprio: eu });
  assert.equal(r.codigo, 0, r.saida);
  assert.match(r.saida, /sem lacuna até o #2/);
});

test('run de outro workflow na resposta recusa, mesmo tapando uma lacuna', async (t) => {
  const r = await confere(t, [run(1, OUTRO, { workflow_id: 777 })]);
  assert.equal(r.codigo, 1, r.saida);
  assert.match(r.saida, /a lista trouxe o run #1 de outro workflow \(777, este é 4242\); leitura não confiável/);
  const semId = await confere(t, [run(1, OUTRO, { workflow_id: null })]);
  assert.equal(semId.codigo, 1, semId.saida);
  assert.match(semId.saida, /workflow_id e display_title são obrigatórios/);
});

test('run apagado antes deste, de qualquer commit, recusa: pode ter enviado', async (t) => {
  const r = await confere(t, [run(1), run(3)]);
  assert.equal(r.codigo, 1, r.saida);
  assert.match(r.saida, /faltam os runs #2 antes deste \(#4\); um run apagado pode ter enviado o commit/);
  const semInicio = await confere(t, Array.from({ length: 7 }, (_, i) => run(i + 6)));
  assert.equal(semInicio.codigo, 1);
  assert.match(semInicio.saida, /faltam os runs #1, #2, #3, #4, #5\.\.\. antes deste \(#13\)/);
});

test('a lista precisa trazer este run, com o run-name do commit', async (t) => {
  const ausente = await confere(t, [run(1)], { proprio: run(2, SHA) });
  assert.equal(ausente.codigo, 1);
  assert.match(ausente.saida, /a lista não traz este run \(9002, #2\)/);
  const numero = await confere(t, [run(1), run(2, SHA)], { proprio: { id: 9002, run_number: 3 } });
  assert.equal(numero.codigo, 1);
  assert.match(numero.saida, /a lista não traz este run \(9002, #3\)/);
  for (const display_title of ['cf-staging-version', `cf-staging-version ${SHA} `, `Deploy ${SHA}`, SHA]) {
    const eu = run(2, SHA, { display_title });
    const r = await confere(t, [run(1), eu], { proprio: eu });
    assert.equal(r.codigo, 1, display_title);
    assert.match(r.saida, /o run-name não identifica o commit/, display_title);
  }
});

test('resposta fora do formato, total incoerente ou paginação instável recusam', async (t) => {
  const casos = [
    [(j) => ({ ...j, total_count: j.total_count + 1 }), /3 runs lidos, 4 declarados/],
    [(j) => ({ ...j, total_count: j.total_count - 1 }), /3 runs lidos, 2 declarados/],
    [(j) => ({ ...j, total_count: 1001 }), /1001 runs, acima de 1000/],
    [(j) => ({ total_count: j.total_count, runs: j.workflow_runs }), /página 1 dos runs de cf-staging-version\.yml fora do formato/],
    [(j) => ({ ...j, workflow_runs: j.workflow_runs.map(({ display_title, ...r }) => r) }), /run fora do formato/],
    [(j) => ({ ...j, workflow_runs: j.workflow_runs.map((r) => ({ ...r, run_number: String(r.run_number) })) }), /run fora do formato/],
    [(j) => ({ ...j, workflow_runs: [...j.workflow_runs, j.workflow_runs[0]] }), /repetiu o run/],
    [(j) => ({ ...j, workflow_runs: j.workflow_runs.map((r) => ({ ...r, run_number: 1 })) }), /repetiu o run/],
  ];
  for (const [ajusta, erro] of casos) {
    const r = await confere(t, [run(1), run(2)], { ajusta });
    assert.equal(r.codigo, 1, `${erro}: ${r.saida}`);
    assert.match(r.saida, erro);
  }
  const muitos = await confere(t, Array.from({ length: 150 }, (_, i) => run(i + 1)), { ajusta: (j, p) => ({ ...j, total_count: j.total_count + (p > 1 ? 1 : 0) }) });
  assert.equal(muitos.codigo, 1, muitos.saida);
  assert.match(muitos.saida, /total_count dos runs mudou durante a leitura \(151 -> 152\); leitura não confiável/);
  const longa = Array.from({ length: 101 }, (_, i) => ({ id: i + 1, run_number: i + 1, display_title: 'x' }));
  await assert.rejects(conferirTentativas({ api: 'https://api.github.com', repo: REPO, token: 't', sha: SHA, runId: '1', runNumber: '1',
    buscar: async () => Response.json({ total_count: 101, workflow_runs: longa }) }), /trouxe 101 runs, acima de 100/);
  await assert.rejects(conferirTentativas({ api: 'https://api.github.com', repo: REPO, token: 't', sha: SHA, runId: '1', runNumber: '1',
    buscar: async () => Response.json({ message: 'Resource not accessible by integration' }, { status: 403 }) }), /fora do formato \(HTTP 403\)/);
});

test('entradas fora do formato recusam antes de qualquer pedido', async () => {
  const base = { api: 'https://api.github.com', repo: REPO, token: 't', sha: SHA, runId: '9001', runNumber: '1', buscar: () => { throw new Error('pedido'); } };
  for (const [extra, erro] of [
    [{ sha: SHA.toUpperCase() }, /40 hex/], [{ sha: '' }, /40 hex/], [{ api: 'http://api.github.com' }, /GITHUB_API_URL/],
    [{ api: 'http://127.0.0.2:1' }, /GITHUB_API_URL/], [{ repo: 'a/b/c' }, /GITHUB_REPOSITORY/], [{ runId: '0' }, /inteiros/],
    [{ runNumber: '1.5' }, /inteiros/], [{ runNumber: undefined }, /inteiros/], [{ token: '' }, /GH_TOKEN/],
  ]) await assert.rejects(conferirTentativas({ ...base, ...extra }), erro);
});

test('o workflow nomeia o run pelo commit, lê os runs só com leitura e confere antes de qualquer segredo', () => {
  const texto = readFileSync(WORKFLOW, 'utf8');
  assert.match(texto, /^run-name: cf-staging-version \$\{\{ inputs\.sha \}\}$/m);
  assert.match(texto, /^permissions:\n {2}contents: read\n {2}actions: read\n\n/m);
  const passoRuns = texto.indexOf('- name: Confere que o commit não teve outro run');
  assert.ok(passoRuns > 0 && passoRuns < texto.indexOf('secrets.'), 'o histórico de runs precisa ser lido antes de qualquer segredo');
  assert.doesNotMatch(texto, /VERSAO_BASE/);
  assert.match(passo('Confere que o commit não teve outro run'), /tentativas\.mjs" --sha="\$SHA"/);
});
