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
if(mutant==='no-session-cleanup'){mutate('if(telemetry(record)?.analytics===false){knownRefusal=true;clearSessionStorage();}','if(telemetry(record)?.analytics===false){knownRefusal=true;}');mutate('\n    if(!allowed())clearSessionStorage();','\n    if(false)clearSessionStorage();');}
if(mutant==='unlocked-write')mutate('withLock(()=>{\n      const latest=','Promise.resolve().then(()=>{\n      const latest=');
if(mutant==='invalid-while-waiting')mutate("?refusalAt(latest):''","?latest.updatedAt || '':''");
if(mutant==='invalid-v2-while-waiting')mutate('standingAt=acceptedAt(standing)',"standingAt=standing?.updatedAt || ''");
if(mutant==='v2-wait')mutate('aheadRefusal(record,clickedAt) || standingRefusal(value)','standingRefusal(value)');
if(mutant==='future-wait')mutate('refusal=analytics?aheadRefusal(record,clickedAt) || standingRefusal(value):null','refusal=null');
if(mutant==='future-wait-unsaved')mutate('    keepLaterDate(refusal);\n    localRefusal=false;','    localRefusal=false;');
if(mutant==='future-wait-unsaved')mutate('analytics!==false)localStorage.setItem(KEY,JSON.stringify(refusal));','analytics!==false);');
if(mutant==='future-trust-v2')mutate("return at[0]!=='+' && at<=new Date().toISOString()?at:'';",'return at;');
if(mutant==='weak-overrules-accept')mutate('refusedAt>=standingAt','(!refusedAt || refusedAt>=standingAt)');
if(mutant==='weak-old-accept-cancels')mutate('if(standing?.analytics!==false && refusedAt','if(latest?.analytics!==true && standing?.analytics!==false && refusedAt');
if(mutant==='weak-save-lost')mutate('notifyPage();\n    }).catch(()=>{});\n  }\n  try','notifyPage();\n    }).catch(()=>{localRefusal=false;});\n  }\n  try');
if(mutant==='old-accept-cancels')mutate('if(standing?.analytics!==false && refusedAt','if(latest?.analytics!==true && standing?.analytics!==false && refusedAt');
if(mutant==='old-removal-cancels')mutate('if(standing?.analytics!==false && refusedAt','if(latest && standing?.analytics!==false && refusedAt');
if(mutant==='ignore-newer-refusal')mutate('?latestAt:legacyAt;','?legacyAt:legacyAt;');
if(mutant==='newer-accept-loses')mutate(' && refusedAt>=standingAt','');
if(mutant==='tie-while-waiting')mutate('refusedAt>=standingAt','refusedAt>standingAt');
if(mutant==='player-accept-ignored')mutate('localRefusal=false;invalidatePage=false;','invalidatePage=false;');
if(mutant==='guard-telemetry')mutate('if(telemetryAt===telemetryRevision)localRefusal=false;','localRefusal=false;');
if(mutant==='unsaved-reconcile')mutate('notifyPage();\n    }).catch(()=>{});\n  }\n  try','notifyPage();\n    }).catch(()=>{localRefusal=false;});\n  }\n  try');
if(mutant==='reconcile-unguarded'){mutate('if(telemetryAt===telemetryRevision)localRefusal=false;','localRefusal=false;');mutate('if(pageAt===pageRevision && !localPageRefusal','if(!localPageRefusal');}
assert(!mutant || ['no-lock-telemetry','no-lock-page','no-session-cleanup','qa-unconditional-restore','prewrite-telemetry','prewrite-page','unknown-is-refusal','timeout-late-commit','forget-page-invalidation','late-error-rollback','stale-legacy-seed','discard-unsaved-legacy-refusal','unlocked-write','reconcile-unguarded','unsaved-reconcile','guard-telemetry','old-accept-cancels','old-removal-cancels','ignore-newer-refusal','newer-accept-loses','tie-while-waiting','player-accept-ignored','invalid-while-waiting','invalid-v2-while-waiting','weak-overrules-accept','weak-old-accept-cancels','weak-save-lost','future-wait','future-wait-unsaved','future-trust-v2','v2-wait'].includes(mutant),'Unknown mutation');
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
async function legacyReconcile(){
  for(const race of [false,true]){
    const f=fixture();
    const a=f.tab(),b=f.tab();
    f.values.set('cs_privacy_v2',JSON.stringify({version:'corosolto-analytics-v2',analytics:true,updatedAt:'2026-11-30T12:00:00.000Z',pageUsage:{version:'corosolto-page-view-v1',enabled:true}}));
    f.values.set('cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:false,updatedAt:'2026-12-01T12:00:00.000Z'}));
    let release;
    const held=f.locks.request('cs-privacy-choice',()=>new Promise(resolve=>{release=resolve;}));
    await Promise.resolve();
    const second=race?b.privacy.set(true):null;
    a.storage({key:'cs_privacy',newValue:f.values.get('cs_privacy')});
    await Promise.resolve();
    assert.equal(f.writes.length,0,'The reconciler must wait for the lock');
    assert.equal(a.privacy.allowed(),false,'A newer saved legacy choice must take effect immediately in this tab');
    release();await held;
    if(second)await second;
    await f.locks.request('cs-privacy-choice',()=>{});
    const record=JSON.parse(f.values.get('cs_privacy_v2'));
    if(race){
      assert.equal(record.analytics,true,'A newer committed choice must survive the reconciliation');
      assert.equal(record.pageUsage?.enabled,true,'The surviving choice must keep its page consent');
      assert.equal(a.privacy.allowed(),true,'The reconciling tab must converge to the newer committed choice');
      assert.equal(a.privacy.pageAllowed(),true,'The reconciling tab must restore the surviving page consent');
    }else{
      assert.equal(record.analytics,false,'The reconciled choice must persist under the v2 key');
      assert.equal(record.updatedAt,'2026-12-01T12:00:00.000Z','The reconciled choice must keep the newer timestamp');
      assert(!record.pageUsage,'The reconciled choice must clear page consent');
      assert.equal(a.privacy.allowed(),false,'The reconciling tab must keep the reconciled choice');
      assert.equal(b.privacy.allowed(),false,'Another tab must observe the reconciled choice');
    }
  }
}
async function legacyWindow(){
  for(const purpose of ['telemetry','page']){
    const f=fixture();
    const a=f.tab(),b=f.tab();
    f.values.set('cs_privacy_v2',JSON.stringify({version:'corosolto-analytics-v2',analytics:true,updatedAt:'2026-11-30T12:00:00.000Z',pageUsage:{version:'corosolto-page-view-v1',enabled:true}}));
    f.values.set('cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:false,updatedAt:'2026-12-01T12:00:00.000Z'}));
    let release;
    const held=f.locks.request('cs-privacy-choice',()=>new Promise(resolve=>{release=resolve;}));
    await Promise.resolve();
    const newer=b.privacy.set(true);
    a.storage({key:'cs_privacy',newValue:f.values.get('cs_privacy')});
    assert.equal(a.privacy.allowed(),false,'A newer saved legacy choice must take effect immediately in this tab');
    a.state.failWrite=true;
    const refused=(purpose==='telemetry'?a.privacy.set(false):a.privacy.setPageUsage(false)).then(()=>null,error=>error);
    release();await held;await newer;
    await f.locks.request('cs-privacy-choice',()=>{});
    assert(await refused,'The fixture save must fail');
    const record=JSON.parse(f.values.get('cs_privacy_v2'));
    assert.equal(record.analytics,true,'The newer committed choice must survive the failed save');
    if(purpose==='telemetry'){
      assert.equal(a.privacy.allowed(),false,'A failed refusal save must stay effective during reconciliation');
      assert.equal(a.privacy.pageAllowed(),false,'A failed refusal save must keep page views off during reconciliation');
    }else{
      assert.equal(record.pageUsage?.enabled,true,'The newer committed page consent must survive the failed save');
      assert.equal(a.privacy.allowed(),true,'A page-only refusal must not suppress the surviving telemetry choice');
      assert.equal(a.privacy.pageAllowed(),false,'A failed page refusal save must stay effective during reconciliation');
    }
  }
}
async function refusalWhileWaiting(){
  const refusedAt='2026-12-01T12:00:00.000Z',newerAt='2026-12-01T12:00:05.000Z';
  const old=(analytics,updatedAt)=>JSON.stringify({version:'corosolto-analytics-v1',analytics,...(updatedAt?{updatedAt}:{})});
  const accepted=updatedAt=>JSON.stringify({version:'corosolto-analytics-v2',analytics:true,updatedAt});
  const only={'old-accept-cancels':'old-accept','old-removal-cancels':'old-removal','ignore-newer-refusal':'newer-refusal','newer-accept-loses':'newer-accept','tie-while-waiting':'same-time-accept','player-accept-ignored':'player-accept','invalid-while-waiting':'invalid-refusal','invalid-v2-while-waiting':'invalid-v2'}[mutant];
  for(const step of ['old-accept','old-removal','undated','newer-refusal','newer-accept','same-time-accept','player-accept','invalid-refusal','invalid-v2','failed-save']){
    if(only && step!==only)continue;
    const f=fixture(),a=f.tab(),b=f.tab();let release,player;
    f.values.set('cs_privacy_v2',accepted('2026-11-30T12:00:00.000Z'));
    f.values.set('cs_privacy',old(false,refusedAt));
    const held=f.locks.request('cs-privacy-choice',()=>new Promise(resolve=>{release=resolve;}));
    await Promise.resolve();
    a.storage({key:'cs_privacy',newValue:f.values.get('cs_privacy')});
    assert.equal(a.privacy.allowed(),false,'A dated refusal must take effect while its save waits');
    const write=value=>{if(value===null)f.values.delete('cs_privacy');else f.values.set('cs_privacy',value);a.storage({key:'cs_privacy',newValue:value});};
    if(step==='old-accept')write(old(true,newerAt));
    if(step==='old-removal')write(null);
    if(step==='undated')write(old(false));
    if(step==='newer-refusal')write(old(false,newerAt));
    if(step==='invalid-refusal')write(old(false,'not-a-date'));
    if(step==='invalid-v2')f.values.set('cs_privacy_v2',accepted('not-a-date'));
    if(step==='newer-accept')f.values.set('cs_privacy_v2',accepted(newerAt));
    if(step==='same-time-accept')f.values.set('cs_privacy_v2',accepted(refusedAt));
    if(step==='player-accept')player=a.privacy.set(true);
    if(step==='failed-save'){a.state.failWrite=true;write(old(true,newerAt));}
    release();await held;await player;
    await new Promise(setImmediate);
    await f.locks.request('cs-privacy-choice',()=>{});
    const record=JSON.parse(f.values.get('cs_privacy_v2'));
    const kept=step==='newer-accept' || step==='player-accept';
    if(step==='failed-save')assert.equal(f.writes.length,0,'The fixture save must fail');
    else assert.equal(record.analytics,kept,`The saved choice must be right after ${step}`);
    assert.equal(a.privacy.allowed(),kept,`The waiting tab must be right after ${step}`);
    if(step!=='failed-save')assert.equal(b.privacy.allowed(),kept,`Another tab must be right after ${step}`);
    if(!kept)assert.equal(a.privacy.pageAllowed(),false,`Page views must stay off after ${step}`);
    if(step==='newer-refusal')assert.equal(record.updatedAt,newerAt,'The newer refusal date must be saved');
    else if(!kept && step!=='failed-save')assert.equal(record.updatedAt,refusedAt,`The refusal date must be saved after ${step}`);
  }
}
async function futureRefusalWhileWaiting(){
  const future='2099-01-01T00:00:00.000Z';
  const old=JSON.stringify({version:'corosolto-analytics-v1',analytics:false,updatedAt:future});
  const only={'future-wait':'refused','future-wait-unsaved':'accepted','future-trust-v2':'future-accept'}[mutant];
  for(const start of ['refused','accepted','future-accept'])for(const delivered of [false,true]){
    if(only && start!==only)continue;
    const f=fixture(),a=f.tab(),b=f.tab();let release;
    f.values.set('cs_privacy_v2',JSON.stringify({version:'corosolto-analytics-v2',analytics:start!=='refused',updatedAt:start==='future-accept'?'2099-06-01T00:00:00.000Z':'2026-11-30T12:00:00.000Z'}));
    const held=f.locks.request('cs-privacy-choice',()=>new Promise(resolve=>{release=resolve;}));
    await Promise.resolve();
    const outcome=a.privacy.set(true).then(value=>value,error=>error.message);
    f.values.set('cs_privacy',old);
    if(delivered)for(const tab of [a,b])tab.storage({key:'cs_privacy',newValue:old});
    release();await held;
    const result=await outcome;
    await new Promise(setImmediate);
    await f.locks.request('cs-privacy-choice',()=>{});
    const label=`${start}, event ${delivered}`;
    assert(result===null || result==='privacy_refused',`A refusal arriving during the wait must stop the acceptance: ${label}`);
    assert.equal(JSON.parse(f.values.get('cs_privacy_v2')).analytics,false,`The refusal must be saved: ${label}`);
    for(const tab of [a,b])assert.equal(tab.privacy.allowed(),false,`Both tabs must be off: ${label}`);
    assert.equal(a.privacy.pageAllowed(),false,`Page views must be off: ${label}`);
    const failing=f.tab();failing.state.failWrite=true;
    await assert.rejects(failing.privacy.set(true));
    assert.equal(failing.privacy.allowed(),false,'A refused acceptance must stay off when storage fails');
  }
  for(const mode of ['deleted','event']){
    if(only && !(mutant==='future-trust-v2'))continue;
    const f=fixture(),a=f.tab();
    const dated='2026-12-01T12:00:00.000Z';let release;
    f.values.set('cs_privacy_v2',JSON.stringify({version:'corosolto-analytics-v2',analytics:true,updatedAt:'2026-11-30T12:00:00.000Z'}));
    const refusal=JSON.stringify({version:'corosolto-analytics-v1',analytics:false,updatedAt:dated});
    f.values.set('cs_privacy',refusal);
    const held=f.locks.request('cs-privacy-choice',()=>new Promise(resolve=>{release=resolve;}));
    await Promise.resolve();
    a.storage({key:'cs_privacy',newValue:refusal});
    if(mode==='deleted')f.values.delete('cs_privacy');
    f.values.set('cs_privacy_v2',JSON.stringify({version:'corosolto-analytics-v2',analytics:true,updatedAt:'2099-06-01T00:00:00.000Z'}));
    release();await held;await new Promise(setImmediate);await f.locks.request('cs-privacy-choice',()=>{});
    assert.equal(JSON.parse(f.values.get('cs_privacy_v2')).analytics,false,`An acceptance dated in the future must not end a waiting refusal: ${mode}`);
    assert.equal(a.privacy.allowed(),false,`The waiting tab must stay off: ${mode}`);
  }
}
async function savedRefusalWhileWaiting(){
  for(const delivered of [false,true]){
    const f=fixture(),a=f.tab(),b=f.tab();let release;
    const held=f.locks.request('cs-privacy-choice',()=>new Promise(resolve=>{release=resolve;}));
    await Promise.resolve();
    const outcome=a.privacy.set(true).then(()=>'accepted',error=>error.message);
    const oldValue=f.values.get('cs_privacy_v2'),newValue=JSON.stringify({version:'corosolto-analytics-v2',analytics:false,updatedAt:'2099-01-01T00:00:00.000Z'});
    f.values.set('cs_privacy_v2',newValue);
    if(delivered)for(const tab of [a,b])tab.storage({key:'cs_privacy_v2',oldValue,newValue});
    release();await held;
    assert.equal(await outcome,'privacy_refused',`A saved refusal must be re-read inside the lock: event ${delivered}`);
    assert.equal(f.values.get('cs_privacy_v2'),newValue,'The saved refusal must not change');
    for(const tab of [a,b])assert.equal(tab.privacy.allowed(),false,'Both tabs must be off');
  }
}
async function weakRefusalWhileWaiting(){
  const dated='2026-12-01T12:00:00.000Z';
  const refusal=updatedAt=>JSON.stringify({version:'corosolto-analytics-v1',analytics:false,updatedAt});
  const accepted=updatedAt=>JSON.stringify({version:'corosolto-analytics-v2',analytics:true,updatedAt});
  const only={'weak-overrules-accept':'new-tab-accept','weak-old-accept-cancels':'old-accept','weak-save-lost':'failed-save'}[mutant];
  for(const at of [undefined,'not-a-date'])for(const step of ['nothing','old-accept','new-tab-accept','player-accept','failed-save']){
    if(only && step!==only)continue;
    const f=fixture(),a=f.tab(),b=f.tab();let release,player;
    f.values.set('cs_privacy_v2',accepted());
    f.values.set('cs_privacy',refusal(at));
    const held=f.locks.request('cs-privacy-choice',()=>new Promise(resolve=>{release=resolve;}));
    await Promise.resolve();
    for(const tab of [a,b])tab.storage({key:'cs_privacy',newValue:f.values.get('cs_privacy')});
    assert.equal(a.privacy.allowed(),false,'The refusal must take effect in both tabs');
    assert.equal(b.privacy.allowed(),false,'The refusal must take effect in both tabs');
    if(step==='old-accept'){const value=JSON.stringify({version:'corosolto-analytics-v1',analytics:true,updatedAt:dated});f.values.set('cs_privacy',value);for(const tab of [a,b])tab.storage({key:'cs_privacy',newValue:value});}
    if(step==='new-tab-accept')f.values.set('cs_privacy_v2',accepted(dated));
    if(step==='player-accept')player=a.privacy.set(true);
    if(step==='failed-save')a.state.failWrite=b.state.failWrite=true;
    release();await held;await player;
    await new Promise(setImmediate);
    await f.locks.request('cs-privacy-choice',()=>{});
    const kept=step==='new-tab-accept' || step==='player-accept',record=JSON.parse(f.values.get('cs_privacy_v2'));
    if(step!=='failed-save'){
      assert.equal(record.analytics,kept,`The weak refusal must save the right choice after ${step}`);
      if(!kept)assert(!('updatedAt' in record),'A refusal without a valid date must not gain one');
    }
    for(const tab of [a,b])assert.equal(tab.privacy.allowed(),kept,`Both tabs must be right after ${step}`);
  }
}
async function reconcileFailedSave(){
  const f=fixture(),a=f.tab();
  f.values.set('cs_privacy_v2',JSON.stringify({version:'corosolto-analytics-v2',analytics:true,updatedAt:'2026-11-30T12:00:00.000Z'}));
  f.values.set('cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:false,updatedAt:'2026-12-01T12:00:00.000Z'}));
  a.state.failWrite=true;
  a.storage({key:'cs_privacy',newValue:f.values.get('cs_privacy')});
  await new Promise(setImmediate);
  await f.locks.request('cs-privacy-choice',()=>{});
  assert.equal(f.writes.length,0,'The fixture save must fail');
  assert.equal(a.privacy.allowed(),false,'A refusal must stay effective when reconciliation cannot save');
  assert.equal(a.privacy.pageAllowed(),false,'Page views must stay off when reconciliation cannot save');
}
if((!which && (!mutant || mutant==='no-lock-telemetry' || mutant==='no-lock-page')) || which==='concurrent')await concurrent();
if((!which && (!mutant || mutant==='no-session-cleanup' || mutant==='unknown-is-refusal')) || which==='session')await session();
if((!which && (!mutant || mutant==='qa-unconditional-restore')) || which==='qa')await qa();
if(which==='superseded' || (!which && (!mutant || mutant==='prewrite-telemetry' || mutant==='prewrite-page')))await superseded();
if(which==='timeout' || (!which && (!mutant || mutant==='timeout-late-commit')))await timeout();
if(which==='reaccept' || (!which && (!mutant || mutant==='forget-page-invalidation')))await revokeThenReaccept();
if(which==='late-failure' || (!which && (!mutant || mutant==='late-error-rollback')))await lateFailure();
if(which==='migration' || (!which && (!mutant || mutant==='stale-legacy-seed' || mutant==='discard-unsaved-legacy-refusal')))await legacyRefusalDuringMigration();
if(which==='legacy-reconcile' || (!which && (!mutant || mutant==='unlocked-write')))await legacyReconcile();
if(which==='legacy-window' || (!which && (!mutant || ['reconcile-unguarded','guard-telemetry'].includes(mutant))))await legacyWindow();
if(which==='refusal-waiting' || (!which && (!mutant || ['old-accept-cancels','old-removal-cancels','ignore-newer-refusal','newer-accept-loses','tie-while-waiting','player-accept-ignored','invalid-while-waiting','invalid-v2-while-waiting'].includes(mutant))))await refusalWhileWaiting();
if(which==='future-waiting' || (!which && (!mutant || ['future-wait','future-wait-unsaved','future-trust-v2'].includes(mutant))))await futureRefusalWhileWaiting();
if(which==='saved-waiting' || (!which && (!mutant || mutant==='v2-wait')))await savedRefusalWhileWaiting();
if(which==='weak-waiting' || (!which && (!mutant || ['weak-overrules-accept','weak-old-accept-cancels','weak-save-lost'].includes(mutant))))await weakRefusalWhileWaiting();
if(which==='reconcile-failed-save' || (!which && (!mutant || mutant==='unsaved-reconcile')))await reconcileFailedSave();
if(!which && !mutant){await withoutIndexedDB();qaFps();}
console.log('PASS concurrent preferences, QA and session cleanup');
