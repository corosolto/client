import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import { privacyIndexedDB } from './lib/privacy-indexeddb-fixture.mjs';

let source=readFileSync(new URL('../../public/js/privacy-runtime.js',import.meta.url),'utf8');
const which=process.argv.find(x=>x.startsWith('--case='))?.slice(7);
const mutant=process.argv.find(x=>x.startsWith('--mutant='))?.slice(9);
function mutate(before,after){assert(source.includes(before),'Mutation must apply');source=source.replace(before,after);}
if(mutant==='late-error-rollback')mutate('if(revision!==pageRevision || (enabled && telemetryAt!==telemetryRevision))return null;pageBlocked=true;notifyPage();throw e;', 'pageBlocked=true;notifyPage();throw e;');
if(mutant==='forget-page-invalidation')mutate('if(analytics && !invalidatePage && record?.analytics!==false && record?.pageUsage)', 'if(analytics && record?.analytics!==false && record?.pageUsage)');
if(mutant==='timeout-late-commit')mutate('request.onsuccess=()=>{\n              if(finished)return;','request.onsuccess=()=>{');
if(mutant==='prewrite-telemetry')mutate('if(revision!==telemetryRevision)return null;','if(false)return null;');
if(mutant==='prewrite-page')mutate('if(revision!==pageRevision || (enabled && telemetryAt!==telemetryRevision))return null;','if(false)return null;');
if(mutant==='no-lock-telemetry' || mutant==='no-lock-page')mutate('function withLock(callback) {','function withLock(callback) { return Promise.resolve(callback());');
if(mutant==='unknown-is-refusal')mutate('if(telemetry(record)?.analytics===false){knownRefusal=true;clearSessionStorage();}','if(record?.analytics===false){knownRefusal=true;clearSessionStorage();}');
if(mutant==='stale-legacy-seed')mutate('const current=legacySeed();','const current=migrationSeed;');
if(mutant==='discard-unsaved-legacy-refusal')mutate('migrationSeed=record;','');
if(mutant==='no-session-cleanup'){mutate('if(telemetry(record)?.analytics===false){knownRefusal=true;clearSessionStorage();}','if(telemetry(record)?.analytics===false){knownRefusal=true;}');mutate('if(!allowed())clearSessionStorage();','if(false)clearSessionStorage();');}
assert(!mutant || ['no-lock-telemetry','no-lock-page','no-session-cleanup','qa-unconditional-restore','prewrite-telemetry','prewrite-page','unknown-is-refusal','timeout-late-commit','forget-page-invalidation','late-error-rollback','stale-legacy-seed','discard-unsaved-legacy-refusal'].includes(mutant),'Unknown mutation');
const initial=(page=true)=>JSON.stringify({version:'corosolto-analytics-v1',analytics:true,...(page?{pageUsage:{version:'corosolto-page-view-v1',enabled:true}}:{})});
function fixture(){
  const values=new Map([['cs_privacy_v2',initial()]]),queue=[],writes=[],timers=new Map();let locked=false,nextTimer=0;
  const setTimer=(fn,ms)=>{const id=++nextTimer;timers.set(id,{fn,ms});return id;};
  const clearTimer=id=>timers.delete(id);
  const advance=ms=>{for(const [id,timer] of [...timers])if(timer.ms<=ms){timers.delete(id);timer.fn();}};
  const locks={request(_name,options,callback){const fn=callback||options;return new Promise((resolve,reject)=>{queue.push({fn,resolve,reject});drain();});}};
  function drain(){if(locked || !queue.length)return;locked=true;const job=queue.shift();Promise.resolve().then(job.fn).then(job.resolve,job.reject).finally(()=>{locked=false;drain();});}
  function tab({noIndexedDB=false}={}){
    const state={onRead:null,failRead:false,readsBeforeThrow:null,failWrite:false,failRemove:false},sessions=new Map([['cs_session','fixture'],['cs_invite_landing','fixture'],['essential','fixture']]),listeners=new Map();
    const localStorage={getItem(key){if(state.failRead || (key==='cs_privacy_v2' && state.readsBeforeThrow!==null && state.readsBeforeThrow--<=0))throw new Error('blocked');const value=values.get(key)??null;if(key==='cs_privacy_v2' && state.onRead){const fn=state.onRead;state.onRead=null;fn();}return value;},setItem(key,value){if(state.failWrite && key==='cs_privacy_v2')throw new Error('blocked');values.set(key,value);if(key==='cs_privacy_v2')writes.push(JSON.parse(value));},removeItem(key){if(state.failRemove)throw new Error('blocked');values.delete(key);}};
    const sessionStorage={getItem:key=>sessions.get(key)??null,setItem:(key,value)=>sessions.set(key,value),removeItem:key=>sessions.delete(key)};
    const window={addEventListener(type,fn){listeners.set(type,[...(listeners.get(type)||[]),fn]);},dispatchEvent(event){for(const fn of listeners.get(event.type)||[])fn(event);}};
    const context={window,localStorage,sessionStorage,indexedDB:noIndexedDB?undefined:privacyIndexedDB(run=>locks.request('cs-privacy-choice',{},run)),setTimeout:setTimer,clearTimeout:clearTimer,AbortController,location:{protocol:'https:',hostname:'corosolto.com.br',port:''},document:{createElement:()=>({}),head:{appendChild(){}}},CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts?.detail;}},JSON,Date};
    vm.runInNewContext(source,context);
    return {privacy:window.__csPrivacy,state,sessions,context,storage(event){for(const fn of listeners.get('storage')||[])fn(event);}};
  }
  return {values,tab,locks,writes,advance};
}
async function concurrent(){
  for(const mode of ['telemetry-refusal','page-refusal']){
    if(mutant==='no-lock-telemetry' && mode!=='telemetry-refusal')continue;
    if(mutant==='no-lock-page' && mode!=='page-refusal')continue;
    const f=fixture(),a=f.tab(),b=f.tab();let second;
    a.state.onRead=()=>{second=mode==='telemetry-refusal'?b.privacy.set(false):b.privacy.setPageUsage(false);};
    const first=mode==='telemetry-refusal'?a.privacy.setPageUsage(true):a.privacy.set(true);
    await first;await second;
    const record=JSON.parse(f.values.get('cs_privacy_v2'));
    if(mode==='telemetry-refusal')assert.equal(record.analytics,false,'Concurrent page opt-in must not erase telemetry refusal');
    else assert.equal(record.pageUsage?.enabled,false,'Concurrent telemetry opt-in must not erase page refusal');
  }
}
async function superseded(){
  for(const purpose of ['telemetry','page'])for(const newer of [false,true]){
    if(mutant==='prewrite-telemetry' && purpose!=='telemetry')continue;
    if(mutant==='prewrite-page' && purpose!=='page')continue;
    const f=fixture(),a=f.tab(),b=f.tab();let release;
    const held=f.locks.request('cs-privacy-choice',()=>new Promise(resolve=>{release=resolve;}));
    await Promise.resolve();
    const set=value=>purpose==='telemetry'?a.privacy.set(value):a.privacy.setPageUsage(value);
    const first=set(!newer),second=set(newer);
    assert.equal(f.writes.length,0,'Held lock must prevent writes');
    release();await held;
    assert.equal(await first,null,'Superseded intent must report suppression');
    await second;
    assert.equal(f.writes.length,1,'Superseded intent must not write');
    const value=JSON.parse(f.values.get('cs_privacy_v2'));
    assert.equal(purpose==='telemetry'?value.analytics:value.pageUsage?.enabled,newer,'Only the newest intention may commit');
    assert.equal(purpose==='telemetry'?b.privacy.choice()?.analytics:b.privacy.pageAllowed(),newer,'Another tab must observe only the newest choice');
  }
}
async function lateFailure(){
  for(const newer of [false,true]){
    const f=fixture(),a=f.tab();let failOld,calls=0;
    a.context.indexedDB=privacyIndexedDB(callback=>{
      calls++;if(calls===1)return new Promise((_,reject)=>{failOld=reject;});
      return Promise.resolve().then(callback);
    });
    const old=a.privacy.setPageUsage(!newer),latest=a.privacy.setPageUsage(newer);
    await latest;failOld(new Error('fixture failure'));
    await assert.doesNotReject(old,'A superseded error must not undo the newer page choice');
    assert.equal(await old,null,'An obsolete failure must report suppression');
    assert.equal(a.privacy.pageAllowed(),newer,'An obsolete failure must not change the effective page choice');
  }
}
async function revokeThenReaccept(){
  const f=fixture(),a=f.tab(),b=f.tab();let release;
  const held=f.locks.request('cs-privacy-choice',()=>new Promise(resolve=>{release=resolve;}));await Promise.resolve();
  const refusal=a.privacy.set(false),acceptance=a.privacy.set(true);
  release();await held;
  assert.equal(await refusal,null,'Superseded refusal must not write');await acceptance;
  assert.equal(a.privacy.allowed(),true,'A newer explicit telemetry acceptance must persist');
  assert.equal(a.privacy.pageAllowed(),false,'A telemetry refusal must invalidate old page consent even when superseded');
  assert.equal(b.privacy.pageAllowed(),false,'Another tab must not recover old page consent');
}
async function timeout(){
  const f=fixture(),a=f.tab();let release;
  const held=f.locks.request('cs-privacy-choice',()=>new Promise(resolve=>{release=resolve;}));await Promise.resolve();
  const old=a.privacy.set(true),latest=a.privacy.set(false);
  const rejected=latest.then(()=>null,error=>error);
  assert.equal(a.privacy.allowed(),false,'Refusal must be immediate while the lock is held');
  await Promise.resolve();
  f.advance(2000);
  assert.equal(await old,null,'A superseded timeout must not override the latest intention');
  assert(await rejected,'The latest timed-out write must report failure');
  assert.equal(a.privacy.allowed(),false,'A timed-out refusal must remain locally effective');
  release();await held;await f.locks.request('cs-privacy-choice',()=>{});
  assert.equal(f.writes.length,0,'Timed-out lock callbacks must never commit later');
}
async function session(){
  const f=fixture(),a=f.tab(),b=f.tab();
  await b.privacy.set(false);
  a.state.readsBeforeThrow=1;
  a.storage({key:'cs_privacy_v2',oldValue:initial(),newValue:f.values.get('cs_privacy_v2')});
  a.state.readsBeforeThrow=null;
  assert(!a.sessions.has('cs_session') && !a.sessions.has('cs_invite_landing'),'Cross-tab refusal must clear this tab session markers');
  assert.equal(a.sessions.get('essential'),'fixture','Essential session state must survive');
  await b.privacy.set(true);
  a.sessions.set('cs_session','later');
  a.storage({key:'cs_privacy_v2',oldValue:initial(),newValue:JSON.stringify({version:'corosolto-analytics-v1',analytics:false})});
  assert.equal(a.sessions.get('cs_session'),'later','A stale refusal event must not clear later session state');
  const local=fixture().tab();local.state.failRemove=true;
  await local.privacy.set(false);
  assert(!local.sessions.has('cs_session') && !local.sessions.has('cs_invite_landing'),'Blocked localStorage cleanup must not prevent session cleanup');
  const unknown=fixture(),other=unknown.tab(),invalid=JSON.stringify({version:'fixture-unknown',analytics:false});
  unknown.values.set('cs_privacy_v2',invalid);other.state.readsBeforeThrow=1;
  other.storage({key:'cs_privacy_v2',oldValue:initial(),newValue:invalid});
  assert.equal(other.sessions.get('cs_session'),'fixture','An unknown version must not be treated as a refusal');
  assert.equal(other.privacy.allowed(),true,'An unknown version must retain legacy default when later reads fail');
}
async function qa(){
  const f=fixture(),a=f.tab(),b=f.tab();let qaSource=readFileSync(new URL('../../public/js/qa-mobile.js',import.meta.url),'utf8');
  if(mutant==='qa-unconditional-restore'){const old='function ligaMedicao() { return () => {}; }';assert(qaSource.includes(old),'Mutation must apply');qaSource=qaSource.replace(old,"function ligaMedicao() { const before=localStorage.getItem('cs_privacy_v2');return ()=>localStorage.setItem('cs_privacy_v2',before); }");}
  const start=qaSource.indexOf('function ligaMedicao()'),end=qaSource.indexOf('\nfunction vigiaErros()',start);
  assert(start>=0 && end>start,'QA function must exist');
  a.context.CHAVE_PRIVACIDADE='cs_privacy_v2';
  vm.runInNewContext(qaSource.slice(start,end)+'\nglobalThis.restore=ligaMedicao();',a.context);
  await b.privacy.set(false);a.context.restore();
  assert.equal(JSON.parse(f.values.get('cs_privacy_v2')).analytics,false,'QA exit must preserve a newer cross-tab refusal');
  assert.equal(a.privacy.allowed(),false,'QA must preserve the effective newer choice');
  const g=fixture(),local=g.tab();local.context.CHAVE_PRIVACIDADE='cs_privacy_v2';
  vm.runInNewContext(qaSource.slice(start,end)+'\nglobalThis.restore=ligaMedicao();',local.context);
  local.state.failWrite=true;await assert.rejects(local.privacy.set(false));local.context.restore();
  assert.equal(local.privacy.allowed(),false,'QA exit must preserve a local unsaved refusal');
  const h=fixture(),timed=h.tab(),other=h.tab();timed.context.CHAVE_PRIVACIDADE='cs_privacy_v2';
  timed.context.esperaAte=async()=>{await other.privacy.set(false);return null;};
  timed.context.PRAZO_LIVE_MS=1;timed.context.VERSAO_RELATORIO=1;timed.context.publica=value=>value;
  const runStart=qaSource.indexOf('async function rodar('),runEnd=qaSource.indexOf('\n}',runStart)+2;
  assert(runStart>=0 && runEnd>runStart,'The real QA runner must exist');
  vm.runInNewContext(qaSource.slice(start,end)+'\n'+qaSource.slice(runStart,runEnd)+'\nglobalThis.qaRun=rodar("fixture");',timed.context);
  const report=await timed.context.qaRun;
  assert.equal(report.ok,false,'The QA timeout must return its failure report');
  assert.equal(JSON.parse(h.values.get('cs_privacy_v2')).analytics,false,'QA timeout must preserve a newer refusal');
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
async function withoutIndexedDB(){
  const f=fixture(),a=f.tab({noIndexedDB:true});
  const pending=a.privacy.set(false);
  assert.equal(a.privacy.allowed(),false,'A refusal must take effect before a lock attempt');
  await assert.rejects(pending,'Unavailable locks must not write unprotected preferences');
  assert.equal(JSON.parse(f.values.get('cs_privacy_v2')).analytics,true,'Unavailable locks must not claim a persisted refusal');
  assert.equal(a.privacy.pageAllowed(),false,'Unavailable locks must keep pages disabled');
}
async function legacyRefusalDuringMigration(){
  for(const [purpose,refuseFirst,blockedWrite] of [['analytics',false],['analytics',true],['pageUsage',false],['pageUsage',true],['analytics',false,true]]){
    const f=fixture();
    const denied=JSON.parse(initial());
    if(purpose==='analytics')denied.analytics=false;
    else denied.pageUsage.enabled=false;
    f.values.delete('cs_privacy_v2');
    f.values.set('cs_privacy',refuseFirst?JSON.stringify(denied):initial());
    let release;
    const held=f.locks.request('cs-privacy-choice',()=>new Promise(resolve=>{release=resolve;}));
    await Promise.resolve();
    const booting=f.tab();
    assert.equal(f.writes.length,0,'Migration must wait for the lock');
    if(purpose==='analytics' && refuseFirst)assert.equal(booting.privacy.allowed(),false,'Boot must honor a saved refusal immediately');
    booting.state.failWrite=blockedWrite;
    f.values.set('cs_privacy',refuseFirst?initial():JSON.stringify(denied));
    await Promise.resolve();
    release();await held;
    await f.locks.request('cs-privacy-choice',()=>{});
    if(blockedWrite){
      assert.equal(f.writes.length,0,'Failed migration must not report a persisted choice');
      assert.equal(booting.privacy.allowed(),false,'An observed legacy refusal must stay effective when migration cannot write');
      assert(!booting.sessions.has('cs_session'),'An observed refusal must clear pending attribution even when migration cannot write');
      continue;
    }
    assert.equal(f.writes.length,1,'Migration must write only once');
    if(purpose==='analytics'){
      assert.equal(f.writes[0].analytics,false,'A refusal written before migration commits must win');
      assert.equal(booting.privacy.allowed(),false,'The migrated refusal must become effective in the booting tab');
      assert(!booting.sessions.has('cs_session'),'The migrated refusal must clear pending attribution');
    }else{
      assert.equal(f.writes[0].pageUsage.enabled,false,'A legacy page refusal must survive the cutover');
    }
    assert.equal(booting.privacy.pageAllowed(),false,'Migration must respect the legacy refusal of page views');
  }
}
if((!which && (!mutant || mutant==='no-lock-telemetry' || mutant==='no-lock-page')) || which==='concurrent')await concurrent();
if((!which && (!mutant || mutant==='no-session-cleanup' || mutant==='unknown-is-refusal')) || which==='session')await session();
if((!which && (!mutant || mutant==='qa-unconditional-restore')) || which==='qa')await qa();
if(which==='superseded' || (!which && (!mutant || mutant==='prewrite-telemetry' || mutant==='prewrite-page')))await superseded();
if(which==='timeout' || (!which && (!mutant || mutant==='timeout-late-commit')))await timeout();
if(which==='reaccept' || (!which && (!mutant || mutant==='forget-page-invalidation')))await revokeThenReaccept();
if(which==='late-failure' || (!which && (!mutant || mutant==='late-error-rollback')))await lateFailure();
if(which==='migration' || (!which && (!mutant || mutant==='stale-legacy-seed' || mutant==='discard-unsaved-legacy-refusal')))await legacyRefusalDuringMigration();
if(!which && !mutant){await withoutIndexedDB();qaFps();}
console.log('PASS concurrent preferences, QA and session cleanup');
