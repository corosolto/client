// Kit de materiais das armas da fábrica sem textura: grão, aspereza, quina gasta, quina arredondada
// e sombra de contato. Tudo nasce da malha carregada, sem textura por arma. Régua: eval:vm-kit.
import * as THREE from 'three';
import { VM_KIT, VM_KIT_LEVE, VM_KIT_LUZ, VM_KIT_QUINA, VM_KIT_TINTA, VM_KIT_TIPOS } from './data/vmkit.js';
import { VM_DETALHE } from './data/vmdetalhe.js';
import { modelar } from './vm-detalhe.js';
import { assetUrl } from './data/asseturl.js';

// Cano de 8 lados (45 graus) vira redondo, canto de 90 não. SOLDA junta vértices a 0,05 mm;
// LONGE marca lado sem quina; CEL é a célula do volume de contato, em metros.
const VINCO = Math.cos((48 * Math.PI) / 180);
const SOLDA = 2e4;
const LONGE = 60000;
const CEL = 0.004;
const MIUDA = 3;   // na peça pequena a quina fica três vezes mais estreita: a da arma cobria a cabeça do rebite
/* Cede a vez só depois de FATIA ms de conta: esperar ociosidade a cada passo segurava a arma por segundos. */
const FATIA = 12;
let vez = 0;
const respiro = async () => {
  if (performance.now() - vez < FATIA) return;
  await new Promise((ok) => setTimeout(ok, 0));
  vez = performance.now();
};

/* Base da arma no espaço da malha: X = cano, Y = topo, Z = lado. Vem dos sockets da ficha. */
export function eixosDaArma(scene, mesh) {
  const [boca, mira, cima] = ['MUZZLE', 'SIGHT', 'UP'].map((n) => scene.getObjectByName(`SOCKET_FAB_${n}`));
  const osso = mira?.parent, i = mesh.skeleton?.bones.indexOf(osso) ?? -1;
  if (!boca || !cima || i < 0) return null;
  const volta = mesh.skeleton.boneInverses[i].clone().invert();
  const [b, m, c] = [boca, mira, cima].map((s) => s.position.clone().applyMatrix4(volta));
  const y = c.sub(m).normalize(), z = b.sub(m).cross(y).normalize(), x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z).invert();
}

/* Malha nova por canto: normal ponderada por área e ângulo dentro do vinco, distância até cada quina viva
   (0,02 mm por unidade) e projeção em caixa alinhada ao cano. */
