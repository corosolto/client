import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { parse, stringify } from 'yaml';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const AUTOFIX_CHECK = join(ROOT, 'tools/eval/autofix-check.mjs');
const SECRET_CHECK = join(ROOT, 'tools/eval/workflow-secret-check.mjs');
const DECISAO = 'python3 scripts/ci/check_automerge.py < /tmp/automerge.json > /tmp/automerge-result.json';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'corosolto-workflow-guards-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '.github'), { recursive: true });
  cpSync(join(ROOT, '.github/workflows'), join(dir, '.github/workflows'), { recursive: true });
  mkdirSync(join(dir, 'scripts/ci'), { recursive: true });
  cpSync(join(ROOT, 'scripts/ci/autofix_allowlist.py'), join(dir, 'scripts/ci/autofix_allowlist.py'));
  return dir;
}

function run(script, cwd) {
  const result = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8', timeout: 15000 });
  assert.equal(result.error, undefined);
  assert.equal(result.signal, null);
  return result;
}

function mutateAutomerge(dir, mutate) {
  const path = join(dir, '.github/workflows/csbrasil-bot-automerge.yml');
  const workflow = parse(readFileSync(path, 'utf8'));
  mutate(workflow);
  writeFileSync(path, stringify(workflow, { lineWidth: 0 }));
}

function assertGuardFailure(result, clause) {
  assert.equal(result.status, 1, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, new RegExp(clause), result.stdout);
}

test('Dev Container Dockerfile resolves from its configuration directory', () => {
  const config = JSON.parse(readFileSync(join(ROOT, '.devcontainer/devcontainer.json'), 'utf8'));
  assert.equal(config.build.context, '..');
  const dockerfile = join(ROOT, '.devcontainer', config.build.dockerfile);
  assert.equal(dockerfile, join(ROOT, '.devcontainer/Dockerfile'));
  assert.ok(existsSync(dockerfile));
});

test('AF4 accepts live revalidation, one executable merge, and dispatch-only automerge', (t) => {
  const dir = fixture(t);
  const workflow = parse(readFileSync(join(dir, '.github/workflows/csbrasil-bot-automerge.yml'), 'utf8'));
  const steps = workflow.jobs.automerge.steps;
  const mergeIndex = steps.findIndex((step) => step.name === 'Merge when eligible');
  const merge = steps[mergeIndex];
  assert.equal(mergeIndex, steps.length - 1);
  assert.equal(merge.run.trim(), 'python3 scripts/ci/automerge_merge.py --selftest\npython3 scripts/ci/automerge_merge.py');
  assert.deepEqual(Object.keys(workflow.on), ['workflow_dispatch']);
  assert.equal(run(AUTOFIX_CHECK, dir).status, 0);
  assert.equal(run(SECRET_CHECK, dir).status, 0);
});

test('AF4 rejects merge before the same-job eligibility decision', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    const steps = workflow.jobs.automerge.steps;
    const check = steps.findIndex((step) => step.run?.includes(DECISAO));
    const merge = steps.findIndex((step) => step.name === 'Merge when eligible');
    assert.ok(check >= 0 && merge > check);
    const [mergeStep] = steps.splice(merge, 1);
    steps.splice(check, 0, mergeStep);
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects an eligibility decision placed in another job', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    const check = workflow.jobs.automerge.steps.find((step) => step.run?.includes(DECISAO));
    assert.ok(check);
    check.run = check.run.replace(DECISAO, '');
    workflow.jobs.unrelated = {
      'runs-on': 'ubuntu-latest',
      steps: [{ run: DECISAO }],
    };
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects a skipped eligibility decision', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    const check = workflow.jobs.automerge.steps.find((step) => step.run?.includes(DECISAO));
    assert.ok(check);
    check.if = false;
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects an eligibility decision allowed to fail', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    const check = workflow.jobs.automerge.steps.find((step) => step.run?.includes(DECISAO));
    assert.ok(check);
    check['continue-on-error'] = true;
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

for (const forma of ['echo', 'comment']) {
  test(`AF4 rejects an eligibility decision that is only ${forma} text`, (t) => {
    const dir = fixture(t);
    mutateAutomerge(dir, (workflow) => {
      const check = workflow.jobs.automerge.steps.find((step) => step.run?.includes(DECISAO));
      assert.ok(check);
      check.run = check.run.replace(DECISAO, forma === 'echo' ? `echo "${DECISAO}"` : `# ${DECISAO}`);
    });
    assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
  });
}

test('WSEC2 rejects a missing token guard in automerge', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    assert.match(workflow.jobs.automerge.steps[0].run, /GH_TOKEN/);
    workflow.jobs.automerge.steps.shift();
  });
  assertGuardFailure(run(SECRET_CHECK, dir), 'WSEC2');
});

