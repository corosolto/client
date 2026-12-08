import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const files = ['tools/ops/tests/result-queue.test.mjs', 'tools/ops/tests/api-proxy.test.mjs'];
for (const mutant of ['', 'dedupe', 'flight', 'delay', 'expiry', 'capacity', 'uncertain', 'match-id', 'proxy',
  'departure', 'bfcache', 'missing-departure', 'rematch-state', 'body-read', 'unknown-503',
  'cache-suspend', 'cache-reconcile', 'cache-generation', 'cache-finally', 'checkpoint', 'invalidation',
  'admission-loss', 'bootstrap-read', 'admission-history', 'history-merge', 'unsaved-admission', 'invalidation-authority']) {
  const result = spawnSync(process.execPath, ['--test', ...files], {
    encoding: 'utf8', timeout: 30_000, env: { ...process.env, RESULT_QUEUE_MUTANT: mutant },
  });
  const log = result.stdout + result.stderr;
  assert.ok(!result.error, result.error?.message);
  if (mutant) {
    assert.ok(log.includes(`MUTATION_APPLIED:${mutant}`), log);
    assert.equal(result.status, 1, log);
    assert.ok(log.includes('AssertionError') || log.includes('retry loop'), log);
    console.log(`result queue: mutation ${mutant} rejected`);
  } else {
    process.stdout.write(log);
    assert.equal(result.status, 0, log);
  }
}
