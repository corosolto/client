/* Encontros de material da Praça HD: meio-fio, terra e capim na beira da grama, e o gradil que marca o limite do mapa. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uvEmMetros } from './map_brasilia_hd_chao.js';

const GUIA = 0.14, ALTO = 0.07, TERRA = 0.7, METADE = Math.PI / 2;
const sorte = (x, z, k = 0) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
const caixa = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/* Tufo seco e mato de folha larga no atlas `copa-cerrado`: u0, v0, u1, v1 e o lado em metros. */
const CAPIM = [[0.5, 0.875, 0.625, 1, 0.34], [0.625, 0.875, 0.75, 1, 0.25]];

const guiasDaRua = (lugares) => lugares.find((l) => l.id === 'vias').volumes.filter((v) => v.mat === 'baixo');
export const canteirosDeGrama = (lugares) => lugares.find((l) => l.id === 'jardins').volumes.filter((v) => v.y1 > 0.04);

/* A rua desenhada vai até a guia: a tabela para antes, e sobrava uma tira de calçada do lado de fora. */
export const ruasAteAGuia = (lugares) => lugares.find((l) => l.id === 'vias').volumes.filter((v) => v.mat === 'asfalto').map((v) => {
  if (v.x1 - v.x0 < v.z1 - v.z0) return v; const guias = guiasDaRua(lugares);
  return { ...v, z0: Math.max(...guias.filter((g) => g.z1 <= v.z0).map((g) => g.z1)), z1: Math.min(...guias.filter((g) => g.z0 >= v.z1).map((g) => g.z0)) };
});

/* Escada que desce da praça ganha soleira de quatro lajes no alto: a calçada acabava em corte reto sobre o vazio. */
export const soleirasDeEscada = (lugares) => lugares.flatMap((l) => l.pisos).filter((p) => p.eixo === 'z' && p.ate[1] === 0 && (p.ate[0] === p.z0 || p.ate[0] === p.z1)).map((p) => {
  const fora = Math.sign(p.ate[0] - p.de[0]), a = p.ate[0] - 0.04 * fora, b = p.ate[0] + 0.35 * fora;
  return { x0: p.x0, x1: p.x1, z0: Math.min(a, b), z1: Math.max(a, b), y0: -0.2, y1: 0.012 };
});
const lajesDaSoleira = ({ x0, x1, y0, y1, z0, z1 }) => [caixa(x0, x1, y0, y1 / 2, z0, z1)].concat(Array.from({ length: 4 }, (_, k) => { const l = (x1 - x0) / 4; return caixa(x0 + l * k + (k ? 0.004 : 0), x0 + l * (k + 1) - (k < 3 ? 0.004 : 0), y0, y1, z0, z1); }));

export function meioFio(canteiros, metros, soleiras = []) {
  const partes = canteiros.flatMap(({ x0, x1, z0, z1, y1 }) => [
    caixa(x0, x1, 0, y1 + ALTO, z0, z0 + GUIA), caixa(x0, x1, 0, y1 + ALTO, z1 - GUIA, z1),
    caixa(x0, x0 + GUIA, 0, y1 + ALTO, z0 + GUIA, z1 - GUIA), caixa(x1 - GUIA, x1, 0, y1 + ALTO, z0 + GUIA, z1 - GUIA),
  ]).concat(soleiras.flatMap(lajesDaSoleira));
  const geo = mergeGeometries(partes); for (const p of partes) p.dispose();
  uvEmMetros(geo, metros); return geo;
}