export async function prepararMalha(geometry, base, vinco = VINCO) {
  const src = geometry.attributes, index = geometry.index, n = index ? index.count : src.position.count, tris = n / 3;
  const de = (k) => (index ? index.getX(k) : k);
  const P = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let k = 0; k < n; k += 1) { v.fromBufferAttribute(src.position, de(k)).applyMatrix4(base); v.toArray(P, k * 3); }
  await respiro();
  const ids = new Uint32Array(n), pontos = new Map();
  for (let k = 0; k < n; k += 1) {
    const chave = (Math.round(P[k * 3] * SOLDA) + 5e4) * 1e10 + (Math.round(P[k * 3 + 1] * SOLDA) + 5e4) * 1e5 + Math.round(P[k * 3 + 2] * SOLDA) + 5e4;
    let id = pontos.get(chave);
    if (id === undefined) { id = pontos.size; pontos.set(chave, id); }
    ids[k] = id;
  }
  await respiro();
  const F = new Float32Array(tris * 3), area = new Float32Array(tris);
  for (let t = 0; t < tris; t += 1) {
    const a = t * 9, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], wx = P[a + 6] - P[a], wy = P[a + 7] - P[a + 1], wz = P[a + 8] - P[a + 2];
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.hypot(x, y, z);
    area[t] = l;
    if (l > 0) { F[t * 3] = x / l; F[t * 3 + 1] = y / l; F[t * 3 + 2] = z / l; }
  }
  const inicio = new Uint32Array(pontos.size + 1), leque = new Uint32Array(n);
  for (let k = 0; k < n; k += 1) inicio[ids[k] + 1] += 1;
  for (let i = 0; i < pontos.size; i += 1) inicio[i + 1] += inicio[i];
  const cursor = inicio.slice();
  for (let k = 0; k < n; k += 1) { leque[cursor[ids[k]]] = k; cursor[ids[k]] += 1; }
  const ponto = (a, b) => F[a * 3] * F[b * 3] + F[a * 3 + 1] * F[b * 3 + 1] + F[a * 3 + 2] * F[b * 3 + 2];
  await respiro();
  const peso = new Float32Array(n);   // área × ângulo do canto: o corte do quadrado em dois não entorta a normal
  for (let k = 0; k < n; k += 1) {
    const t = (k / 3) | 0, o = k * 3, p = (t * 3 + ((k + 1) % 3)) * 3, q = (t * 3 + ((k + 2) % 3)) * 3;
    const ux = P[p] - P[o], uy = P[p + 1] - P[o + 1], uz = P[p + 2] - P[o + 2], wx = P[q] - P[o], wy = P[q + 1] - P[o + 1], wz = P[q + 2] - P[o + 2];
    peso[k] = area[t] * Math.atan2(area[t], ux * wx + uy * wy + uz * wz);
  }
  await respiro();
  const N = new Float32Array(n * 3), arestas = new Map();
  for (let k = 0; k < n; k += 1) {
    if (k % 6000 === 5999) await respiro();
    const t = (k / 3) | 0;
    let x = 0, y = 0, z = 0;
    for (let j = inicio[ids[k]]; j < inicio[ids[k] + 1]; j += 1) {
      const canto = leque[j], u = (canto / 3) | 0;
      if (u !== t && ponto(t, u) < vinco) continue;
      x += F[u * 3] * peso[canto]; y += F[u * 3 + 1] * peso[canto]; z += F[u * 3 + 2] * peso[canto];
    }
    const l = Math.hypot(x, y, z) || 1;
    N[k * 3] = x / l; N[k * 3 + 1] = y / l; N[k * 3 + 2] = z / l;
    const prox = t * 3 + ((k + 1) % 3), a = Math.min(ids[k], ids[prox]), b = Math.max(ids[k], ids[prox]), chave = a * 1e6 + b;
    const lista = arestas.get(chave);
    if (lista) lista.push(k); else arestas.set(chave, [k]);
  }
  await respiro();
  const borda = new Uint16Array(n * 4).fill(LONGE), miudas = geometry.userData.miudas ?? n;
  let quinas = 0;
  for (const lados of arestas.values()) {
    if (lados.length !== 2) continue;
    const [k, q] = lados, t = (k / 3) | 0, u = (q / 3) | 0;
    if (!area[t] || !area[u] || ponto(t, u) >= vinco) continue;
    const o = (t * 3 + ((k + 2) % 3)) * 3;   // canto oposto à aresta k→k+1
    const fora = F[u * 3] * (P[o] - P[q * 3]) + F[u * 3 + 1] * (P[o + 1] - P[q * 3 + 1]) + F[u * 3 + 2] * (P[o + 2] - P[q * 3 + 2]) < 0;
    if (!fora) continue;
    quinas += 1;
    for (const c of lados) {
      const s = (c / 3) | 0, lado = c % 3, i0 = c * 3, i1 = (s * 3 + ((lado + 1) % 3)) * 3, i2 = (s * 3 + ((lado + 2) % 3));
      const L = Math.hypot(P[i1] - P[i0], P[i1 + 1] - P[i0 + 1], P[i1 + 2] - P[i0 + 2]);
      for (let e = 0; e < 3; e += 1) borda[(s * 3 + e) * 4 + lado] = 0;
      borda[i2 * 4 + lado] = Math.min(LONGE, (area[s] / L) * 5e4 * (c < miudas ? 1 : MIUDA));
    }
  }
  await respiro();
  const uv = new Float32Array(n * 2);
  for (let t = 0; t < tris; t += 1) {
    // Projeção pela face: cano sempre em u, para o escovado e o veio correrem no comprimento.
    const ax = Math.abs(F[t * 3]), ay = Math.abs(F[t * 3 + 1]), az = Math.abs(F[t * 3 + 2]);
    for (let e = 0; e < 3; e += 1) {
      const k = t * 3 + e, x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2];
      uv[k * 2] = ax > ay && ax > az ? z : x;
      uv[k * 2 + 1] = ax > ay && ax > az ? y : ay > az ? z + 0.37 : y;
    }
  }
  await respiro();
  const saida = new THREE.BufferGeometry(), inversa = new THREE.Matrix3().setFromMatrix4(base).transpose();
  for (const nome of ['position', 'skinIndex', 'skinWeight', 'uv']) {
    const a = src[nome];
    if (!a) continue;
    const arr = new (a.isInterleavedBufferAttribute ? a.data.array.constructor : a.array.constructor)(n * a.itemSize);
    const novo = new THREE.BufferAttribute(arr, a.itemSize, a.normalized);
    for (let k = 0; k < n; k += 1) for (let c = 0; c < a.itemSize; c += 1) arr[k * a.itemSize + c] = (a.isInterleavedBufferAttribute ? a.data.array[de(k) * a.data.stride + a.offset + c] : a.array[de(k) * a.itemSize + c]);
    saida.setAttribute(nome, novo);
  }
  const naBase = N.slice();
  for (let k = 0; k < n; k += 1) { v.fromArray(N, k * 3).applyMatrix3(inversa); v.toArray(N, k * 3); }
  saida.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  saida.setAttribute('kitUv', new THREE.BufferAttribute(uv, 2));
  saida.setAttribute('kitBorda', new THREE.BufferAttribute(borda, 4));
  saida.userData.kit = { quinas, P, N: naBase };
  return saida;
}

