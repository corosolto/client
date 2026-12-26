/* Kit favela, área da bandeira: a linha de captura continua no lugar e sobe os degraus sem se partir.
   Sai só o disco de terra com tinta amarela, que era plano e aparecia por cima de grade e parede. */
import * as THREE from 'three';

const VOLTA = Math.PI * 2, METADE = 0.035, RENTE = 0.022;

/* Fita no chão em volta de (x, z), em metros a partir do centro; nos degraus desce pela face do espelho. */
export function contornoNoPiso({ x, z, r }, alturaEm) {
  const h = (raio, a) => alturaEm(x + raio * Math.cos(a), z + raio * Math.sin(a)), y0 = alturaEm(x, z), pos = [], P = (raio, a, y) => [raio * Math.cos(a), y - y0, raio * Math.sin(a)];
  const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  const saltos = (raio) => { const s = [], n = 720; for (let i = 0; i < n; i++) { let a = i / n * VOLTA, b = (i + 1) / n * VOLTA; if (Math.abs(h(raio, a) - h(raio, b)) < 0.06) continue; const ya = h(raio, a); for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (Math.abs(h(raio, m) - ya) < 0.03) a = m; else b = m; } s.push([a, b]); } return s; };
  const dentro = saltos(r - METADE), fora = saltos(r + METADE), igual = dentro.length === fora.length, D = igual ? dentro : [], O = igual ? fora : [];
  const trecho = (a0, a1, b0, b1) => { const n = Math.max(1, Math.ceil((a1 - a0) * r / 0.12)), em = (p, q, t) => p + (q - p) * t, y = (raio, a, t, p, q) => h(raio, t === 0 ? a + 1e-4 : t === 1 ? a - 1e-4 : Math.min(q, Math.max(p, a))) + RENTE;
    for (let i = 0; i < n; i++) { const s = i / n, t = (i + 1) / n, a = em(a0, a1, s), b = em(a0, a1, t), c = em(b0, b1, s), d = em(b0, b1, t), ya = y(r - METADE, a, s, a0, a1), yb = y(r - METADE, b, t, a0, a1), yc = y(r + METADE, c, s, b0, b1), yd = y(r + METADE, d, t, b0, b1); if (Math.max(ya, yb, yc, yd) - Math.min(ya, yb, yc, yd) > 0.17) continue; quad(P(r - METADE, a, ya), P(r - METADE, b, yb), P(r + METADE, d, yd), P(r + METADE, c, yc)); } };
  if (!D.length) trecho(0, VOLTA, 0, VOLTA);
  D.forEach(([a, b], k) => {
    const [c, d] = O[k], ult = k + 1 === D.length, prox = ult ? D[0][0] + VOLTA : D[k + 1][0], proxO = ult ? O[0][0] + VOLTA : O[k + 1][0]; trecho(b, prox, d, proxO);
    const ya = h(r - METADE, a), yb = h(r - METADE, b), yc = h(r + METADE, c), yd = h(r + METADE, d); if (Math.abs(ya - yb) > 0.5) return; const s = (ya > yb ? RENTE : -RENTE) / r;
    quad(P(r - METADE, a + s, ya + RENTE), P(r - METADE, a + s, yb + RENTE), P(r + METADE, c + s, yd + RENTE), P(r + METADE, c + s, yc + RENTE));
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

/* O jogo monta anel, mastro e pano a cada rodada e chama `configureCTFPoint`; é ali que o kit entra. */
export function vesteBandeiras(mundo, aoVestir = () => {}) {
  const antes = mundo.configureCTFPoint, prontas = new Map();
  mundo.configureCTFPoint = (p) => {
    antes?.call(mundo, p); if (!prontas.has(p.id)) prontas.set(p.id, contornoNoPiso(p, mundo.groundHeightAt));
    p.zone.visible = false; p.ring.geometry = prontas.get(p.id); p.ring.rotation.set(0, 0, 0); p.ring.scale.setScalar(1); p.ring.position.y = mundo.groundHeightAt(p.x, p.z); p.ring.material.side = THREE.DoubleSide; aoVestir(p);
  };
}
