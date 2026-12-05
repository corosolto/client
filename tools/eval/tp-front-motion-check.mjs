import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { spawnSync } from 'node:child_process';
if(process.argv.includes('--verificar-mutante')){
 const r=spawnSync(process.execPath,[process.argv[1],'--mutante=sem-restauracao'],{encoding:'utf8'});
 if(r.status!==1||!r.stdout.includes(' FAIL'))throw Error('mutante de restauração não foi detectado');
 console.log('mutante sem-restauracao detectado');process.exit(0);
}
if(process.argv.includes('--mutante=sem-restauracao')){
 const target=new URL('../../public/js/glbchars.js',import.meta.url).href;
 registerHooks({load(url,context,next){if(url!==target)return next(url,context);let source=fs.readFileSync(new URL(url),'utf8');const anchor='for (const [bone, pose] of this._tpFrontPose) bone.quaternion.copy(pose);';if(source.split(anchor).length!==2)throw Error('missing mutation anchor');return{format:'module',source:source.replace(anchor,''),shortCircuit:true};}});
}
const localFetch = async (url) => {
  const file = path.resolve('public', String(url).split('?')[0].replace(/^\//, ''));
  if (!fs.existsSync(file)) return new Response('', { status: 404 });
  return new Response(fs.readFileSync(file));
};
Object.defineProperty(globalThis, 'fetch', { configurable: true, get: () => localFetch, set() {} });
const { THREE, CHARACTERS } = await import('./harness.mjs');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: localFetch });
GLTFLoader.prototype.load = function (url, done, progress, fail) {
  const file = path.resolve('public', url.split('?')[0].replace(/^\//, ''));
  const loader = new GLTFLoader();
  loader.register(() => ({
    name: 'EXT_texture_webp',
    async loadTexture() { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; },
  }));
  Promise.resolve().then(async () => {
    const bytes = fs.readFileSync(file);
    done(await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''));
  }).catch((e) => fail?.(e));
};
const G = await import('../../public/js/glbchars.js');




const ids=['caminhoneiro','lampiao','mariabonita','mst'];await G.preloadCharacterAssets(ids,{weapons:['famas','ak','pistol']});
let failures=0;
for(const id of ids)for(const fps of [30,60,144]){
 const m=G.buildCharacterModel(CHARACTERS.find(c=>c.id===id),{weaponId:'famas'}),c=m.ctrl,k=c?.ikL;if(!k)throw Error(`${id}: support IK unavailable`);let previous=null,max=0;
 for(let frame=1;frame<=fps*10;frame++){
  c.update(1/fps,0,true,0,false);m.group.updateMatrixWorld(true);const q=k.end.getWorldQuaternion(new THREE.Quaternion());if(previous)max=Math.max(max,previous.angleTo(q)*180/Math.PI);previous=q;
 }
 const ok=max<=1;if(!ok)failures++;console.log(`${id} ${fps} FPS: ${max.toFixed(3)}° ${ok?'PASS':'FAIL'}`);
}
if(!process.argv.includes('--mutante=sem-restauracao')){
 const def=CHARACTERS.find(c=>c.id==='caminhoneiro');
 const fresh=()=>{const m=G.buildCharacterModel(def,{weaponId:'famas'}),c=m.ctrl;for(let i=0;i<120&&!c._tpFrontPoseAtiva;i++)c.update(1/60,0,true,0);if(!c._tpFrontPoseAtiva||!c.ikL)throw Error('right and support IK did not run together');return m;};
 for(const mode of ['idle','morte','emote','saque','sem-ik']){
  const m=fresh(),c=m.ctrl,saved=c._tpFrontPose.map(([bone,pose])=>[bone,pose.clone()]);
  if(mode==='morte')c.die();else if(mode==='emote')c.emote('danca');else if(mode==='saque'){c._extrasReady=true;c.draw();if(!c._drawT&&!c._upperName)throw Error('draw did not start');}else if(mode==='sem-ik')c.lod=2;
  let checked=false;const advance=c.mixer.update;c.mixer.update=function(dt){if(saved.some(([bone,pose])=>!bone.quaternion.equals(pose)))throw Error(`${mode}: right pose not restored before mixer`);checked=true;return advance.call(this,dt);};
  c.update(0,0,true,0);if(!checked)throw Error(`${mode}: mixer not reached`);console.log(`${mode}: restored before mixer`);
 }
 const previous=fresh(),next=G.buildCharacterModel(def,{weaponId:'ak'});if(!next?.ctrl||next.ctrl===previous.ctrl||next.ctrl.tpMount.rArm===previous.ctrl.tpMount.rArm)throw Error('weapon swap reused prior controller or bones');
 for(let i=0;i<30;i++)next.ctrl.update(1/60,0,true,0);if(!next.ctrl.ikL||!next.ctrl._tpFrontPoseAtiva)throw Error('weapon swap lost right or support IK');
 const k=next.ctrl.ikL,target=k.gun.localToWorld(k.fore.clone()),palm=k.end.localToWorld(k.endOffset.clone());if(!Number.isFinite(palm.distanceTo(target)))throw Error('weapon swap produced invalid support contact');
 console.log('troca de arma: independent controller with both IK paths');
}
if(failures)process.exitCode=1;
