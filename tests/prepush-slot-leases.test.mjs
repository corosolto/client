import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync, statSync, symlinkSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { classificadorBrowser } from '../tools/eval/lib/browser-gates.mjs';

const script = resolve('scripts/prepush-slot-leases.sh');
const waitFor = async (predicate, ms = 5000) => { const end = Date.now() + ms; while (Date.now() < end) { if (predicate()) return; await new Promise(r => setTimeout(r, 25)); } throw Error('fixture timed out'); };
const track = child => { child.done = new Promise(resolve => child.on('close', (code, signal) => resolve({ code, signal }))); return child; };
const exit = child => child.done;
function checkout(root, name) { const dir = join(root, name); mkdirSync(dir); assert.equal(spawnSync('git', ['init', '-q'], { cwd: dir }).status, 0); return dir; }
function start(dir, common, command, extra = {}) {
  return track(spawn('bash', [script, 'bash', '-c', command], { cwd: dir, env: { ...process.env, CSBRASIL_PREPUSH_V2_LOCK: join(common, 'v2'), CSBRASIL_PREPUSH_SLOT_DIR: join(common, 'slots'), CSBRASIL_PREPUSH_WAIT_SECONDS: '5', ...extra }, stdio: 'ignore' }));
}

test('three leases overlap, a fourth waits, and the same checkout stays exclusive', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-leases-'));
  const children = [];
  try {
    const dirs = ['a', 'b', 'c', 'd'].map(name => checkout(root, name));
    const code = 'echo "$CSBRASIL_PREPUSH_SLOT:$CSBRASIL_PREPUSH_VM_PORT:$CSBRASIL_PREPUSH_LOBBY_PORT:$TMPDIR:$CSBRASIL_PREPUSH_PROOF_DIR:$CSBRASIL_PREPUSH_TP_PORT:$npm_config_cache:$XDG_CACHE_HOME:$XDG_CONFIG_HOME:$XDG_DATA_HOME:$XDG_STATE_HOME" >> "$TRACE"; while [ ! -e "$RELEASE" ]; do sleep 0.05; done';
    const trace = join(root, 'trace'), release = join(root, 'release');
    const lines = () => existsSync(trace) ? readFileSync(trace, 'utf8').trim().split('\n') : [];
    for (const [index, dir] of dirs.entries()) {
      children.push(start(dir, root, code, { TRACE: trace, RELEASE: release }));
      if (index < 3) await waitFor(() => lines().length === index + 1);
    }
    await waitFor(() => lines().length === 3);
    await new Promise(r => setTimeout(r, 250)); assert.equal(lines().length, 3);
    assert.equal(new Set(lines().map(s => s.split(':')[0])).size, 3);
    assert.equal(new Set(lines().map(s => s.split(':')[1])).size, 3);
    assert.equal(new Set(lines().map(s => s.split(':')[2])).size, 3);
    assert.equal(new Set(lines().map(s => s.split(':')[3])).size, 3);
    assert.equal(new Set(lines().map(s => s.split(':')[4])).size, 3);
    assert.equal(new Set(lines().map(s => s.split(':')[5])).size, 3);
    assert.equal(new Set(lines().map(s => s.split(':')[6])).size, 3);
    assert.equal(new Set(lines().map(s => s.split(':')[7])).size, 3);
    for (const line of lines()) {
      const fields = line.split(':');
      for (const path of fields.slice(8, 11)) assert.ok(path.startsWith(`${fields[3]}/`));
    }
    for (const line of lines()) assert.ok(existsSync(line.split(':')[4]));
    children[0].kill('SIGTERM');
    await waitFor(() => lines().length === 4);
    writeFileSync(release, '');
    await Promise.all(children.map(exit));
    const sameTrace = join(root, 'same-trace'), sameRelease = join(root, 'same-release');
    const a = start(dirs[0], root, code, { TRACE: sameTrace, RELEASE: sameRelease });
    const b = start(dirs[0], root, code, { TRACE: sameTrace, RELEASE: sameRelease });
    children.push(a, b);
    await waitFor(() => existsSync(sameTrace)); await new Promise(r => setTimeout(r, 250));
    assert.equal(readFileSync(sameTrace, 'utf8').trim().split('\n').length, 1);
    writeFileSync(sameRelease, ''); await Promise.all([exit(a), exit(b)]);
    assert.equal(readFileSync(sameTrace, 'utf8').trim().split('\n').length, 2);
  } finally { for (const child of children) child.kill('SIGTERM'); rmSync(root, { recursive: true, force: true }); }
});

