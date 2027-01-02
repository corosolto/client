/* Idade da pedra: a chuva escorre do alto de cada parede, e a mancha larga tira o tom único das placas. */
import * as THREE from 'three';

export const PEDRA_VELHA = new Set(['marmore', 'concreto', 'concreto-forma', 'granito-claro']);

/* Por vértice: metros até o alto da parede, altura dela e se ela pisa no chão, juntando o que está no mesmo prumo. */
const NO_CHAO = 1.4;
export function medeParede(geo, matriz) {
  const p = geo.attributes.position, v = new THREE.Vector3(), prumos = new Map(), dono = new Array(p.count), alt = new Float32Array(p.count), idade = new Float32Array(p.count * 3);
  for (let k = 0; k < p.count; k++) {
    v.fromBufferAttribute(p, k).applyMatrix4(matriz);
    const chave = `${Math.round(v.x * 10)},${Math.round(v.z * 10)}`, q = prumos.get(chave) || { alto: -Infinity, baixo: Infinity };
    q.alto = Math.max(q.alto, v.y); q.baixo = Math.min(q.baixo, v.y); prumos.set(chave, q); dono[k] = q; alt[k] = v.y;
  }
  for (let k = 0; k < p.count; k++) idade.set([dono[k].alto - alt[k], dono[k].alto - dono[k].baixo, dono[k].baixo < NO_CHAO ? 1 : 0], 3 * k);
  geo.setAttribute('idade', new THREE.BufferAttribute(idade, 3));
}

/* Barreira de concreto: o pé inclinado olhava mais para o céu, e a dobra riscava uma linha azul nela. A luz passa macia pela dobra, e o bloco inteiro vira uma parede só, com barro no pé. */
const PE = 0.4, NO_PE = 0.24;
export function medeBarreira(geo, matriz) {
  const { position: p, normal: n } = geo.attributes, v = new THREE.Vector3(), d = new THREE.Vector3(), alturas = []; let alto = -Infinity;
  for (let k = 0; k < p.count; k++) { alturas.push(v.fromBufferAttribute(p, k).applyMatrix4(matriz).y); alto = Math.max(alto, v.y); }
  const idade = new Float32Array(p.count * 3), suave = new Float32Array(p.count * 3);
  for (let k = 0; k < p.count; k++) {
    idade.set([alto - alturas[k], alto, 1], 3 * k); d.fromBufferAttribute(n, k); const plano = Math.hypot(d.x, d.z);
    if (alturas[k] < PE && d.y > 0.05 && d.y < 0.5) { const e = Math.sqrt(1 - NO_PE * NO_PE) / plano; d.set(d.x * e, NO_PE, d.z * e); }
    suave.set([d.x, d.y, d.z], 3 * k);
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(suave, 3)); geo.setAttribute('idade', new THREE.BufferAttribute(idade, 3));
}

/* Placas por ladrilho da textura de cada pedra. De longe o mipmap apaga a junta; aqui ela mantém a largura de 4 cm coberta por pixel. */
const PLACAS = { marmore: [7, 8] }, MEDIA = { marmore: 0.644 };
const GASTA = `#include <map_fragment>
{ vec3 nP = normalize(cross(dFdx(vPedra), dFdy(vPedra))); float parede = 1.0 - smoothstep(0.3, 0.7, abs(nP.y)), ao = abs(nP.x) > abs(nP.z) ? vPedra.z : vPedra.x;
  float larga = texture2D(tMancha, vec2(ao + vPedra.y * 0.31, vPedra.y) / 31.0).r, fio = texture2D(tMancha, vec2(ao / 6.1, vPedra.y / 97.0)).r, fino = texture2D(tMancha, vec2(ao / 1.9 + 0.4, vPedra.y / 41.0)).r;
  float desce = exp(-vIdade.x / (0.35 + 0.045 * vIdade.y)) * smoothstep(0.8, 2.5, vIdade.y), risco = smoothstep(0.75, 0.45, 0.6 * fio + 0.4 * fino), sujo = desce * (0.4 + 0.6 * risco) + 0.22 * risco * smoothstep(0.8, 0.55, larga);
  #ifdef USE_MAP
  if (uPlacas.x > 0.0) {
    vec2 g = vMapUv * uPlacas.xy, passo = max(fwidth(g), 1e-4), d = abs(fract(g - 0.5) - 0.5), c = clamp((vec2(0.01) + 0.5 * passo - d) / passo, 0.0, 1.0) * min(vec2(0.02) / passo, 1.0);
    float pinta = smoothstep(0.58, 0.38, texture2D(tMancha, vec2(ao / 5.3 + 0.2, vPedra.y / 17.0)).r) * (0.35 + exp(-2.5 * (1.0 - fract(g.y))));
    float cuia = smoothstep(0.03, 0.15, abs(nP.y)) * (1.0 - smoothstep(0.9, 0.97, abs(nP.y)));
    sujo += 0.55 * pinta * (1.0 - 0.7 * cuia); diffuseColor.rgb *= 1.0 + mix(0.4, -0.55, cuia) * (dot(diffuseColor.rgb, vec3(0.3333)) / uPlacas.z - 1.0);
    diffuseColor.rgb *= 1.0 - 0.6 * max(c.x * 0.6, c.y) * smoothstep(0.008, 0.03, max(passo.x, passo.y));
  }
  #endif
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.45, 0.46, 0.46), clamp(parede * sujo, 0.0, 0.85)) * (1.0 + 0.2 * (larga - 0.69));
  float pe = vIdade.y - vIdade.x, barro = exp(-pe / (0.1 + 0.7 * (1.0 - fino))) * smoothstep(0.25, 0.5, vIdade.y) * vIdade.z * (0.7 + 0.3 * risco);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.38, 0.26), clamp(parede * barro, 0.0, 0.85)); }`;

export function comIdade(m, mancha, pedra) {
  const [u, v] = PLACAS[pedra] || [0, 0];
  m.onBeforeCompile = (s) => {
    s.uniforms.tMancha = { value: mancha }; s.uniforms.uPlacas = { value: new THREE.Vector3(u, v, MEDIA[pedra] || 1) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 idade; varying vec3 vIdade; varying vec3 vPedra;').replace('#include <project_vertex>', `#include <project_vertex>
vec4 naPedra = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
naPedra = instanceMatrix * naPedra;
#endif
vPedra = (modelMatrix * naPedra).xyz; vIdade = idade;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vIdade; varying vec3 vPedra; uniform sampler2D tMancha; uniform vec3 uPlacas;').replace('#include <map_fragment>', GASTA);
  };
  m.customProgramCacheKey = () => 'hd-pedra-velha'; return m;
}