/* Terra que some para dentro da grama: a transparência mora na cor do vértice. `troncos`: [{ x, z }]. */
export function terraNaBeira(canteiros, troncos, metros) {
  const pos = [], cor = [], ind = [], poe = (x, y, z, a) => { pos.push(x, y, z); cor.push(1, 1, 1, a); return pos.length / 3 - 1; };
  const tira = (ax, az, bx, bz, nx, nz, y) => {
    const comp = Math.hypot(bx - ax, bz - az), n = Math.ceil(comp / 0.8); let antes = null;
    for (let k = 0; k <= n; k++) {
      const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, f = TERRA * (0.45 + 0.9 * sorte(x, z, 1)), agora = [poe(x, y, z, 0.95), poe(x + nx * f * 0.35, y, z + nz * f * 0.35, 0.6), poe(x + nx * f, y, z + nz * f, 0)];
      if (antes) for (const j of [0, 1]) ind.push(antes[j], antes[j + 1], agora[j], agora[j], antes[j + 1], agora[j + 1]);
      antes = agora;
    }
  };
  for (const { x0, x1, z0, z1, y1 } of canteiros) {
    const y = y1 + 0.008, a = x0 + GUIA, b = x1 - GUIA, c = z0 + GUIA, d = z1 - GUIA;
    tira(a, c, b, c, 0, 1, y); tira(b, d, a, d, 0, -1, y); tira(a, d, a, c, 1, 0, y); tira(b, c, b, d, -1, 0, y);
  }
  for (const t of troncos) {
    const y = t.y + 0.01, meio = poe(t.x, y, t.z, 1), GOMOS = 14, aro = [];
    for (let k = 0; k < GOMOS; k++) { const g = k / GOMOS * Math.PI * 2, f = 0.95 + 0.7 * sorte(t.x + k, t.z, 3); aro.push([poe(t.x + Math.cos(g) * 0.6, y, t.z + Math.sin(g) * 0.6, 0.85), poe(t.x + Math.cos(g) * f, y, t.z + Math.sin(g) * f, 0)]); }
    aro.forEach(([p, q], k) => { const [r, s] = aro[(k + 1) % GOMOS]; ind.push(meio, r, p, p, r, s, p, s, q); });
  }
  const geo = new THREE.BufferGeometry(), n = new Float32Array(pos.length); for (let k = 1; k < n.length; k += 3) n[k] = 1;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(n, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 4)); geo.setIndex(ind);
  uvEmMetros(geo, metros); return geo;
}

/* Touceira: três cartas cruzadas com a normal para cima, para o sol não riscar o encontro delas. */
function touceira([u0, v0, u1, v1, lado]) {
  const cartas = [0, 1, 2].map((k) => {
    const g = new THREE.PlaneGeometry(lado, lado).translate(0, lado / 2, 0).rotateY(k * Math.PI / 3), uv = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < 4; i++) { uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v0 : v1); n.setXYZ(i, 0, 1, 0); }
    return g;
  });
  const geo = mergeGeometries(cartas); for (const c of cartas) c.dispose();
  return geo;
}

export function capim(canteiros, troncos, mat) {
  const grupo = new THREE.Group(), postos = [[], []], obj = new THREE.Object3D();
  const poe = (x, y, z, e) => postos[sorte(x, z, 5) < 0.6 ? 0 : 1].push([x, y, z, sorte(x, z, 6) * 6.28, e]);
  for (const { x0, x1, z0, z1, y1 } of canteiros) {
    const beira = (ax, az, bx, bz, nx, nz) => { const comp = Math.hypot(bx - ax, bz - az); for (let d = 0.3; d < comp; d += 0.42) { const x = ax + (bx - ax) * d / comp, z = az + (bz - az) * d / comp, s = sorte(x, z, 2); if (s < 0.42) continue; const f = 0.2 + 0.5 * sorte(x, z, 3) ** 2; poe(x + nx * f, y1 - 0.02, z + nz * f, 0.4 + 0.55 * sorte(x, z, 4)); } };
    beira(x0, z0, x1, z0, 0, 1); beira(x0, z1, x1, z1, 0, -1); beira(x0, z0, x0, z1, 1, 0); beira(x1, z0, x1, z1, -1, 0);
    for (let k = 0; k < (x1 - x0) * (z1 - z0) / 14; k++) poe(x0 + 0.5 + sorte(k, x0 + z0, 7) * (x1 - x0 - 1), y1 - 0.02, z0 + 0.5 + sorte(k, x1 + z1, 8) * (z1 - z0 - 1), 0.17 + 0.1 * sorte(k, z0, 9));
  }
  for (const t of troncos) for (let k = 0; k < 9; k++) { const g = sorte(t.x + k, t.z, 1) * 6.28, f = 0.42 + 0.35 * sorte(t.x, t.z + k, 2); poe(t.x + Math.cos(g) * f, t.y - 0.02, t.z + Math.sin(g) * f, 0.4 + 0.5 * sorte(t.x - k, t.z, 4)); }
  const malhas = CAPIM.map((recorte, i) => {
    const m = new THREE.InstancedMesh(touceira(recorte), mat, postos[i].length);
    postos[i].forEach(([x, y, z, ang, e], k) => { obj.position.set(x, y, z); obj.rotation.y = ang; obj.scale.set(e, e * (0.8 + 0.5 * sorte(x, z, 10)), e); obj.updateMatrix(); m.setMatrixAt(k, obj.matrix); });
    m.name = `hd-capim-${i}`; m.receiveShadow = true; m.computeBoundingSphere(); grupo.add(m); return m;
  });
  grupo.traverse((o) => { o.userData.nonSolidSurface = true; });
  return { grupo, desfaz() { grupo.removeFromParent(); for (const m of malhas) { m.geometry.dispose(); m.dispose(); } } };
}

