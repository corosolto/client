#!/usr/bin/env node
// Sonda do kit HD: materiais e shaders aplicados a alvos representativos. Não mede pixels nem substitui QA em GPU.
import { THREE } from './harness.mjs';
const { aplicaCorregoHD } = await import('../../public/js/map_corrego_hd.js');
const { cenografiaCorrego } = await import('../../public/js/hd_cenografia_corrego.js');

THREE.ImageLoader.prototype.loadAsync = async () => ({ width: 1, height: 1 });
const scene = new THREE.Scene();
const materiais = {};
for (const [papel, nome] of [['rua', 'asphalt_br'], ['tijolo', 'pbr_bricks051_color'], ['telha', 'tex_zinco']]) {
  const map = new THREE.Texture(); map.name = nome;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map });
  materiais[papel] = mat;
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
}
const collider = { minX: 8, maxX: 11, minY: 0, maxY: 3, minZ: -2, maxZ: 2 };
const kit = aplicaCorregoHD(scene, null, { mundo: { colliders: [collider] }, cenografia: false, mato: false, canal: false, luz: false, janela: false });
const mutante = process.argv[2] || '';
if (!['', '--mutante=rua', '--mutante=tijolo', '--mutante=telha', '--mutante=cenario', '--mutante=cor', '--mutante=placa'].includes(mutante)) throw new Error(`mutante desconhecido: ${mutante}`);
if (mutante === '--mutante=rua') {
  const anterior = materiais.rua.onBeforeCompile;
  materiais.rua.onBeforeCompile = (s) => { anterior(s); s.uniforms.hdPedra = { value: new THREE.Texture() }; s.fragmentShader += '\ndiffuseColor.rgb *= texture2D(hdPedra, vec2(0.5)).rgb;'; };
}
if (mutante === '--mutante=tijolo') materiais.tijolo.normalMap = new THREE.Texture();
if (mutante === '--mutante=telha') materiais.telha.metalness = .35;
const shader = (mat) => {
  const s = { uniforms: {}, vertexShader: '#include <common>\n#include <worldpos_vertex>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <map_fragment>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>' };
  mat.onBeforeCompile(s);
  return s;
};
const falhas = [];
const fatorAlterado = (s, nome, base) => {
  const a = [...s.fragmentShader.matchAll(new RegExp(`\\b${nome}\\s*=\\s*([^;]+);`, 'g'))];
  return a.some((m) => m[1].trim() !== base);
};
for (const alvo of ['asphalt_br|ffffff', 'pbr_bricks051_color|ffffff', 'tex_zinco|ffffff']) {
  if (!kit.alvos.has(alvo)) falhas.push(`alvo não aplicado: ${alvo}`);
}
const rua = shader(materiais.rua);
if (rua.uniforms.hdPedra && /texture2D\s*\(\s*hdPedra\s*,/.test(rua.fragmentShader)) falhas.push('rua usa textura de solo solto do Sertão');
for (const papel of ['rua', 'tijolo', 'telha']) {
  const m = materiais[papel], s = shader(m);
  if (m.normalMap) falhas.push(`${papel} usa normal map decorativo`);
  if (m.roughness < .85 || m.roughness > .95) falhas.push(`${papel} roughness base = ${m.roughness}`);
  if (m.metalness !== 0) falhas.push(`${papel} metalness base = ${m.metalness}`);
  if (fatorAlterado(s, 'metalnessFactor', 'metalness')) falhas.push(`${papel} altera metalness no shader`);
  if (fatorAlterado(s, 'roughnessFactor', 'roughness')) falhas.push(`${papel} altera roughness no shader`);
  if (s.fragmentShader.includes('totalEmissiveRadiance +=')) falhas.push(`${papel} adiciona emissivo no shader`);
}
const cena = new THREE.Scene();
const casas = [[-16.95, -21], [-16.95, -8.7], [-16.95, 11.1], [-9.75, 2.6], [-9.75, -24.9]]
  .map(([x, z]) => ({ minX: x - 1.5, maxX: x + 1.5, minY: 0, maxY: 3, minZ: z - 1.5, maxZ: z + 1.5 }));
const opts = Object.fromEntries(['postes', 'fachadas', 'palafitas', 'lajes', 'telhados', 'canal', 'margem', 'varais', 'roupas', 'sacos', 'guias', 'skyline', 'portoes', 'becos'].map((k) => [k, false]));
const tintas = [], cria = document.createElement;
document.createElement = (tag) => {
  const el = cria(tag);
  if (tag !== 'canvas') return el;
  const getContext = el.getContext;
  el.getContext = (...args) => new Proxy(getContext(...args), { set(target, k, v) {
    if (mutante === '--mutante=placa' && v === '#594b3d') v = '#1d3f8a';
    if (k === 'fillStyle' || k === 'strokeStyle') tintas.push(v);
    target[k] = v; return true;
  } });
  return el;
};
const cen = cenografiaCorrego(cena, { ...opts, toldos: true, comercio: true, guarda: true, mundo: { colliders: casas }, r26: { obra: true }, ceramicos: [] });
document.createElement = cria;
if (mutante === '--mutante=cenario') cen.grupo.getObjectByName('hd-cenografia-ferro-r26').material.roughness = .6;
if (cen.info.toldos !== 3 || cen.info.comercio !== 2 || !cen.info.guardaR26) falhas.push('fixture da cenografia não produziu toldos, comércio e guarda');
for (const nome of ['hd-cenografia-fundida', 'hd-cenografia-ferro-r26', 'hd-cenografia-comercio']) {
  const m = cen.grupo.getObjectByName(nome)?.material;
  if (!m) { falhas.push(`material ausente: ${nome}`); continue; }
  const s = shader(m);
  if (m.roughness < .85 || m.roughness > .95 || m.metalness !== 0) falhas.push(`${nome}: roughness=${m.roughness}, metalness=${m.metalness}`);
  if (fatorAlterado(s, 'metalnessFactor', 'metalness') || fatorAlterado(s, 'roughnessFactor', 'roughness')) falhas.push(`${nome}: shader altera resposta fosca`);
}
const cores = cen.grupo.getObjectByName('hd-cenografia-fundida')?.geometry.getAttribute('color');
if (mutante === '--mutante=cor') { const c = new THREE.Color(0xb23a2e).multiplyScalar(.9); cores.setXYZ(0, c.r, c.g, c.b); }
for (const [hex, ganho] of [[0xb23a2e, .9], [0x1f4f7a, .9], [0x2f6b3a, .9], [0x1f6a3a, .8], [0x1d3f8a, .8]]) {
  const c = new THREE.Color(hex).multiplyScalar(ganho);
  if (cores && Array.from({ length: cores.count }, (_, i) => i).some((i) => Math.abs(cores.getX(i) - c.r) < 1e-6 && Math.abs(cores.getY(i) - c.g) < 1e-6 && Math.abs(cores.getZ(i) - c.b) < 1e-6)) falhas.push(`cor de acento anterior presente na cenografia: ${hex.toString(16)}`);
}
if (tintas.some((v) => typeof v === 'string' && (v === '#163f27' || v === '#1d3f8a' || v.startsWith('rgba(31,106,58,')))) falhas.push('placa ou porta usa tinta de acento anterior');
for (const f of falhas) console.log(`FAIL ${f}`);
console.log(`kit.r26=${JSON.stringify(kit.r26)}; falhas=${falhas.length}`);
kit.desliga();
cen.desliga();
process.exitCode = falhas.length ? 1 : 0;
