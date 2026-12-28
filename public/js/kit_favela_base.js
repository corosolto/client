/* Kit favela, base comum: ruído de reboco e trinca, planta do chão do mapa e a medida de cada caixa.
   Nada daqui sabe em que mapa está; quem liga as peças é o módulo HD de cada mapa. */
import * as THREE from 'three';

const N = 512;
let ruido = null;

function sorteio(semente) {
  let s = semente;
  return () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
}
export { sorteio };

function camada(n, sorte) {
  const g = Float32Array.from({ length: n * n }, sorte), out = new Float32Array(N * N), k = n / N;
  for (let y = 0; y < N; y++) {
    const fy = y * k, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = y0 * n, b = ((y0 + 1) % n) * n;
    for (let x = 0; x < N; x++) {
      const fx = x * k, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % n;
      const p = g[a + x0] + (g[a + x1] - g[a + x0]) * sx, q = g[b + x0] + (g[b + x1] - g[b + x0]) * sx;
      out[y * N + x] = p + (q - p) * sy;
    }
  }
  return out;
}

/* Trinca é a fronteira entre células de um mosaico torto: linha fina que ramifica e nunca fecha em círculo. */
function trincas(lado, sorte, torto) {
  const px = Array.from({ length: lado * lado }, () => [sorte(), sorte()]), out = new Float32Array(N * N), k = lado / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, fx = x * k + (torto[i] - 0.5) * 1.1, fy = y * k + (torto[(i + 9973) % (N * N)] - 0.5) * 1.1, cx = Math.floor(fx), cy = Math.floor(fy);
    let d1 = 9, d2 = 9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const p = px[((cy + b + lado) % lado) * lado + (cx + a + lado) % lado], d = Math.hypot(cx + a + p[0] - fx, cy + b + p[1] - fy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    out[i] = Math.max(0, 1 - (d2 - d1) / (1.5 * k));
  }
  return out;
}

/* r = mancha com detalhe, g = grão fino, b = trinca, a = mancha larga e lisa. */
export function ruidoDoKit() {
  if (ruido) return ruido;
  const sorte = sorteio(20261225), oit = [8, 16, 32, 64, 128, 256].map((n) => camada(n, sorte)), d = new Uint8Array(N * N * 4);
  const tr = trincas(5, sorte, oit[2]), c = (v) => Math.max(0, Math.min(255, v * 255 | 0));
  for (let i = 0; i < N * N; i++) {
    const m = oit[0][i] * 0.36 + oit[1][i] * 0.27 + oit[2][i] * 0.17 + oit[3][i] * 0.11 + oit[4][i] * 0.09;
    d[i * 4] = c((m - 0.5) * 1.9 + 0.5); d[i * 4 + 1] = c((oit[4][i] * 0.45 + oit[5][i] * 0.55 - 0.5) * 1.5 + 0.5);
    d[i * 4 + 2] = c(tr[i]); d[i * 4 + 3] = c((oit[0][i] * 0.62 + oit[1][i] * 0.38 - 0.5) * 1.8 + 0.5);
  }
  ruido = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  ruido.wrapS = ruido.wrapT = THREE.RepeatWrapping; ruido.magFilter = THREE.LinearFilter; ruido.minFilter = THREE.LinearMipmapLinearFilter;
  ruido.generateMipmaps = true; ruido.anisotropy = 4; ruido.name = 'kit-favela-ruido'; ruido.needsUpdate = true;
  return ruido;
}

/* Planta do mapa vista de cima: r = altura do piso, g = metros até a parede mais próxima (até 2).
   É ela que diz à parede onde fica o pé e ao chão onde a sujeira encosta. */