/* Gradil de evento, o mesmo que cerca a praça de verdade: marca o limite e deixa ver o que está atrás. */
const MODULO = 2.1;
function modulo() {
  const vara = (r, h, lados = 3) => new THREE.CylinderGeometry(r, r, h, lados, 1, true), deita = (g) => g.rotateZ(METADE);
  const partes = [deita(vara(0.021, MODULO - 0.04, 5)).translate(0, 1.03, 0), deita(vara(0.021, MODULO - 0.04, 5)).translate(0, 0.2, 0)];
  for (const s of [-1, 1]) { partes.push(vara(0.021, 1.04, 5).translate(s * (MODULO / 2 - 0.04), 0.52, 0)); partes.push(caixa(s * (MODULO / 2 - 0.04) - 0.03, s * (MODULO / 2 - 0.04) + 0.03, 0, 0.02, -0.28, 0.28).toNonIndexed()); }
  for (let k = 1; k < 13; k++) partes.push(vara(0.011, 0.83).translate(-MODULO / 2 + 0.04 + k * (MODULO - 0.08) / 13, 0.615, 0));
  const soltas = partes.map((g) => (g.index ? g.toNonIndexed() : g)), geo = mergeGeometries(soltas); for (const g of [...partes, ...soltas]) g.dispose();
  return geo;
}

export function gradil(colisores, mat) {
  const postos = colisores.flatMap((c) => {
    const deitado = c.x1 - c.x0 > c.z1 - c.z0, comp = deitado ? c.x1 - c.x0 : c.z1 - c.z0, n = Math.max(1, Math.round(comp / MODULO)), x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2;
    return Array.from({ length: n }, (_, k) => { const d = -comp / 2 + comp / n * (k + 0.5), torto = (sorte(x + d, z) - 0.5); return { x: deitado ? x + d : x + torto * 0.1, y: c.y0, z: deitado ? z + torto * 0.1 : z + d, ang: (deitado ? 0 : METADE) + (sorte(x, z + d, 1) - 0.5) * 0.05, ex: comp / n / MODULO }; });
  });
  const m = new THREE.InstancedMesh(modulo(), mat, postos.length), obj = new THREE.Object3D();
  postos.forEach((p, k) => { obj.position.set(p.x, p.y, p.z); obj.rotation.y = p.ang; obj.scale.set(p.ex, 1, 1); obj.updateMatrix(); m.setMatrixAt(k, obj.matrix); });
  m.name = 'hd-gradil'; m.castShadow = m.receiveShadow = true; m.userData.nonSolidSurface = true; m.computeBoundingSphere();
  return m;
}
