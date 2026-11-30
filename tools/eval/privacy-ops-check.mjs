import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const fixtureNavigator={locks:{request(_name,_options,callback){try{return Promise.resolve(callback());}catch(error){return Promise.reject(error);}}}};

const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const mutant=process.argv.find(s=>s.startsWith('--mutant='))?.slice(9);
assert(!mutant || ['ops-ignore-refusal','ops-continue-after-withdraw','perf-continue-after-withdraw'].includes(mutant),'Unknown mutation');
const store=new Map(),winEvents=new Map(),docEvents=new Map();
const intervals=[],timers=[],rafs=[],observers=[];
let now=0;
const listen=(events,type,fn)=>events.set(type,[...(events.get(type)||[]),fn]);
const dispatch=(events,event)=>(events.get(event.type)||[]).forEach(fn=>fn(event));
const context={
  localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  sessionStorage:{removeItem(){}},
  CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail;}},
  URL,URLSearchParams,Date,JSON,navigator:fixtureNavigator,setTimeout,clearTimeout,AbortController,
  setTimeout:fn=>timers.push(fn),setInterval:fn=>intervals.push(fn),
  requestAnimationFrame:fn=>rafs.push(fn),performance:{now:()=>now},
  location:{href:'http://127.0.0.1:8137/',hostname:'127.0.0.1',search:''},
  PerformanceObserver:class{
    constructor(fn){this.fn=fn;observers.push(this);}
    observe(options){assert.equal(options.buffered,false,'Historical resources must not enter a new opt-in');}
  },
  window:{dispatchEvent:e=>dispatch(winEvents,e),addEventListener:(type,fn)=>listen(winEvents,type,fn)},
  document:{hidden:false,addEventListener:(type,fn)=>listen(docEvents,type,fn),createElement:()=>({}),head:{appendChild:()=>{}}},
};
context.analyticsAllowed=()=>context.window.__csPrivacy.allowed();
vm.createContext(context);
// Medição é ligada por padrão: só a recusa gravada antes do boot segura o ops.js.
store.set('cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:false}));
vm.runInContext(read('public/js/privacy-runtime.js'),context,{timeout:1000});
let ops=read('public/js/ops.js').replace(/^import .*;$/gm,'').replace(/^export .*;$/gm,'');
if(mutant==='ops-ignore-refusal'){
  const changed=ops.replace('if(!analyticsAllowed())return;','');
  assert.notEqual(changed,ops,'ops-ignore-refusal mutation did not apply');ops=changed;
}
if(mutant==='ops-continue-after-withdraw'){
  const changed=ops.replaceAll('if (!analyticsAllowed()) return;','').replace('if (!analyticsAllowed() || !rafAtivo) return;','if (!rafAtivo) return;');
  assert.notEqual(changed,ops,'ops-continue-after-withdraw mutation did not apply');ops=changed;
}
vm.runInContext(ops,context,{timeout:1000});
const privacy=context.window.__csPrivacy;
const state=context.window.__csbOps._estado;
assert.equal(intervals.length,0,'Stored refusal must not install game collection');
assert.equal(observers.length,0,'Stored refusal must not observe resources');
assert.equal(context.window.__csbOps.resumoBeacon(),null,'Stored refusal must not expose a beacon');
assert(!store.has('cs_ops_last'),'Stored refusal must not persist diagnostics');
console.log('PASS stored refusal starts no collection or persistence');

{ // Navegador sem escolha: o mesmo ops.js começa a medir no boot.
  const fresh=[];
  const ctx={...context,setInterval:fn=>fresh.push(fn),setTimeout(){},requestAnimationFrame(){},PerformanceObserver:class{constructor(fn){this.fn=fn;}observe(){}},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},window:{dispatchEvent(){},addEventListener(){}},document:{...context.document,addEventListener(){}}};
  ctx.analyticsAllowed=()=>ctx.window.__csPrivacy.allowed();
  vm.createContext(ctx);
  vm.runInContext(read('public/js/privacy-runtime.js'),ctx,{timeout:1000});
  vm.runInContext(ops,ctx,{timeout:1000});
  assert.equal(fresh.length,1,'No stored choice must start game collection by default');
  console.log('PASS default allow starts collection without a stored choice');
}

