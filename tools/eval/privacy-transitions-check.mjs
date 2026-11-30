import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const fixtureNavigator={locks:{request(_name,callback){try{return Promise.resolve(callback());}catch(error){return Promise.reject(error);}}}};

let source=readFileSync(new URL('../../public/js/privacy-runtime.js',import.meta.url),'utf8');
const mutant=process.argv.find(arg=>arg.startsWith('--mutant='))?.slice(9);
function mutate(before,after){assert(source.includes(before),'Mutation must apply');source=source.replace(before,after);}
if(mutant==='post-write-read')mutate("localStorage.setItem(KEY,JSON.stringify({...record,pageUsage:{version:PAGE_VERSION,enabled}}));","localStorage.setItem(KEY,JSON.stringify({...record,pageUsage:{version:PAGE_VERSION,enabled}}));localStorage.getItem(KEY);");
if(mutant==='forget-refusal')mutate('localRefusal=true;pageBlocked=true;','localRefusal=false;pageBlocked=true;');
if(mutant==='revive-page')mutate('if(analytics && record?.analytics!==false && record?.pageUsage)','if(analytics && record?.pageUsage)');
if(mutant==='mixed-events')mutate("function notifyPage() { window.dispatchEvent(new CustomEvent('cs-page-usage-change',{detail:null})); }","function notifyPage() { notify(choice());window.dispatchEvent(new CustomEvent('cs-page-usage-change',{detail:null})); }");
assert(!mutant || ['post-write-read','forget-refusal','mixed-events','revive-page'].includes(mutant),'Unknown mutation');
function tab(values=new Map()) {
  const listeners=new Map(),events=[];
  const state={failWrite:false,failRead:false,failReadAfterWrite:false};
  const store={getItem(key){if(state.failRead)throw new Error('read blocked');return values.get(key)??null;},setItem(key,value){if(state.failWrite)throw new Error('write blocked');values.set(key,value);if(key==='cs_privacy' && state.failReadAfterWrite)state.failRead=true;},removeItem(key){if(state.failWrite)throw new Error('write blocked');values.delete(key);}};
  const window={addEventListener(type,fn){listeners.set(type,[...(listeners.get(type)||[]),fn]);},dispatchEvent(event){events.push(event.type);for(const fn of listeners.get(event.type)||[])fn(event);}};
  const context={window,navigator:fixtureNavigator,localStorage:store,sessionStorage:{removeItem(){}},location:{protocol:'https:',port:'',hostname:'corosolto.com.br'},document:{createElement:()=>({}),head:{appendChild(){}}},CustomEvent:class {constructor(type,options){this.type=type;this.detail=options?.detail;}},Date,JSON};
  vm.runInNewContext(source,context);
  return {privacy:window.__csPrivacy,state,events,listeners,values};
}
{
  const first=tab();first.state.failReadAfterWrite=true;
  await assert.doesNotReject(first.privacy.setPageUsage(true),'A completed write must be the commit point');
  assert.equal(first.privacy.pageAllowed(),false,'Unreadable eligibility must fail closed locally');
  const second=tab(first.values);
  assert.equal(second.privacy.pageAllowed(),true,'Another tab sees the committed choice');
  const reload=tab(first.values);
  assert.equal(reload.privacy.pageAllowed(),true,'A reload sees the committed choice');
  assert(!first.events.includes('cs-privacy-change'),'Page choice must not reset game telemetry');
  assert(first.events.includes('cs-page-usage-change'),'Page choice needs its own notification');
}
{
  const first=tab();first.state.failWrite=true;
  await assert.rejects(first.privacy.setPageUsage(true),'Failed page writes report failure');
  assert.equal(first.values.has('cs_page_usage'),false,'Failed page writes must not publish consent');
  first.state.failWrite=false;
  assert.equal(await first.privacy.setPageUsage(true),true,'Consent can recover after a write failure');
}
{
  const first=tab();first.state.failWrite=true;
  await assert.rejects(first.privacy.set(false),'Failed telemetry writes report failure');
  assert.equal(first.privacy.allowed(),false,'Explicit refusal survives a failed write in this tab');
  for(const fn of first.listeners.get('storage')||[])fn({key:'unrelated'});
  assert.equal(first.privacy.allowed(),false,'Unrelated events cannot revive collection');
  first.state.failWrite=false;
  await first.privacy.set(true,{explicit:false});
  assert.equal(first.privacy.allowed(),false,'Passive account entry cannot undo local refusal');
  await first.privacy.set(true,{explicit:true});
  assert.equal(first.privacy.allowed(),true,'A new explicit consent can recover');
}
{
  const first=tab();await first.privacy.set(false);
  first.values.set('cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:false,pageUsage:{version:'corosolto-page-view-v1',enabled:true}}));
  await first.privacy.set(true,{explicit:true});
  assert.equal(first.privacy.pageAllowed(),false,'Telemetry reconsent must not revive concurrent stale page consent');
  assert.equal(JSON.parse(first.values.get('cs_privacy')).pageUsage,undefined,'Telemetry reconsent must discard stale page consent');
}
console.log('PASS consent commit, local refusal and purpose notifications');
