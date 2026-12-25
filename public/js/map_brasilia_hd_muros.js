/* Muros de granito preto polido da Praça HD: placas em pé, juntas finas e capa de mármore, como na folha de materiais do conceito. */
import * as THREE from 'three';

const PLACA = 1, CAPA = { peca: 2, desce: 0.03, sobra: 0.03, alto: 1.96, metros: 7 }, GRAO = 0.24, POLIDO = 0.42;
const sorte = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

const JUNTA = `#include <map_fragment>
{ float px = max(fwidth(vPlaca.x), 1e-4), beira = min(vPlaca.x, vPlaca.y - vPlaca.x), junta = vPlaca.y > 0.0 ? clamp((0.004 + 0.5 * px - beira) / px, 0.0, 1.0) * min(0.012 / px, 1.0) : 0.0;
  float claro = dot(diffuseColor.rgb, vec3(0.3333)) / 0.0265;
  diffuseColor.rgb *= vec3(0.86, 0.84, 0.78) * max(0.25, 1.0 + 0.9 * (claro - 1.0)) * (1.0 - 0.75 * junta);
  float po = exp(-vPlaca.z / 0.13) * (0.55 + 0.45 * sin(vPlaca.x * 9.0 + vPlaca.y * 40.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.235, 0.165), 0.42 * clamp(po, 0.0, 1.0)); }`;

/* `placa`: metros até a junta da esquerda, largura da placa e altura do chão. */
function acumula() {
  const pos = [], nor = [], uv = [], cor = [], placa = [], ind = [], v = new THREE.Vector3();
  return {
    face(cantos, normal, uvs, tom, placas, matriz) {
      const b = pos.length / 3, n = v.set(...normal).transformDirection(matriz).toArray();
      cantos.forEach((c, k) => { pos.push(...v.set(...c).applyMatrix4(matriz).toArray()); nor.push(...n); uv.push(...uvs[k]); cor.push(tom, tom, tom); placa.push(...placas[k]); });
      ind.push(b, b + 1, b + 2, b, b + 2, b + 3);
    },
    geo() {
      const g = new THREE.BufferGeometry(); g.setIndex(ind);
      for (const [nome, dados, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', cor, 3], ['placa', placa, 3]]) g.setAttribute(nome, new THREE.Float32BufferAttribute(dados, n));
      return g;
    },
  };
}

/* Um painel em pé de `a` até `b` ao longo do rumo `d`, com a normal `n`. */
function painel(malha, [ax, az], [dx, dz], larg, y0, y1, normal, tom, uvDe, matriz) {
  const c = (s, y) => [ax + dx * s, y, az + dz * s], q = [[0, y0], [larg, y0], [larg, y1], [0, y1]];
  malha.face(q.map(([s, y]) => c(s, y)), normal, q.map(([s, y]) => uvDe(s, y)), tom, q.map(([s, y]) => [s, larg, y - y0]), matriz);
}

export function murosPolidos(colisores, kit) {
  const pedra = acumula(), capa = acumula(), matriz = new THREE.Matrix4(), giro = new THREE.Object3D();
  colisores.forEach((c, m) => {
    const emX = c.x1 - c.x0 >= c.z1 - c.z0, L = emX ? c.x1 - c.x0 : c.z1 - c.z0, f = (emX ? c.z1 - c.z0 : c.x1 - c.x0) / 2, h = c.y1 - c.y0;
    giro.position.set((c.x0 + c.x1) / 2, c.y0, (c.z0 + c.z1) / 2); giro.rotation.y = (c.giro?.ang || 0) + (emX ? 0 : Math.PI / 2); giro.updateMatrix(); matriz.copy(giro.matrix);
    /* O ladrilho do kit tem quatro quadros com junta própria: cada placa sai de dentro de um deles. */
    const grao = (k, larg) => { const u = 0.02 + sorte(m, k) * Math.max(0, 0.46 - larg * GRAO) + (sorte(k, m) > 0.5 ? 0.5 : 0), v = 0.022 + (sorte(m + k, 3) > 0.5 ? 0.5 : 0); return (s, y) => [u + s * GRAO, v + y * GRAO]; };
    const n = Math.max(1, Math.round(L / PLACA)), w = L / n;
    for (let k = 0; k < n; k++) for (const lado of [1, -1]) painel(pedra, [lado * (-L / 2 + k * w), lado * f], [lado, 0], w, 0, h, [0, 0, lado], 0.9 + 0.2 * sorte(k + 7, m * lado), grao(k * lado, w), matriz);
    for (const lado of [1, -1]) painel(pedra, [lado * L / 2, lado * f], [0, -lado], 2 * f, 0, h, [lado, 0, 0], 1, grao(90 + lado, 2 * f), matriz);
    const e = CAPA.sobra, y0 = h - CAPA.desce, y1 = CAPA.alto - c.y0, N = Math.max(1, Math.round(L / CAPA.peca)), W = (L + 2 * e) / N, F = f + e;
    for (let k = 0; k < N; k++) {
      const x = -L / 2 - e + k * W, tom = 0.94 + 0.1 * sorte(m, k + 40), du = sorte(k, m + 9), uvDe = (s, y) => [du + s / CAPA.metros, y / CAPA.metros];
      for (const lado of [1, -1]) painel(capa, [lado > 0 ? x : x + W, lado * F], [lado, 0], W, y0, y1, [0, 0, lado], tom, uvDe, matriz);
      for (const [cima, y] of [[1, y1], [-1, y0]]) { const q = [[x, cima * F], [x + W, cima * F], [x + W, -cima * F], [x, -cima * F]]; capa.face(q.map(([a, b]) => [a, y, b]), [0, cima, 0], q.map(([a, b]) => [du + a / CAPA.metros, b / CAPA.metros]), tom, q.map(([a]) => [a - x, W, 1]), matriz); }
    }
    for (const lado of [1, -1]) painel(capa, [lado * (L / 2 + e), lado * F], [0, -lado], 2 * F, y0, y1, [lado, 0, 0], 1, (s, y) => [s / CAPA.metros, y / CAPA.metros], matriz);
  });
  const polido = kit.material('granito', true).clone(); Object.assign(polido, { name: 'hd-granito-polido', roughness: POLIDO });
  polido.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 placa; varying vec3 vPlaca;').replace('#include <project_vertex>', '#include <project_vertex>\nvPlaca = placa;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlaca;').replace('#include <map_fragment>', JUNTA);
  };
  polido.customProgramCacheKey = () => 'hd-granito-polido';
  const grupo = new THREE.Group(); grupo.name = 'hd-peca-muro-granito';
  for (const [nome, geo, mat] of [['pedra', pedra.geo(), polido], ['capa', capa.geo(), kit.material('marmore', true)]]) { const o = new THREE.Mesh(geo, mat); o.name = `hd-muro-granito-${nome}`; o.castShadow = o.receiveShadow = true; grupo.add(o); }
  return { grupo, seguraTiro: [...grupo.children], desfaz() { grupo.removeFromParent(); for (const o of grupo.children) o.geometry.dispose(); polido.dispose(); } };
}
