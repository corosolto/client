import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const STATES = ['idle', 'walk', 'run', 'shoot', 'death', 'crouch', 'crouchwalk', 'jump', 'idle1h', 'walk1h', 'walkfire'];
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

export async function characterAssets(root, runtime, packRoot) {
  const publicDir = path.join(root, 'public');
  const { CHARACTER_RELEASES } = await import(pathToFileURL(path.join(publicDir, 'js/data/content-releases.js')));
  const { isSafePackPath } = await import(pathToFileURL(path.join(publicDir, 'js/studio-character.js')));
  const index = JSON.parse(fs.readFileSync(path.join(publicDir, 'models/anims/index.json')));
  const skins = JSON.parse(fs.readFileSync(path.join(publicDir, 'models/skins/manifest.json'))).skins;
  const files = new Map();
  const characters = new Map();
  const loadedSkins = new Set();
  const glb = async (file) => {
    if (!files.has(file)) files.set(file, await runtime.load(file));
    return files.get(file);
  };
  const optional = async (file) => fs.existsSync(file) ? glb(file) : null;
  const sharedPath = path.join(publicDir, 'models/anims/mixamo.glb');
  const shared = {};
  for (const clip of (await glb(sharedPath)).animations) shared[clip.name] = clip;
  for (const state of STATES) {
    if (shared[state]) continue;
    const g = await optional(path.join(publicDir, `models/anims/mixamo/${state}.glb`));
    if (g?.animations[0]) { g.animations[0].name = state; shared[state] = g.animations[0]; }
  }

  async function studio(pin) {
    if (!packRoot) throw new Error(`${pin.id}: STUDIO_PACK_ROOT ausente`);
    if (!pin.manifestUrl.startsWith('/packs/')) throw new Error(`${pin.id}: pin fora de /packs/`);
    const relative = pin.manifestUrl.slice('/packs/'.length);
    if (!isSafePackPath(relative)) throw new Error(`${pin.id}: caminho de manifesto inválido`);
    const manifestPath = path.join(packRoot, relative);
    const bytes = fs.readFileSync(manifestPath);
    if (hash(bytes) !== pin.manifestSha256) throw new Error(`${pin.id}: SHA do manifesto diverge do pin`);
    const manifest = JSON.parse(bytes);
    if (manifest.id !== pin.id || manifest.version !== pin.version || manifest.kind !== pin.kind) throw new Error(`${pin.id}: identidade do manifesto divergente`);
    const file = (relativePath) => {
      if (!isSafePackPath(relativePath)) throw new Error(`${pin.id}: caminho inválido`);
      const entry = manifest.files.find((item) => item.path === relativePath);
      if (!entry) throw new Error(`${pin.id}: arquivo fora do manifesto`);
      const absolute = path.join(path.dirname(manifestPath), relativePath);
      const content = fs.readFileSync(absolute);
      if (content.length !== entry.bytes || hash(content) !== entry.sha256) throw new Error(`${pin.id}: bytes ou SHA divergentes em ${relativePath}`);
      return absolute;
    };
    const body = await glb(file(manifest.model));
    const clips = {};
    for (const state of STATES) {
      const animation = await glb(file(manifest.animations[state]));
      const clip = animation.animations.find((item) => item.name === state);
      if (!clip) throw new Error(`${pin.id}: clipe ${state} ausente`);
      clips[state] = clip;
    }
    const modelSha256 = manifest.files.find((entry) => entry.path === manifest.model).sha256;
    return { body, clips, refs: {}, origin: { kind: 'studio', character: pin.id, sha256: modelSha256, manifestSha256: pin.manifestSha256 } };
  }

  async function legacy(id) {
    const body = await glb(path.join(publicDir, `models/characters/${id}.glb`));
    const clips = { ...shared }, refs = {};
    const available = index.clipes?.[id] || [];
    const merged = available.length ? await optional(path.join(publicDir, `models/anims/${id}.glb`)) : null;
    for (const state of available) {
      const clip = merged?.animations.find((item) => item.name === state);
      if (clip) { clips[state] = clip; refs[state] = index.refs?.[id]?.[state]; }
      else if (!merged) {
        const animation = await optional(path.join(publicDir, `models/anims/${id}/${state}.glb`));
        if (animation?.animations[0]) { animation.animations[0].name = state; clips[state] = animation.animations[0]; refs[state] = index.refs?.[id]?.[state]; }
      }
    }
    return { body, clips, refs };
  }

  async function seed(id, skinId = null) {
    if (!characters.has(id)) characters.set(id, await (CHARACTER_RELEASES[id] ? studio(CHARACTER_RELEASES[id]) : legacy(id)));
    const { body, clips, refs, origin } = characters.get(id);
    runtime.G.__seed(id, body.scene, clips, refs, origin);
    if (skinId && !loadedSkins.has(skinId)) {
      const entry = skins[skinId];
      if (!entry?.approved || entry.character !== id || !/^\/models\/skins\/[a-z0-9-]+\.glb$/.test(entry.model || '')) throw new Error(`${skinId}: skin indisponível para ${id}`);
      const file = path.join(publicDir, entry.model.slice(1));
      const bytes = fs.readFileSync(file);
      if (hash(bytes) !== entry.sha256 || bytes.length !== entry.bytes) throw new Error(`${skinId}: bytes ou SHA divergentes`);
      const model = await glb(file);
      const ownClips = {};
      for (const state of STATES) {
        const clip = model.animations.find((item) => item.name === (entry.animationNames?.[state] || state));
        if (clip) ownClips[state] = clip;
      }
      if (entry.rigCompatibleWith !== id && STATES.slice(0, 8).some((state) => !ownClips[state])) throw new Error(`${skinId}: faltam animações`);
      runtime.G.__seedSkin(skinId, { character: id, model: model.scene,
        clips: entry.rigCompatibleWith === id ? null : ownClips, gripProfile: entry.gripProfile, metalFinish: entry.metalFinish });
      loadedSkins.add(skinId);
    }
  }
  return { seed, skins };
}
