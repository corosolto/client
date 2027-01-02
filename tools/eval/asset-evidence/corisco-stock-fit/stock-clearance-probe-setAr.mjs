#!/usr/bin/env node
// Bench from the client root on Node 22; supply STUDIO_PACK_ROOT.
// HEAD source and the pinned real rig/prop drive every pose. No raster or physics assertion.
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import crypto from 'node:crypto';
import { parseArgs } from 'node:util';

const WT = process.cwd();
const infra = m => { console.error(`infra: ${m}`); process.exit(78); };
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const packRoot = process.env.STUDIO_PACK_ROOT;
if (!packRoot || !fs.existsSync('public/js/glbchars.js')) infra('execute da raiz do client com STUDIO_PACK_ROOT');
const { values } = parseArgs({ options: {
  character: { type: 'string', default: 'tiradentes' },
  weapon: { type: 'string', default: 'carbine' },
  trial: { type: 'string', default: 'native' },
  source: { type: 'string', default: 'public/js/glbchars.js' },
  'support-offset': { type: 'string' },
} });
const { character, weapon, trial, source } = values;
if (![character, weapon].every(id => /^[a-z0-9][a-z0-9-]*$/.test(id))) infra('ID inválido');
if (!['native', 'off', 'copy'].includes(trial)) infra('trial deve ser native, off ou copy');
let src = fs.readFileSync(source, 'utf8');
const srcHash = sha(src);
// Simulate transfer only in the temporary module. The client worktree is read-only.
const guard = "def.id === 'tiradentes'\n          && opts.weaponId === 'carbine' && gunObj?.userData.weaponSource === 'carbine'";
if (trial !== 'native') {
  if (src.split(guard).length !== 2) infra('guarda do Tiradentes ausente ou ambígua no módulo');
  src = src.replace(guard, trial === 'off' ? 'false'
    : `def.id === '${character}' && opts.weaponId === '${weapon}' && gunObj?.userData.weaponSource === '${weapon}'`);
}
// Tune the support hand separately from the shoulder/elbow. Coordinates are in prop-local metres.
const offset = values['support-offset']?.split(',').map(Number) ?? null;
if (offset) {
  if (trial !== 'copy' || offset.length !== 3 || !offset.every(x => Number.isFinite(x) && Math.abs(x) <= .15)) {
    infra('support-offset exige --trial=copy e três medidas entre -0,15 e 0,15 metro');
  }
  const original = '        _ikTgt.x -= 0.001494140945;\n        _ikTgt.y += 0.06;\n        _ikTgt.z -= 0.038;';
  if (src.split(original).length !== 2) infra('offset de apoio original ausente ou ambíguo');
  src = src.replace(original, '        _ikTgt.add(_stockGoal.set(' + offset.join(', ') + '));');
}
const trialHash = sha(src);

const rewriteFrom = (dir) => (s) => s.replace(/from '([^']+)'/g, (all, p) =>
  p === 'three' ? `from '${pathToFileURL(path.join(WT, 'public/vendor/three.module.js'))}'`
    : p.startsWith('three/') ? `from '${pathToFileURL(path.join(WT, 'public/vendor/' + p.slice(6)))}'`
      : p.startsWith('.') ? `from '${depURL(p, dir)}'` : all);
