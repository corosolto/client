import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

function stripTextures(bytes) {
  let json, bin;
  for (let offset = 12; offset < bytes.length;) {
    const size = bytes.readUInt32LE(offset), type = bytes.readUInt32LE(offset + 4);
    if (type === 0x4e4f534a) json = JSON.parse(bytes.subarray(offset + 8, offset + 8 + size));
    if (type === 0x004e4942) bin = bytes.subarray(offset + 8, offset + 8 + size);
    offset += 8 + size;
  }
  if (!json) throw new Error('GLB sem JSON');
  delete json.images; delete json.textures; delete json.samplers;
  json.materials = json.materials?.map((material) => ({ name: material.name,
    pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 } }));
  const pad = (buffer, fill = 0) => Buffer.concat([buffer, Buffer.alloc((4 - buffer.length % 4) % 4, fill)]);
  const jb = pad(Buffer.from(JSON.stringify(json)), 32), bb = pad(bin || Buffer.alloc(0));
  const result = Buffer.alloc(28 + jb.length + bb.length);
  result.writeUInt32LE(0x46546c67, 0); result.writeUInt32LE(2, 4); result.writeUInt32LE(result.length, 8);
  result.writeUInt32LE(jb.length, 12); result.writeUInt32LE(0x4e4f534a, 16); jb.copy(result, 20);
  result.writeUInt32LE(bb.length, 20 + jb.length); result.writeUInt32LE(0x004e4942, 24 + jb.length); bb.copy(result, 28 + jb.length);
  return result;
}

// `overrides`: { 'js/weapons.js': texto } troca a fonte de um módulo de public/ (mutantes).
export async function createCharacterRuntime(root, source, overrides = {}, { glbLoad = false } = {}) {
  const publicDir = path.join(root, 'public');
  const workDir = fs.mkdtempSync(path.join(tmpdir(), 'character-node-'));
  const depDir = path.join(workDir, 'deps');
  fs.mkdirSync(depDir);
  const cleanup = () => fs.rmSync(workDir, { recursive: true, force: true });
  process.once('exit', cleanup);
  const depCache = new Map();
  const rewrite = (dir) => (text) => text.replace(/import\('(\.[^']+)'\)/g, (all, specifier) => (fs.existsSync(path.resolve(dir, specifier)) ? `import('${dependency(specifier, dir)}')` : all)).replace(/from '([^']+)'/g, (all, specifier) =>
    specifier === 'three' ? `from '${pathToFileURL(path.join(publicDir, 'vendor/three.module.js'))}'`
      : specifier.startsWith('three/') ? `from '${pathToFileURL(path.join(publicDir, 'vendor', specifier.slice(6)))}'`
        : specifier.startsWith('.') ? `from '${dependency(specifier, dir)}'` : all);
  function dependency(rel, fromDir) {
    const file = path.resolve(fromDir, rel);
    if (!file.startsWith(`${publicDir}${path.sep}`)) throw new Error(`dependência fora de public/: ${rel}`);
    const key = path.relative(publicDir, file);
    if (!depCache.has(key)) {
      const dst = path.join(depDir, key.replace(/[/.]/g, '_') + '.mjs');
      fs.writeFileSync(dst, rewrite(path.dirname(file))(overrides[key] ?? fs.readFileSync(file, 'utf8')));
      depCache.set(key, pathToFileURL(dst).href);
    }
    return depCache.get(key);
  }
  const jsDir = path.join(publicDir, 'js');
  const modelPath = path.join(workDir, 'model.mjs');
  fs.writeFileSync(modelPath, rewrite(jsDir)(source)
    + '\nexport function __seed(id, scene, clips, refs = {}, origin = null){_base.set(id,scene);if(origin)_bodyOrigins.set(scene,origin);_clips=clips;_clipsByChar[id]=clips;for(const name of Object.keys(refs)) if(clips[name]) marcarRef(clips[name],refs[name]);}\n'
    + 'export function __origin(id){return _bodyOrigins.get(_base.get(id)) || null;}\n'
    + 'export function __seedSkin(id, entry){_skins.set(id,entry);}\n'
    + '\n// Clipes do pack compartilhado (models/anims/extras.glb), como o extrasPack() deixaria depois de carregar.\n'
    + 'export function __seedExtras(clips){for(const c of clips)_extraClips[c.name]=c;_extrasP=Promise.resolve(_extraClips);}\n'
    + `export { setWeaponModel } from '${dependency('./weapons.js', jsDir)}';\n`);
  for (const key of Object.keys(overrides)) if (!depCache.has(key)) throw new Error(`troca de fonte não aplicada: ${key}`);
  const { THREE, CHARACTERS } = await import(pathToFileURL(path.join(root, 'tools/eval/harness.mjs')));
  const { GLTFLoader } = await import(pathToFileURL(path.join(publicDir, 'vendor/addons/loaders/GLTFLoader.js')));
  const G = await import(pathToFileURL(modelPath)); await G.carregaPorte?.();
  const load = async (file) => {
    const bytes = stripTextures(fs.readFileSync(path.isAbsolute(file) ? file : path.join(publicDir, file)));
    return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  };
  // Pacotes preguiçosos do jogo (porte.glb, extras.glb) sobem pelo GLTFLoader.load como no browser; sem
  // isto o load falha por URL relativa e o controlador fica na postura de reserva. Opt-in: muda a pose.
  if (glbLoad) {
    GLTFLoader.prototype.load = (url, ok, _progresso, erro) => {
      const rel = String(url).split('?')[0].replace(/^\//, '');
      if (!rel.startsWith('models/') || rel.includes('..')) return erro?.(new Error(`character-model-node: fora de public/models: ${rel}`));
      load(rel).then(ok, erro);
    };
  }
  return { THREE, CHARACTERS, G, load, cleanup };
}