export function plantaDoMapa({ groundHeightAt, colliders, bounds }, passo = 0.25) {
  const FORA = 2, x0 = bounds.minX - 3, z0 = bounds.minZ - 3, nx = Math.ceil((bounds.maxX - bounds.minX + 6) / passo), nz = Math.ceil((bounds.maxZ - bounds.minZ + 6) / passo);
  const d = new Float32Array(nx * nz * 2).fill(FORA), lim = (v, a, b) => Math.max(a, Math.min(b, v));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++)
    d[(j * nx + i) * 2] = groundHeightAt(lim(x0 + (i + 0.5) * passo, bounds.minX, bounds.maxX), lim(z0 + (j + 0.5) * passo, bounds.minZ, bounds.maxZ));
  for (const c of colliders) {
    if (c.maxX - c.minX > 60 && c.maxZ - c.minZ > 60) continue;
    const i0 = Math.max(0, Math.floor((c.minX - FORA - x0) / passo)), i1 = Math.min(nx - 1, Math.ceil((c.maxX + FORA - x0) / passo));
    const j0 = Math.max(0, Math.floor((c.minZ - FORA - z0) / passo)), j1 = Math.min(nz - 1, Math.ceil((c.maxZ + FORA - z0) / passo));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = (j * nx + i) * 2, y = d[k]; if (c.minY > y + 0.6 || c.maxY < y + 0.25) continue;
      const x = x0 + (i + 0.5) * passo, z = z0 + (j + 0.5) * passo, dist = Math.hypot(Math.max(c.minX - x, 0, x - c.maxX), Math.max(c.minZ - z, 0, z - c.maxZ));
      if (dist < d[k + 1]) d[k + 1] = dist;
    }
  }
  const meia = new Uint16Array(d.length); for (let k = 0; k < d.length; k++) meia[k] = THREE.DataUtils.toHalfFloat(d[k]);
  const tex = new THREE.DataTexture(meia, nx, nz, THREE.RGFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.name = 'kit-favela-planta'; tex.needsUpdate = true;
  const parede = (x, z) => { const i = Math.floor((x - x0) / passo), j = Math.floor((z - z0) / passo); return i < 0 || j < 0 || i >= nx || j >= nz ? FORA : d[(j * nx + i) * 2 + 1]; };
  return { tex, parede, quadro: new THREE.Vector4(x0, z0, 1 / (nx * passo), 1 / (nz * passo)) };
}

/* Meia medida da caixa e lugar dentro dela, por vértice: dá à parede a distância até a quina e até a laje, em metros. */
export function medeCaixa(geo) {
  if (geo.attributes.kfMeio) return geo;
  geo.computeBoundingBox();
  const b = geo.boundingBox, p = geo.attributes.position, n = p.count, meio = new Float32Array(n * 3), lugar = new Float32Array(n * 3);
  const h = b.getSize(new THREE.Vector3()).multiplyScalar(0.5), c = b.getCenter(new THREE.Vector3());
  for (let k = 0; k < n; k++) { h.toArray(meio, k * 3); lugar.set([p.getX(k) - c.x, p.getY(k) - c.y, p.getZ(k) - c.z], k * 3); }
  geo.setAttribute('kfMeio', new THREE.BufferAttribute(meio, 3)); geo.setAttribute('kfLugar', new THREE.BufferAttribute(lugar, 3));
  return geo;
}

/* `KF_COSTURA`: malha de muitas paredes em qualquer giro, medida por kit_favela_costura.js. Traz por vértice o lugar na face (kfFace), o metro
   corrido da parede, o piso na frente dela e a sorte da casa (kfFio). */