test('a push waiting for a slot leaves the v2 lock available', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-wait-slot-'));
  const holders = [];
  let waiter;
  try {
    const dir = checkout(root, 'a'), slots = join(root, 'slots'), v2 = join(root, 'v2');
    mkdirSync(slots);
    for (const i of [1, 2, 3]) {
      const file = join(slots, `slot-${i}.lock`);
      const marker = join(root, `slot-${i}-ready`);
      holders.push(track(spawn('flock', [file, 'bash', '-c', 'touch "$1"; sleep 3', 'holder', marker], { stdio: 'ignore' })));
      await waitFor(() => existsSync(marker));
    }
    const started = join(root, 'started');
    waiter = start(dir, root, 'touch "$STARTED"', { STARTED: started });
    const checkoutStat = statSync(dir);
    await waitFor(() => existsSync(join(slots, `checkout-${checkoutStat.dev}-${checkoutStat.ino}.lock`)));
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(existsSync(started), false);
    assert.equal(spawnSync('flock', ['-n', v2, 'true']).status, 0);
    assert.equal((await exit(waiter)).code, 0);
    assert.equal(existsSync(started), true);
  } finally {
    await Promise.all(holders.map(exit));
    if (waiter) await exit(waiter);
    rmSync(root, { recursive: true, force: true });
  }
});

test('browser gates wait on the QA flock without changing its inode', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-qa-flock-'));
  const browserLock = join(root, 'browser.lock');
  const ready = join(root, 'ready'), release = join(root, 'release'), ran = join(root, 'ran');
  const bin = join(root, 'bin');
  mkdirSync(bin);
  writeFileSync(browserLock, '');
  const inode = statSync(browserLock).ino;
  writeFileSync(join(bin, 'npm'), '#!/bin/sh\nflock -n "$CSBRASIL_BROWSER_LOCK" true && exit 5\nprintf "%s\\n" "$3" >> "$RAN"\n', { mode: 0o755 });
  const qa = track(spawn('flock', [browserLock, 'bash', '-c', 'touch "$1"; while [ ! -e "$2" ]; do sleep 0.05; done', 'qa', ready, release], { stdio: 'ignore' }));
  let runner;
  try {
    await waitFor(() => existsSync(ready));
    runner = track(spawn(process.execPath, [resolve('tools/eval/runner.mjs'), 'eval:bootorcamento', 'eval:qamobile', 'eval:toquecontroles', '--json-out=' + join(root, 'result.json')], {
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, CSBRASIL_PREPUSH_SLOT: '1', CSBRASIL_BROWSER_LOCK: browserLock, RAN: ran },
      stdio: 'ignore',
    }));
    await new Promise(resolve => setTimeout(resolve, 300));
    assert.equal(existsSync(ran), false);
    writeFileSync(release, '');
    assert.equal((await exit(runner)).code, 0);
    assert.equal(readFileSync(ran, 'utf8'), 'eval:bootorcamento\neval:qamobile\neval:toquecontroles\n');
    assert.equal(statSync(browserLock).ino, inode);
  } finally {
    writeFileSync(release, '');
    await exit(qa);
    if (runner) await exit(runner);
    rmSync(root, { recursive: true, force: true });
  }
});

