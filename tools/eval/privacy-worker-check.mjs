import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const mutant = process.argv.find(arg=>arg.startsWith('--mutant='))?.slice(9);
assert(!mutant || ['get-route','post-route'].includes(mutant), 'Unknown mutation');
const root=fileURLToPath(new URL('../../',import.meta.url));
let worker=readFileSync(new URL('../../src/cf/worker.ts',import.meta.url),'utf8');
function mutate(before,after) { assert(worker.includes(before), 'Mutation must apply');worker=worker.replace(before,after); }
if(mutant==='get-route') mutate('url.pathname === USAGE_SCRIPT_PATH || ', '');
if(mutant==='post-route') mutate(
  'return (prepararResposta(await astro.fetch(request, env, ctx), url.pathname)).saida;',
  "return request.method === 'POST' ? new Response(null, {status:404}) : (prepararResposta(await astro.fetch(request, env, ctx), url.pathname)).saida;",
);
const entryScript=fileURLToPath(new URL('../../src/pages/api/usage-script.js.ts',import.meta.url));
const entryEvent=fileURLToPath(new URL('../../src/pages/api/usage-event.ts',import.meta.url));
const built=await build({
  stdin:{contents:worker,resolveDir:root+'/src/cf',sourcefile:'worker.ts',loader:'ts'},
  bundle:true,write:false,format:'esm',platform:'node',target:'node22',logLevel:'silent',
  plugins:[{name:'privacy-worker-fixtures',setup(esbuild){
    esbuild.onResolve({filter:/^@astrojs\/cloudflare\/entrypoints\/server$/},()=>({path:'astro',namespace:'privacy'}));
    esbuild.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'privacy'}));
    esbuild.onResolve({filter:/vm-assets\.manifest\.json$/},()=>({path:'manifest',namespace:'privacy'}));
    esbuild.onLoad({filter:/^astro$/,namespace:'privacy'},()=>({
      contents:`import {GET} from ${JSON.stringify(entryScript)}; import {POST} from ${JSON.stringify(entryEvent)};
        export default {fetch(request,env){globalThis.__privacyWorkerEnv=env;const path=new URL(request.url).pathname;
          if(path==='/api/usage-script.js' && request.method==='GET')return GET({request});
          if(path==='/api/usage-event' && request.method==='POST')return POST({request});
          return new Response(null,{status:404});}};`,loader:'js',resolveDir:root,
    }));
    esbuild.onLoad({filter:/^env$/,namespace:'privacy'},()=>({contents:'export const env = new Proxy({}, {get:(_,key)=>globalThis.__privacyWorkerEnv?.[key]});',loader:'js'}));
    esbuild.onLoad({filter:/^manifest$/,namespace:'privacy'},()=>({contents:'export default {files:[]};',loader:'js'}));
  }}],
});
const cache={async match(){throw new Error('Usage route must bypass cache');},async put(){throw new Error('Usage route must not cache');}};
Object.defineProperty(globalThis,'caches',{configurable:true,value:{default:cache,async open(){return cache;}}});
const workerReal=(await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'))).default;
const writes=[],assets=[];
const origin='https://corosolto.com.br';
const env={USAGE_ORIGIN:origin,USAGE_EVENTS:{writeDataPoint(point){writes.push(point);}},USAGE_EVENTS_LIMIT:{async limit(){return {success:true};}},ASSETS:{async fetch(request){assets.push(request.url);return new Response('asset');}}};
const ctx={waitUntil(){throw new Error('Usage route must not queue cache writes');}};
const get=await workerReal.fetch(new Request(origin+'/api/usage-script.js'),env,ctx);
assert.equal(get.status,200,'Worker GET must reach the usage script handler');
assert.equal(get.headers.get('location'),null,'Canonical apex script must not redirect');
assert.equal(get.headers.get('cache-control'),'no-store','Usage script must not be cached');
assert.match(await get.text(),/pageAllowed\(\)/,'Worker GET must serve the real script');
assert.equal(assets.length,0,'Usage script must bypass assets');
const post=await workerReal.fetch(new Request(origin+'/api/usage-event',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{"event":"page_view"}'}),env,ctx);
assert.equal(post.status,204,'Worker POST must reach the usage event handler');
assert.equal(post.headers.get('cache-control'),'no-store','Usage event must not be cached');
assert.equal(await post.text(),'','Usage response must stay empty');
assert.deepEqual(writes,[{blobs:['page_view']}],'Worker must deliver only the fixed event');
const invalid=await workerReal.fetch(new Request(origin+'/api/usage-event',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{"event":"page_view","path":"/private"}'}),env,ctx);
assert.equal(invalid.status,204,'Invalid event must receive the neutral response');
assert.equal(writes.length,1,'A payload with extra fields must not write');
const foreign=await workerReal.fetch(new Request(origin+'/api/usage-event',{method:'POST',headers:{origin:'https://other.invalid','content-type':'application/json'},body:'{"event":"page_view"}'}),env,ctx);
assert.equal(foreign.status,204,'A foreign Origin must receive the neutral response');
assert.equal(writes.length,1,'A foreign Origin must not write');
const wrong='https://staging.corosolto.com.br';
const wrongEnv={...env,USAGE_ORIGIN:wrong};
const wrongGet=await workerReal.fetch(new Request(wrong+'/api/usage-script.js'),wrongEnv,ctx);
assert.equal(wrongGet.headers.get('location'),null,'Rejected origin must not redirect the script request');
assert.equal(wrongGet.headers.get('cache-control'),'no-store','Rejected script must not be cached');
assert.equal(await wrongGet.text(),'','Unexpected configured origin must not receive the emitter');
const wrongPost=await workerReal.fetch(new Request(wrong+'/api/usage-event',{method:'POST',headers:{origin:wrong,'content-type':'application/json'},body:'{"event":"page_view"}'}),wrongEnv,ctx);
assert.equal(wrongPost.status,204,'Rejected origin must receive the neutral response');
assert.equal(writes.length,1,'Unexpected origin must never write');
delete globalThis.__privacyWorkerEnv;
console.log('PASS Worker routes reach real usage handlers without redirect or cache');