export const VERT_PARS = /* glsl */`
#ifdef KF_COSTURA
attribute vec4 kfFace; attribute vec4 kfFio; varying vec4 vKfC;
#else
attribute vec3 kfMeio; attribute vec3 kfLugar;
#endif
varying vec4 vKfP; varying vec3 vKfL; varying vec3 vKfH; varying vec3 vKfN; varying vec3 vKfW;`;
export const VERT = /* glsl */`
#ifdef KF_COSTURA
vKfP = vec4((modelMatrix * vec4(position, 1.0)).xyz, kfFio.z); vKfL = kfFace.xyx; vKfH = kfFace.zwz; vKfN = normal; vKfW = mat3(modelMatrix) * normal; vKfC = kfFio;
#else
{ mat4 kfM = modelMatrix; vec3 kfE = vec3(1.0);
#ifdef USE_INSTANCING
  kfM = modelMatrix * instanceMatrix; kfE = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
#endif
  vKfP = vec4((kfM * vec4(position, 1.0)).xyz, fract(sin(dot(floor(kfM[3].xz * 10.0 + 0.5) * 0.1, vec2(12.9898, 78.233))) * 43758.5453));
  vKfL = kfLugar * kfE; vKfH = kfMeio * kfE; vKfN = normal; vKfW = mat3(kfM) * (normal / kfE); }
#endif`;

export const FRAG_PARS = /* glsl */`
varying vec4 vKfP; varying vec3 vKfL; varying vec3 vKfH; varying vec3 vKfN; varying vec3 vKfW;
#ifdef KF_COSTURA
varying vec4 vKfC;
#endif
uniform sampler2D kfRuido; uniform sampler2D kfPlanta; uniform vec4 kfQuadro;
float kfAltura = 0.0; float kfAspero = 0.92; float kfLiso = 0.0;
float kfSorte(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 kfChao(vec2 xz) { return texture2D(kfPlanta, (xz - kfQuadro.xy) * kfQuadro.zw).rg; }`;

/* Relevo pela altura composta no pixel: uma dobra só, sem ler a textura de novo. */
export const FRAG_NORMAL = /* glsl */`
{ vec3 kfX = dFdx(-vViewPosition), kfY = dFdy(-vViewPosition), kfA = cross(kfY, normal), kfB = cross(normal, kfX);
  float kfDet = dot(kfX, kfA) * faceDirection, kfPasso = max(length(kfX), length(kfY));
  vec2 kfD = clamp(vec2(dFdx(kfAltura), dFdy(kfAltura)), -0.7 * kfPasso, 0.7 * kfPasso) * smoothstep(0.045, 0.008, kfPasso);
  if (abs(kfDet) > 1e-12) normal = normalize(abs(kfDet) * normal - sign(kfDet) * (kfD.x * kfA + kfD.y * kfB)); if (kfLiso > 0.0) normal = normalize(mix(normal, nonPerturbedNormal, kfLiso)); }`;

/* Poça rasa de rua espelha o céu baixo, claro e quase sem cor. O mapa de ambiente devolve o azul do alto, que vira lilás no asfalto. */
export const FRAG_AGUA = /* glsl */`
if (kfLiso > 0.0) { float kfLuz = dot(reflectedLight.indirectDiffuse, vec3(0.3, 0.59, 0.11)); reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, vec3(0.34, 0.375, 0.40) * (0.05 + 0.95 * pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.0)) * (0.75 + 0.5 * min(kfLuz, 0.5)), kfLiso); reflectedLight.directSpecular *= mix(1.0, 0.25, kfLiso); }`;

/* Liga um trecho de cor do kit num material padrão. `trecho` escreve diffuseColor, kfAltura, kfAspero e, na água, kfLiso. */
export function ligaTrecho(m, { chave, trecho, pars = '', planta, uniformes = {} }) {
  const antes = m.onBeforeCompile, chaveAntes = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r);
    Object.assign(s.uniforms, { kfRuido: { value: ruidoDoKit() }, kfPlanta: { value: planta.tex }, kfQuadro: { value: planta.quadro } }, uniformes);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${VERT_PARS}`).replace('#include <project_vertex>', `#include <project_vertex>${VERT}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${FRAG_PARS}${pars}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${trecho}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = kfAspero;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${FRAG_NORMAL}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${FRAG_AGUA}`);
  };
  m.customProgramCacheKey = () => `${chaveAntes.call(m)}|kf-${chave}`;
  m.userData.semRelevo = true;
  return m;
}