/* Dependências locais importam 'three' bare: copia cada uma p/ tmp re-escrita (como o probe). */
const workDir = fs.mkdtempSync(path.join(tmpdir(), 'preview-grip-phase-'));
const depDir = path.join(workDir, 'deps');
fs.mkdirSync(depDir);
process.on('exit', () => fs.rmSync(workDir, { recursive: true, force: true }));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(78));
const depCache = new Map();
function depURL(rel, fromDir) {
  const abs = path.resolve(fromDir, rel);
  if (!abs.startsWith(path.join(WT, 'public/'))) infra(`dependência fora de public/: ${rel}`);
  const key = path.relative(path.join(WT, 'public'), abs);
  if (!depCache.has(key)) {
    let depSrc;
    try { depSrc = fs.readFileSync(abs, 'utf8'); } catch (e) { infra(`dependência ${rel}: ${e.message}`); }
    const dst = path.join(depDir, key.replace(/[/.]/g, '_') + '.mjs');
    fs.writeFileSync(dst, rewriteFrom(path.dirname(abs))(depSrc));
    depCache.set(key, pathToFileURL(dst).href);
  }
  return depCache.get(key);
}
const rewrite = rewriteFrom(path.dirname(path.join(WT, 'public/js/glbchars.js')));
const modPath = path.join(workDir, 'model.mjs');
fs.writeFileSync(modPath, rewrite(src)
  + '\nexport function __seed(id, scene, clips, extras, origin){_base.set(id,scene);_bodyOrigins.set(scene,origin);_clips=clips;_clipsByChar[id]=clips;for(const name of EXTRA_STATES)if(extras[name])_extraClips[name]=extras[name];_extrasP=Promise.resolve(_extraClips);}\n'
  + `export { setWeaponModel } from '${depURL('./weapons.js', path.dirname(path.join(WT, 'public/js/glbchars.js')))}';\n`);

/* ── GLBs reais, sem imagens/texturas (parsing Node; nada de material medido) ── */
function stripped(bytes) {
  let j, b;
  for (let p = 12; p < bytes.length;) {
    const n = bytes.readUInt32LE(p), t = bytes.readUInt32LE(p + 4);
    if (t === 0x4e4f534a) j = JSON.parse(bytes.subarray(p + 8, p + 8 + n));
    if (t === 0x004e4942) b = bytes.subarray(p + 8, p + 8 + n);
    p += 8 + n;
  }
  delete j.images; delete j.textures; delete j.samplers;
  j.materials = j.materials?.map((m) => ({ name: m.name, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 } }));
  const pad = (x, f = 0) => Buffer.concat([x, Buffer.alloc((4 - x.length % 4) % 4, f)]);
  const jb = pad(Buffer.from(JSON.stringify(j)), 32), bb = pad(b || Buffer.alloc(0));
  const out = Buffer.alloc(28 + jb.length + bb.length);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(jb.length, 12); out.writeUInt32LE(0x4e4f534a, 16); jb.copy(out, 20);
  out.writeUInt32LE(bb.length, 20 + jb.length); out.writeUInt32LE(0x004e4942, 24 + jb.length); bb.copy(out, 28 + jb.length);
  return out;
}
let THREE, CHARACTERS, GLTFLoader, G;
try {
  ({ THREE, CHARACTERS } = await import(pathToFileURL(path.join(WT, 'tools/eval/harness.mjs'))));
  ({ GLTFLoader } = await import(pathToFileURL(path.join(WT, 'public/vendor/addons/loaders/GLTFLoader.js'))));
  G = await import(pathToFileURL(modPath));
} catch (e) { infra(`módulo real não subiu: ${e.message}`); }
const load = async (p) => {
  try {
    const buf = stripped(fs.readFileSync(path.join(WT, 'public', p)));
    return await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  } catch (e) { infra(`GLB ${p}: ${e.message}`); }
};

const { characterRelease, STUDIO_CHARACTER_STATES } =
  await import(pathToFileURL(path.join(WT, 'public/js/data/content-releases.js')));
