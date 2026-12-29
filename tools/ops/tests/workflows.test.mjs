/* Os workflows que ligam a camada operacional ao CI têm contrato: sem estas linhas, a
   diagnose agendada, o aquecimento pós-deploy e o eval:boot no PR simplesmente deixam de
   existir sem nenhum vermelho (foi assim que eval:boot ficou quebrado na main por dias). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { casa } from '../../../scripts/ci/gatilho.mjs';
import { LIVESTOCK_CHECK_IDS, parseLivestockChecks } from '../../eval/sertao-livestock-runtime-check.mjs';

const wf = (n) => readFileSync(fileURLToPath(new URL(`../../../.github/workflows/${n}`, import.meta.url)), 'utf8');

/* 27/12/2026: o checkout ficou mudo até o teto do job (`decide` do #1855, `dco` do #1860). O actions/checkout só
   repete quando o git devolve erro, e sem estas variáveis o git espera para sempre. */
test('todo workflow de PR com checkout desiste de conexão muda em 60 s', () => {
  const pasta = fileURLToPath(new URL('../../../.github/workflows/', import.meta.url));
  const dePr = readdirSync(pasta).filter((n) => n.endsWith('.yml') && /^ {2}(pull_request(_target)?|merge_group):/m.test(wf(n)) && wf(n).includes('actions/checkout'));
  assert.ok(dePr.length >= 12, `só ${dePr.length} workflows de PR encontrados`);
  for (const n of dePr) assert.match(wf(n), /^env:\n {2}GIT_HTTP_LOW_SPEED_LIMIT: '1000'\n {2}GIT_HTTP_LOW_SPEED_TIME: '60'$/m, n);
});

