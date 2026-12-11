#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const changedBody = process.argv.includes('--changed-body');
const noCrypto = process.argv.includes('--no-crypto');
const assetPath = (url) => path.resolve(root, 'public', String(url).split('?')[0].replace(/^\//, ''));
const localFetch = async (url) => {
  const file = assetPath(url);
  if (!fs.existsSync(file)) return new Response('', { status: 404 });
  const bytes = fs.readFileSync(file);
  if (changedBody && file.endsWith('/models/characters/esquerdomacho.glb')) bytes[bytes.length - 1] ^= 1;
  return new Response(bytes);
};
Object.defineProperty(globalThis, 'fetch', { configurable: true, get: () => localFetch, set() {} });
const { THREE, CHARACTERS } = await import(pathToFileURL(path.join(root, 'tools/eval/harness.mjs')));
const { GLTFLoader } = await import(pathToFileURL(path.join(root, 'public/vendor/addons/loaders/GLTFLoader.js')));
Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: localFetch });
GLTFLoader.prototype.load = function (url, done, progress, fail) {
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'EXT_texture_webp', async loadTexture() {
    const texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    texture.needsUpdate = true; return texture;
  } }));
  Promise.resolve().then(async () => {
    const bytes = fs.readFileSync(assetPath(url));
    done(await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''));
  }).catch((error) => { if (fail) fail(error); else throw error; });
};
const originalParseAsync = GLTFLoader.prototype.parseAsync;
let changedBodyParsed = false;
GLTFLoader.prototype.parseAsync = async function (...args) {
  this.register(() => ({ name: 'EXT_texture_webp', async loadTexture() { const texture = new THREE.DataTexture(new Uint8Array([255,255,255,255]), 1, 1); texture.needsUpdate = true; return texture; } }));
  const parsed = await originalParseAsync.apply(this, args);
  if (changedBody) {
    const original = fs.readFileSync(path.join(root, 'public/models/characters/esquerdomacho.glb'));
    const actual = new Uint8Array(args[0]);
    if (actual.length === original.length && actual[actual.length - 1] === (original[original.length - 1] ^ 1)) changedBodyParsed = true;
  }
  return parsed;
};
const { CHARACTER_PALM_FITS } = await import(pathToFileURL(path.join(root, 'public/js/data/character-palm-fits.js')));
// Synthetic landmarks exercise identity only; they are not an anatomical fit.
CHARACTER_PALM_FITS.esquerdomacho = { modelSha256: '5a615784b38b71cd3b2557f8baa7440ad7b972ad6d8dc1f3dddd75a4cee9afe2', mesh: 'char1', right: {vertices:[0,1,2], barycentric:[1,0,0]}, left: {vertices:[0,1,2], barycentric:[1,0,0]}, offset:[0,0,0], previewOffset:[0,0,0], gunOffset:[0,0,0], previewCarry:[0,0], previewSupportProbe:[0,-1,0], previewTurn:0 };
const G = await import(pathToFileURL(path.join(root, 'public/js/glbchars.js')));
if (noCrypto) Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
await G.preloadCharacterAssets(['esquerdomacho'], { weapons: ['ak'] });
const build = () => G.buildCharacterModel(CHARACTERS.find(x => x.id === 'esquerdomacho'), { weaponId:'ak' });
const model = build();
assert.ok(model?.ctrl, 'the body and controller must still load');
if (changedBody || noCrypto) {
  if (changedBody) assert.ok(changedBodyParsed, 'the modified body must parse rather than fall back to the original');
  assert.ok(!model.ctrl.palmFit, 'unverified body must disable palm fit');
  console.log(changedBody ? 'changed body rejected' : 'body loads without crypto and fit remains disabled');
  process.exit(0);
}
assert.ok(model?.ctrl?.palmFit, 'correct loaded SHA must enable palm-fit construction');
for (let i=0;i<120;i++) model.ctrl.update(1/60,0,false,0);
assert.ok(model.ctrl.palmFit.active, 'palm-fit must become active in idle');
CHARACTER_PALM_FITS.esquerdomacho.modelSha256 = '0'.repeat(64);
assert.ok(!build().ctrl.palmFit, 'mismatched hash must disable palm fit');
delete CHARACTER_PALM_FITS.esquerdomacho;
assert.ok(!build().ctrl.palmFit, 'missing entry must disable palm fit');
console.log('identity activation and missing/hash mutants passed');