/* Volume de ocupação da arma inteira, borrado: o shader lê à frente da normal e escurece o encontro
   das peças, sem depender da densidade da malha. */
export async function volumeDeContato(malhas) {
  const min = new THREE.Vector3(Infinity, Infinity, Infinity), max = min.clone().negate(), v = new THREE.Vector3();
  for (const P of malhas) for (let i = 0; i < P.length; i += 3) { v.fromArray(P, i); min.min(v); max.max(v); }
  min.subScalar(CEL * 3); max.addScalar(CEL * 3);
  const [w, h, d] = [0, 1, 2].map((c) => Math.max(4, Math.min(320, Math.ceil((max.getComponent(c) - min.getComponent(c)) / CEL))));
  let dado = new Uint8Array(w * h * d);
  for (const P of malhas) for (let t = 0; t < P.length; t += 9) {
    if (t % 18000 === 0) await respiro();
    const L = Math.max(Math.hypot(P[t + 3] - P[t], P[t + 4] - P[t + 1], P[t + 5] - P[t + 2]), Math.hypot(P[t + 6] - P[t], P[t + 7] - P[t + 1], P[t + 8] - P[t + 2]), Math.hypot(P[t + 6] - P[t + 3], P[t + 7] - P[t + 4], P[t + 8] - P[t + 5]));
    const m = Math.max(1, Math.ceil(L / (CEL * 0.8)));
    for (let i = 0; i <= m; i += 1) for (let j = 0; j <= m - i; j += 1) {
      const a = i / m, b = j / m, c = 1 - a - b;
      const x = ((P[t] * c + P[t + 3] * a + P[t + 6] * b - min.x) / CEL) | 0, y = ((P[t + 1] * c + P[t + 4] * a + P[t + 7] * b - min.y) / CEL) | 0, z = ((P[t + 2] * c + P[t + 5] * a + P[t + 8] * b - min.z) / CEL) | 0;
      dado[z * w * h + y * w + x] = 255;
    }
  }
  for (const passo of [1, w, w * h]) {
    await respiro();
    const s = new Uint8Array(dado.length);
    for (let i = passo; i < dado.length - passo; i += 1) s[i] = (dado[i - passo] + 2 * dado[i] + dado[i + passo]) >> 2;
    dado = s;
  }
  const tex = new THREE.Data3DTexture(dado, w, h, d);
  tex.format = THREE.RedFormat;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return { tex, min, tamanho: new THREE.Vector3(w, h, d).multiplyScalar(CEL) };
}

/* Qualidade baixa: a mesma leitura do volume, uma vez por canto, guardada no quarto canal da borda.
   O celular não paga amostra 3D por pixel. */
