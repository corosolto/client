import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { casa, GATILHOS } from '../../scripts/ci/gatilho.mjs';
import { parseWorkflow } from './workflow-yaml.mjs';

const mutant = process.argv.find(arg => arg.startsWith('--mutant='))?.slice(9);
assert(!mutant || ['step','trigger','worker-trigger'].includes(mutant), 'Unknown mutation');
const workflow = parseWorkflow(readFileSync('.github/workflows/portao-browser.yml', 'utf8'));
const job = workflow.jobs['portao-core'];
assert(job && String(job.if).includes('needs.decide.outputs.rodar'), 'Privacy browser job must honor the gate decision');
if (mutant === 'step') {
  const before = job.steps.length;
  job.steps = job.steps.filter(step => step.run?.trim() !== 'node tools/eval/privacy-choice-check.mjs --browser');
  assert(job.steps.length < before, 'Mutation must remove the browser step');
}
if (mutant === 'trigger') {
  const before = GATILHOS.portao.padroes.length;
  GATILHOS.portao.padroes = GATILHOS.portao.padroes.filter(re => !re.test('tools/eval/privacy-browser-check.mjs'));
  assert(GATILHOS.portao.padroes.length < before, 'Mutation must remove the privacy trigger');
}
if (mutant === 'worker-trigger') {
  const before = GATILHOS.portao.padroes.length;
  GATILHOS.portao.padroes = GATILHOS.portao.padroes.filter(re => !re.test('src/cf/worker.ts'));
  assert(GATILHOS.portao.padroes.length < before, 'Mutation must remove the Worker trigger');
}
const setup = job.steps.findIndex(step => step.uses === './.github/actions/setup-browser');
const test = job.steps.findIndex(step => step.run?.trim() === 'node tools/eval/privacy-choice-check.mjs --browser');
assert(setup >= 0 && test > setup, 'The browser gate must execute the privacy fixture after Chromium setup');
assert(!job.steps[test]['continue-on-error'] && !job.steps[test].if, 'Privacy fixture failure must fail the browser gate');
for (const path of [
  'public/js/privacy-runtime.js', 'public/js/privacy-preferences.js', 'public/js/account-entry.js',
  'src/cf/worker.ts', 'src/lib/usage-script.mjs', 'src/pages/privacidade.astro', 'src/pages/api/usage-event.ts',
  'tools/eval/privacy-browser-check.mjs', 'tools/eval/privacy-choice-check.mjs',
  'tools/eval/lib/privacy-indexeddb-fixture.mjs',
  'tools/eval/privacy-explicit-consent-check.mjs', 'tools/eval/privacy-mutations-check.mjs',
  'tools/eval/privacy-workflow-check.mjs', 'tools/eval/privacy-storage-check.mjs', 'tools/eval/privacy-worker-check.mjs', 'tools/eval/privacy-transitions-check.mjs', 'tools/eval/privacy-effective-check.mjs', 'tools/eval/privacy-atomic-check.mjs', 'tools/eval/privacy-concurrency-check.mjs',
]) assert(casa('portao',path), `Privacy path must select the browser gate: ${path}`);
console.log('PASS privacy browser gate and triggers');
