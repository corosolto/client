import fs from 'node:fs';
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
import path from 'node:path';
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




const ids=['sindicato','mst','doutora','mistico','sertanejo','ancap','canarinho','rapper','pagodeiro','chave','juiz','jozo','trapfunk','coach'];
await G.preloadCharacterAssets(ids,{weapons:['pistol']});let failures=0;
for(const id of ids)for(const fps of [30,60,144]){
 const m=G.buildCharacterModel(CHARACTERS.find(c=>c.id===id),{weaponId:'pistol'}),c=m.ctrl,r=c?.tpMount?.handBone,l=c?.torso?.lHand;
 if(!r||!l)throw Error(`${id}: hands unavailable`);let pr,pl,maxR=0,maxL=0;
 for(let frame=1;frame<=fps*10;frame++){
  c.update(1/fps,0,true,0,false);m.group.updateMatrixWorld(true);
  const qr=r.getWorldQuaternion(new THREE.Quaternion()),ql=l.getWorldQuaternion(new THREE.Quaternion());
  if(frame>fps&&pr){maxR=Math.max(maxR,pr.angleTo(qr)*180/Math.PI);maxL=Math.max(maxL,pl.angleTo(ql)*180/Math.PI)}pr=qr;pl=ql;
 }
 const ok=maxR<=1&&maxL<=1;if(!ok)failures++;console.log(`${id} ${fps} FPS: right ${maxR.toFixed(3)}° left ${maxL.toFixed(3)}° ${ok?'PASS':'FAIL'}`);
}
if (!process.argv.includes('--mutante=sem-restauracao')) {
 const def = CHARACTERS.find(c => c.id === 'sertanejo');
 const fresh = () => {
  const model = G.buildCharacterModel(def, { weaponId: 'pistol' }), c = model.ctrl;
  for (let i = 0; i < 90 && (!c._tpFrontPoseAtiva || c._tpFrontPose.length < 4); i++) c.update(1 / 60, 0, true, 0);
  if (!c._tpFrontPoseAtiva || c._tpFrontPose.length < 4) throw Error('one-hand pose did not save both arms');
  return model;
 };
 for (const mode of ['idle', 'death', 'emote', 'reset', 'respawn']) {
  const c = fresh().ctrl, saved = c._tpFrontPose.map(([bone, pose]) => [bone, pose.clone()]);
  if (mode === 'death') c.die();
  if (mode === 'emote') c.emote('danca');
  if (mode === 'reset') { c.cur.reset(); c.revive(); }
  if (mode === 'respawn') { c.die(); c.revive(); }
  let checked = false; const advance = c.mixer.update;
  c.mixer.update = function(dt) {
   if (saved.some(([bone, pose]) => !bone.quaternion.equals(pose))) throw Error(`${mode}: pose not restored before mixer`);
   if (c._tpFrontPoseAtiva || c._tpFrontPose.length) throw Error(`${mode}: saved pose remains active`);
   checked = true; return advance.call(this, dt);
  };
  c.update(0, 0, true, 0); if (!checked) throw Error(`${mode}: mixer not reached`);
  console.log(`${mode}: restored and cleared before mixer`);
 }
 const previous = fresh().ctrl, next = G.buildCharacterModel(def, { weaponId: 'famas' }).ctrl;
 if (previous === next || previous.tpMount.rArm === next.tpMount.rArm || next._tpFrontPoseAtiva) throw Error('weapon swap reused a saved pose');
 console.log('weapon swap: independent controller and pose');
}
if(failures)process.exitCode=1;