await privacy.set(true);
assert.equal(intervals.length,1,'Explicit opt-in must start monitoring');
assert.equal(observers.length,1,'Explicit opt-in must start resource monitoring');
context.window.__game={state:'live',_mapId:'consented-fixture-map',ctf:false};
intervals[0]();now=1100;rafs.shift()(now);now=2200;rafs.shift()(now);
dispatch(winEvents,{type:'pagehide'});
assert(store.has('cs_ops_last'),'Explicit opt-in must allow persistence');
assert.equal(state.partida.mapa,'consented-fixture-map');assert(state.fps.amostras.length>0);
const pendingFrame=rafs.shift();assert.equal(typeof pendingFrame,'function');
await privacy.setPageUsage(true);
assert.equal(state.partida.mapa,'consented-fixture-map','Page consent must preserve game diagnostics');
await privacy.setPageUsage(false);
assert.equal(state.partida.mapa,'consented-fixture-map','Page withdrawal must preserve game diagnostics');
console.log('PASS explicit opt-in records fixture gameplay and FPS');

await privacy.set(false);
assert(!store.has('cs_ops_last'),'Withdrawal must remove diagnostics storage');
assert.equal(context.window.__csbOps.resumoBeacon(),null,'Withdrawal must suppress beacon');
pendingFrame(3300);intervals[0]();
observers[0].fn({getEntries:()=>[{responseStatus:500,name:'http://127.0.0.1/denied-resource',initiatorType:'fetch'}]});
dispatch(winEvents,{type:'error',message:'denied-fixture-error'});
dispatch(winEvents,{type:'unhandledrejection'});
dispatch(winEvents,{type:'webglcontextlost'});
dispatch(winEvents,{type:'pagehide'});
context.document.hidden=true;dispatch(docEvents,{type:'visibilitychange'});
assert.equal(state.fps.amostras.length,0,'Withdrawal must purge FPS memory');
assert.equal(state.partida.mapa,null,'Denied interval must not capture map');
assert.equal(state.recursos.total,0,'Denied observer callback must not collect resources');
assert.equal(state.erros.total,0,'Denied error callback must not collect errors');
assert.equal(state.erros.promessas,0,'Denied promise callback must not collect errors');
assert.equal(state.webgl.perdidos,0,'Denied WebGL callback must not collect errors');
assert(!store.has('cs_ops_last'),'Denied exit callbacks must not repersist diagnostics');
console.log('PASS withdrawal purges memory/storage and pending callbacks collect nothing');

await privacy.set(true);
const after=context.window.__csbOps.resumoBeacon();
assert.equal(after.ultimaFase,null,'New opt-in must not replay withdrawn session');
assert.equal(after.mapa,null,'New opt-in must not replay denied map');
assert.equal(after.fpsAmostras,0,'New opt-in must not replay withdrawn FPS');
assert.equal(intervals.length,1,'New opt-in must not duplicate game monitoring');
assert.equal(observers.length,1,'New opt-in must not duplicate resource observers');
console.log('PASS later opt-in does not replay denied or withdrawn diagnostics');

context.localStorage.setItem=()=>{throw new Error('write blocked');};
await assert.rejects(privacy.set(false),'A failed refusal must report unsaved storage');
assert.equal(context.window.__csbOps.resumoBeacon(),null,'A failed persisted refusal must still stop the real beacon locally');
intervals[0]();
assert.equal(state.partida.mapa,null,'A failed persisted refusal must stop the real game collector locally');


const main=read('public/js/main.js');
const start=main.indexOf('function _perfMedeFps('),end=main.indexOf('function _perfFinish(',start);
assert(start>=0 && end>start,'Real FPS collector not found');
let perf=main.slice(start,end);
if(mutant==='perf-continue-after-withdraw'){
  const changed=perf.replaceAll('if (!analyticsAllowed()) return;','');
  assert.notEqual(changed,perf,'perf-continue-after-withdraw mutation did not apply');perf=changed;
}
let allowed=true,time=0,completed=0;const queued=[];
const perfContext={performance:{now:()=>time},analyticsAllowed:()=>allowed,requestAnimationFrame:fn=>queued.push(fn),_perfFinish:()=>completed++};
vm.createContext(perfContext);vm.runInContext(perf+'\n_perfMedeFps(1);',perfContext,{timeout:1000});
assert.equal(queued.length,1,'Permitted FPS sample must schedule');
allowed=false;time=1100;queued.shift()();
assert.equal(completed,0,'Pending FPS must stop when permission is withdrawn');
assert.equal(queued.length,0,'Withdrawn FPS must not schedule more samples');
vm.runInContext('_perfMedeFps(1);',perfContext,{timeout:1000});
assert.equal(queued.length,0,'Denied FPS collector must not start');
console.log('PASS withdrawal halts pending FPS and denies new samples');
console.log('PRIVACY OPS 5 PASS (real collectors; isolated scheduler/storage; no browser or external services)');
