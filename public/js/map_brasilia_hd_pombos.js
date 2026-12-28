/* Pombos da Praça HD: bandos que ciscam no calçamento e sobem para o Pombal quando alguém chega perto. Só enfeite: não têm corpo. */
import * as THREE from 'three';
import { LOOK } from './look.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SUSTO = 3.4, VOLTA = 16, SUBIDA = 3.2, POLEIRO = [[10, 6.53, 7], [10, 11.57, 7], [10, 15.35, 7], [10, 1.49, 7]];
/* Bandos: [x, z, quantos, raio]. Fora do anel das bandeiras e da linha de quem nasce. */
export const BANDOS = [[1.6, -58.4, 8, 1.5], [-9.5, 47, 8, 1.7], [9.2, 12.4, 9, 1.6], [6, 50.5, 7, 1.5], [-16, -30.4, 6, 1.3], [24, -16, 6, 1.3], [13.5, 2.2, 6, 1.1]];
const sorte = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

const pinta = (geo, cor) => { const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, c = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) c.set(cor(p.getX(k), p.getY(k), p.getZ(k)), 3 * k); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; };
/* Corpo torneado ao longo de z, com o perfil passado por curva: bico para +z, cauda para -z. */
const fuso = (perfil, lados, aneis) => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(perfil.map(([r, z]) => new THREE.Vector3(r, z, 0))).getPoints(aneis).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y)), lados).rotateX(Math.PI / 2);
const CINZA = [0.17, 0.195, 0.235], CLARO = [0.33, 0.36, 0.4], ESCURO = [0.04, 0.045, 0.055], CORAL = [0.36, 0.085, 0.06];
const mistura = (a, b, t) => { const u = Math.max(0, Math.min(1, t)); return a.map((v, e) => v + (b[e] - v) * u); };
function corpo() {
  const tronco = fuso([[0.004, -0.165], [0.02, -0.135], [0.036, -0.09], [0.05, -0.035], [0.056, 0.015], [0.051, 0.06], [0.036, 0.092], [0.004, 0.108]], 12, 9).scale(0.94, 1, 1).rotateX(-0.2).translate(0, 0.1, 0);
  const pescoco = fuso([[0.046, -0.02], [0.037, 0.02], [0.026, 0.055], [0.0205, 0.08], [0.0235, 0.103], [0.0205, 0.122], [0.002, 0.134]], 10, 9).rotateX(-1.12).translate(0, 0.112, 0.062);
  const bico = fuso([[0.008, 0], [0.0062, 0.01], [0.004, 0.02], [0.0005, 0.027]], 6, 3).rotateX(0.25).translate(0, 0.219, 0.132), cauda = new THREE.BoxGeometry(0.06, 0.008, 0.13, 6, 1, 4).rotateX(0.08).translate(0, 0.073, -0.168);
  for (let k = 0, p = cauda.attributes.position; k < p.count; k++) { const u = Math.min(1, Math.max(0, (-0.1 - p.getZ(k)) / 0.13)); p.setX(k, p.getX(k) * (0.7 + 0.5 * u)); p.setY(k, p.getY(k) - 0.12 * p.getX(k) ** 2 / 0.03); }
  const olhos = [-1, 1].map((l) => new THREE.SphereGeometry(0.0042, 6, 4).translate(0.0185 * l, 0.219, 0.1));
  return mergeGeometries([
    pinta(tronco, (x, y, z) => mistura(CLARO, CINZA, (y - 0.06) / 0.07 + (z + 0.05) * 3)),
    pinta(pescoco, (x, y) => (y > 0.19 ? mistura([0.045, 0.14, 0.115], [0.12, 0.14, 0.175], (y - 0.19) / 0.015) : mistura([0.13, 0.085, 0.16], [0.045, 0.14, 0.115], (y - 0.14) / 0.045))),
    pinta(bico, (x, y, z) => (z < 0.139 ? [0.42, 0.4, 0.38] : [0.08, 0.07, 0.065])), pinta(cauda, (x, y, z) => mistura(CINZA, ESCURO, (-0.195 - z) / 0.012)),
    ...olhos.map((g) => pinta(g, () => [0.5, 0.13, 0.02])),
  ]);
}
const pernas = () => mergeGeometries([-0.02, 0.02].flatMap((x) => [new THREE.CylinderGeometry(0.0034, 0.003, 0.05, 6).translate(x, 0.027, 0.008), ...[-0.45, 0, 0.45].map((g) => new THREE.BoxGeometry(0.004, 0.0035, 0.026).translate(0, 0, 0.012).rotateY(g).translate(x, 0.0025, 0.008))]).map((g) => pinta(g, () => CORAL)));
/* Asa fechada: concha encostada no flanco, com as duas barras escuras, e a ponta cruzando sobre a cauda. */
const barras = (z) => (z < -0.105 || Math.abs(z + 0.042) < 0.009 || Math.abs(z + 0.074) < 0.008 ? ESCURO : CLARO);
const asasFechadas = () => mergeGeometries([-1, 1].map((l) => pinta(fuso([[0.002, -0.19], [0.011, -0.15], [0.025, -0.095], [0.036, -0.035], [0.037, 0.015], [0.026, 0.055], [0.003, 0.078]], 8, 22).scale(0.36, 1.06, 1).rotateX(-0.13).rotateY(0.13 * l).translate(0.046 * l, 0.112, -0.004), (x, y, z) => barras(z))));
/* Asa aberta: remo de penas que bate em volta do ombro. */
function asaAberta(l) {
  const g = new THREE.PlaneGeometry(0.27, 0.12, 12, 5).rotateX(-Math.PI / 2).translate(0.135, 0, 0), p = g.attributes.position;
  for (let k = 0; k < p.count; k++) { const u = p.getX(k) / 0.27, z = p.getZ(k); p.setXYZ(k, u * 0.27 * l, 0.018 * Math.sin(u * 2.6), z * (1 - 0.72 * u * u) - 0.055 * u * u + 0.02 * u); }
  const c = pinta(g, (x, y, z) => (Math.abs(x) > 0.2 || z < -0.05 ? ESCURO : CLARO)); if (l < 0) for (let t = 0, q = c.attributes; t < q.position.count; t += 3) for (const a of [q.position, q.color]) { const b = [a.getX(t + 1), a.getY(t + 1), a.getZ(t + 1)]; a.setXYZ(t + 1, a.getX(t + 2), a.getY(t + 2), a.getZ(t + 2)); a.setXYZ(t + 2, ...b); }
  c.computeVertexNormals(); return c;
}

