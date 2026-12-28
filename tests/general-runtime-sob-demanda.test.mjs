import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { THREE } from '../tools/eval/harness.mjs';

const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const arquivo = new URL('../public/js/authoredvm.js', import.meta.url);
const troca = (fonte, de, para) => { assert.equal(fonte.split(de).length, 2, `trecho único: ${de}`); return fonte.replace(de, para); };

let serie = 0;
async function navegador(mutacao = (fonte) => fonte) {
  let fonte = troca(mutacao(fs.readFileSync(arquivo, 'utf8')),
    "const NODE_RUNTIME = typeof process !== 'undefined' && Boolean(process.versions?.node);", 'const NODE_RUNTIME = false;');
  fonte = fonte.replace(/(from\s*['"]|import\s*\(\s*['"])(\.[^'"]+)(['"])/g, (_, a, caminho, z) => a + new URL(caminho, arquivo).href + z);
  return import(`data:text/javascript;base64,${Buffer.from(`${fonte}\n// ${serie += 1}`).toString('base64')}`);
}

async function pedidos(mutacao, chave, clipes) {
  const urls = [], antes = [GLTFLoader.prototype.loadAsync, THREE.TextureLoader.prototype.loadAsync, globalThis.fetch, console.warn];
  const clipe = (nome) => new THREE.AnimationClip(nome, 1, []);
  GLTFLoader.prototype.loadAsync = async (url) => {
    urls.push(url);
    if (url.includes('general-runtime')) return { animations: [clipe('equip_rifle')] };
    const scene = new THREE.Group();
    scene.add(new THREE.PerspectiveCamera(60, 1.5, 0.01, 10), new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.6), new THREE.MeshStandardMaterial()));
    return { scene, animations: clipes.map(clipe) };
  };
  THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ families: {} }) });
  console.warn = () => {};
  let controle;
  try {
    const modulo = await navegador(mutacao);
    controle = new modulo.AuthoredViewModels(new THREE.Group(), null);
    await modulo.preloadAuthoredFamilies([chave]);
    const entrada = await controle._loadFamily(chave);
    return { geral: urls.filter((url) => url.includes('general-runtime')).length, saque: entrada.clips.has('equip_rifle') };
  } finally {
    controle?.dispose();
    [GLTFLoader.prototype.loadAsync, THREE.TextureLoader.prototype.loadAsync, globalThis.fetch, console.warn] = antes;
  }
}

const contrato = async (mutacao) => {
  assert.deepEqual(await pedidos(mutacao, 'fab#akm', ['Equip_Rifle']), { geral: 0, saque: true }, 'fuzil com saque próprio');
  assert.deepEqual(await pedidos(mutacao, 'fab#pistol', []), { geral: 0, saque: false }, 'pistola saca pelo arco');
  assert.deepEqual(await pedidos(mutacao, 'fab#akm', []), { geral: 1, saque: true }, 'fuzil sem saque próprio');
};

test('os 8 MB de clipes gerais só descem para fuzil sem saque próprio', () => contrato());

for (const [nome, de, para] of [
  ['volta ao boot', '    recoilParams(),\n    ...keys', '    recoilParams(),\n    generalMotions(),\n    ...keys'],
  ['nunca desce', '!golden && precisaDoGeral(family, gltf) ?', 'false ?'],
  ['desce para pistola', "VM_FAMILY[family].equip !== 'pistol'", 'true'],
]) test(`mutante "${nome}" reprova`, () => assert.rejects(contrato((fonte) => troca(fonte, de, para)), assert.AssertionError));
