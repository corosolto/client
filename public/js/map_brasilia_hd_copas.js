/* Copa de palmeira que muda de pé para pé: o mesmo desenho, com cada fronde girada, encurtada, seca ou ausente por sorteio. */
import * as THREE from 'three';

/* Quatro copas: cheia, ereta, caída e varrida pelo vento. Quanto cada uma abaixa (rad), quantas frondes perde e quanto vira para o vento. */
const TIPOS = { abaixa: [0, -0.24, 0.2, 0.04], falta: [0, 0.2, 0.05, 0.12], vento: [0, 0, 0, 0.5] };
const lista = (v) => `vec4(${v.map((n) => n.toFixed(2)).join(', ')})`;
const COROA = 'vec3(0.0, 15.67, 0.05)';
const FRONDE = `
attribute vec2 fronde;
float sorteDaCopa(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
mat3 frondeDaCopa(vec2 pe, out float comp, out vec3 tom) {
  float raiz = sorteDaCopa(pe), tipo = floor(raiz * 4.0), idade = fronde.y;
  vec4 qual = vec4(equal(vec4(tipo), vec4(0.0, 1.0, 2.0, 3.0)));
  float claro = sorteDaCopa(pe + 3.7); tom = mix(vec3(0.52, 0.63, 0.76), vec3(0.76, 0.79, 0.88), claro); comp = 1.0;
  if (idade < 0.01) return mat3(1.0);
  vec2 meu = vec2(idade * 61.7, raiz * 97.3);
  float a = sorteDaCopa(meu), b = sorteDaCopa(meu + 1.3), c = sorteDaCopa(meu + 2.9), d = sorteDaCopa(meu + 4.1), rumo = fronde.x * 6.2831853;
  bool seca = idade > 0.72 && d > 0.74;
  comp = d < dot(qual, ${lista(TIPOS.falta)}) ? 0.02 : mix(0.82, 1.1, c);
  if (seca) tom *= vec3(1.3, 0.74, 0.9);
  float baixa = dot(qual, ${lista(TIPOS.abaixa)}) + (a - 0.5) * 0.44 + (seca ? 0.45 : 0.0), vira = (b - 0.5) * 0.56 + dot(qual, ${lista(TIPOS.vento)}) * sin(rumo - raiz * 40.0);
  vec3 k = vec3(-sin(rumo), 0.0, -cos(rumo)); float s = sin(baixa), t = cos(baixa), u = 1.0 - t;
  mat3 desce = mat3(t + k.x * k.x * u, k.z * s, k.x * k.z * u, -k.z * s, t, k.x * s, k.x * k.z * u, -k.x * s, t + k.z * k.z * u);
  return mat3(cos(vira), 0.0, -sin(vira), 0.0, 1.0, 0.0, sin(vira), 0.0, cos(vira)) * desce;
}`;
const MOVE = `
#ifdef USE_INSTANCING
float compDaFronde; vec3 tomDaFronde; mat3 giraFronde = frondeDaCopa(instanceMatrix[3].xz, compDaFronde, tomDaFronde);
#else
float compDaFronde = 1.0; vec3 tomDaFronde = vec3(1.0); mat3 giraFronde = mat3(1.0);
#endif`;
const POE = `\nif (fronde.y > 0.01) transformed = ${COROA} + giraFronde * (transformed - ${COROA}) * compDaFronde;`;

export function copaVaria(m) {
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey(), sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s, r) => {
    antes(s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${FRONDE}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${MOVE}\nobjectNormal = giraFronde * objectNormal;\nvColor.rgb *= tomDaFronde;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${POE}`);
  };
  m.customProgramCacheKey = () => `${chave}-copa`;
  sombra.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${FRONDE}`).replace('#include <begin_vertex>', `#include <begin_vertex>${MOVE}${POE}`); };
  sombra.customProgramCacheKey = () => 'hd-sombra-de-copa';
  m.userData.sombra = sombra; m.addEventListener('dispose', () => sombra.dispose()); return m;
}

/* O giro da fronde é em metros a partir da coroa, então a malha sai da caixa compacta do arquivo. */
export function numeraFrondes(o) {
  const g = o.geometry, { position: p, normal: n, uv1 } = g.attributes; if (!uv1) return;
  const P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3), v = new THREE.Vector3(), gira = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
  for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).toArray(P, k * 3); v.fromBufferAttribute(n, k).applyMatrix3(gira).normalize().toArray(N, k * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.deleteAttribute('uv1');
  /* O glTF guarda o V de cabeça para baixo: zero é o palmito, que não se mexe. */
  const F = new Float32Array(p.count * 2); for (let k = 0; k < p.count; k++) { F[k * 2] = uv1.getX(k); F[k * 2 + 1] = 1 - uv1.getY(k); } g.setAttribute('fronde', new THREE.BufferAttribute(F, 2));
  o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); o.updateMatrixWorld(true); g.computeBoundingSphere(); g.computeBoundingBox();
}
