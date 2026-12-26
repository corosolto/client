/* Malha fina de caminhada para medir mapa com piso sobre piso: célula de 0,4 m, corpo de 0,38 m de raio, caminho mais
 * curto entre pontos e corda esticada por cima. Mede o tempo de quem conhece o mapa, sem a malha grossa dos robôs.
 * `pisosEm(x, z)` devolve as alturas de caminho do ponto; `colliders` seguem a conta do `_collide` do jogo. */
import { gradeColisores, candidatosColisao } from '../../../public/js/collider_grid.js';

export function malhaFina({ colliders, groundHeightAt, pisosEm, limites, celula = 0.4, raio = 0.38, degrau = 0.3 }) {
  const grade = gradeColisores(colliders), M = 1e4;
  const cabe = (x, z, y, r = raio) => {
    const n = candidatosColisao(grade, x, z, r);
    for (let k = 0; k < n; k++) {
      const c = colliders[grade.ids[k]];
      if (y + 1.5 <= c.minY || y + 0.3 >= c.maxY) continue;
      const cos = c.ry ? c.cos : 1, sin = c.ry ? c.sin : 0, cx = c.cx ?? (c.minX + c.maxX) / 2, cz = c.cz ?? (c.minZ + c.maxZ) / 2, hx = c.hx ?? (c.maxX - c.minX) / 2, hz = c.hz ?? (c.maxZ - c.minZ) / 2;
      const wx = x - cx, wz = z - cz, dx = Math.max(0, Math.abs(wx * cos - wz * sin) - hx), dz = Math.max(0, Math.abs(wx * sin + wz * cos) - hz);
      if (dx * dx + dz * dz < r * r) return false;
    }
    return true;
  };
  const nos = [], em = new Map(), cel = (v) => Math.round(v / celula), chave = (i, k) => (i + 2000) * M + k + 2000;
  for (let i = cel(limites.minX); i <= cel(limites.maxX); i++) for (let k = cel(limites.minZ); k <= cel(limites.maxZ); k++) for (const y of pisosEm(i * celula, k * celula)) if (cabe(i * celula, k * celula, y)) {
    const n = { x: i * celula, z: k * celula, y, i, k }, c = chave(i, k); if (!em.has(c)) em.set(c, []); em.get(c).push(nos.push(n) - 1);
  }
  const vizinhos = nos.map((n) => {
    const l = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) for (const j of em.get(chave(n.i + a, n.k + b)) || []) if (Math.abs(nos[j].y - n.y) <= degrau * (a && b ? 1.42 : 1)) l.push([j, celula * Math.hypot(a, b)]);
    return l;
  });
  const perto = (x, z, y) => { let m = -1, c = Infinity; nos.forEach((n, i) => { const d = (n.x - x) ** 2 + (n.z - z) ** 2 + (y === undefined ? 0 : 9 * (n.y - y) ** 2); if (d < c) { c = d; m = i; } }); return m; };
  /* Distância de `de` a todos os nós; `peso(i)` encarece um nó sem mudar o comprimento medido depois. */
  function campo(de, peso) {
    const g = new Float64Array(nos.length).fill(Infinity), antes = new Int32Array(nos.length).fill(-1), h = [[0, de]]; g[de] = 0;
    const sobe = (it) => { let k = h.push(it) - 1; while (k) { const p = (k - 1) >> 1; if (h[p][0] <= it[0]) break; h[k] = h[p]; k = p; } h[k] = it; };
    const tira = () => { const t = h[0], it = h.pop(); if (h.length) { let k = 0; for (;;) { let f = 2 * k + 1; if (f >= h.length) break; if (f + 1 < h.length && h[f + 1][0] < h[f][0]) f++; if (h[f][0] >= it[0]) break; h[k] = h[f]; k = f; } h[k] = it; } return t; };
    while (h.length) { const [d, i] = tira(); if (d > g[i]) continue; for (const [j, w] of vizinhos[i]) { const t = d + w * (peso ? peso(j) : 1); if (t < g[j] - 1e-9) { g[j] = t; antes[j] = i; sobe([t, j]); } } }
    return { g, antes };
  }
  const reto = (a, b, r = raio) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2)); let y = a.y;
    for (let k = 1; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n, h = groundHeightAt(x, z, y); if (Math.abs(h - y) > degrau || !cabe(x, z, h, r)) return false; y = h; }
    return Math.abs(y - b.y) <= degrau;
  };
  const estica = (cam, r) => { const o = [cam[0]]; let i = 0; while (i < cam.length - 1) { let j = Math.min(cam.length - 1, i + 160); while (j > i + 1 && !reto(cam[i], cam[j], r)) j--; o.push(cam[j]); i = j; } return o; };
  /* Caminho esticado que passa pelos pontos [x, z, y?], ou null se algum trecho não fecha. */
  function rota(pontos, { peso, folga = raio } = {}) {
    const ids = pontos.map(([x, z, y]) => perto(x, z, y)); let cam = [nos[ids[0]]];
    for (let i = 0; i + 1 < ids.length; i++) {
      const { g, antes } = campo(ids[i], peso); if (!Number.isFinite(g[ids[i + 1]])) return null;
      const t = []; for (let c = ids[i + 1]; c !== ids[i]; c = antes[c]) t.push(nos[c]); cam.push(...t.reverse());
    }
    return estica(cam, folga);
  }
  const metros = (l) => l.slice(1).reduce((s, p, k) => s + Math.hypot(p.x - l[k].x, p.z - l[k].z), 0);
  return { nos, vizinhos, perto, campo, reto, rota, metros, cabe };
}
