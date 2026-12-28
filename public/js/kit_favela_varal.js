/* Kit favela, varal: corda com barriga entre dois paus e roupa com dobra, presa por dois ou três pregadores.
   Camiseta, calça, toalha e lençol são o mesmo pano com recorte diferente. */
import * as THREE from 'three';

const CORES = [0xb9b4a6, 0x7a8ea6, 0x8f5548, 0x4d5f78, 0xa8a294, 0x6b7362, 0xb5a98c, 0xc4beb0, 0x3f4650, 0x9a7f4a];
/* Largura, altura e quanto da largura sobra em cada altura (0 é a corda, 1 é a barra). */
const MODAS = [
  { w: 0.62, h: 0.66, corte: (v) => (v < 0.30 ? 1 : 0.66) }, { w: 0.40, h: 0.86, corte: (v) => 1 - 0.12 * v, pernas: true },
  { w: 0.55, h: 0.80, corte: () => 1 }, { w: 1.15, h: 0.92, corte: () => 1 }, { w: 0.46, h: 0.34, corte: (v) => 1 - 0.25 * v },
];

/* `a` e `b` são os pés dos dois paus, na laje. `F` é a Fundicao e `fios` a Fiacao do mapa.
   Com `paus: false`, são as pontas da corda, já presas em outra peça; `maior` limita o comprimento da roupa. */
export function varal(F, fios, a, b, { alto = 1.62, leve = false, paus = true, maior = Infinity } = {}) {
  if (!paus) alto = 0;
  const r = F.sorte, A = new THREE.Vector3(a[0], a[1] + alto, a[2]), B = new THREE.Vector3(b[0], b[1] + alto, b[2]), L = A.distanceTo(B), t = B.clone().sub(A).normalize(), lado = new THREE.Vector3(-t.z, 0, t.x), giro = Math.atan2(-t.z, t.x), barriga = 0.055 * L;
  const corda = (u) => { const p = A.clone().lerp(B, u); p.y -= barriga * 4 * u * (1 - u); return p; };
  if (paus) F.registra('varal', (a[0] + b[0]) / 2, Math.min(a[1], b[1]), (a[2] + b[2]) / 2, alto, [a, b]);
  for (const p of paus ? [a, b] : []) { F.tinta(0x8d8578, F.varia()).caixa(p[0], p[1], p[2], 0.26, 0.17, 0.26, r()); F.tinta(0x6d553d, F.varia()).caixa(p[0], p[1], p[2], 0.055, alto + 0.05, 0.055, giro).caixa(p[0], p[1] + alto - 0.05, p[2], 0.05, 0.05, 0.42, giro); }
  for (const s of paus ? [0, 0.17] : [0]) fios.fio(A.clone().addScaledVector(lado, s).toArray(), B.clone().addScaledVector(lado, s).toArray(), barriga, 0.005, 0.30);
  const nx = leve ? 4 : 8, ny = leve ? 3 : 6;
  for (let u = 0.07 + 0.06 * r(); u < 0.88;) {
    const m = MODAS[Math.floor(r() ** 1.2 * MODAS.length)], w = Math.min(m.w * (0.85 + 0.3 * r()), (0.94 - u) * L), h = Math.min(maior, m.h * (0.85 + 0.3 * r())), cor = CORES[Math.floor(r() * CORES.length)], g = F.varia(0.15), fase = r() * 6, vento = (r() - 0.35) * 0.20, dobras = 1.5 + 1.5 * r(); if (w < 0.25) break;
    const ponto = (s, altura, meia = 0) => { const v = Math.max(0, altura), q = meia ? 0.5 + meia * (0.03 + 0.47 * Math.abs(s - (meia > 0 ? 0 : 1))) : s, c = 0.5 + (q - 0.5) * m.corte(v), p = corda(u + c * w / L); p.y -= 0.035 * Math.sin(Math.PI * s) * (1 - v) + v * h * (1 + 0.05 * Math.sin(3 * s + fase)); return p.addScaledVector(lado, 0.012 + vento * v ** 1.6 + 0.045 * (0.25 + v) * Math.sin(s * dobras * 6.283 + fase) + 0.02 * Math.sin(v * 5 + fase)); };
    const folha = (v0, v1, meia, x) => { const y = Math.max(1, Math.round(ny * (v1 - v0))), P = (i, j) => ponto(i / x, v0 + (v1 - v0) * j / y, meia), N = (i, j) => { const e = 0.02, s = i / x, v = v0 + (v1 - v0) * j / y; return ponto(s + e, v, meia).sub(ponto(s - e, v, meia)).cross(ponto(s, v + e, meia).sub(ponto(s, v - e, meia))).normalize(); };
      for (let i = 0; i < x; i++) for (let j = 0; j < y; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([k, l]) => [P(k, l), N(k, l)]), f = q.map(([p, n]) => [p, n.clone().negate()]); F.tinta(cor, g);
        for (const [c, d, e] of [[0, 3, 2], [0, 2, 1]]) { F.tri(q[c][0], q[e][0], q[d][0], q[c][1].dot(lado) < 0 ? q[c][1] : f[c][1], q[e][1].dot(lado) < 0 ? q[e][1] : f[e][1], q[d][1].dot(lado) < 0 ? q[d][1] : f[d][1]); F.tri(q[c][0], q[d][0], q[e][0], q[c][1].dot(lado) > 0 ? q[c][1] : f[c][1], q[d][1].dot(lado) > 0 ? q[d][1] : f[d][1], q[e][1].dot(lado) > 0 ? q[e][1] : f[e][1]); } } };
    if (m.pernas) { folha(0, 0.32, 0, nx); folha(0.32, 1, -1, Math.ceil(nx / 2)); folha(0.32, 1, 1, Math.ceil(nx / 2)); } else folha(0, 1, 0, nx);
    F.tinta(0x8a6a44); for (const s of [0.08, 0.92]) { const p = corda(u + s * w / L); F.caixa(p.x, p.y - 0.03, p.z, 0.014, 0.06, 0.03, giro); }
    u += w / L + (0.03 + 0.10 * r()) / L;
  }
  return F;
}