/* Sombra própria: o mapa de sombra tem folga maior do que o pombo e o deixava solto no chão. */
function sombraDaAve() {
  const { pos: [x, y, z] } = LOOK.praca_poderes_hd.sol, longe = 0.1 * Math.hypot(x, z) / y, geo = new THREE.RingGeometry(0.0001, 0.5, 20, 4), p = geo.attributes.position, c = new Float32Array(4 * p.count);
  for (let k = 0; k < p.count; k++) c[4 * k + 3] = 0.86 * (1 - THREE.MathUtils.smoothstep(Math.hypot(p.getX(k), p.getY(k)), 0.26, 0.5));
  geo.setAttribute('color', new THREE.BufferAttribute(c, 4)); geo.scale(0.24 + longe, 0.23, 1).rotateX(-Math.PI / 2).translate(0.5 * longe + 0.02, 0.012, 0).rotateY(Math.atan2(z, -x));
  return { geo, mat: new THREE.MeshBasicMaterial({ name: 'hd-pombo-sombra', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
}

export function pombos(alturaEm, livre, material) {
  const aves = [], corpos = new THREE.Object3D(), ombro = new THREE.Object3D(), asa = new THREE.Object3D(), cor = new THREE.Color(), grupo = new THREE.Group(), olho = new THREE.Vector3(0, 1e3, 0); grupo.name = 'hd-pombos';
  BANDOS.forEach(([cx, cz, n, raio], b) => { for (let k = 0; k < n; k++) {
    const a = k * 2.4 + sorte(b, 1), r = raio * Math.sqrt((k + 0.6) / n), x = cx + r * Math.cos(a), z = cz + r * Math.sin(a); if (!livre(x, z, 0.2)) continue;
    aves.push({ b, x, z, y: alturaEm(x, z), ang: sorte(k, b) * 6.28, fase: sorte(k + 7, b) * 9, ritmo: 0.8 + 0.5 * sorte(k, b + 3), casa: [x, z], poleiro: POLEIRO[(k + b) % 4].map((v, e) => v + (e === 1 ? 0 : 0.36 * (sorte(k + e, b + 9) - 0.5))), voo: 0, espera: 0, tom: sorte(k + 3, b + 5) });
  } });
  const mat = material || new THREE.MeshStandardMaterial({ name: 'hd-pombo', vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }), geos = [corpo(), asasFechadas(), asaAberta(1), asaAberta(-1), pernas()], malhas = geos.map((g, i) => { const m = new THREE.InstancedMesh(g, mat, aves.length); m.name = `hd-pombo-${i}`; m.receiveShadow = true; m.frustumCulled = false; m.userData.nonSolidSurface = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grupo.add(m); return m; });
  aves.forEach((p, k) => { const l = p.tom < 0.12 ? 2.1 : p.tom > 0.72 ? 0.5 : 0.8 + 0.5 * p.tom; malhas.forEach((m) => m.setColorAt(k, cor.setRGB(l, l * 0.98, l * 0.95))); });
  const chapa = sombraDaAve(), sombras = new THREE.InstancedMesh(chapa.geo, chapa.mat, aves.length); sombras.name = 'hd-pombo-sombra'; sombras.frustumCulled = false; sombras.userData.nonSolidSurface = true; grupo.add(sombras);
  let hora = 0; const some = new THREE.Matrix4().makeScale(0, 0, 0), dobra = new THREE.Matrix4(), deitada = new THREE.Matrix4(), QUADRIL = 0.055, suave = (t) => t * t * (3 - 2 * t);
  function pousa() {
    aves.forEach((p, k) => {
      const t = hora * p.ritmo + p.fase, ciclo = t % 4.5, cisca = p.voo === 0 && ciclo < 1.6 ? Math.max(0, Math.sin(ciclo * 7.85)) : 0, anda = p.voo === 0 && ciclo > 3 ? suave(Math.min(1, (ciclo - 3) / 1.3)) : 0, passo = Math.floor(t / 4.5);
      const u = suave(p.voo), rumo = p.ang + 1.3 * (sorte(passo, k) - 0.5), dx = 0.16 * (sorte(passo, k + 1) - 0.5 + anda * (sorte(passo + 1, k + 1) - sorte(passo, k + 1))), dz = 0.16 * (sorte(passo, k + 2) - 0.5 + anda * (sorte(passo + 1, k + 2) - sorte(passo, k + 2)));
      const [px, py, pz] = p.poleiro, x = p.casa[0] + dx + (px - p.casa[0]) * u, z = p.casa[1] + dz + (pz - p.casa[1]) * u, alto = p.y + (py - p.y) * u + 2.4 * Math.sin(Math.PI * u), voa = p.voo > 0.004 && p.voo < 0.996;
      corpos.position.set(x, alto + (anda > 0 && anda < 1 ? 0.004 * Math.abs(Math.sin(t * 16)) : 0), z);
      corpos.rotation.set(0, voa ? Math.atan2((px - p.casa[0]) * (p.sobe ? 1 : -1), (pz - p.casa[1]) * (p.sobe ? 1 : -1)) : rumo, 0); corpos.updateMatrix(); malhas[4].setMatrixAt(k, voa ? some : corpos.matrix);
      deitada.makeTranslation(x, p.y, z); sombras.setMatrixAt(k, p.voo > 0 ? some : deitada);
      const g = voa ? (p.sobe ? -0.35 : 0.15) : 1.05 * cisca, c = Math.cos(g), s = Math.sin(g); corpos.matrix.multiply(dobra.set(1, 0, 0, 0, 0, c, -s, QUADRIL * (1 - c), 0, s, c, -QUADRIL * s, 0, 0, 0, 1));
      malhas[0].setMatrixAt(k, corpos.matrix); malhas[1].setMatrixAt(k, voa ? some : corpos.matrix);
      for (const l of [1, -1]) { if (voa) { ombro.position.set(0.035 * l, 0.14, 0.02); ombro.rotation.set(0, 0, l * (0.25 + 0.95 * Math.sin(hora * 34 + p.fase))); ombro.updateMatrix(); asa.matrix.multiplyMatrices(corpos.matrix, ombro.matrix); } malhas[l > 0 ? 2 : 3].setMatrixAt(k, voa ? asa.matrix : some); }
    });
    for (const m of [...malhas, sombras]) m.instanceMatrix.needsUpdate = true;
  }
  pousa();
  return {
    grupo, aves,
    /* Uma ave assustada leva o bando. */
    segue(p) { olho.copy(p); },
    update(dt) {
      hora += dt; const assustados = new Set();
      for (const p of aves) if ((olho.x - p.casa[0]) ** 2 + (olho.z - p.casa[1]) ** 2 < SUSTO * SUSTO && Math.abs(olho.y - p.y) < 4) assustados.add(p.b);
      for (const p of aves) {
        if (assustados.has(p.b)) { p.espera = VOLTA * (0.8 + 0.5 * p.tom); p.sobe = true; } else p.espera = Math.max(0, p.espera - dt);
        if (p.espera > 0) p.voo = Math.min(1, p.voo + dt / (SUBIDA * (0.85 + 0.4 * p.tom))); else if (p.voo > 0) { p.sobe = false; p.voo = Math.max(0, p.voo - dt / (SUBIDA * 1.4)); }
      }
      pousa();
    },
    desfaz() { grupo.removeFromParent(); for (const m of malhas) m.dispose(); for (const g of geos) g.dispose(); sombras.dispose(); for (const x of Object.values(chapa)) x.dispose(); if (!material) mat.dispose(); },
  };
}