export function assarContato(geometry, { tex, min, tamanho }) {
  const { data, width: w, height: h, depth: d } = tex.image, { P, N } = geometry.userData.kit, borda = geometry.attributes.kitBorda.array;
  const ler = (o, r) => {
    const [x, y, z] = [w, h, d].map((lado, c) => Math.max(0, Math.min(lado - 1, Math.floor(((P[o + c] + N[o + c] * r - min.getComponent(c)) / tamanho.getComponent(c)) * lado))));
    return data[z * w * h + y * w + x] / 255;
  };
  for (let o = 0, k = 0; o < P.length; o += 3, k += 1) borda[k * 4 + 3] = Math.min(1, ler(o, 0.008) * 0.75 + ler(o, 0.017) * 0.55) * 50000;
}

const LADRILHOS = new Map();
const neutro = () => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};
// Uniform compartilhado por tipo: nasce neutro e troca quando o ladrilho chega; falha fica lisa e avisa.
function ladrilho(tipo, leve) {
  const nome = leve ? VM_KIT_LEVE[tipo] : tipo;
  if (!LADRILHOS.has(nome)) {
    const uniform = { value: neutro() };
    LADRILHOS.set(nome, uniform);
    new THREE.TextureLoader().load(assetUrl(`/models/vm-kit/${nome}.webp`), (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = leve ? 2 : 4;
      uniform.value = t;
    }, undefined, () => console.warn(`[vm-kit] ladrilho ${nome} não carregou; arma sem grão`));
  }
  return LADRILHOS.get(nome);
}

const VERT = `attribute vec2 kitUv;
attribute vec4 kitBorda;
uniform mat4 kitBase;
varying vec2 vKitUv;
varying vec4 vKitBorda;
varying vec3 vKitPos;
varying vec3 vKitNormal;
void main() {`;
const VERT_CORPO = `#include <begin_vertex>
  vKitUv = kitUv;
  vKitBorda = kitBorda * vec4(0.02, 0.02, 0.02, 0.00002);
  vKitPos = (kitBase * vec4(position, 1.0)).xyz;
  vKitNormal = mat3(kitBase) * normal;`;
const FRAG = `uniform sampler2D kitLadrilho;
#ifndef KIT_LEVE
precision mediump sampler3D;
uniform sampler3D kitContato;
uniform vec3 kitMin;
uniform vec3 kitTamanho;
#endif
uniform vec4 kitForma;
uniform vec3 kitGasto;
uniform vec3 kitGastoForma;
uniform float kitDeitado;
uniform vec3 kitQuina;
uniform vec4 kitLuz;
varying vec2 vKitUv;
varying vec4 vKitBorda;
varying vec3 vKitPos;
varying vec3 vKitNormal;
vec3 kitCor(vec3 c, float fica) { return mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, fica); }
void main() {`;
const FRAG_COR = `#include <map_fragment>
  vec2 kitUv = (kitDeitado > 0.5 ? vKitUv.yx : vKitUv) / kitForma.x;
  vec3 kitT = texture2D(kitLadrilho, kitUv).xyz;
  float kitB = kitT.z - 0.5;
#ifdef KIT_LEVE
  float kitMancha = kitB;
#else
  float kitMancha = texture2D(kitLadrilho, vKitUv.yx / (kitForma.x * 3.7) + 0.31).z - 0.5;
#endif
  float kitD = min(vKitBorda.x, min(vKitBorda.y, vKitBorda.z));
  float kitPx = max(fwidth(vKitPos.x) + fwidth(vKitPos.y) + fwidth(vKitPos.z), 1e-5) * 600.0;
  float kitLargo = kitQuina.y * mix(1.0, 0.25 + 2.0 * smoothstep(-0.12, 0.22, kitMancha), kitQuina.z);
  float kitBeira = 1.0 - smoothstep(0.0, max(kitLargo, kitPx * 1.3), kitD * (1.0 - mix(0.8, 0.3, kitQuina.z) * kitB));
  float kitGasta = kitBeira * smoothstep(-0.16, 0.20, kitMancha + 0.5 * kitB) * kitGastoForma.z * min(1.0, 1.6 / max(kitPx, 0.5));
  diffuseColor.rgb *= max(0.0, 1.0 + kitForma.w * (kitB + 0.6 * kitMancha));
  diffuseColor.rgb = mix(diffuseColor.rgb, kitGasto, kitGasta);
#ifdef KIT_LEVE
  float kitCheio = vKitBorda.w;
#else
  vec3 kitN = normalize(vKitNormal);
  vec3 kitP = (vKitPos - kitMin) / kitTamanho;
  float kitCheio = texture(kitContato, kitP + kitN * 0.008 / kitTamanho).r * 0.75 + texture(kitContato, kitP + kitN * 0.017 / kitTamanho).r * 0.55;
#endif
  float kitAO = 1.0 - 0.82 * smoothstep(0.06, 0.62, kitCheio);`;
