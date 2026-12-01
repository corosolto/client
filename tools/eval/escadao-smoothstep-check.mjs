import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../../public/js/map_escadao_hd.js', import.meta.url), 'utf8');
function audit(text) {
  const errors = [];
  const number = '-?(?:\\d+\\.?\\d*|\\.\\d+)';
  const calls = new RegExp(`smoothstep\\(\\s*(${number})\\s*,\\s*(${number})\\s*,`, 'g');
  for (const match of text.matchAll(calls)) {
    if (Number(match[1]) >= Number(match[2])) errors.push(match[0]);
  }
  if (/smoothstep\(\s*hdV1l\s*,\s*hdV1l\s*\*\s*0\.45\s*,/.test(text)) errors.push('hdV1l descending ramp');
  return errors;
}
const mutant = source.replace('smoothstep(0.004, 0.014,', 'smoothstep(0.014, 0.004,');
if (mutant !== source) assert.ok(audit(mutant).length, 'mutation must fail');
const errors = audit(source);
assert.deepEqual(errors, [], `reversed smoothstep edges: ${errors.join('; ')}`);
assert.notEqual(mutant, source, 'hdNitido mutation must apply');
console.log('Escadão smoothstep literal edges and hdV1l ramp: OK; mutation detected');
