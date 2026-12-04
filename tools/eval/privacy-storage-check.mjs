import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { usageScript } from '../../src/lib/usage-script.mjs';
import { privacyIndexedDB } from "./lib/privacy-indexeddb-fixture.mjs";

const mutant = process.argv.find(arg=>arg.startsWith('--mutant='))?.slice(9);
let source = readFileSync(new URL('../../public/js/privacy-runtime.js', import.meta.url), 'utf8');
if (mutant === 'unguarded') {
  const before = 'function choice() {';
  assert(source.includes(before), 'Mutation must apply');source=source.replace(before, 'function choice() { localStorage.getItem(KEY);');
}
if (mutant === 'unguarded-listener') {
  const before = "try {\n      const raw=localStorage.getItem(KEY),record=parseRecord(raw);";
  assert(source.includes(before), 'Mutation must apply');source=source.replace(before, "const raw=localStorage.getItem(KEY),record=parseRecord(raw);try {");
}
if (mutant === 'unconfirmed-page') {
  const before = 'const raw=localStorage.getItem(KEY);';
  assert(source.includes(before), 'Mutation must apply');source=source.replace(before, 'let raw;try { raw=localStorage.getItem(KEY); } catch { return null; }');
  const second = 'const refusal=enabled?aheadRefusal(record,clickedAt) || standingRefusal(telemetry(record)):null;';
  assert(source.includes(second), 'Mutation must apply');source=source.replace(second, 'let refusal=null;try { refusal=enabled?aheadRefusal(record,clickedAt) || standingRefusal(telemetry(record)):null; } catch {}');
}
if (mutant === 'unconfirmed-telemetry') {
  const before = 'localRefusal=true;pageBlocked=true;';
  assert(source.includes(before), 'Mutation must apply');source=source.replace(before,'localRefusal=false;pageBlocked=true;');
}
if (mutant === 'stale-refusal') {
  const before = 'const record=analytics?readRecord():null;';
  assert(source.includes(before), 'Mutation must apply');source=source.replace(before,'const record=readRecord();');
  source=source.replace('if(analytics && !invalidatePage && record?.analytics!==false && record?.pageUsage)', 'if(record?.pageUsage)');
}
assert(!mutant || ['unguarded','unguarded-listener','unconfirmed-page','unconfirmed-telemetry','stale-refusal'].includes(mutant), 'Unknown mutation');
const securityError = () => { throw new DOMException('Storage unavailable', 'SecurityError'); };
function create({getterThrows=false, getThrows=false, removeThrows=false, refused=false}={}) {
  const values = new Map([
    ['cs_privacy_v2', JSON.stringify({version:'corosolto-analytics-v1',analytics:!refused,pageUsage:{version:'corosolto-page-view-v1',enabled:true}})],
  ]);
  const state = {getterThrows,getThrows,removeThrows,setThrows:false,ignoreWrites:false};
  const listeners = new Map(), scripts = [], requests=[];
  const store={
    getItem(key){if(state.getThrows)securityError();return values.get(key) ?? null;},
    setItem(key,value){if(state.setThrows)securityError();if(!state.ignoreWrites)values.set(key,value);},
    removeItem(key){if(state.removeThrows)securityError();values.delete(key);},
  };
  const window={
    addEventListener(type, fn){const list=listeners.get(type)||[];list.push(fn);listeners.set(type,list);},
    dispatchEvent(event){for(const fn of listeners.get(event.type)||[])fn(event);},
  };
  const context={window,indexedDB:privacyIndexedDB(),setTimeout,clearTimeout,AbortController,document:{createElement(){return {};},head:{appendChild(script){scripts.push(script);}}},
    location:{protocol:'https:',hostname:'corosolto.com.br',port:''},sessionStorage:{removeItem(){}},
    CustomEvent:class{constructor(type,options){this.type=type;this.detail=options?.detail;}},
    Date,JSON,AbortController,fetch(_url,options){requests.push(options);return new Promise(()=>{});},
  };
  Object.defineProperty(context,'localStorage',{get(){if(state.getterThrows)securityError();return store;}});
  return {values,state,window,context,listeners,scripts,requests};
}
for (const mode of [{getterThrows:true},{getThrows:true},{getThrows:true,removeThrows:true},{removeThrows:true,refused:true}]) {
  const f=create(mode);
  assert.doesNotThrow(()=>vm.runInNewContext(source,f.context),'Blocked storage must not interrupt privacy boot');
  assert(f.window.__csPrivacy,'Privacy API must initialize with blocked storage');
  assert.equal(f.window.__csPrivacy.allowed(),!mode.refused,'Legacy telemetry fallback and explicit refusal must remain available');
  assert.equal(f.window.__csPrivacy.pageAllowed(),false,'Page tracking must fail closed without readable storage');
  assert.equal(f.scripts.length,0,'Blocked storage must never load page tracking');
}
for(const mode of ['methods','getter']) {
  const f=create();
  vm.runInNewContext(source,f.context);
  vm.runInNewContext(usageScript,f.context);
  assert.equal(f.requests.length,1,'Fixture must start a pending page request');
  if(mode==='getter')f.state.getterThrows=true;else{f.state.getThrows=true;f.state.removeThrows=true;}
  assert.doesNotThrow(()=>{for(const fn of f.listeners.get('storage')||[])fn({key:'cs_privacy_v2'});},'Storage event must survive unavailable storage');
  assert.equal(f.window.__csPrivacy.pageAllowed(),false,'Unavailable storage cannot confirm page consent');
  assert(f.requests[0].signal.aborted,'Storage failure must notify and abort pending delivery');
  assert.equal(f.window.__csPrivacy.allowed(),true,'Storage failure must preserve telemetry fallback');
}
{
  const f=create();
  vm.runInNewContext(source,f.context);
  vm.runInNewContext(usageScript,f.context);
  f.state.removeThrows=true;
  await assert.doesNotReject(f.window.__csPrivacy.set(false),'Refusal must not fail when page-choice cleanup is blocked');
  assert.equal(f.window.__csPrivacy.allowed(),false,'Successful refusal must remain effective');
  assert.equal(f.window.__csPrivacy.pageAllowed(),false,'Refusal must disable page views');
  assert(f.requests[0].signal.aborted,'Refusal must abort pending delivery even if cleanup fails');
  f.state.setThrows=true;
  await assert.rejects(f.window.__csPrivacy.setPageUsage(false), /Storage unavailable/,'Failed writes must not report a saved page choice');
}
{
  const f=create();
  vm.runInNewContext(source,f.context);
  f.state.removeThrows=true;
  await f.window.__csPrivacy.set(false);
  await f.window.__csPrivacy.set(true);
  assert.equal(f.window.__csPrivacy.pageAllowed(),false,'Failed cleanup must not revive prior page consent');
  const reload=create();reload.values.set('cs_privacy_v2',f.values.get('cs_privacy_v2'));vm.runInNewContext(source,reload.context);
  assert.equal(reload.window.__csPrivacy.pageAllowed(),false,'Failed cleanup must not revive prior page consent');
}
for (const failure of ['setThrows']) {
  const f=create();
  vm.runInNewContext(source,f.context);
  vm.runInNewContext(usageScript,f.context);
  f.state[failure]=true;
  await assert.rejects(f.window.__csPrivacy.setPageUsage(false),'Unconfirmed withdrawal must not be reported as saved');
  assert.equal(f.window.__csPrivacy.pageAllowed(),false,'Unconfirmed withdrawal must fail closed in this tab');
  assert(f.requests[0].signal.aborted,'Unconfirmed withdrawal must abort pending delivery');
}
{
  const f=create();
  f.values.set('cs_privacy_v2',JSON.stringify({version:'corosolto-analytics-v1',analytics:true}));
  vm.runInNewContext(source,f.context);
  f.state.getThrows=true;
  await assert.rejects(f.window.__csPrivacy.setPageUsage(true),'Unavailable preconditions must reject an opt-in before writing');
  assert.equal(f.window.__csPrivacy.pageAllowed(),false,'An unconfirmed opt-in must fail closed');
}
for (const failure of ['setThrows']) {
  const f=create();
  vm.runInNewContext(source,f.context);
  vm.runInNewContext(usageScript,f.context);
  f.state[failure]=true;
  await assert.rejects(f.window.__csPrivacy.set(false),'An unconfirmed telemetry refusal must not be reported as saved');
  assert.equal(f.window.__csPrivacy.allowed(),false,'A failed telemetry refusal must remain effective in this tab');
  assert.equal(f.window.__csPrivacy.pageAllowed(),false,'A failed telemetry write must stop page tracking in this tab');
  assert(f.requests[0].signal.aborted,'A failed telemetry write must abort pending page delivery');
}
console.log('PASS unavailable storage, telemetry fallback, refusal and pending withdrawal');