const FRAG_NORMAL = `#include <normal_fragment_maps>
#ifndef KIT_LEVE
  {
    vec3 kitX = dFdx(-vViewPosition), kitY = dFdy(-vViewPosition);
    vec3 kitR1 = cross(kitY, normal), kitR2 = cross(normal, kitX);
    float kitDet = dot(kitX, kitR1);
    float kitInv = sign(kitDet) / max(abs(kitDet), 1e-12);
    vec2 kitUx = dFdx(vKitUv), kitUy = dFdy(vKitUv);
    vec3 kitTu = (kitUx.x * kitR1 + kitUy.x * kitR2) * kitInv, kitTv = (kitUx.y * kitR1 + kitUy.y * kitR2) * kitInv;
    vec2 kitG = ((kitDeitado > 0.5 ? kitT.yx : kitT.xy) * 2.0 - 1.0) * kitForma.y;
    vec3 kitFora = -(dFdx(kitD) * kitR1 + dFdy(kitD) * kitR2) * kitInv * 0.001;
    float kitRaio = max(kitQuina.x, kitPx * 1.3), kitVira = max(0.0, 1.0 - kitD / kitRaio);
    float kitLen = length(kitFora);
    vec3 kitGrao = kitTu * kitG.x + kitTv * kitG.y, kitNx = dFdx(kitGrao), kitNy = dFdy(kitGrao);   // grão menor que o pixel vira aspereza, não faísca
    roughnessFactor = min(1.0, sqrt(roughnessFactor * roughnessFactor + kitQuina.z * min(0.16, 0.5 * (dot(kitNx, kitNx) + dot(kitNy, kitNy)))));
    normal = normalize(normal + kitGrao + (kitLen > 0.2 && kitLen < 4.0 ? kitFora / kitLen : vec3(0.0)) * kitVira * kitVira * mix(0.75, 1.0, kitQuina.z));
  }
#endif`;
const FRAG_LUZ = `#include <aomap_fragment>
  reflectedLight.indirectDiffuse *= kitAO;
  reflectedLight.directDiffuse *= mix(1.0, kitAO, 0.65);
  float kitTopo = mix(kitLuz.y, kitLuz.z, smoothstep(0.1, 0.85, normal.y));
  reflectedLight.indirectSpecular = kitCor(reflectedLight.indirectSpecular, kitLuz.x) * kitTopo * kitAO * kitAO;
  reflectedLight.directSpecular = kitCor(reflectedLight.directSpecular, kitLuz.w) * mix(1.0, kitAO, 0.85);`;

