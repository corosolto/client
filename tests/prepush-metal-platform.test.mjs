import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planejarPrepushPlataforma } from '../tools/eval/selecao-pre-push.mjs';

const metal = 'eval:operacao-flavio:browser-gate';
const sha = 'a'.repeat(40);
const refs = `refs/heads/work ${sha} refs/heads/work ${'0'.repeat(40)}\n`;

test('Linux excludes only the Metal gate and binds its notice to the pushed head', () => {
  const steps = ['syntax', metal, 'eval:ui-v3:lobby-flavio:gate'];
  const plan = planejarPrepushPlataforma(steps, 'linux', refs);
  assert.deepEqual(plan.passos, ['syntax', 'eval:ui-v3:lobby-flavio:gate']);
  assert.deepEqual(plan.avisos, [`metal: pendente no Mac @ ${sha}`]);
  assert.deepEqual(steps, ['syntax', metal, 'eval:ui-v3:lobby-flavio:gate']);
});

test('other platforms and selections without the Metal gate remain unchanged', () => {
  assert.deepEqual(planejarPrepushPlataforma(['syntax', metal], 'darwin', refs), { passos: ['syntax', metal], avisos: [] });
  assert.deepEqual(planejarPrepushPlataforma(['syntax'], 'linux', refs), { passos: ['syntax'], avisos: [] });
});

test('Linux cannot defer Metal without exactly one verifiable pushed head', () => {
  for (const bad of ['', 'bad', refs + `refs/heads/other ${'b'.repeat(40)} refs/heads/other ${'0'.repeat(40)}\n`]) {
    assert.throws(() => planejarPrepushPlataforma([metal], 'linux', bad));
  }
});

test('Linux hook executes every selected step except Metal', async () => {
  if (process.platform !== 'linux') return;
  const { mkdtempSync, writeFileSync, readFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join, delimiter } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { SUITES } = await import('../tools/eval/suites.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'prepush-metal-'));
  try {
    writeFileSync(join(dir, 'npm'), '#!/bin/sh\nprintf "%s\\n" "$3" >> "$TEST_STEPS"\n', { mode: 0o755 });
    const out = join(dir, 'steps');
    const result = spawnSync(process.execPath, ['tools/eval/selecao-pre-push.mjs', '--files=public/js/mode_operacao_flavio.js'], {
      encoding: 'utf8', env: { ...process.env, PATH: dir + delimiter + process.env.PATH, PREPUSH_REFS: refs, TEST_STEPS: out },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, new RegExp(`metal: pendente no Mac @ ${sha}`));
    const ran = readFileSync(out, 'utf8').trim().split('\n');
    assert.deepEqual(ran.sort(), [...SUITES.core, ...SUITES.jogo].sort());
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
