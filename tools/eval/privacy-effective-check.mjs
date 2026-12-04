import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import vm from 'node:vm';
import { privacyIndexedDB } from "./lib/privacy-indexeddb-fixture.mjs";

const scenario=process.argv.find(arg=>arg.startsWith('--case='))?.slice(7);
const mutant=process.argv.find(arg=>arg.startsWith('--mutant='))?.slice(9);
let runtime=readFileSync(new URL('../../public/js/privacy-runtime.js',import.meta.url),'utf8');
function mutate(before,after){assert(runtime.includes(before),'Mutation must apply');runtime=runtime.replace(before,after);}
if(mutant==='stale-choice')mutate("    if(localRefusal)return {version:VERSION,analytics:false};\n",'');
if(mutant==='cross-tab-delete')mutate('if(event.key!==KEY && event.key!==null)return;', 'if(event.key!==KEY && event.key!==null)return;if(localRefusal)localStorage.removeItem(KEY);');
assert(!mutant || ['stale-choice','cross-tab-delete'].includes(mutant),'Unknown mutation');
const result=await build({stdin:{contents:"import {jogadoresUnicos} from './public/js/player-unique.js';import {privacyChoice,analyticsAllowed} from './public/js/privacy-preferences.js';globalThis.fixture={jogadoresUnicos,privacyChoice,analyticsAllowed};",resolveDir:process.cwd(),sourcefile:'privacy-fixture.js'},bundle:true,write:false,format:'iife',platform:'browser',plugins:[{name:'runtime',setup(b){b.onLoad({filter:/privacy-runtime\.js$/},()=>({contents:runtime,loader:'js'}));}}]});
const code=result.outputFiles[0].text;
const telemetry=value=>JSON.stringify({version:'corosolto-analytics-v1',analytics:value});
const page=JSON.stringify({version:'corosolto-page-view-v1',enabled:true});
function tab(values) {
  const listeners=new Map(),requests=[],state={failTelemetryWrite:false,failRead:false};
  const localStorage={getItem(key){if(state.failRead)throw new Error('read unavailable');return values.get(key)??null;},setItem(key,value){if(state.failTelemetryWrite && key==='cs_privacy_v2')throw new Error('write unavailable');values.set(key,value);},removeItem(key){values.delete(key);}};
  const window={addEventListener(type,fn){listeners.set(type,[...(listeners.get(type)||[]),fn]);},dispatchEvent(event){for(const fn of listeners.get(event.type)||[])fn(event);}};
  const context={window,indexedDB:privacyIndexedDB(),setTimeout,clearTimeout,AbortController,localStorage,sessionStorage:{removeItem(){}},location:{protocol:'https:',hostname:'corosolto.com.br',port:'',search:'?utm_source=fixture'},document:{referrer:'',createElement:()=>({}),head:{appendChild(){}}},CustomEvent:class {constructor(type,options){this.type=type;this.detail=options?.detail;}},URL,URLSearchParams,Date,JSON,fetch(_url,options){requests.push(JSON.parse(options.body));return Promise.resolve();}};
  vm.runInNewContext(code,context);
  return {api:context.fixture,privacy:window.__csPrivacy,state,requests,storage(key,newValue){for(const fn of listeners.get('storage')||[])fn({key,newValue});}};
}
async function runCollector() {
  for(const fail of [false,true]) {
    const values=new Map([['cs_privacy_v2',telemetry(true)],['cs_anon','fixture-uuid']]);
    const a=tab(values);
    a.api.jogadoresUnicos.evento('page_view','fixture');
    assert.equal(a.requests.at(-1).consent,'granted');
    a.state.failTelemetryWrite=fail;
    const beforeRefusal=a.requests.length;
    if(fail)await assert.rejects(a.privacy.set(false));else await a.privacy.set(false);
    assert(a.requests.length>beforeRefusal,'The real listener must send the updated visit');
    assert(a.requests.slice(beforeRefusal).every(request=>request.consent==='denied'),'Listener must never send granted after refusal');
    assert.equal(a.api.privacyChoice().analytics,false,'Effective choice must reflect refusal immediately');
    assert.equal(a.api.analyticsAllowed(),false,'Telemetry must stop after refusal');
    a.api.jogadoresUnicos.evento('match_start','fixture');
    assert(a.requests.slice(beforeRefusal).every(request=>request.consent==='denied'),'Later sends must retain effective refusal');
    a.state.failRead=true;
    assert.equal(a.api.analyticsAllowed(),false,'A later read failure must not undo a known refusal');
    a.api.jogadoresUnicos.evento('match_start','fixture');
    assert.equal(a.requests.at(-1).consent,'denied','A later read failure must not report granted');
  }
  const fresh=tab(new Map([['cs_anon','fixture-uuid']]));
  assert.equal(fresh.api.privacyChoice(),null,'Never chosen remains unknown');
  fresh.api.jogadoresUnicos.evento('page_view','fixture');
  assert.equal(fresh.requests.at(-1).consent,'unknown');
}
async function runTabs() {
  for(const fail of [false,true]) {
    const values=new Map([['cs_privacy_v2',telemetry(true)],['cs_anon','fixture-uuid']]);
    const a=tab(values),b=tab(values);
    a.state.failTelemetryWrite=fail;
    const calledAt=Date.now();
    try{await a.privacy.set(false);}catch(e){if(!fail)throw e;}
    const old=telemetry(false);
    // No empate entre abas a recusa vence: o aceite precisa vir num milissegundo posterior.
    const refusedAt=fail?calledAt:Date.parse(JSON.parse(values.get('cs_privacy_v2')).updatedAt),deadline=performance.now()+1000;
    while(!(Date.now()>refusedAt)){assert(performance.now()<deadline,'The clock did not pass the refusal date within one second');await new Promise(setImmediate);}
    await b.privacy.set(true);await b.privacy.setPageUsage(true);
    assert.equal(JSON.stringify(JSON.parse(values.get('cs_privacy_v2')).pageUsage),page,'The second tab must establish page consent');
    a.storage('cs_privacy_v2',old);
    a.state.failRead=true;a.storage('cs_privacy_v2',old);a.state.failRead=false;
    if(fail)assert.equal(await a.privacy.setPageUsage(true),false,'Local refusal must not grant page consent');
    a.storage('cs_privacy_v2',values.get('cs_privacy_v2'));
    a.storage('cs_privacy_v2',values.get('cs_privacy_v2'));
    assert.equal(JSON.stringify(JSON.parse(values.get('cs_privacy_v2') || '{}').pageUsage),page,'A stale event or local veto must not delete newer page consent');
    assert.equal(b.privacy.pageAllowed(),true,'The consenting tab remains eligible');
    assert.equal(a.privacy.allowed(),!fail,'Only unsaved local refusal remains effective');
    assert.equal(a.privacy.pageAllowed(),!fail,'Persisted refusal must allow later cross-tab consent');
  }
}
if(!scenario||scenario==='collector')await runCollector();
if(!scenario||scenario==='tabs')await runTabs();
assert(!scenario || ['collector','tabs'].includes(scenario),'Unknown case');
console.log('PASS effective telemetry choice and cross-tab consent');