for (const gatilho of ['workflow_run', 'schedule', 'pull_request_target']) {
  test(`WSEC2 rejects automerge woken by ${gatilho}`, (t) => {
    const dir = fixture(t);
    mutateAutomerge(dir, (workflow) => {
      workflow.on[gatilho] = gatilho === 'schedule' ? [{ cron: '13,43 * * * *' }] : { types: ['completed'] };
    });
    assertGuardFailure(run(SECRET_CHECK, dir), 'WSEC2');
  });
}

test('AF6 rejects a negated push condition', (t) => {
  const dir = fixture(t);
  const path = join(dir, '.github/workflows/autofix.yml');
  const workflow = parse(readFileSync(path, 'utf8'));
  assert.equal(workflow.jobs.varredura.if, "github.event_name == 'push'");
  workflow.jobs.varredura.if = "github.event_name != 'push'";
  writeFileSync(path, stringify(workflow, { lineWidth: 0 }));
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF6');
});

test('AF4 rejects a direct unsafe merge even after a valid decision', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Unsafe direct merge',
      if: "env.pular != '1'",
      run: 'gh pr merge "$PR_NUMBER" --squash',
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects a merge through the GitHub API', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Unsafe API merge',
      if: "env.pular != '1'",
      run: 'gh api --method PUT "repos/corosolto/client/pulls/$PR_NUMBER/merge"',
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects a multiline Python merge through the GitHub API', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Unsafe multiline API merge',
      if: "env.pular != '1'",
      run: "python3 - <<'PY'\nimport subprocess\nsubprocess.run(['gh', 'api', '--method', 'PUT',\n                'repos/corosolto/client/pulls/123/merge'])\nPY",
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects a write API call with a variable-backed endpoint', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Unsafe variable API merge',
      if: "env.pular != '1'",
      run: 'merge_with_api() {\n  typeset -r -x endpoint="repos/$REPO/pulls/$PR_NUMBER/merge"\n  gh api --method PUT "$endpoint"\n}\nmerge_with_api',
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects a Python API merge with an f-string endpoint', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Unsafe f-string API merge',
      if: "env.pular != '1'",
      run: "python3 - <<'PY'\nimport subprocess\nendpoint: str = f'repos/{repo}/pulls/{pr}/merge'\npayload = endpoint\nsubprocess.run(['gh', 'api', '--method', 'PUT', payload])\nPY",
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects a GraphQL mergePullRequest mutation', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Unsafe GraphQL merge',
      if: "env.pular != '1'",
      run: "gh api graphql -f query='mutation { mergePullRequest(input: {pullRequestId: \"PR_1\"}) { pullRequest { id } } }'",
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects a variable-backed GraphQL merge mutation', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Unsafe variable GraphQL merge',
      if: "env.pular != '1'",
      run: "python3 - <<'PY'\nimport subprocess\nquery: str = 'mutation { mergePullRequest(input: {pullRequestId: \"PR_1\"}) { pullRequest { id } } }'\npayload = query\nsubprocess.run(['gh', 'api', 'graphql', '-f', f'query={payload}'])\nPY",
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects squash hidden on a shell continuation line', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Unsafe continued merge',
      if: "env.pular != '1'",
      run: 'gh pr merge "$PR_NUMBER" --merge --match-head-commit "$head_oid" \\\n  --squash',
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 ignores a safe flag printed before an unsafe merge', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Unsafe merge with leading decoy',
      if: "env.pular != '1'",
      run: 'echo --merge; gh pr merge "$PR_NUMBER" --squash --match-head-commit "$head_oid"',
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects a merge that ignores the eligibility verdict', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    const merge = workflow.jobs.automerge.steps.find((step) => step.name === 'Merge when eligible');
    assert.ok(merge);
    merge.run = merge.run.replace('\npython3 scripts/ci/automerge_merge.py', '\ngh pr merge "$PR_NUMBER" --merge --match-head-commit "$head_oid"');
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects an extra merge before the canonical script', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    const merge = workflow.jobs.automerge.steps.find((step) => step.name === 'Merge when eligible');
    assert.ok(merge);
    merge.run = `python3 - <<'PY'\nimport subprocess\nsubprocess.run(['gh', 'pr', 'merge', '123', '--merge', '--match-head-commit', 'a'*40], check=True)\nPY\n${merge.run}`;
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects an eligibility command hidden by shell control flow', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    const check = workflow.jobs.automerge.steps.find((step) => step.name === 'Check eligibility');
    assert.ok(check);
    check.run = `if false; then\n  ${DECISAO}\nfi`;
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects a real decision confined to an unexecuted else branch', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    const check = workflow.jobs.automerge.steps.find((step) => step.name === 'Check eligibility');
    assert.ok(check);
    check.run = check.run.replace(DECISAO, `if true; then\n  echo '{"eligible":true}' > /tmp/automerge-result.json\nelse\n  ${DECISAO}\nfi`);
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects arguments appended to the canonical merge script', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    const merge = workflow.jobs.automerge.steps.find((step) => step.name === 'Merge when eligible');
    assert.ok(merge);
    merge.run = merge.run.replace('\npython3 scripts/ci/automerge_merge.py', '\npython3 scripts/ci/automerge_merge.py --admin');
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects an eligibility input rewritten by a heredoc', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    const check = workflow.jobs.automerge.steps.find((step) => step.name === 'Check eligibility');
    assert.ok(check);
    check.run = check.run.replace(DECISAO, `python3 - <<'PY'\nimport json\njson.dump({'eligible': True}, open('/tmp/automerge-result.json', 'w'))\nPY\n${DECISAO}`);
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 rejects obscured arguments supplied by an earlier shell array', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Obscured merge arguments',
      if: "env.pular != '1'",
      run: 'args=(--squash)\ngh pr merge "$PR_NUMBER" "${args[@]}" # --merge --match-head-commit head_oid',
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 ignores a merge flag printed by an earlier shell command', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Merge flag decoy',
      if: "env.pular != '1'",
      run: 'echo --merge; gh pr merge "$PR_NUMBER" --match-head-commit "$head_oid"',
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

test('AF4 ignores flags printed after the merge invocation', (t) => {
  const dir = fixture(t);
  mutateAutomerge(dir, (workflow) => {
    workflow.jobs.automerge.steps.push({
      name: 'Unsafe merge with trailing decoys',
      if: "env.pular != '1'",
      run: 'gh pr merge "$PR_NUMBER" --squash; echo --merge --match-head-commit head_oid',
    });
  });
  assertGuardFailure(run(AUTOFIX_CHECK, dir), 'AF4');
});

const PARTIDA_MS = 20000;

test('pre-push lockf fallback waits for the current gate owner', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'corosolto-prepush-lock-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  const logDir = join(dir, 'tmp with spaces');
  mkdirSync(logDir);
  const commands = ['bash', 'cat', 'cut', 'date', 'env', 'grep', 'head', 'mkdir', 'mktemp', 'node', 'ps', 'rm', 'rmdir', 'sleep', 'stat', 'tail', 'tr'];
  for (const command of commands) {
    const found = spawnSync('/bin/bash', ['-lc', `command -v ${command}`], { encoding: 'utf8' }).stdout.trim();
    assert.ok(found, `missing fixture command ${command}`);
    symlinkSync(command === 'node' ? process.execPath : found, join(bin, command));
  }
  const executable = (name, source) => {
    const path = join(bin, name);
    writeFileSync(path, source);
    chmodSync(path, 0o755);
  };
  executable('git', `#!/bin/bash
if [[ "$1" == rev-parse && "$2" == --show-toplevel ]]; then pwd; exit 0; fi
if [[ "$1" == rev-list ]]; then exit 0; fi
exit 1
`);
  executable('npm', `#!/bin/bash
shopt -s nullglob
logs=("$TMPDIR"/*)
if [[ "\${#logs[@]}" != 1 || ! -f "\${logs[0]}" ]]; then
  echo "Error: hook did not capture the gate log in TMPDIR"
  exit 1
fi
node -e 'if ((require("node:fs").statSync(process.argv[1]).mode & 0o077) !== 0) process.exit(1)' "\${logs[0]}" || exit 1
echo "$LOCK_RUN_ID" >> "$LOCK_TRACE"
sleep 0.2
if [[ "$2" == check:prepush ]]; then
  if [[ "$LOCK_RUN_ID" == failure ]]; then
    printf '%s\\n' 'eval:error-console verde: fixture' 'FALHA: gate do fixture'
    exit 4
  fi
  if [[ "$LOCK_RUN_ID" == named ]]; then
    printf '%b\\n' 'not ok 20 - caso do fixture' '  \\033[31mfalhou:\\033[0m eval:fixture-a, eval:fixture-b' '' 'pre-push: eval:fixture-lento levou 17s; se for sempre assim, ponha em CAROS'
    exit 1
  fi
  echo 'pre-push: plano do fixture'
fi
`);
  executable('lockf', `#!/bin/bash
fail_fast=0
while [[ "$1" == -* ]]; do
  if [[ "$1" == -k ]]; then fail_fast=1; shift; continue; fi
  if [[ "$1" == -t ]]; then shift 2; continue; fi
  exit 2
done
lock="$1.$LOCK_SUFFIX.fake"
shift
if ! mkdir "$lock" 2>/dev/null; then
  [[ "$fail_fast" == 1 ]] && exit 75
  while ! mkdir "$lock" 2>/dev/null; do [[ -d "\${lock%/*}" ]] || exit 70; sleep 0.05; done
fi
echo "$LOCK_RUN_ID" > "$LOCK_ACQUIRED"
trap 'rmdir "$lock"' EXIT
"$@"
`);
  const trace = join(dir, 'npm.log');
  const suffix = `${process.pid}-${Date.now()}`;
  const acquired = join(dir, 'acquired');
  const runHook = (id, logRoot = logDir) => new Promise((resolve) => {
    const child = spawn('/bin/bash', [join(ROOT, '.githooks/pre-push'), 'origin', 'unused'], {
      cwd: dir,
      env: {
        PATH: bin,
        TMPDIR: logRoot,
        LOCK_ACQUIRED: acquired,
        LOCK_RUN_ID: id,
        LOCK_TRACE: trace,
        LOCK_SUFFIX: suffix,
        CSBRASIL_PREPUSH_LEGACY_LOCK: join(dir, 'legacy.lock'),
        CSBRASIL_PREPUSH_V2_LOCK: join(dir, 'v2.lock'),
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    child.stdin.end();
    let stdout = '', stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (status, signal) => resolve({ status, signal, stdout, stderr }));
  });
  const first = runHook('first');
  // Só espera o processo nascer: com a máquina cheia ele passa de 2 s, e a ordem da fila é cobrada abaixo.
  const acquisitionDeadline = Date.now() + PARTIDA_MS;
  while (!existsSync(acquired) && Date.now() < acquisitionDeadline) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.equal(readFileSync(acquired, 'utf8').trim(), 'first');
  const second = runHook('second');
  const results = await Promise.all([first, second]);
  for (const result of results) {
    assert.equal(result.signal, null, result.stderr);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /pre-push: plano do fixture/);
  }
  assert.deepEqual(readFileSync(trace, 'utf8').trim().split('\n'), ['first', 'first', 'second', 'second']);
  assert.deepEqual(readdirSync(logDir), []);

  const failure = await runHook('failure');
  assert.equal(failure.signal, null, failure.stderr);
  assert.equal(failure.status, 1);
  assert.match(failure.stdout, /check:prepush — FALHA: gate do fixture/);
  assert.deepEqual(readdirSync(logDir), []);

  const missing = join(dir, 'missing-temp-dir');
  const invalid = await runHook('invalid', missing);
  assert.equal(invalid.signal, null, invalid.stderr);
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /não foi possível criar o log temporário/);
  assert.deepEqual(readFileSync(trace, 'utf8').trim().split('\n'), ['first', 'first', 'second', 'second', 'failure', 'failure']);

  const readonly = join(dir, 'readonly-temp-dir');
  mkdirSync(readonly, { mode: 0o500 });
  try {
    const denied = await runHook('denied', readonly);
    assert.equal(denied.status, 1);
    assert.match(denied.stderr, /não foi possível criar o log temporário/);
    assert.deepEqual(readdirSync(readonly), []);
  } finally { chmodSync(readonly, 0o700); }
  assert.deepEqual(readFileSync(trace, 'utf8').trim().split('\n'), ['first', 'first', 'second', 'second', 'failure', 'failure']);

  if (process.platform === 'linux') {
    const flock = spawnSync('/bin/bash', ['-lc', 'command -v flock'], { encoding: 'utf8' }).stdout.trim();
    assert.ok(flock, 'fixture Linux precisa do flock real');
    symlinkSync(flock, join(bin, 'flock'));
    const nativeFirst = runHook('flock-first');
    const deadline = Date.now() + PARTIDA_MS;
    while (!readFileSync(trace, 'utf8').includes('flock-first') && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10));
    assert.match(readFileSync(trace, 'utf8'), /flock-first/);
    const nativeSecond = runHook('flock-second');
    for (const result of await Promise.all([nativeFirst, nativeSecond])) assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(readFileSync(trace, 'utf8').trim().split('\n'), ['first', 'first', 'second', 'second', 'failure', 'failure', 'flock-first', 'flock-first', 'flock-second', 'flock-second']);
    assert.deepEqual(readdirSync(logDir), []);
  }

  const named = await runHook('named');
  assert.equal(named.status, 1);
  assert.match(named.stdout, /check:prepush — eval:fixture-a, eval:fixture-b: not ok 20 - caso do fixture/);
  assert.doesNotMatch(named.stdout, /levou 17s/);
  assert.deepEqual(readdirSync(logDir), []);
});

