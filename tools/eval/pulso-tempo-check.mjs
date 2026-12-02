import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { spawnSync } from 'node:child_process';
if (process.argv.includes('--verificar-mutante')) {
  const run = spawnSync(process.execPath, [process.argv[1], '--mutante=sem-restauracao'], { encoding: 'utf8' });
  if (run.status !== 1 || !run.stdout.includes(' FAIL')) throw Error('mutante de restauração não foi detectado');
  console.log('mutante sem-restauracao detectado pela medida de pulso');
  process.exit(0);
}
if (!process.argv.some(a => a.startsWith('--sample'))) {
  const run = (mode) => {
    const child = spawnSync(process.execPath, [process.argv[1], '--sample', ...mode], { encoding: 'utf8' });
    if (child.status !== 0) throw Error(child.stderr || 'sampling failed');
    return JSON.parse(child.stdout);
  };
  const control = run(['--sem-twist']);
  const result = run(process.argv.includes('--mutante=sem-restauracao') ? ['--sem-restauracao'] : []);
  let failed = false;
  for (const row of result) {
    const ref = control.find(r => r.id === row.id && r.fps === row.fps);
    for (const scenario of ['idle', 'transition']) {
      // The reference margin is the largest no-twist step in this scenario and frame rate.
      const allowance = Math.max(...control.filter(r => r.fps === row.fps).map(r => r[scenario]));
      const ok = row[scenario] <= ref[scenario] + allowance;
      if (!ok) failed = true;
      console.log(`${row.id} ${row.fps} ${scenario}: ${row[scenario].toFixed(2)}° (control ${ref[scenario].toFixed(2)}°, allowance ${allowance.toFixed(2)}°) ${ok ? 'PASS' : 'FAIL'}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv.includes('--sem-twist')) {
  const target = new URL('../../public/js/glbchars.js', import.meta.url).href;
  registerHooks({load(url, context, next) {
    if (url !== target) return next(url, context);
    const source = fs.readFileSync(new URL(url), 'utf8');
    const match = 'balanceTwist(ik.chain[ik.chain.length - 1], ik.end, ik.foreRest, ik.endRest);';
    if (source.split(match).length !== 2) throw Error('twist mutation missing');
    return { format: 'module', source: source.replace(match, ''), shortCircuit: true };
  }});
}
if (process.argv.includes('--sem-restauracao')) {
  const target = new URL('../../public/js/glbchars.js', import.meta.url).href;
  registerHooks({load(url, context, next) {
    if (url !== target) return next(url, context);
    const source = fs.readFileSync(new URL(url), 'utf8');
    const before = 'for (const [bone, pose] of this._poseIKL) bone.quaternion.copy(pose);';
    if (source.split(before).length !== 2) throw Error('restore mutation missing');
    return { format: 'module', source: source.replace(before, ''), shortCircuit: true };
  }});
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

const rows = [];
const ids = ['lampiao','mariabonita','mst','esquerdomacho','sindicato','doutora','mistico','caminhoneiro'];
await G.preloadCharacterAssets(ids, { weapons:['famas'] });
for (const id of ids) for (const fps of [30,60,144]) {
  const def=CHARACTERS.find(c=>c.id===id);
  const m=G.buildCharacterModel(def,{weaponId:'famas'});
  if (!m?.ctrl?.ikL) throw Error(`${id}: mão de apoio indisponível`);
  const c=m.ctrl, dt=1/fps; let prev=null, max=0;
  const sample=(moving,speed)=>{ c.update(dt,moving,true,speed,false); m.group.updateMatrixWorld(true); const q=c.ikL.end.getWorldQuaternion(new THREE.Quaternion()); if(prev) max=Math.max(max,prev.angleTo(q)*180/Math.PI); prev=q; };
  for(let i=0;i<fps;i++) sample(0,0);
  const idle=max; max=0; prev=null;
  for(let i=0;i<fps;i++) sample(1,1.1);
  c.shoot();
  for(let i=0;i<fps;i++) sample(0,0);
  rows.push({id, fps, idle, transition:max});
  if (!process.argv.includes('--sem-twist') && !process.argv.includes('--sem-restauracao')) {
    const saved = c._poseIKL.map(([bone, pose]) => [bone, pose.clone()]);
    c.ikL = null;
    c.lod = 2;
    c.dead = true;
    const advance = c.mixer.update;
    c.mixer.update = function (delta) {
      if (saved.some(([bone, pose]) => !bone.quaternion.equals(pose)))
        throw Error(`${id}: prior IK pose survived disabling IK`);
      return advance.call(this, delta);
    };
    c.update(0, 0, true, 0, false);
  }

}

console.log(JSON.stringify(rows));