const troca = (texto, marca, novo) => {
  if (!texto.includes(marca)) throw new Error(`[vm-kit] trecho ausente no shader do three: ${marca}`);
  return texto.replace(marca, novo);
};
export function materialDoKit(material, [tipo, cor], base, contato, leve = false, quina = VM_KIT_QUINA) {
  const t = VM_KIT_TIPOS[tipo], novo = material.clone(), gasto = new THREE.Color(t.gasto[0]), imagem = ladrilho(tipo, leve);
  novo.name = material.name;
  novo.color.set(cor);
  novo.roughness = t.rug;
  novo.metalness = t.metal;
  novo.vertexColors = false;   // a malha nova não leva COLOR_0, que é branco nas onze armas
  novo.userData = { ...material.userData, vmKit: tipo };
  novo.onBeforeCompile = (shader, renderer) => {
    const simples = leve || renderer?.capabilities.isWebGL2 === false;   // WebGL1 não tem textura 3D
    Object.assign(shader.uniforms, {
      kitLadrilho: imagem, kitBase: { value: base }, ...(simples ? {} : { kitContato: { value: contato.tex }, kitMin: { value: contato.min }, kitTamanho: { value: contato.tamanho } }),
      kitForma: { value: new THREE.Vector4(t.ladrilho, t.relevo, t.varia[0], t.varia[1]) },
      kitDeitado: { value: t.deitado ? 1 : 0 }, kitQuina: { value: new THREE.Vector3(...quina) }, kitLuz: { value: new THREE.Vector4(...VM_KIT_LUZ) }, kitGasto: { value: gasto }, kitGastoForma: { value: new THREE.Vector3(t.gasto[1], t.gasto[2], t.gasto[3]) },
    });
    shader.vertexShader = troca(troca(shader.vertexShader, 'void main() {', VERT), '#include <begin_vertex>', VERT_CORPO);
    let f = troca(troca(shader.fragmentShader, 'void main() {', FRAG), '#include <map_fragment>', FRAG_COR);
    f = troca(f, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(mix(roughnessFactor + kitForma.z * (kitB + 0.8 * kitMancha), kitGastoForma.y, kitGasta), 0.12, 1.0);');
    f = troca(f, '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = mix(metalnessFactor, kitGastoForma.x, kitGasta);');
    shader.fragmentShader = (simples ? '#define KIT_LEVE\n' : '') + troca(troca(f, '#include <normal_fragment_maps>', FRAG_NORMAL), '#include <aomap_fragment>', FRAG_LUZ);
  };
  novo.customProgramCacheKey = () => (leve ? 'vm-kit-leve' : 'vm-kit');
  return novo;
}

// Malha original do cache → { geometry, material }, por qualidade: trocar a opção no menu troca o material.
const ALTA = new WeakMap(), BAIXA = new WeakMap();
/* Roda entre o clone e a entrada em cena; cada malha cede o quadro. Falha deixa a arma como veio. */
export async function aplicarKit(scene, weaponId, leve = false) {
  const tabela = VM_KIT[weaponId], PRONTAS = leve ? BAIXA : ALTA;
  if (!tabela) return 0;
  const malhas = [];
  scene.traverse((o) => { if (o.isSkinnedMesh && /WEAPON/i.test(`${o.name} ${o.parent?.name}`)) malhas.push(o); });
  const alvo = malhas.filter((m) => tabela[m.material?.name]);
  for (const m of malhas) {
    const cor = VM_KIT_TINTA[weaponId]?.[m.material?.name];
    if (cor !== undefined) { m.material = m.material.clone(); m.material.color.set(cor); }
  }
  if (!alvo.length) throw new Error(`[vm-kit] ${weaponId}: nenhum material da tabela está no GLB`);
  const base = eixosDaArma(scene, alvo[0]);
  if (!base) throw new Error(`[vm-kit] ${weaponId}: sockets da ficha ausentes`);
  if (alvo.some((m) => !PRONTAS.has(m.geometry))) {
    const feitas = [], obra = await modelar(scene, alvo, weaponId, base, { leve, respiro });
    for (const [i, m] of alvo.entries()) feitas.push([m, await prepararMalha(obra?.geometrias[i] || m.geometry, base, VM_DETALHE[weaponId]?.vinco)]);
    await respiro();
    const contato = await volumeDeContato(feitas.map(([, g]) => g.userData.kit.P));
    for (const [m, g] of feitas) {
      assarContato(g, contato);
      delete g.userData.kit.P; delete g.userData.kit.N;
      PRONTAS.set(m.geometry, { geometry: g, material: materialDoKit(m.material, tabela[m.material.name], base, contato, leve, VM_DETALHE[weaponId]?.quina) });
    }
  }
  for (const m of alvo) { const p = PRONTAS.get(m.geometry); m.geometry = p.geometry; m.material = p.material; }
  return alvo.length;
}
