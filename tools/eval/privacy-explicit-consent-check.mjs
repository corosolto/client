import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const fixtureNavigator={locks:{request(_name,_options,callback){try{return Promise.resolve(callback());}catch(error){return Promise.reject(error);}}}};

const selected = process.argv.find(arg => !arg.startsWith('-') && ['legacy','origin'].includes(arg));
const mutant = process.argv.find(arg => arg.startsWith('--mutant='))?.slice(9);
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
let runtime = read('public/js/privacy-runtime.js');
let server = read('src/lib/usage-script.mjs');
function mutate(text, before, after) {
  assert(text.includes(before), 'Mutation must apply');
  return text.replace(before, after);
}
if (mutant === 'legacy') runtime = mutate(runtime, '!pageAllowed() ||', '!(pageAllowed() || choice()?.analytics===true) ||');
if (mutant === 'origin') server = mutate(server, "!['https://corosolto.com.br', 'https://www.corosolto.com.br'].includes(url.origin) ||\n      ", '');
assert(!mutant || ['legacy','origin'].includes(mutant), 'Unknown mutation');
if (!selected || selected === 'legacy') {
  const values = new Map([['cs_privacy', JSON.stringify({version:'corosolto-analytics-v1',analytics:true})]]);
  const scripts = [];
  const window = {addEventListener(){}, dispatchEvent(){}};
  const document = {createElement(){return {};},head:{appendChild(script){scripts.push(script);}}};
  vm.runInNewContext(runtime, {
    window, document, location: {origin:'https://corosolto.com.br',protocol:'https:',hostname:'corosolto.com.br',port:''},
    navigator:fixtureNavigator,setTimeout,clearTimeout,AbortController, localStorage:{getItem:key=>values.get(key) ?? null, setItem:(key,value)=>values.set(key,value), removeItem:key=>values.delete(key)},
    sessionStorage:{removeItem(){}}, CustomEvent:class {}, Date, JSON,
  });
  assert.equal(scripts.length, 0, 'A legacy telemetry choice must not enable page views');
}
if (!selected || selected === 'origin') {
  const { usageBindings } = await import('data:text/javascript;base64,' + Buffer.from(server).toString('base64'));
  const origin='https://staging.corosolto.com.br';
  const env={USAGE_ORIGIN:origin,USAGE_EVENTS:{writeDataPoint(){}},USAGE_EVENTS_LIMIT:{limit(){}}};
  assert.equal(usageBindings(env, new URL(origin)), undefined, 'Noncanonical origins must stay disabled even when configured');
}
