import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cases = [
  ['privacy-explicit-consent-check.mjs', 'legacy', 'A legacy telemetry choice must not enable page views'],
  ['privacy-explicit-consent-check.mjs', 'origin', 'Noncanonical origins must stay disabled even when configured'],
  ['privacy-choice-check.mjs', 'origin-client', 'Noncanonical host must not load the emitter'],
  ['privacy-choice-check.mjs', 'v2-refusal', 'A v2 refusal must erase page consent'],
  ['privacy-choice-check.mjs', 'cross-tab', 'Cross-tab page consent removal aborts a pending page view'],
  ['privacy-choice-check.mjs', 'v2-telemetry', 'A v2 refusal must remain refused for telemetry'],
  ['privacy-choice-check.mjs', 'late-load', 'A late emitter must respect a v2 refusal'],
  ['privacy-workflow-check.mjs', 'step', 'The browser gate must execute the privacy fixture after Chromium setup'],
  ['privacy-workflow-check.mjs', 'trigger', 'Privacy path must select the browser gate'],
];
for (const [file, mutant, expected] of cases) {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL(file, import.meta.url)), '--mutant=' + mutant], {encoding:'utf8'});
  assert.notEqual(result.status, 0, `${mutant} survived`);
  assert((result.stdout + result.stderr).includes(expected), `${mutant} failed for a different reason`);
  console.log(`PASS mutation ${mutant}`);
}
