import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const fixtureNavigator={locks:{request(_name,_options,callback){try{return Promise.resolve(callback());}catch(error){return Promise.reject(error);}}}};

let source=readFileSync(new URL('../../public/js/privacy-runtime.js',import.meta.url),'utf8');
const scenario=process.argv.find(x=>x.startsWith('--case='))?.slice(7);
const mutant=process.argv.find(x=>x.startsWith('--mutant='))?.slice(9);
assert(!scenario || ['compound','delayed','local-page'].includes(scenario),'Unknown scenario');
assert(!(scenario && mutant),'Mutants must run their own scenario');
function mutate(before,after){assert(source.includes(before),'Mutation must apply');source=source.replace(before,after);}
if(mutant==='read-failure-allow')mutate('const record=analytics?readRecord():null;', 'const record=analytics?(()=>{try{return readRecord();}catch{return null;}})():null;');
if(mutant==='local-page-refusal')mutate('if(!enabled){localPageRefusal=true;', 'if(!enabled){localPageRefusal=false;');
if(mutant==='stale-event-write')mutate('if(event.key!==KEY && event.key!==null)return;', 'if(event.key!==KEY && event.key!==null)return;if(event.newValue===null)localStorage.removeItem(KEY);');
assert(!mutant || ['read-failure-allow','stale-event-write','local-page-refusal'].includes(mutant),'Unknown mutation');
function tab(values){
  const listeners=new Map(),state={failRead:false,failPageWrite:false,failRecordWrite:false},events=[];
  const localStorage={getItem(key){if(state.failRead && key==='cs_privacy')throw new Error('read unavailable');return values.get(key)??null;},setItem(key,value){if((state.failPageWrite && key==='cs_page_usage') || (state.failRecordWrite && key==='cs_privacy'))throw new Error('write unavailable');values.set(key,value);},removeItem(key){if(state.failPageWrite && key==='cs_page_usage')throw new Error('remove unavailable');values.delete(key);}};
  const window={addEventListener(type,fn){listeners.set(type,[...(listeners.get(type)||[]),fn]);},dispatchEvent(event){events.push(event.type);for(const fn of listeners.get(event.type)||[])fn(event);}};
  const context={window,navigator:fixtureNavigator,setTimeout,clearTimeout,AbortController,localStorage,sessionStorage:{removeItem(){}},location:{protocol:'https:',hostname:'corosolto.com.br',port:''},document:{createElement:()=>({}),head:{appendChild(){}}},CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts?.detail;}},JSON,Date};
  vm.runInNewContext(source,context);
  return {privacy:window.__csPrivacy,state,events,context,storage(event){for(const fn of listeners.get('storage')||[])fn(event);}};
}
async function compound(){
  const values=new Map([['cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:true})]]);
  const a=tab(values);await a.privacy.setPageUsage(true);a.state.failPageWrite=true;
  await a.privacy.set(false);a.state.failRead=true;
  await assert.rejects(a.privacy.set(true),'Unreadable refusal must prevent telemetry reactivation');
  assert.equal(a.privacy.allowed(),false,'Refusal must remain effective when reactivation cannot read');
  a.state.failRead=false;a.state.failPageWrite=false;
  assert.equal(tab(values).privacy.pageAllowed(),false,'Reload must not revive the invalidated page choice');
  await a.privacy.set(true);
  assert.equal(tab(values).privacy.pageAllowed(),false,'Recovery must not restore old page consent');
}
function legacy(){
  const values=new Map([['cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:true})],['cs_page_usage',JSON.stringify({version:'corosolto-page-view-v1',enabled:true})]]);
  assert.equal(tab(values).privacy.pageAllowed(),false,'Old preview page choice must never be imported');
}
async function qaRestore(){
  let qa=readFileSync(new URL('../../public/js/qa-mobile.js',import.meta.url),'utf8');
  const start=qa.indexOf('function ligaMedicao()'),end=qa.indexOf('\nfunction vigiaErros()',start);
  assert(start>=0 && end>start,'The real QA restore function must exist');
  for(const original of [null,JSON.stringify({version:'corosolto-analytics-v1',analytics:false}),JSON.stringify({pageUsage:{version:'corosolto-page-view-v1',enabled:true}})]) {
    const values=new Map();if(original!==null)values.set('cs_privacy',original);
    const a=tab(values);a.context.CHAVE_PRIVACIDADE='cs_privacy';
    vm.runInNewContext(qa.slice(start,end)+'\nglobalThis.restore=ligaMedicao();',a.context);
    a.context.restore();
    assert.equal(values.get('cs_privacy')??null,original,'QA must restore the exact prior record');
  }
  const values=new Map([['cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:true})]]);
  const a=tab(values);a.context.CHAVE_PRIVACIDADE='cs_privacy';a.state.failRecordWrite=true;
  await assert.rejects(a.privacy.set(false));a.state.failRecordWrite=false;
  vm.runInNewContext(qa.slice(start,end)+'\nglobalThis.restore=ligaMedicao();',a.context);
  a.context.restore();
  assert.equal(a.privacy.allowed(),false,'QA restore must preserve an unsaved local refusal');
  const unreadable=new Map([['cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:false})]]);
  const b=tab(unreadable);b.context.CHAVE_PRIVACIDADE='cs_privacy';b.state.failRead=true;
  const original=unreadable.get('cs_privacy');
  vm.runInNewContext(qa.slice(start,end)+'\nglobalThis.restore=ligaMedicao();',b.context);
  b.context.restore();
  assert.equal(unreadable.get('cs_privacy'),original,'QA must not erase a choice that could not be read');
}
async function localPageRefusal(){
  const values=new Map([['cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:true,pageUsage:{version:'corosolto-page-view-v1',enabled:true}})]]);
  const a=tab(values),b=tab(values);a.state.failRecordWrite=true;
  await assert.rejects(a.privacy.setPageUsage(false),'A failed withdrawal must be reported');
  a.state.failRecordWrite=false;
  const previous=values.get('cs_privacy');await b.privacy.set(true);
  a.storage({key:'cs_privacy',oldValue:previous,newValue:values.get('cs_privacy')});
  assert.equal(a.privacy.pageAllowed(),false,'Unsaved local page refusal must survive other-tab changes');
  assert.equal(b.privacy.pageAllowed(),true,'Another tab retains its own persisted page consent');
  await a.privacy.setPageUsage(true);
  assert.equal(a.privacy.pageAllowed(),true,'A new local page opt-in can recover');
}
async function delayed(){
  const values=new Map([['cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:true})]]);
  const a=tab(values),b=tab(values);
  values.delete('cs_privacy');await b.privacy.setPageUsage(true);
  assert.equal(b.privacy.choice(),null,'Page-only choice must preserve unknown telemetry');
  assert(!b.events.includes('cs-privacy-change'),'Page-only choice must not notify telemetry');
  a.storage({key:'cs_privacy',oldValue:'old',newValue:null});
  assert(!a.events.includes('cs-privacy-change'),'A stale removal must not reset telemetry');
  assert.equal(b.privacy.pageAllowed(),true,'Delayed removal must not erase a newer page choice');
  assert.equal(tab(values).privacy.pageAllowed(),true,'Newer page consent must survive reload');
}
if(!scenario && !mutant){legacy();await qaRestore();}
if((!scenario && (!mutant || mutant==='local-page-refusal'))||scenario==='local-page')await localPageRefusal();
if((!scenario && (!mutant || mutant==='read-failure-allow'))||scenario==='compound')await compound();
if((!scenario && (!mutant || mutant==='stale-event-write'))||scenario==='delayed')await delayed();
console.log('PASS atomic consent and delayed storage event');
