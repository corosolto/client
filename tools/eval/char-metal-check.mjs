#!/usr/bin/env node
/* MET: metal e rugosidade do arquivo valem só no corpo que traz a marca `extras: { csPbr: true }`.
   Caso real (26/12/2026): corrente de ouro repintada saía só amarela, porque o material do elenco crava metal 0.
   O GLB sintético passa pelo GLTFLoader e pelo upgradeCharMaterial servidos; o shader julgado é o que chega ao three.
   MET1 sem a marca nada muda · MET2 com a marca o arquivo manda · MET3 o metal reflete ao menos a luz ambiente, com ou sem céu, sem pegar a cor dela.
   uso: node tools/eval/char-metal-check.mjs [--mutante=ignora-arquivo|vale-para-todos|matiz-vence|metal-preto|ceu-tinge|so-sem-ceu|programa-trocado] */
import { registerHooks } from 'node:module';

const arg = process.argv.slice(2).find((a) => a.startsWith('--mutante='));
const MUT = arg ? arg.slice(10) : '';
const MUTANTES = {
  'ignora-arquivo': ['m.metalness = src.metalness;', '', 'MET2'],
  'vale-para-todos': ['if (src.userData?.csPbr !== true) return m;', '', 'MET1'],
  'matiz-vence': ["'#include <metalnessmap_fragment>\\n' + CS_ASPERO_DO_ARQUIVO", "'#include <metalnessmap_fragment>'", 'MET2'],
  'metal-preto': ["CS_METAL_PISO + '\\n#include", "'#include", 'MET3'],
  'ceu-tinge': ['vec3(metalnessFactor * csLuz)', 'metalnessFactor * csLuz * irradiance', 'MET3'],
  'so-sem-ceu': ["CS_METAL_PISO + '", "'\\n#ifndef USE_ENVMAP\\n' + CS_METAL_PISO + '\\n#endif", 'MET3'],
  'programa-trocado': ["() => chave + 'M'", '() => chave', 'MET2'],
};
if (MUT && !MUTANTES[MUT]) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }

const { THREE } = await import('./three-node.mjs');
globalThis.location = { search: '', href: 'http://localhost/', hostname: 'localhost' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
if (MUT) registerHooks({
  load(url, contexto, proximo) {
    const r = proximo(url, contexto);
    if (!url.includes('/public/js/characters.js')) return r;
    const fonte = Buffer.from(r.source).toString(), [de, para] = MUTANTES[MUT];
    if (fonte.split(de).length !== 2) throw new Error(`mutante ${MUT} não aplicou`);
    return { ...r, source: fonte.replace(de, () => para) };
  },
});
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { upgradeCharMaterial, applyCharFX } = await import('../../public/js/characters.js');

async function corpo(extras) {
  const posicoes = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer);
  const gltf = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
    materials: [{ ...(extras && { extras }), pbrMetallicRoughness: { metallicFactor: 0.9, roughnessFactor: 0.31 } }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
    bufferViews: [{ buffer: 0, byteLength: posicoes.length }],
    buffers: [{ byteLength: posicoes.length }],
  };
  const texto = JSON.stringify(gltf), json = Buffer.from(texto.padEnd(Math.ceil(texto.length / 4) * 4));
  const pedaco = (tipo, dados) => Buffer.concat([Buffer.from(new Uint32Array([dados.length, tipo]).buffer), dados]);
  const miolo = Buffer.concat([pedaco(0x4e4f534a, json), pedaco(0x004e4942, posicoes)]);
  const glb = Uint8Array.from(Buffer.concat([Buffer.from(new Uint32Array([0x46546c67, 2, miolo.length + 12]).buffer), miolo]));
  const lido = await new GLTFLoader().parseAsync(glb.buffer, '');
  let src; lido.scene.traverse((o) => { if (o.isMesh) src = o.material; });
  src.metalnessMap = src.roughnessMap = new THREE.Texture();
  return src;
}
function final(m) {
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(shader);
  return shader.fragmentShader;
}

const falhas = [], confere = (id, ok, frase) => { if (!ok) falhas.push({ id, frase: `${id}: ${frase}` }); };
const base = applyCharFX(new THREE.MeshStandardMaterial(), 0xff0000);

for (const [nome, extras] of [['sem extras', null], ['marca falsa', { csPbr: false }], ['outro extra', { autor: 'x' }]]) {
  const m = upgradeCharMaterial(await corpo(extras), 0xff0000);
  confere('MET1', m.metalness === 0 && m.metalnessMap === null && m.roughness === 0.86, `corpo ${nome} saiu com metal ${m.metalness} e rugosidade ${m.roughness}; o de hoje é 0 e 0.86`);
  confere('MET1', final(m) === final(base) && m.customProgramCacheKey() === base.customProgramCacheKey(), `corpo ${nome} trocou de shader`);
}

const marcado = upgradeCharMaterial(await corpo({ csPbr: true }), 0xff0000), f = final(marcado);
confere('MET2', marcado.metalness === 0.9 && marcado.roughness === 0.31 && !!marcado.metalnessMap && !!marcado.roughnessMap, `metal ${marcado.metalness} e rugosidade ${marcado.roughness}; o arquivo manda 0.9 e 0.31`);
const atribui = [...f.matchAll(/roughnessFactor\s*(\*?=)\s*([^;]+);/g)].map((x) => `${x[1]} ${x[2]}`);
confere('MET2', atribui.at(-2) === '= roughness' && atribui.at(-1) === '*= texelRoughness.g', `a última conta da rugosidade é "${atribui.at(-1)}"; o matiz da pele venceu o arquivo`);
confere('MET2', marcado.customProgramCacheKey() !== base.customProgramCacheKey(), 'o corpo marcado divide o programa com o elenco; o three serviria o shader errado');

const fim = f.indexOf('#include <lights_fragment_end>'), piso = f.search(/radiance = max\(radiance, [^;]*metalnessFactor/), luz = f.match(/csLuz\s*=\s*([^;]+);/)?.[1] || '';
confere('MET3', piso > 0 && piso < fim && /dot\(irradiance \+ iblIrradiance, CS_LUMA\)/.test(luz), 'o metal pode refletir menos que a luz ambiente e sair preto');
confere('MET3', piso < 0 || f.slice(piso).startsWith('radiance = max(radiance, vec3(metalnessFactor * csLuz));'), 'o reflexo traz a cor do ambiente; ouro em luz azul vira oliva');
const abertos = [...f.slice(0, Math.max(0, piso)).matchAll(/^[ \t]*#\s*(if|ifdef|ifndef|endif)\b/gm)].reduce((n, x) => n + (x[1] === 'endif' ? -1 : 1), 0);
confere('MET3', abertos === 0, 'o piso do reflexo está preso a um #if; no mapa com céu o ouro volta a escurecer');

for (const { frase } of falhas) console.log(`x ${frase}`);
if (MUT) {
  const quer = MUTANTES[MUT][2], mordeu = falhas.some((x) => x.id === quer);
  console.log(mordeu ? `mutante ${MUT} reprovado por ${quer}` : `MUTANTE VIVO: ${MUT}`);
  process.exit(mordeu ? 0 : 1);
}
console.log(falhas.length ? `MET: ${falhas.length} falha(s); ver pbrDoArquivo em public/js/characters.js` : 'MET: verde');
process.exit(falhas.length ? 1 : 0);
