/* Verde rente da Praça HD: broto de cerca em volta da câmera. Nada aqui tem colisão. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { corteVegetacao } from './mapquality.js';
import { pontoDaSebe } from './map_brasilia_hd_sebe.js';

const CELA = 6, ANDOU = 1.5;
/* Sorteio com semente: o mesmo lugar dá a mesma planta em toda partida e em todo cliente. */
const sorteio = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/* Recortes do atlas `copa-cerrado`, metade de baixo: u0, v0 (alto), u1, v1 (pé). */
export const RECORTES = {
  sebe: [[0, 0.90625, 0.125, 1], [0.125, 0.90625, 0.25, 1], [0, 0.8125, 0.125, 0.90625], [0.125, 0.8125, 0.25, 0.90625]],
};

/* Carta em pé com a base na origem e a normal dada: a luz é a do chão ou da cerca, não a do papel. */
export function carta([u0, v0, u1, v1], larg, alto, normal = [0, 1, 0]) {
  const g = new THREE.PlaneGeometry(larg, alto).translate(0, alto / 2, 0), uv = g.attributes.uv, n = g.attributes.normal, f = 0.0006;
  for (let i = 0; i < 4; i++) { uv.setXY(i, uv.getX(i) ? u1 - f : u0 + f, uv.getY(i) ? v0 + f : v1 - f); n.setXYZ(i, ...normal); }
  return g;
}
const soma = (partes) => { const g = mergeGeometries(partes); for (const p of partes) p.dispose(); return g; };

/* A planta encolhe até zero no fim do alcance dela, antes de sair da lista da CPU. */
export function encolheLonge(base, chave) {
  const m = base.clone(), antes = base.onBeforeCompile, uAlcance = { value: 1 }; m.onBeforeRender = base.onBeforeRender;
  m.onBeforeCompile = (s, r) => {
    antes(s, r); s.uniforms.uAlcance = uAlcance;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float alcance; uniform float uAlcance;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 pe = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float ate = alcance * uAlcance; transformed *= 1.0 - smoothstep(0.7 * ate, ate, distance(pe.xz, cameraPosition.xz)); }');
  };
  m.customProgramCacheKey = () => `${base.customProgramCacheKey()}-${chave}`;
  return { mat: m, uAlcance };
}

/* `plantas`: [{ x, y, z, matriz, alcance, cor }]. Só as celas perto da câmera sobem para a placa. */
export function tapete(nome, geo, base, plantas, cabem = 32000) {
  const cela = (v) => Math.floor(v / CELA), celas = new Map(), n = plantas.length, longe = plantas.reduce((a, p) => Math.max(a, p.alcance), 0);
  for (const p of plantas) { const a = cela(p.x), b = cela(p.z), k = `${a}|${b}`; if (!celas.has(k)) celas.set(k, { cx: (a + 0.5) * CELA, cz: (b + 0.5) * CELA, lista: [] }); celas.get(k).lista.push(p); }
  const matrizes = new Float32Array(n * 16), cores = new Float32Array(n * 3), limites = new Float32Array(n), faixas = []; let i = 0;
  for (const { cx, cz, lista } of celas.values()) {
    /* De maior para menor alcance: cela distante manda só o começo da faixa dela. */
    lista.sort((a, b) => b.alcance - a.alcance); faixas.push({ cx, cz, inicio: i, limites: lista.map((p) => p.alcance) });
    for (const p of lista) { p.matriz.toArray(matrizes, i * 16); cores.set(p.cor, i * 3); limites[i++] = p.alcance; }
  }
  const teto = Math.min(n, cabem), { mat, uAlcance } = encolheLonge(base, 'rente'), malha = new THREE.InstancedMesh(geo, mat, teto), alcance = new THREE.InstancedBufferAttribute(new Float32Array(teto), 1), onde = new THREE.Vector3(1e9, 0, 0);
  malha.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(teto * 3), 3); geo.setAttribute('alcance', alcance);
  const vivos = [malha.instanceMatrix, malha.instanceColor, alcance], fontes = [matrizes, cores, limites]; for (const a of vivos) a.setUsage(THREE.DynamicDrawUsage);
  malha.name = `hd-rente-${nome}`; malha.receiveShadow = true; malha.castShadow = false; malha.frustumCulled = false; malha.userData.nonSolidSurface = true; malha.count = 0; malha.visible = false;
  function reparte(olho) {
    const corte = corteVegetacao();
    if (corte === uAlcance.value && (olho.x - onde.x) ** 2 + (olho.z - onde.z) ** 2 < ANDOU * ANDOU) return;
    uAlcance.value = corte; onde.set(olho.x, 0, olho.z); let q = 0;
    for (const f of faixas) {
      const d = Math.hypot(Math.max(0, Math.abs(f.cx - olho.x) - CELA / 2), Math.max(0, Math.abs(f.cz - olho.z) - CELA / 2)) - ANDOU; if (d > longe * corte) continue;
      let k = f.limites.length; while (k && f.limites[k - 1] * corte < d) k--;
      k = Math.min(k, teto - q);
      if (!k) continue;
      vivos.forEach((a, j) => { const t = a.itemSize; a.array.set(fontes[j].subarray(f.inicio * t, (f.inicio + k) * t), q * t); }); q += k;
    }
    malha.count = q; malha.visible = q > 0;
    for (const a of vivos) { a.clearUpdateRanges(); a.addUpdateRange(0, q * a.itemSize); a.needsUpdate = true; }
  }
  return { malha, reparte, desfaz() { malha.removeFromParent(); geo.dispose(); mat.dispose(); malha.dispose(); } };
}