const release = characterRelease(character);
if (!release) infra(`sem release Studio pinado para ${character}`);
const pack = path.join(packRoot, 'character', character, release.version);
const manifestBytes = fs.readFileSync(path.join(pack, 'manifest.json'));
if (sha(manifestBytes) !== release.manifestSha256) infra(`manifest divergente: ${character}`);
const manifest = JSON.parse(manifestBytes);
if (manifest.id !== character || manifest.version !== release.version || manifest.skeleton !== release.skeleton) {
  infra(`identidade divergente: ${character}`);
}
const fileHashes = new Map(manifest.files.map(({ path, sha256 }) => [path, sha256]));
const parsed = new Map();
function parsePack(rel) {
  if (!fileHashes.has(rel)) infra(`GLB sem hash no manifest: ${rel}`);
  if (!parsed.has(rel)) {
    const bytes = fs.readFileSync(path.join(pack, rel));
    if (sha(bytes) !== fileHashes.get(rel)) infra(`GLB divergente: ${rel}`);
    const raw = stripped(bytes);
    parsed.set(rel, new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), ''));
  }
  return parsed.get(rel);
}
const body = await parsePack(manifest.model);
const clips = {};
for (const state of STUDIO_CHARACTER_STATES) {
  const { animations } = await parsePack(manifest.animations[state]);
  const clip = animations.find(c => c.name === state);
  if (!clip?.duration) infra(`clipe Studio ausente ou vazio: ${character}/${state}`);
  clips[state] = clip;
}
const extrasPath = 'models/anims/extras.glb';
const extras = Object.fromEntries((await load(extrasPath)).animations.map(c => [c.name, c]));
const propPath = `models/weapons/${weapon}.glb`;
const bodyHash = fileHashes.get(manifest.model);
const propHash = sha(fs.readFileSync(path.join(WT, 'public', propPath)));
const extrasHash = sha(fs.readFileSync(path.join(WT, 'public', extrasPath)));
G.__seed(character, body.scene, clips, extras, {
  kind: 'studio', character, sha256: bodyHash, manifestSha256: release.manifestSha256,
});
G.setWeaponModel(weapon, (await load(propPath)).scene);
const def = CHARACTERS.find(c => c.id === character);
if (!def) infra(`personagem ausente no elenco: ${character}`);

const v=()=>new THREE.Vector3();
const vec=(x,y,z)=>new THREE.Vector3(x,y,z);
const dirs=[vec(1,.217,.339),vec(.163,1,.271),vec(.383,.193,1)].map(d=>d.normalize()).flatMap(d=>[d,d.clone().negate()]);
const reach=new THREE.Box3();
function tree(faces) {
 const bounds = new THREE.Box3();
 for (const tri of faces) for (const pt of tri) bounds.expandByPoint(pt);
 if (faces.length <= 18) return {bounds,faces};
 const size=bounds.getSize(v()), axis=size.x>size.y?(size.x>size.z?'x':'z'):(size.y>size.z?'y':'z');
 faces.sort((a,b)=>(a[0][axis]+a[1][axis]+a[2][axis])-(b[0][axis]+b[1][axis]+b[2][axis]));
 const m=faces.length>>1;
 return {bounds,left:tree(faces.slice(0,m)),right:tree(faces.slice(m))};
}
function hits(node, distances) {
 if(!ray.intersectsBox(node.bounds))return;
 if(node.faces) {
  for (const tri of node.faces) if (ray.intersectTriangle(...tri,false,hit)) distances.push(hit.distanceTo(local));
 } else {hits(node.left,distances);hits(node.right,distances);}
}

const triangle = new THREE.Triangle();
const closest = v();
const palmInProp = v();
function nearestSurfaceSquared(node, point, fore, best = Infinity) {
 // Compare only triangles centred within 10 cm of the foregrip in prop-local Z.
 if (node.bounds.max.z < fore - .10 || node.bounds.min.z > fore + .10
   || node.bounds.clampPoint(point, closest).distanceToSquared(point) >= best) return best;
 if (!node.faces) {
  const left = nearestSurfaceSquared(node.left, point, fore, best);
  return nearestSurfaceSquared(node.right, point, fore, left);
 }
 for (const face of node.faces) {
  const centerZ = (face[0].z + face[1].z + face[2].z) / 3;
  if (Math.abs(centerZ - fore) > .10) continue;
  triangle.set(...face).closestPointToPoint(point, closest);
  best = Math.min(best, closest.distanceToSquared(point));
 }
 return best;
}

