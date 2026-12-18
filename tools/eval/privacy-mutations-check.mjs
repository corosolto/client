import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cases = [
  ['privacy-explicit-consent-check.mjs', 'legacy', 'A legacy telemetry choice must not enable page views'],
  ['privacy-explicit-consent-check.mjs', 'origin', 'Noncanonical origins must stay disabled even when configured'],
  ['privacy-choice-check.mjs', 'origin-client', 'Noncanonical host must not load the emitter'],
  ['privacy-choice-check.mjs', 'v2-refusal', 'A v1 refusal must remain effective'],
  ['privacy-choice-check.mjs', 'cross-tab', 'Removing telemetry preference aborts a pending page view'],
  ['privacy-choice-check.mjs', 'cross-reconsent', 'A verified explicit page choice in another tab must activate the loader'],
  ['privacy-choice-check.mjs', 'v2-telemetry', 'A v2 refusal must remain refused for telemetry'],
  ['privacy-choice-check.mjs', 'late-load', 'A late emitter must respect a v2 refusal'],
  ['privacy-choice-check.mjs', 'retry-after-withdrawal', 'Reconsent must not retry a page view in the same document'],
  ['privacy-workflow-check.mjs', 'step', 'The browser gate must execute the privacy fixture after Chromium setup'],
  ['privacy-workflow-check.mjs', 'trigger', 'Privacy path must select the browser gate'],
  ['privacy-workflow-check.mjs', 'worker-trigger', 'Privacy path must select the browser gate: src/cf/worker.ts'],
  ['privacy-storage-check.mjs', 'unguarded', 'Blocked storage must not interrupt privacy boot'],
  ['privacy-storage-check.mjs', 'unguarded-listener', 'Storage event must survive unavailable storage'],
  ['privacy-storage-check.mjs', 'unconfirmed-page', 'Unavailable preconditions must reject an opt-in before writing'],
  ['privacy-storage-check.mjs', 'unconfirmed-telemetry', 'A failed telemetry refusal must remain effective in this tab'],
  ['privacy-storage-check.mjs', 'stale-refusal', 'Failed cleanup must not revive prior page consent'],
  ['privacy-transitions-check.mjs', 'post-write-read', 'A completed write must be the commit point'],
  ['privacy-transitions-check.mjs', 'forget-refusal', 'Explicit refusal survives a failed write in this tab'],
  ['privacy-transitions-check.mjs', 'revive-page', 'Telemetry reconsent must discard stale page consent'],
  ['privacy-transitions-check.mjs', 'mixed-events', 'Page choice must not reset game telemetry'],
  ['privacy-effective-check.mjs', 'stale-choice', 'Listener must never send granted after refusal'],
  ['privacy-effective-check.mjs', 'cross-tab-delete', 'A stale event or local veto must not delete newer page consent'],
  ['privacy-atomic-check.mjs', 'read-failure-allow', 'Unreadable refusal must prevent telemetry reactivation'],
  ['privacy-atomic-check.mjs', 'local-page-refusal', 'Unsaved local page refusal must survive other-tab changes'],
  ['privacy-atomic-check.mjs', 'stale-event-write', 'Delayed removal must not erase a newer page choice'],
  ['privacy-concurrency-check.mjs', 'late-error-rollback', 'A superseded error must not undo the newer page choice'],
  ['privacy-concurrency-check.mjs', 'stale-legacy-seed', 'A refusal written before migration commits must win'],
  ['privacy-concurrency-check.mjs', 'discard-unsaved-legacy-refusal', 'An observed legacy refusal must stay effective when migration cannot write'],
  ['privacy-concurrency-check.mjs', 'forget-page-invalidation', 'Another tab must not recover old page consent'],
  ['privacy-concurrency-check.mjs', 'timeout-late-commit', 'Timed-out lock callbacks must never commit later'],
  ['privacy-concurrency-check.mjs', 'prewrite-telemetry', 'Superseded intent must not write'],
  ['privacy-concurrency-check.mjs', 'prewrite-page', 'Superseded intent must not write'],
  ['privacy-concurrency-check.mjs', 'no-lock-telemetry', 'Concurrent page opt-in must not erase telemetry refusal'],
  ['privacy-concurrency-check.mjs', 'no-lock-page', 'Concurrent telemetry opt-in must not erase page refusal'],
  ['privacy-concurrency-check.mjs', 'unknown-is-refusal', 'An unknown version must not be treated as a refusal'],
  ['privacy-concurrency-check.mjs', 'no-session-cleanup', 'Cross-tab refusal must clear this tab session markers'],
  ['privacy-concurrency-check.mjs', 'qa-unconditional-restore', 'QA exit must preserve a newer cross-tab refusal'],
  ['privacy-worker-check.mjs', 'get-route', 'Usage route must bypass cache'],
  ['privacy-worker-check.mjs', 'post-route', 'Worker POST must reach the usage event handler'],
];
for (const [file, mutant, expected] of cases) {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL(file, import.meta.url)), '--mutant=' + mutant], {encoding:'utf8'});
  assert.notEqual(result.status, 0, `${mutant} survived`);
  assert((result.stdout + result.stderr).includes(expected), `${mutant} failed for a different reason`);
  console.log(`PASS mutation ${mutant}`);
}
