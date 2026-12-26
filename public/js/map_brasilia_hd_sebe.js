/* Cerca viva da Praça HD: uma malha só para todas as sebes, com a folha no mesmo tamanho em qualquer altura. */
import * as THREE from 'three';

const PASSO = 0.27, CANTO = 0.3, METROS = 1.5;
const sorte = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function ruido(x, y, z) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - a), v = s(y - b), w = s(z - c), mix = (p, q, t) => p + (q - p) * t;
  const face = (k) => mix(mix(sorte(a, b, k), sorte(a + 1, b, k), u), mix(sorte(a, b + 1, k), sorte(a + 1, b + 1, k), u), v);
  return mix(face(c), face(c + 1), w);
}
/* Poda de tesoura: quase reta, com barriga larga. Recua um pouco para o broto de `brotos` ter para onde sair. */
const poda = (x, y, z) => -0.08 + 0.13 * (ruido(x * 0.9, y * 0.9, z * 0.9) - 0.5) + 0.1 * (ruido(x * 3.1 + 9, y * 3.1, z * 3.1) - 0.5);

/* A posição só depende do ponto na caixa, então faces vizinhas fecham o canto sem fresta. */
export function pontoDaSebe(c, x, y, z, P, N) {
  const rx = Math.min(CANTO, (c.x1 - c.x0) / 2), rz = Math.min(CANTO, (c.z1 - c.z0) / 2), ry = Math.min(CANTO, c.y1 - c.y0);
  const qx = Math.min(Math.max(x, c.x0 + rx), c.x1 - rx), qy = Math.min(y, c.y1 - ry), qz = Math.min(Math.max(z, c.z0 + rz), c.z1 - rz);
  N.set((x - qx) / rx, (y - qy) / ry, (z - qz) / rz).normalize();
  P.set(qx + N.x * rx, qy + N.y * ry, qz + N.z * rz);
  /* No topo a tesoura falha mais: ondula 6 cm de moita em moita e, a cada par de metros, cede até um palmo. */
  const crista = N.y * (0.13 * (ruido(P.x * 2.3 + 5, 2, P.z * 2.3) - 0.5) - 0.24 * ruido(P.x * 0.62 + 11, 4, P.z * 0.62) ** 2), d = poda(P.x, P.y, P.z) + crista, e = 0.08, g = new THREE.Vector3(poda(P.x + e, P.y, P.z) + crista - d, poda(P.x, P.y + e, P.z) + crista - d, poda(P.x, P.y, P.z + e) + crista - d).divideScalar(e);
  P.addScaledVector(N, d); g.addScaledVector(N, -g.dot(N)); N.sub(g).normalize();
}

export function sebesVivas(caixas) {
  const pos = [], nor = [], uv = [], cor = [], idx = [], P = new THREE.Vector3(), N = new THREE.Vector3();
  for (const c of caixas) {
    const X = [c.x0, c.x1], Y = [c.y0, c.y1], Z = [c.z0, c.z1];
    /* [plano fixo, eixo u, eixo v, sentido]: quatro lados e o topo; o pé encosta no chão. */
    for (const [monta, U, V, avesso] of [
      [(u, v) => [c.x1, v, u], Z, Y, false], [(u, v) => [c.x0, v, u], Z, Y, true],
      [(u, v) => [u, v, c.z0], X, Y, false], [(u, v) => [u, v, c.z1], X, Y, true], [(u, v) => [u, c.y1, v], X, Z, false],
    ]) {
      const nu = Math.max(2, Math.round((U[1] - U[0]) / PASSO)), nv = Math.max(2, Math.round((V[1] - V[0]) / PASSO)), base = pos.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = U[0] + (U[1] - U[0]) * i / nu, v = V[0] + (V[1] - V[0]) * j / nv; pontoDaSebe(c, ...monta(u, v), P, N);
        pos.push(P.x, P.y, P.z); nor.push(N.x, N.y, N.z); uv.push(u / METROS, v / METROS);
        const pe = Math.min(1, (P.y - c.y0) / 0.7), tom = (0.42 + 0.58 * pe * (2 - pe)) * (0.74 + 0.5 * ruido(P.x * 0.7, P.y * 0.7 + 3, P.z * 0.7)) * (0.62 + 0.76 * ruido(P.x * 2.1 + 17, P.y * 2.6, P.z * 2.1)), seco = 0.18 * Math.max(0, ruido(P.x * 0.45 + 40, P.y * 0.6, P.z * 0.45) - 0.55) / 0.45;
        cor.push(tom * (1 + seco), tom, tom * (1 - seco));
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1;
        if (avesso) idx.push(a, b, e, a, e, d); else idx.push(a, e, b, a, d, e);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); geo.setIndex(idx);
  return geo;
}
