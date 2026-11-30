import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

let source=readFileSync(new URL('../../public/js/privacy-runtime.js',import.meta.url),'utf8');
const which=process.argv.find(x=>x.startsWith('--case='))?.slice(7);
const mutant=process.argv.find(x=>x.startsWith('--mutant='))?.slice(9);
function mutate(before,after){assert(source.includes(before),'Mutation must apply');source=source.replace(before,after);}
if(mutant==='passive-account-reconsent')mutate('if(analytics && options.explicit===false && record?.analytics===false)return choice();','if(false)return choice();');
if(mutant==='no-lock-telemetry' || mutant==='no-lock-page')mutate("return navigator.locks.request('cs-privacy-choice',callback);",'return Promise.resolve(callback());');
if(mutant==='unknown-is-refusal')mutate('if(telemetry(record)?.analytics===false){knownRefusal=true;clearSessionStorage();}','if(record?.analytics===false){knownRefusal=true;clearSessionStorage();}');
if(mutant==='no-session-cleanup'){mutate('if(telemetry(record)?.analytics===false){knownRefusal=true;clearSessionStorage();}','if(telemetry(record)?.analytics===false){knownRefusal=true;}');mutate('if(!allowed())clearSessionStorage();','if(false)clearSessionStorage();');}
assert(!mutant || ['no-lock-telemetry','no-lock-page','no-session-cleanup','qa-unconditional-restore','passive-account-reconsent','unknown-is-refusal'].includes(mutant),'Unknown mutation');
const initial=(page=true)=>JSON.stringify({version:'corosolto-analytics-v1',analytics:true,...(page?{pageUsage:{version:'corosolto-page-view-v1',enabled:true}}:{})});
function fixture(){
  const values=new Map([['cs_privacy',initial()]]),queue=[];let locked=false;
  const locks={request(_name,fn){return new Promise((resolve,reject)=>{queue.push({fn,resolve,reject});drain();});}};
  function drain(){if(locked || !queue.length)return;locked=true;const job=queue.shift();Promise.resolve().then(job.fn).then(job.resolve,job.reject).finally(()=>{locked=false;drain();});}
  function tab({noLocks=false}={}){
    const state={onRead:null,failRead:false,readsBeforeThrow:null,failWrite:false,failRemove:false},sessions=new Map([['cs_session','fixture'],['cs_invite_landing','fixture'],['essential','fixture']]),listeners=new Map();
    const localStorage={getItem(key){if(state.failRead || (key==='cs_privacy' && state.readsBeforeThrow!==null && state.readsBeforeThrow--<=0))throw new Error('blocked');const value=values.get(key)??null;if(key==='cs_privacy' && state.onRead){const fn=state.onRead;state.onRead=null;fn();}return value;},setItem(key,value){if(state.failWrite && key==='cs_privacy')throw new Error('blocked');values.set(key,value);},removeItem(key){if(state.failRemove)throw new Error('blocked');values.delete(key);}};
    const sessionStorage={getItem:key=>sessions.get(key)??null,setItem:(key,value)=>sessions.set(key,value),removeItem:key=>sessions.delete(key)};
    const window={addEventListener(type,fn){listeners.set(type,[...(listeners.get(type)||[]),fn]);},dispatchEvent(event){for(const fn of listeners.get(event.type)||[])fn(event);}};
    const context={window,localStorage,sessionStorage,navigator:noLocks?{}:{locks},location:{protocol:'https:',hostname:'corosolto.com.br',port:''},document:{createElement:()=>({}),head:{appendChild(){}}},CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts?.detail;}},JSON,Date};
    vm.runInNewContext(source,context);
    return {privacy:window.__csPrivacy,state,sessions,context,storage(event){for(const fn of listeners.get('storage')||[])fn(event);}};
  }
  return {values,tab};
}
async function concurrent(){
  for(const mode of ['telemetry-refusal','page-refusal']){
    if(mutant==='no-lock-telemetry' && mode!=='telemetry-refusal')continue;
    if(mutant==='no-lock-page' && mode!=='page-refusal')continue;
    const f=fixture(),a=f.tab(),b=f.tab();let second;
    a.state.onRead=()=>{second=mode==='telemetry-refusal'?b.privacy.set(false):b.privacy.setPageUsage(false);};
    const first=mode==='telemetry-refusal'?a.privacy.setPageUsage(true):a.privacy.set(true,{explicit:true});
    await first;await second;
    const record=JSON.parse(f.values.get('cs_privacy'));
    if(mode==='telemetry-refusal')assert.equal(record.analytics,false,'Concurrent page opt-in must not erase telemetry refusal');
    else assert.equal(record.pageUsage?.enabled,false,'Concurrent telemetry opt-in must not erase page refusal');
  }
}
async function passiveAccount(){
  const f=fixture(),a=f.tab(),b=f.tab();
  await b.privacy.set(false);
  await a.privacy.set(true,{explicit:false});
  assert.equal(JSON.parse(f.values.get('cs_privacy')).analytics,false,'A stale account checkbox must not overwrite a newer refusal');
  assert.equal(a.privacy.allowed(),false,'A stale account checkbox must preserve the effective refusal');
}
async function session(){
  const f=fixture(),a=f.tab(),b=f.tab();
  await b.privacy.set(false);
  a.state.readsBeforeThrow=1;
  a.storage({key:'cs_privacy',oldValue:initial(),newValue:f.values.get('cs_privacy')});
  a.state.readsBeforeThrow=null;
  assert(!a.sessions.has('cs_session') && !a.sessions.has('cs_invite_landing'),'Cross-tab refusal must clear this tab session markers');
  assert.equal(a.sessions.get('essential'),'fixture','Essential session state must survive');
  await b.privacy.set(true,{explicit:true});
  a.sessions.set('cs_session','later');
  a.storage({key:'cs_privacy',oldValue:initial(),newValue:JSON.stringify({version:'corosolto-analytics-v1',analytics:false})});
  assert.equal(a.sessions.get('cs_session'),'later','A stale refusal event must not clear later session state');
  const local=fixture().tab();local.state.failRemove=true;
  await local.privacy.set(false);
  assert(!local.sessions.has('cs_session') && !local.sessions.has('cs_invite_landing'),'Blocked localStorage cleanup must not prevent session cleanup');
  const unknown=fixture(),other=unknown.tab(),invalid=JSON.stringify({version:'fixture-unknown',analytics:false});
  unknown.values.set('cs_privacy',invalid);other.state.readsBeforeThrow=1;
  other.storage({key:'cs_privacy',oldValue:initial(),newValue:invalid});
  assert.equal(other.sessions.get('cs_session'),'fixture','An unknown version must not be treated as a refusal');
  assert.equal(other.privacy.allowed(),true,'An unknown version must retain legacy default when later reads fail');
}
async function qa(){
  const f=fixture(),a=f.tab(),b=f.tab();let qaSource=readFileSync(new URL('../../public/js/qa-mobile.js',import.meta.url),'utf8');
  if(mutant==='qa-unconditional-restore'){const old='function ligaMedicao() { return () => {}; }';assert(qaSource.includes(old),'Mutation must apply');qaSource=qaSource.replace(old,"function ligaMedicao() { const before=localStorage.getItem('cs_privacy');return ()=>localStorage.setItem('cs_privacy',before); }");}
  const start=qaSource.indexOf('function ligaMedicao()'),end=qaSource.indexOf('\nfunction vigiaErros()',start);
  assert(start>=0 && end>start,'QA function must exist');
  a.context.CHAVE_PRIVACIDADE='cs_privacy';
  vm.runInNewContext(qaSource.slice(start,end)+'\nglobalThis.restore=ligaMedicao();',a.context);
  await b.privacy.set(false);a.context.restore();
  assert.equal(JSON.parse(f.values.get('cs_privacy')).analytics,false,'QA exit must preserve a newer cross-tab refusal');
  assert.equal(a.privacy.allowed(),false,'QA must preserve the effective newer choice');
  const g=fixture(),local=g.tab();local.context.CHAVE_PRIVACIDADE='cs_privacy';
  vm.runInNewContext(qaSource.slice(start,end)+'\nglobalThis.restore=ligaMedicao();',local.context);
  local.state.failWrite=true;await assert.rejects(local.privacy.set(false));local.context.restore();
  assert.equal(local.privacy.allowed(),false,'QA exit must preserve a local unsaved refusal');
  const h=fixture(),timed=h.tab(),other=h.tab();timed.context.CHAVE_PRIVACIDADE='cs_privacy';
  timed.context.esperaAte=async()=>{await other.privacy.set(false);return null;};
  timed.context.PRAZO_LIVE_MS=1;timed.context.VERSAO_RELATORIO=1;timed.context.publica=value=>value;
  const runStart=qaSource.indexOf('async function rodar('),runEnd=qaSource.indexOf('\n}',runStart)+2;
  assert(runStart>=0 && runEnd>runStart,'The real QA runner must exist');
  vm.runInNewContext(qaSource.slice(start,end)+'\n'+qaSource.slice(runStart,runEnd)+'\nglobalThis.qaRun=rodar("fixture");',timed.context);
  const report=await timed.context.qaRun;
  assert.equal(report.ok,false,'The QA timeout must return its failure report');
  assert.equal(JSON.parse(h.values.get('cs_privacy')).analytics,false,'QA timeout must preserve a newer refusal');
}
function qaFps(){
  const qaSource=readFileSync(new URL('../../public/js/qa-mobile.js',import.meta.url),'utf8');
  const start=qaSource.indexOf('function vigiaFps()'),end=qaSource.indexOf('function leJogo(',start);
  assert(start>=0 && end>start,'The local QA frame sampler must exist');
  const frames=[],context={document:{hidden:false},DURACAO_ROTEIRO_MS:30000,PRAZO_HUD_MS:20000,requestAnimationFrame:fn=>frames.push(fn)};
  vm.runInNewContext(qaSource.slice(start,end)+'\nglobalThis.probe=vigiaFps();',context);
  for(let i=1;i<=130;i++)frames.shift()(i*16.7);
  const report=context.probe.parar();
  assert(report.amostras>0 && report.p50>0 && report.p5>0,'QA must provide useful local frame metrics');
  assert.equal(frames.length,1,'The sampler must have one pending frame');
  frames.shift()(131*16.7);assert.equal(frames.length,0,'The sampler must stop cleanly');
}
async function withoutLocks(){
  const f=fixture(),a=f.tab({noLocks:true});
  const pending=a.privacy.set(false);
  assert.equal(a.privacy.allowed(),false,'A refusal must take effect before a lock attempt');
  await assert.rejects(pending,'Unavailable locks must not write unprotected preferences');
  assert.equal(JSON.parse(f.values.get('cs_privacy')).analytics,true,'Unavailable locks must not claim a persisted refusal');
  assert.equal(a.privacy.pageAllowed(),false,'Unavailable locks must keep pages disabled');
}
if((!which && (!mutant || mutant==='no-lock-telemetry' || mutant==='no-lock-page')) || which==='concurrent')await concurrent();
if((!which && (!mutant || mutant==='no-session-cleanup' || mutant==='unknown-is-refusal')) || which==='session')await session();
if((!which && (!mutant || mutant==='qa-unconditional-restore')) || which==='qa')await qa();
if(!which && (!mutant || mutant==='passive-account-reconsent'))await passiveAccount();
if(!which && !mutant){await withoutLocks();qaFps();}
console.log('PASS concurrent preferences, QA and session cleanup');