test('browser lock discovery follows new gate scripts and their imported launchers', () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-browser-discovery-'));
  try {
    mkdirSync(join(root, 'tools'));
    writeFileSync(join(root, 'tools/gate.mjs'), "import './launcher.mjs';\n");
    writeFileSync(join(root, 'tools/launcher.mjs'), "import { chromium } from 'playwright'; chromium.launch();\n");
    writeFileSync(join(root, 'tools/pure.mjs'), 'console.log("pure node");\n');
    const precisaTrava = classificadorBrowser({ raizProjeto: root, scripts: {
      'eval:new-gate': 'npm run eval:nested',
      'eval:nested': 'node tools/gate.mjs',
      'eval:node-only': 'node tools/pure.mjs',
      'eval:already-locked': 'sh tools/eval/with-browser-lock.sh node tools/gate.mjs',
      'eval:mixed': 'sh tools/eval/with-browser-lock.sh node tools/gate.mjs && node tools/gate.mjs',
    }});
    assert.equal(precisaTrava('eval:new-gate'), true);
    assert.equal(precisaTrava('eval:node-only'), false);
    assert.equal(precisaTrava('eval:missing'), false);
    assert.equal(precisaTrava('eval:already-locked'), false);
    assert.equal(precisaTrava('eval:mixed'), true);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('current fast gates that launch Chromium acquire the browser lock', () => {
  const precisaTrava = classificadorBrowser();
  for (const passo of ['eval:toquecontroles', 'eval:emotes', 'eval:emotepartida', 'eval:postura']) {
    assert.equal(precisaTrava(passo), true, passo);
  }
});

test('a gate can reuse its ancestor browser lease through the standalone wrapper', { skip: process.platform !== 'linux' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-browser-nested-'));
  try {
    const lock = join(root, 'browser.lock');
    const helper = resolve('tools/eval/with-prepush-browser-flock.sh');
    const result = spawnSync('bash', [helper, lock, '1', 'bash', '-c', 'bash "$1" "$2" 1 printf "%s" nested; true', 'nested', helper, lock], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'nested', result.stderr);
    assert.equal(spawnSync('flock', ['-n', lock, 'true']).status, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('lease files reject symlinks before the command runs', { skip: process.platform !== 'linux' }, async () => {
  for (const kind of ['checkout', 'slot', 'v2']) {
    const root = mkdtempSync(join(tmpdir(), 'prepush-lock-link-'));
    try {
      const dir = checkout(root, 'a'), slots = join(root, 'slots'), target = join(root, 'target');
      const { dev, ino } = statSync(dir);
      mkdirSync(slots);
      writeFileSync(target, '');
      const lock = { checkout: join(slots, `checkout-${dev}-${ino}.lock`), slot: join(slots, 'slot-1.lock'), v2: join(root, 'v2') }[kind];
      symlinkSync(target, lock);
      const ran = join(root, 'ran');
      assert.notEqual((await exit(start(dir, root, 'touch "$RAN"', { RAN: ran }))).code, 0, kind);
      assert.equal(existsSync(ran), false, kind);
      assert.equal(readFileSync(target, 'utf8'), '');
    } finally { rmSync(root, { recursive: true, force: true }); }
  }
});

test('old exclusive v2 blocks new leases and failures release all locks', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-v2-'));
  const children = [];
  try {
    const a = checkout(root, 'a'), marker = join(root, 'ready');
    const old = track(spawn('flock', [join(root, 'v2'), 'bash', '-c', 'touch "$READY"; sleep 1'], { env: { ...process.env, READY: marker }, stdio: 'ignore' })); children.push(old);
    await waitFor(() => existsSync(marker));
    const trace = join(root, 'trace');
    const blocked = start(a, root, 'touch "$TRACE"', { TRACE: trace }); children.push(blocked);
    await new Promise(r => setTimeout(r, 250)); assert.equal(existsSync(trace), false);
    old.kill('SIGTERM'); await waitFor(() => existsSync(trace), 5000); await exit(blocked);
    const failed = start(a, root, 'exit 23'); assert.equal((await exit(failed)).code, 23);
    const signaled = start(a, root, 'kill -TERM $$'); assert.equal((await exit(signaled)).code, 143);
    assert.equal(spawnSync('flock', ['-n', join(root, 'slots/slot-1.lock'), 'true']).status, 0);
    assert.equal(spawnSync('flock', ['-n', join(root, 'v2'), 'true']).status, 0);
    const again = start(a, root, 'exit 0'); assert.equal((await exit(again)).code, 0);
  } finally { for (const child of children) child.kill('SIGTERM'); rmSync(root, { recursive: true, force: true }); }
});


test('timeouts terminate the lease and preserve stdin for the command', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-timeout-'));
  try {
    const dir = checkout(root, 'a');
    const child = track(spawn('bash', [script, 'bash', '-c', 'read -r line; [ "$line" = expected ] || exit 9; trap "" TERM; while :; do sleep 1; done'], { cwd: dir, env: { ...process.env, CSBRASIL_PREPUSH_V2_LOCK: join(root, 'v2'), CSBRASIL_PREPUSH_SLOT_DIR: join(root, 'slots'), CSBRASIL_PREPUSH_WAIT_SECONDS: '5' }, stdio: ['pipe', 'ignore', 'ignore'] }));
    child.stdin.end('expected\n');
    await waitFor(() => existsSync(join(root, 'slots/slot-1.lock')));
    await new Promise(r => setTimeout(r, 100)); child.kill('SIGTERM');
    const result = await Promise.race([exit(child), new Promise(resolve => setTimeout(() => resolve({ code: null }), 1000))]);
    if (result.code === null) child.kill('SIGKILL');
    assert.equal(result.code, 124);
    assert.equal((await exit(start(dir, root, 'exit 0'))).code, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});


test('new lease blocks an old exclusive v2 hook without replacing its inode', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-v2-inode-'));
  try {
    const dir = checkout(root, 'a'), v2 = join(root, 'v2'), marker = join(root, 'running'), release = join(root, 'release');
    writeFileSync(v2, ''); const inode = statSync(v2).ino;
    const child = start(dir, root, 'touch "$MARKER"; while [ ! -e "$RELEASE" ]; do sleep 0.05; done', { MARKER: marker, RELEASE: release });
    await waitFor(() => existsSync(marker));
    assert.notEqual(spawnSync('flock', ['-n', v2, 'true']).status, 0);
    assert.equal(statSync(v2).ino, inode);
    writeFileSync(release, ''); assert.equal((await exit(child)).code, 0);
    assert.equal(spawnSync('flock', ['-n', v2, 'true']).status, 0);
    assert.equal(statSync(v2).ino, inode);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a killed supervisor cannot release v2 while its command is still alive', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-owner-death-'));
  try {
    const dir = checkout(root, 'a'), v2 = join(root, 'v2'), marker = join(root, 'running'), release = join(root, 'release');
    const child = start(dir, root, 'touch "$MARKER"; while [ ! -e "$RELEASE" ]; do sleep 0.05; done', { MARKER: marker, RELEASE: release });
    await waitFor(() => existsSync(marker)); child.kill('SIGKILL'); await exit(child);
    assert.notEqual(spawnSync('flock', ['-n', v2, 'true']).status, 0);
    writeFileSync(release, '');
    await waitFor(() => spawnSync('flock', ['-n', v2, 'true']).status === 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});


test('a lease rejects shared writable worktree directories', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-shared-path-'));
  try {
    const dir = checkout(root, 'a'), shared = join(root, 'shared'); mkdirSync(shared);
    symlinkSync(shared, join(dir, 'node_modules'), 'dir');
    const child = start(dir, root, 'exit 0'); assert.notEqual((await exit(child)).code, 0);
    rmSync(join(dir, 'node_modules')); mkdirSync(join(dir, 'public'), { recursive: true });
    symlinkSync(shared, join(dir, 'public/wasm'), 'dir');
    assert.notEqual((await exit(start(dir, root, 'exit 0'))).code, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('isolated XDG cache preserves the configured Playwright browser location', { skip: process.platform !== 'linux' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-browser-cache-'));
  try {
    const dir = checkout(root, 'a');
    const code = `console.log(require(${JSON.stringify(resolve('node_modules/playwright'))}).chromium.executablePath())`;
    const baseline = spawnSync(process.execPath, ['-e', code], { encoding: 'utf8' });
    assert.equal(baseline.status, 0, baseline.stderr);
    const leased = spawnSync('bash', [script, process.execPath, '-e', code], { cwd: dir, env: { ...process.env, CSBRASIL_PREPUSH_V2_LOCK: join(root, 'v2'), CSBRASIL_PREPUSH_SLOT_DIR: join(root, 'slots') }, encoding: 'utf8' });
    assert.equal(leased.status, 0, leased.stderr); assert.equal(leased.stdout, baseline.stdout);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('moving the same checkout does not bypass its lease', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-checkout-move-'));
  const children = [];
  try {
    const dir = checkout(root, 'a'), moved = join(root, 'moved'), trace = join(root, 'trace'), release = join(root, 'release');
    const code = 'echo start >> "$TRACE"; while [ ! -e "$RELEASE" ]; do sleep 0.05; done';
    children.push(start(dir, root, code, { TRACE: trace, RELEASE: release }));
    await waitFor(() => existsSync(trace)); renameSync(dir, moved);
    children.push(start(moved, root, code, { TRACE: trace, RELEASE: release }));
    await new Promise(r => setTimeout(r, 250)); assert.equal(readFileSync(trace, 'utf8').trim().split('\n').length, 1);
    writeFileSync(release, ''); await Promise.all(children.map(exit));
    assert.equal(readFileSync(trace, 'utf8').trim().split('\n').length, 2);
  } finally { for (const child of children) child.kill('SIGTERM'); rmSync(root, { recursive: true, force: true }); }
});

test('a surviving subprocess keeps the lease after its direct parent exits', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-grandchild-'));
  const release = join(root, 'release');
  try {
    const dir = checkout(root, 'a'), marker = join(root, 'running'), v2 = join(root, 'v2');
    const code = `node -e 'require("node:child_process").spawn("bash", ["-c", "touch \\\"$MARKER\\\"; while [ ! -e \\\"$RELEASE\\\" ]; do sleep 0.05; done"], {stdio:"ignore"}).unref()'`;
    const child = start(dir, root, code, { MARKER: marker, RELEASE: release });
    await waitFor(() => existsSync(marker));
    assert.notEqual(spawnSync('flock', ['-n', v2, 'true']).status, 0);
    writeFileSync(release, ''); assert.equal((await exit(child)).code, 0);
    await waitFor(() => spawnSync('flock', ['-n', v2, 'true']).status === 0);
  } finally { writeFileSync(release, ''); await new Promise(r => setTimeout(r, 200)); rmSync(root, { recursive: true, force: true }); }
});

test('supervisor death does not unlock a surviving Node subprocess', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-node-owner-')), release = join(root, 'release');
  try {
    const dir = checkout(root, 'a'), marker = join(root, 'running'), v2 = join(root, 'v2');
    const code = `node -e 'require("node:child_process").spawn("bash", ["-c", "touch \\\"$MARKER\\\"; while [ ! -e \\\"$RELEASE\\\" ]; do sleep 0.05; done"], {stdio:"ignore"}).unref()'`;
    const child = start(dir, root, code, { MARKER: marker, RELEASE: release });
    await waitFor(() => existsSync(marker)); child.kill('SIGKILL'); await exit(child);
    assert.notEqual(spawnSync('flock', ['-n', v2, 'true']).status, 0);
    writeFileSync(release, ''); await waitFor(() => spawnSync('flock', ['-n', v2, 'true']).status === 0);
  } finally { writeFileSync(release, ''); await new Promise(r => setTimeout(r, 200)); rmSync(root, { recursive: true, force: true }); }
});

test('a detached subprocess still keeps the lease until it exits', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-detached-')), release = join(root, 'release');
  try {
    const dir = checkout(root, 'a'), marker = join(root, 'running'), parent = join(root, 'parent'), v2 = join(root, 'v2');
    const code = `node -e 'require("node:fs").writeFileSync(process.env.PARENT, String(process.pid)); require("node:child_process").spawn("bash", ["-c", "touch \\\"$MARKER\\\"; while [ ! -e \\\"$RELEASE\\\" ]; do sleep 0.05; done"], {stdio:"ignore", detached:true}).unref()'`;
    const child = start(dir, root, code, { MARKER: marker, RELEASE: release, PARENT: parent });
    await waitFor(() => existsSync(marker) && existsSync(parent));
    const pid = Number(readFileSync(parent, 'utf8'));
    await waitFor(() => { try { return readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].startsWith('Z'); } catch { return true; } });
    const premature = await Promise.race([exit(child), new Promise(resolve => setTimeout(() => resolve(null), 300))]);
    assert.equal(premature, null);
    assert.notEqual(spawnSync('flock', ['-n', v2, 'true']).status, 0);
    writeFileSync(release, ''); assert.equal((await exit(child)).code, 0);
    await waitFor(() => spawnSync('flock', ['-n', v2, 'true']).status === 0);
  } finally { writeFileSync(release, ''); await new Promise(r => setTimeout(r, 200)); rmSync(root, { recursive: true, force: true }); }
});

test('timeout reaps a detached child that ignores TERM before releasing the lease', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-detached-stop-'));
  try {
    const dir = checkout(root, 'a'), marker = join(root, 'pid'), v2 = join(root, 'v2');
    const code = `node -e 'require("node:child_process").spawn("bash", ["-c", "echo $$ > \\\"$MARKER\\\"; trap \\\"\\\" TERM; while :; do sleep 0.1; done"], {stdio:"ignore", detached:true}).unref(); setInterval(() => {}, 1000)'`;
    const child = start(dir, root, code, { MARKER: marker });
    await waitFor(() => existsSync(marker)); const pid = Number(readFileSync(marker, 'utf8'));
    child.kill('SIGTERM'); assert.equal((await exit(child)).code, 124);
    assert.equal(existsSync(`/proc/${pid}`), false);
    await waitFor(() => spawnSync('flock', ['-n', v2, 'true']).status === 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('leases reject external browser and server selectors', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-env-conflict-'));
  try {
    const dir = checkout(root, 'a'), trace = join(root, 'trace');
    for (const key of ['BASE', 'PORTA', 'EGO_TASK_SPACE']) {
      const child = start(dir, root, 'touch "$TRACE"', { TRACE: trace, [key]: 'conflicting' });
      assert.notEqual((await exit(child)).code, 0); assert.equal(existsSync(trace), false);
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('missing or non-executable commands preserve shell exit conventions', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-command-error-'));
  try {
    const dir = checkout(root, 'a'), unavailable = join(root, 'non-executable'); writeFileSync(unavailable, '#!/bin/sh\nexit 0\n');
    const env = { ...process.env, CSBRASIL_PREPUSH_V2_LOCK: join(root, 'v2'), CSBRASIL_PREPUSH_SLOT_DIR: join(root, 'slots') };
    for (const [command, code] of [[join(root, 'missing'), 127], [unavailable, 126]]) {
      const p = track(spawn('bash', [script, command], { cwd: dir, env, stdio: 'ignore' }));
      assert.equal((await exit(p)).code, code);
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('signal helper never signals an unrelated or replaced process', { skip: process.platform !== 'linux' }, async () => {
  const helper = resolve('scripts/prepush-signal-owned.py');
  const target = track(spawn('sleep', ['10'], { stdio: 'ignore' }));
  try {
    const identify = spawnSync('python3', [helper, 'identify', String(target.pid), String(process.pid)], { encoding: 'utf8' });
    assert.equal(identify.status, 0); const start = identify.stdout.trim();
    assert.notEqual(spawnSync('python3', [helper, 'terminate', String(target.pid), String(process.pid + 1), start]).status, 0);
    assert.notEqual(spawnSync('python3', [helper, 'terminate', String(target.pid), String(process.pid), String(Number(start) + 1)]).status, 0);
    assert.equal(target.exitCode, null);
    assert.equal(spawnSync('python3', [helper, 'terminate', String(target.pid), String(process.pid), start]).status, 0);
    assert.equal((await exit(target)).signal, 'SIGTERM');
  } finally { target.kill('SIGKILL'); }
});

test('process-tree signaling checks the recorded parent identity', { skip: process.platform !== 'linux' }, () => {
  const helper = resolve('scripts/prepush-process-supervisor.py');
  const code = `import importlib.util, os, signal, subprocess\nspec=importlib.util.spec_from_file_location('supervisor', ${JSON.stringify(helper)})\nm=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)\np=subprocess.Popen(['sleep','10'])\ntry:\n f=open('/proc/%d/stat'%p.pid).read().rsplit(') ',1)[1].split(); parent,start=int(f[1]),int(f[19])\n m.signal_owned({p.pid:(parent+1,start)}, signal.SIGTERM); assert p.poll() is None\n m.signal_owned({p.pid:(parent,start)}, signal.SIGTERM); assert p.wait(timeout=2)==-signal.SIGTERM\nfinally:\n if p.poll() is None: p.kill(); p.wait()\n`;
  const result = spawnSync('python3', ['-c', code], { encoding: 'utf8' });
  assert.equal(result.status, 0, 'process-tree signal safety failed');
});
