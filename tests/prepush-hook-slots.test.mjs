import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

test('VPS hook opts into leases while other hosts retain v2', { skip: process.platform !== 'linux' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'prepush-hook-slot-'));
  try {
    const repo = join(root, 'repo'), bin = join(root, 'bin'), trace = join(root, 'trace');
    mkdirSync(join(repo, '.githooks'), { recursive: true }); mkdirSync(join(repo, 'scripts')); mkdirSync(bin);
    const git = (...args) => { const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
    git('init', '-q'); git('config', 'user.name', 'test'); git('config', 'user.email', 'test@example.test');
    git('commit', '--allow-empty', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
    git('remote', 'add', 'origin', 'unused'); git('update-ref', 'refs/remotes/origin/staging', base);
    git('commit', '--allow-empty', '-qm', 'feature\n\nAgent: test'); const head = git('rev-parse', 'HEAD');
    writeFileSync(join(repo, 'scripts/checa-coautoria-ia.sh'), 'cat >/dev/null\nexit 0\n');
    copyFileSync(resolve('scripts/prepush-slot-leases.sh'), join(repo, 'scripts/prepush-slot-leases.sh'));
    copyFileSync(resolve('scripts/prepush-process-supervisor.py'), join(repo, 'scripts/prepush-process-supervisor.py'));
    copyFileSync(resolve('scripts/prepush-signal-owned.py'), join(repo, 'scripts/prepush-signal-owned.py'));
    const v2 = join(root, 'v2'), slots = join(root, 'slots');
    const hook = readFileSync(resolve('.githooks/pre-push'), 'utf8').replaceAll('/tmp/csbrasil-prepush-v2.lock', v2).replaceAll('/tmp/csbrasil-prepush-slots-v3', slots);
    writeFileSync(join(repo, '.githooks/pre-push'), hook, { mode: 0o755 });
    writeFileSync(join(bin, 'hostname'), '#!/bin/sh\necho "$FAKE_HOST"\n', { mode: 0o755 });
    writeFileSync(join(bin, 'npm'), '#!/bin/sh\necho "${CSBRASIL_PREPUSH_SLOT:-none}" >> "$TRACE"\nprintf "%s\\n" "$PREPUSH_REFS" >> "$REF_TRACE"\n', { mode: 0o755 });
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, TRACE: trace, REF_TRACE: join(root, 'refs'), CSBRASIL_PREPUSH_LOCKED: '0', CSBRASIL_PREPUSH_SLOT: '', CSBRASIL_PREPUSH_RUN_ID: '', CSBRASIL_PREPUSH_SLOTS: '1', CSBRASIL_PREPUSH_V2_LOCK: v2, CSBRASIL_PREPUSH_SLOT_DIR: slots, CSBRASIL_PREPUSH_LEGACY_LOCK: join(root, 'legacy') };
    const invoke = (host, overrides = {}, input = '') => spawnSync('bash', [join(repo, '.githooks/pre-push'), 'origin', 'unused'], { cwd: repo, input, env: { ...env, FAKE_HOST: host, ...overrides }, encoding: 'utf8' });
    const vps = invoke('coro-solto-vps'); assert.equal(vps.status, 0, vps.stderr); assert.deepEqual(readFileSync(trace, 'utf8').trim().split('\n'), ['1', '1']);
    writeFileSync(trace, '');
    const other = invoke('other-host'); assert.equal(other.status, 0, other.stderr); assert.deepEqual(readFileSync(trace, 'utf8').trim().split('\n'), ['none', 'none']);
    writeFileSync(trace, '');
    assert.notEqual(invoke('coro-solto-vps', { CSBRASIL_PREPUSH_V2_LOCK: join(root, 'wrong-v2') }).status, 0);
    assert.notEqual(invoke('coro-solto-vps', { CSBRASIL_PREPUSH_SLOT_DIR: join(root, 'wrong-slots') }).status, 0);
    assert.equal(readFileSync(trace, 'utf8'), '');
    const defaultVps = invoke('coro-solto-vps', { CSBRASIL_PREPUSH_SLOTS: '0' }); assert.equal(defaultVps.status, 0); assert.deepEqual(readFileSync(trace, 'utf8').trim().split('\n'), ['none', 'none']);
    const ref = `refs/heads/feature ${head} refs/heads/feature ${base}`;
    writeFileSync(join(root, 'refs'), '');
    const withInput = invoke('coro-solto-vps', {}, ref + '\n'); assert.equal(withInput.status, 0, withInput.stdout + withInput.stderr);
    assert.deepEqual(readFileSync(join(root, 'refs'), 'utf8').trim().split('\n'), [ref, ref]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