test('ops-diag.yml: agendado e manual, navegador, artifact, issue em vermelho, fecha em verde, teto de tempo', () => {
  const s = wf('ops-diag.yml');
  assert.match(s, /schedule:\n\s+- cron: '/); assert.match(s, /workflow_dispatch:/);
  assert.match(s, /node tools\/ops\/diagnose\.mjs --browser --partida --sem-gpu --out=artifacts\/ops\/ci/);
  assert.match(s, /upload-artifact@[0-9a-f]{40}/); assert.match(s, /path: artifacts\/ops\/ci\//);
  assert.match(s, /codigo == '1'[\s\S]*gh issue (create|comment)/); assert.match(s, /codigo == '0'[\s\S]*gh issue close/);
  assert.match(s, /codigo == '78'[\s\S]*ops-diag inconclusivo/);
  assert.doesNotMatch(s, /codigo == '3'/, 'inconclusivo não pode mais ocupar o código de régua cega');
  const t = Number(/timeout-minutes: (\d+)/.exec(s)?.[1]); assert.ok(t > 0 && t <= 30, `timeout ${t}`);
  assert.doesNotMatch(s, /pull_request/, 'gatilho cego de fork não pode ligar a diagnose (eval:wfsecret)');
  assert.match(s, /issues: write/);
});

test('prod-watch.yml: aquece o edge depois do purge, só no deployment_status, sem virar incidente', () => {
  const s = wf('prod-watch.yml');
  const i = s.indexOf('purge_cache'); const j = s.indexOf('run: node tools/ops/aquecer.mjs');
  assert.ok(i > 0 && j > i, 'o aquecimento tem de vir DEPOIS do purge');
  const bloco = s.slice(s.lastIndexOf('- name:', j), j);
  assert.match(bloco, /if: github\.event_name == 'deployment_status'/); assert.match(bloco, /continue-on-error: true/);
});

test('portao-browser.yml: eval:boot e os cenários de navegador do selftest rodam no PR que toca o boot', () => {
  const s = wf('portao-browser.yml');
  assert.match(s, /run: npm run eval:boot/); assert.match(s, /run: node tools\/ops\/selftest\.mjs --so=navegador/);
  // O filtro saiu do `paths:` para scripts/ci/gatilho.mjs (job `decide`): o contrato é o mesmo.
  assert.match(s, /node scripts\/ci\/gatilho\.mjs portao/);
  for (const p of ['public/js/main.js', 'public/js/ops.js', 'src/pages/index.astro', 'tools/eval/boot-check.mjs', 'tools/ops/selftest.mjs']) assert.ok(casa('portao', p), `gatilho sem ${p}`);
});

/* O Sertão usa dois shards de IDs, não de qualidade: criação fica no perfil médio e ciclo
   de vida mantém juntos os checks que consomem as amostras médio+bajo. A união tem de ser
   EXATA, sem cancelamento do irmão em falha e sem colisão de artefatos. */
test('portao-browser.yml: Sertão em dois shards balanceados, cobertura exata e nenhum passo saiu', () => {
  const s = wf('portao-browser.yml');
  const jobs = {};
  let atual = null;
  for (const l of s.slice(s.indexOf('\njobs:\n')).split('\n').slice(2)) {
    const id = /^ {2}([\w-]+):\s*$/.exec(l);
    if (id) { atual = id[1]; jobs[atual] = ''; } else if (atual) jobs[atual] += `${l}\n`;
  }
  const PASSOS = ['npm run eval:grafite-atual', 'npm run eval:select', 'npm run eval:entrada', 'npm run eval:armas', 'npm run eval:boot', 'node tools/ops/selftest.mjs --so=navegador', 'npm run eval:sertao-livestock-runtime', 'npm run eval:grafite:ar'];
  const todos = Object.values(jobs).join('');
  for (const p of PASSOS) assert.ok(new RegExp(`run: ${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`).test(todos), `passo sumiu: ${p}`);
  const sertao = Object.entries(jobs).find(([, c]) => c.includes('run: npm run eval:sertao-livestock-runtime'));
  assert.ok(sertao, 'sem job com o Sertão');
  const corpo = sertao[1];
  assert.ok(!/run: npm run eval:(grafite|select|entrada|armas|boot)\b/.test(corpo), 'o Sertão divide job com o resto do portão');
  assert.match(corpo, /^ {4}needs: decide$/m);
  assert.match(corpo, /^ {4}if: needs\.decide\.outputs\.rodar == 'true' && needs\.decide\.outputs\.pronto != 'false' && !contains\(needs\.decide\.outputs\.fora, '\[sertao\]'\)$/m);
  assert.match(corpo, /^ {6}fail-fast: false$/m);
  assert.doesNotMatch(corpo, /^ {4}needs:.*\bportao\b/m, 'o Sertão espera o resto do portão');

  const shards = [...corpo.matchAll(/^ {10}- nome: ([\w-]+)\n {12}checks: (LG\d(?:,LG\d)*)$/gm)];
  assert.equal(shards.length, 2, 'o Sertão precisa de exatamente dois shards');
  const nomes = shards.map(m => m[1]);
  assert.equal(new Set(nomes).size, 2, 'artefatos precisam de nomes de shard distintos');
  const ids = shards.flatMap(m => m[2].split(','));
  assert.equal(new Set(ids).size, ids.length, 'um ID não pode rodar nos dois shards');
  assert.deepEqual([...ids].sort(), [...LIVESTOCK_CHECK_IDS].sort(), 'a união dos shards perdeu ou inventou um ID');
  for (const coupled of [['LG1', 'LG2', 'LG3'], ['LG4', 'LG5', 'LG6', 'LG7', 'LG8']]) {
    const owners = new Set(shards.filter(m => coupled.some(id => m[2].split(',').includes(id))).map(m => m[1]));
    assert.equal(owners.size, 1, `checks que compartilham amostras foram separados: ${coupled.join(',')}`);
  }
  assert.match(corpo, /ARTIFACT_DIR: artifacts\/sertao-astra\/livestock-runtime-\$\{\{ matrix\.shard\.nome \}\}/);
  assert.match(corpo, /name: sertao-livestock-runtime-\$\{\{ matrix\.shard\.nome \}\}/);
  assert.match(corpo, /path: artifacts\/sertao-astra\/livestock-runtime-\$\{\{ matrix\.shard\.nome \}\}\//);
  assert.match(jobs.portao, /^ {4}needs: \[decide, portao-fauna, portao-armas, portao-controles, portao-praca, portao-render, portao-core, portao-passe, portao-sem-dono, sertao\]$/m, 'agregação do portao mudou');

  const partes = JSON.parse(jobs['portao-passe'].match(/^ {8}parte: .* \|\| '(\[.*\])'\) \}\}$/m)?.[1] ?? '[]');
  const lotes = partes.filter(p => p !== 'medicao');
  assert.ok(partes.includes('medicao'), 'o passe perdeu a medição nominal');
  assert.ok(lotes.length > 0, 'o passe perdeu os mutantes');
  assert.deepEqual(lotes, lotes.map((_, i) => `${i + 1}/${lotes.length}`), 'lote de mutantes do passe faltando ou repetido');

  const todosDoRender = JSON.parse(jobs.decide.match(/^ {10}lotes='(\["medicao",.*\])'$/m)?.[1] ?? '[]');
  const daBaixa = todosDoRender.filter(p => p.startsWith('baixa ')).map(p => p.slice(6));
  const daAlta = todosDoRender.slice(1).filter(p => !p.startsWith('baixa '));
  for (const [nome, lotesDele] of [['do render', daAlta], ['da qualidade baixa', daBaixa]]) {
    assert.ok(lotesDele.length > 0, `o portão perdeu os mutantes ${nome}`);
    assert.deepEqual(lotesDele, lotesDele.map((_, i) => `${i + 1}/${lotesDele.length}`), `lote de mutantes ${nome} faltando ou repetido`);
  }
  const acordam = new RegExp(jobs.decide.match(/^ {10}RENDER: '(.*)'$/m)?.[1] ?? '$^');
  const regua = ['render-check', 'render-baixa-check'].map(n => readFileSync(new URL(`../../eval/${n}.mjs`, import.meta.url), 'utf8')).join('\n');
  const quebrados = [...regua.matchAll(/= \/\\\/js\\\/([\w-]+)\\\.js\/|, [A-Z]+ = \/\\\/js\\\/([\w-]+)\\\.js\//g)].map(m => m[1] ?? m[2]);
  assert.ok(quebrados.length >= 4, 'não achei os arquivos que os mutantes do render quebram');
  for (const nome of quebrados) assert.match(`public/js/${nome}.js`, acordam, `PR que muda ${nome}.js não acorda os mutantes do render`);
  for (const nome of ['render-check', 'render-baixa-check']) assert.match(`tools/eval/${nome}.mjs`, acordam);
  const apoio = [...regua.matchAll(/from '\.\/(lib\/[\w-]+\.mjs)'/g)].map(m => m[1]);
  assert.ok(apoio.length >= 2, 'não achei os arquivos de apoio das réguas do render');
  for (const nome of apoio) assert.match(`tools/eval/${nome}`, acordam, `PR que muda ${nome} não acorda os mutantes do render`);

  for (const [nome, corpoJob] of Object.entries(jobs)) {
    if (!/run: npm run eval:/.test(corpoJob)) continue;
    assert.match(corpoJob, /CHROME_BIN=/, `${nome} roda eval:* sem resolver o CHROME_BIN`);
  }
});

test('sertao-livestock-runtime: default cobre tudo, CSV seleciona IDs e filtro inválido falha antes do Chrome', () => {
  assert.deepEqual(parseLivestockChecks([]), LIVESTOCK_CHECK_IDS);
  assert.deepEqual(parseLivestockChecks(['--mutante=patas-paradas']), LIVESTOCK_CHECK_IDS);
  assert.deepEqual(parseLivestockChecks(['--checks=LG2, LG1']), ['LG1', 'LG2']);
  assert.throws(() => parseLivestockChecks(['--checks=LG1,LG1']), /Checks repetidos: LG1/);

  const temp = mkdtempSync(join(tmpdir(), 'livestock-checks-'));
  const artifacts = join(temp, 'nao-deve-existir');
  try {
    const cli = fileURLToPath(new URL('../../eval/sertao-livestock-runtime-check.mjs', import.meta.url));
    const child = spawnSync(process.execPath, [cli, '--checks=LG1,LG99'], {
      encoding: 'utf8', timeout: 15000,
      env: { ...process.env, ARTIFACT_DIR: artifacts, CHROME_BIN: '/nonexistent-livestock-chrome' },
    });
    assert.equal(child.error, undefined);
    assert.equal(child.status, 1);
    assert.match(child.stderr, /Checks desconhecidos: LG99/);
    assert.doesNotMatch(child.stderr, /nonexistent-livestock-chrome/, 'o filtro inválido tentou abrir o Chrome');
    assert.equal(existsSync(artifacts), false, 'o filtro inválido criou artefato antes de validar');
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test('package.json: ops:aquecer existe e aponta para o script', () => {
  const pkg = JSON.parse(readFileSync(fileURLToPath(new URL('../../../package.json', import.meta.url)), 'utf8'));
  assert.equal(pkg.scripts['ops:aquecer'], 'node tools/ops/aquecer.mjs');
});

/* O smoke em dois jobs paralelos (14/10/2026): o roteiro desktop do chat custa ~14,5 min dos
   12,7 a 27,7 do job inteiro. A partição tem de ser EXATA: a mesma string no `--grep` de um
   job e no `--grep-invert` do outro, e os três specs presentes. Teste que caísse entre os dois
   filtros sumiria do CI sem vermelho nenhum. */
test('smoke-web.yml: chat desktop em job próprio, partição exata, nenhum spec saiu', () => {
  const s = wf('smoke-web.yml');
  const execs = [...s.matchAll(/run: npx playwright test ([^\n]+)/g)].map((m) => m[1]);
  assert.ok(execs.length >= 2, 'o smoke ainda roda num job só');
  const SPECS = ['tests/smoke/web-smoke.spec.js', 'tests/smoke/web-assets.spec.js', 'tests/smoke/chat-sala.spec.js'];
  for (const spec of SPECS) assert.ok(execs.some((e) => e.includes(spec)), `spec sumiu: ${spec}`);
  const grep = execs.map((e) => /--grep "([^"]+)"/.exec(e)?.[1]).filter(Boolean);
  const invert = execs.map((e) => /--grep-invert "([^"]+)"/.exec(e)?.[1]).filter(Boolean);
  assert.equal(grep.length, 1, 'um job, e só um, filtra o chat desktop');
  assert.deepEqual(invert, grep, 'o --grep-invert do outro job tem de ser a mesma string do --grep');
  const comGrep = execs.find((e) => e.includes('--grep "'));
  assert.ok(comGrep.includes('tests/smoke/chat-sala.spec.js'), 'o --grep do chat desktop não roda o chat-sala.spec.js');
  const comInvert = execs.find((e) => e.includes('--grep-invert'));
  for (const spec of SPECS) assert.ok(comInvert.includes(spec), `o job do --grep-invert perdeu ${spec}`);
  for (const e of execs) assert.match(e, /--config=playwright\.smoke\.config\.mjs/);
});

test('smoke-web.yml: a espera pela prévia cobre a mais lenta medida e não prende o runner por 15 min', () => {
  const s = wf('smoke-web.yml'), i = s.indexOf('Aguarda URL sticky do Cloudflare'), passo = s.slice(i, s.indexOf('- name:', i + 1));
  const voltas = Number(/seq 1 (\d+)\)/.exec(passo)?.[1]), pausas = [...passo.matchAll(/sleep (\d+)/g)].map((m) => Number(m[1])), pausa = Math.min(...pausas);
  assert.equal(pausas.length, 2, 'a volta espera sem comentário e com a prévia ainda fechada');
  assert.ok(voltas * pausa >= 340 && voltas * pausa <= 420, `espera de ${voltas * pausa} s`);
});

test('ci.yml: robots aceita só status 1 com a cláusula documentada', () => {
  const ci = wf('ci.yml');
  const inicio = ci.indexOf('          output=$(mktemp)');
  const fim = ci.indexOf('          node tools/eval/perfil-abas-check.mjs', inicio);
  const bloco = ci.slice(inicio, fim).replace(
    'node tools/eval/rotas-check.mjs --dist --mutante=robots',
    'bash -c \'printf "%s\\n" "$ROBOTS_OUT"; exit "$ROBOTS_STATUS"\'',
  );
  assert.ok(inicio >= 0 && fim > inicio, 'wrapper de status do robots ausente');
  const clausula = '/jogar/multiplayer: robots "index, follow" com indexavel=false';
  const executar = (status, out) => spawnSync('bash', ['-c', bloco], {
    encoding: 'utf8',
    env: { ...process.env, ROBOTS_STATUS: String(status), ROBOTS_OUT: out },
  });
  assert.equal(executar(1, clausula).status, 0, 'status 1 com a cláusula deve passar');
  assert.equal(executar(0, clausula).status, 1, 'status 0 significa mutante sobrevivente');
  assert.equal(executar(1, 'crash sem cláusula').status, 1, 'status 1 sem cláusula deve falhar');
  assert.equal(executar(2, clausula).status, 2, 'erro de infraestrutura preserva seu status');
});

test('.devcontainer/Dockerfile: o ambiente anunciado instala ffprobe para eval:redesign', () => {
  const s = readFileSync(fileURLToPath(new URL('../../../.devcontainer/Dockerfile', import.meta.url)), 'utf8');
  assert.match(s, /apt-get install -y --no-install-recommends ffmpeg/);
});