/* Broto de cerca viva: nasce dentro da folhagem e passa no máximo SAI da caixa, que é a do colisor. */
export const SAI = 0.12;
const LEQUE = [[-0.145, 0], [0.145, 0], [-0.145, 0.21], [0.145, 0.21]].flatMap(([x, y]) => [[x, y, 0], [x, y, 0.13], [x, y, -0.13]]);
function recolhe(c, P, X, Y, Z, e) {
  let ax = 0, bx = 0, az = 0, bz = 0, by = 0;
  for (const [x, y, z] of LEQUE) { const [dx, dy, dz] = ['x', 'y', 'z'].map((k) => e * (X[k] * x + Y[k] * y + Z[k] * z)); ax = Math.min(ax, dx); bx = Math.max(bx, dx); az = Math.min(az, dz); bz = Math.max(bz, dz); by = Math.max(by, dy); }
  P.x = Math.max(c.x0 - SAI - ax, Math.min(c.x1 + SAI - bx, P.x)); P.z = Math.max(c.z0 - SAI - az, Math.min(c.z1 + SAI - bz, P.z)); P.y = Math.min(c.y1 + SAI - by, P.y);
}
export function brotos(caixas, por = 60) {
  const plantas = [], r = sorteio(1957), P = new THREE.Vector3(), N = new THREE.Vector3(), Y = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), m = new THREE.Matrix4();
  for (const c of caixas) {
    const l = c.x1 - c.x0, f = c.z1 - c.z0, h = c.y1 - c.y0, faces = [[f * h, (a, b) => [c.x0, c.y0 + b * h, c.z0 + a * f]], [f * h, (a, b) => [c.x1, c.y0 + b * h, c.z0 + a * f]], [l * h, (a, b) => [c.x0 + a * l, c.y0 + b * h, c.z0]], [l * h, (a, b) => [c.x0 + a * l, c.y0 + b * h, c.z1]], [l * f * 1.25, (a, b) => [c.x0 + a * l, c.y1, c.z0 + b * f]]];
    for (const [area, onde] of faces) for (let k = 0, q = Math.round(area * por); k < q; k++) {
      pontoDaSebe(c, ...onde(r(), r()), P, N); const alto = (P.y - c.y0) / h, quina = P.y > c.y1 - 0.16, longe = r() < (quina ? 0.5 : 0.16), giro = r() * Math.PI * 2, deita = 0.55 + 0.5 * r();
      /* Cresce para fora e para cima; a carta mostra a cara para quem está na frente da cerca. */
      Y.set(Math.cos(giro) * deita, Math.sin(giro) * deita, Math.sin(giro * 1.7) * deita); Y.addScaledVector(N, -Y.dot(N)).addScaledVector(N, quina ? 0.35 + 0.6 * r() : 0.12 + 0.36 * r()); Y.y += 0.45; Y.normalize();
      Z.copy(N).addScaledVector(Y, -N.dot(Y)); if (Z.lengthSq() < 0.02) Z.set(Math.cos(giro), 0, Math.sin(giro)); X.crossVectors(Y, Z.normalize()).normalize(); Z.crossVectors(X, Y);
      const e = 0.5 + 0.38 * r() + (longe ? 0.28 : 0); P.addScaledVector(Y, -0.08 * e).addScaledVector(N, 0.03); recolhe(c, P, X, Y, Z, e);
      if (P.y < c.y0 + 0.02) continue;
      const perto = Math.min(1, Math.max(0, (P.y - c.y1 + 0.6) / 0.6)), vivo = r() < 0.12 + 0.4 * perto, luz = (0.36 + 0.46 * alto) * (0.16 + 1.3 * r() ** 1.3) * (vivo ? 1.3 + 1.2 * perto : 1), claro = vivo ? 0.04 : 0;
      plantas.push({ x: P.x, z: P.z, matriz: m.makeBasis(X.multiplyScalar(e * (r() < 0.5 ? -1 : 1)), Y.multiplyScalar(e), Z.multiplyScalar(e)).setPosition(P).clone(), alcance: longe ? 34 + 30 * r() : 14 + 22 * r() ** 0.8, cor: [luz * (1.04 + claro), luz * 0.93, luz * 1.15] });
    }
  }
  return { geo: soma([carta(RECORTES.sebe[0], 0.29, 0.21, [0, 0.45, 0.9]), carta(RECORTES.sebe[2], 0.27, 0.2, [0, 0.45, 0.9]).rotateY(0.9).translate(0.04, 0, 0.02)]), plantas };
}