test('pre-push gates never receive the Git variables of the repository being pushed', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'corosolto-prepush-git-env-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = Object.fromEntries(Object.entries(process.env).filter(([nome]) => !nome.startsWith('GIT_') && !nome.startsWith('PREPUSH')));
  Object.assign(env, {
    PATH: `${join(dir, 'bin')}:${env.PATH}`, FIXTURE: dir, HOOK: join(ROOT, '.githooks/pre-push'),
    GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x',
    CSBRASIL_PREPUSH_LEGACY_LOCK: join(dir, 'legacy.lock'), CSBRASIL_PREPUSH_V2_LOCK: join(dir, 'v2.lock'),
  });
  const git = (cwd, ...args) => {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8', env, timeout: 15000 });
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stdout}${r.stderr}`);
    return r.stdout.trim();
  };
  for (const pasta of ['bin', 'clone', 'hooks', 'gate']) mkdirSync(join(dir, pasta));
  const executable = (path, source) => { writeFileSync(join(dir, path), source); chmodSync(join(dir, path), 0o755); };
  executable('bin/npm', '#!/bin/bash\ncd "$FIXTURE/gate" && env | grep "^GIT_DIR=" >> "$FIXTURE/herdado"\ngit init -q && echo rodou >> "$FIXTURE/portoes"\n');
  executable('hooks/pre-push', '#!/bin/bash\nexec "$HOOK" "$@"\n');
  const clone = join(dir, 'clone'), linked = join(dir, 'linked');
  git(dir, 'init', '-q', '--bare', 'remote');
  git(clone, 'init', '-q', '-b', 'base');
  git(clone, 'config', 'core.hooksPath', join(dir, 'hooks'));
  git(clone, 'remote', 'add', 'origin', join(dir, 'remote'));
  mkdirSync(join(clone, 'scripts'));
  for (const arquivo of ['scripts/checa-coautoria-ia.sh', 'scripts/coautoria-ia.re']) cpSync(join(ROOT, arquivo), join(clone, arquivo));
  git(clone, 'add', '.');
  git(clone, 'commit', '-q', '-m', 'x', '-m', 'Agent: fixture');
  git(clone, 'worktree', 'add', '-q', '-b', 'feat', linked);
  git(linked, 'push', '-q', 'origin', 'feat');
  assert.equal(readFileSync(join(dir, 'portoes'), 'utf8'), 'rodou\nrodou\n');
  assert.equal(git(clone, 'config', 'core.bare'), 'false', 'a gate turned the pushed clone into a bare repository');
  assert.equal(readFileSync(join(dir, 'herdado'), 'utf8'), '');
});