const ray=new THREE.Ray(), hit=v(), point=v(), local=v(), inverse=new THREE.Matrix4();
const results={};
const minSampleWeight=0.5;
const stats = (arr) => {
  if (!arr.length) return null;
  const sorted = arr.toSorted((x,y) => x-y);
  return [sorted[Math.ceil(.95 * sorted.length) - 1], sorted.at(-1)];
};
let worst=null;
for(const phase of 'idle,walk,run,draw,draw-fallback,reload,crouch,crouchwalk,jump,shoot,up-walk,down-walk,reload-walk,strafe,backward'.split(',')){
 const m = G.buildCharacterModel(def, { weaponId: weapon }), c = m.ctrl;
 const prop=c.ikL?.gun;
 if (!prop || prop.userData.weaponSource !== weapon || c.lod !== 0 || !c.tpMount) {
   infra(`prop GLB, IK de apoio ou mount LOD0 ausente: ${character}/${weapon}`);
 }
 if (trial === 'copy' && !c.tpMount.stockFit) infra(`cadeia do braço incompatível: ${character}`);
 m.group.updateMatrixWorld(true);
 inverse.copy(prop.matrixWorld).invert();
 const tris=[];
 prop.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry, a=g.attributes.position, i=g.index;
  const matrix=new THREE.Matrix4().multiplyMatrices(inverse,o.matrixWorld);
  const pts=Array.from({length:a.count},(_,n)=>v().fromBufferAttribute(a,n).applyMatrix4(matrix));
  for(let n=0;n<(i?.count??a.count);n+=3) tris.push([0,1,2].map(k=>pts[i?i.getX(n+k):n+k]));
 });
 const bvh=tree(tris.slice());
 reach.makeEmpty();
 for(const tri of tris)for(const pt of tri)reach.expandByPoint(pt);
 const samples=[];
 m.group.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  const {skinIndex:si,skinWeight:sw}=o.geometry.attributes;
  const bones=o.skeleton.bones;
  for(let i=0;i<si.count;i++){
   const bw={};
   for(const k of ['getX','getY','getZ','getW']) bw[bones[si[k](i)]?.name]=sw[k](i);
   const mid = Object.entries(bw).reduce((sum,[name,n])=>sum+(/^(Hips|Spine\d*|Neck|Head|RightShoulder|LeftShoulder)$/.test(name)?n:0),0);
   if(mid>=.65)samples.push({o,i,side:'Torso',region:''});
   for(const side of ['Left','Right']) for(const region of ['ForeArm','Arm']){
    const bone=bones.find(b=>b.name.toLowerCase()=== (side+(region==='Arm'?'Arm':'ForeArm')).toLowerCase());
    const end=bones.find(b=>b.name.toLowerCase()===(side+(region==='Arm'?'ForeArm':'Hand')).toLowerCase());
    if(!bone||!end||(bw[bone.name]||0)<minSampleWeight||(bw[side+'Hand']||0)>.1)continue;
    samples.push({o,i,side,region,bone,end});
   }
  }
 });
 if(!samples.length) throw Error('arm samples absent');
 const keys = {};
 const byFrame = {};
 const contacts = { rearRight: new Set(), otherRight: new Set(), left: new Set(), torso: new Set() };
 const rightGap = [];
 const supportGap = [];
 const reloadReturnGap = [];
 const supportSurface = [];
 const reloadReturnSurface = [];
 let supportSurfaceMisses = 0;
 const move=/walk|run|strafe|backward/.test(phase)?1:0;
 if(/crouch/.test(phase))c.setCrouch(true);
 if(phase.startsWith('up-'))c.aimPitch=.65;
 if(phase.startsWith('down-'))c.aimPitch=-.65;
 for(let f=0;f<60;f++)c.update(1/60,0,false,0);
 if(phase==='draw')c.draw();
 if(phase==='draw-fallback')c._drawT=.32;
 if(phase.startsWith('reload'))c.reload(2.8);
 if(phase==='jump')c.setAr(true);
 if(phase==='shoot')c.shoot();
 const ticks=phase.startsWith('reload')?174:move?80:72;
 for(let f=0;f<ticks;f++){
  if(phase==='jump' && f===40)c.setAr(false);
  c.update(1/60,move,false,move?(phase==='run'?3.5:phase==='crouchwalk'?.7:1):0, phase==='backward', phase==='strafe'?1:0);
  m.group.updateMatrixWorld(true);
  inverse.copy(prop.matrixWorld).invert();
  const palmR=c.tpMount.handBone.localToWorld(c.tpMount.palmLocal.clone());
  const grip=prop.getWorldPosition(v());
  rightGap.push(palmR.distanceTo(grip)*1000);
  // Same reference foregrip point in A and B. Diagnostics, not a surface contact test.
  if (!c._upperName && c._drawT <= 0 && c.reloadK <= .05) {
   const { end, endOffset, fore } = c.ikL;
   const palm = end.localToWorld(endOffset.clone());
   const gap = palm.distanceTo(prop.localToWorld(fore.clone())) * 1000;
   const afterReload = phase.startsWith('reload') && f >= 168;
   supportGap.push(gap);
   if (afterReload) reloadReturnGap.push(gap);
   palmInProp.copy(palm).applyMatrix4(inverse);
   const closestSq = nearestSurfaceSquared(bvh, palmInProp, fore.z);
   if (Number.isFinite(closestSq)) {
    const mm = Math.sqrt(closestSq) * prop.getWorldScale(v()).x * 1000;
    supportSurface.push(mm);
    if (afterReload) reloadReturnSurface.push(mm);
   } else {
    supportSurfaceMisses++;
   }
  }

  for(const s of samples){
   s.o.getVertexPosition(s.i,point).applyMatrix4(s.o.matrixWorld);
   let along=null;
   if(s.bone) {
    const a=s.bone.getWorldPosition(v()), axis=s.end.getWorldPosition(v()).sub(a);
    along=point.clone().sub(a).dot(axis)/axis.lengthSq();
    if(along<.08||along>.84)continue;
   }
   local.copy(point).applyMatrix4(inverse);
   if(!reach.containsPoint(local))continue;
   const rays=dirs.map(d=>{
    ray.set(local,d);
    const ds=[];
    hits(bvh,ds);
    ds.sort((a,b)=>a-b);
    const uniq=ds.filter((t,i)=>!i||t-ds[i-1]>1e-5);
    return {inside:uniq.length%2,dist:uniq[0]};
   });
   if(!rays.every(d=>d.inside))continue;
   const mm=Math.min(...rays.map(d=>d.dist))*prop.getWorldScale(v()).x*1000;
   const key=s.side+s.region;
   const bucket = s.side === 'Right' ? (local.z < 0 ? 'rearRight' : 'otherRight')
     : s.side === 'Left' ? 'left' : 'torso';
   contacts[bucket].add(f);
   const item={phase,frame:f,sec:(f+1)/60,side:s.side,region:s.region,i:s.i,along,mm,draw:c._drawT,upper:c._upperName,reload:c.reloadK,active:c.cur?.getClip?.()?.name,clipTime:c.cur?.time,local:local.toArray(),world:point.toArray(),propZ:[reach.min.z,reach.max.z]};
   if(!byFrame[f]||mm>byFrame[f].mm)byFrame[f]=item;
   if(!keys[key]||mm>keys[key].mm)keys[key]=item;
   if(!worst||mm>worst.mm)worst=item;
  }
 }
 results[phase]={ticks,samples:samples.length,propTriangles:tris.length,positives:Object.keys(byFrame).length,
  contactFrames: Object.fromEntries(Object.entries(contacts).map(([region, frames]) => [region, frames.size])),
  worstByRegion: keys, rightPalmMm: stats(rightGap), supportPointMm: stats(supportGap),
  reloadReturnPointMm: stats(reloadReturnGap), supportSurfaceMm: stats(supportSurface),
  reloadReturnSurfaceMm: stats(reloadReturnSurface), supportSurfaceMisses };
}
const rightPalmError=Object.values(results).some(r=>r.rightPalmMm[1]>0.01);
console.log(JSON.stringify({
 character, weapon, trial, offset, srcHash, trialHash, version: release.version,
 skeleton: release.skeleton, manifestHash: release.manifestSha256, bodyHash, propHash, extrasHash,
 results, worst, rightPalmError,
}));
if(worst||rightPalmError)process.exitCode=1;
