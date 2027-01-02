/* Invasão do Morro: cobertura e enfeite de chão em caixas e cilindros. Cada objeto é uma lista de peças em metros,
   a partir do centro da base: ['c', u, v, z, comprimento, largura, altura, cor] ou ['r', u, v, z, raio, altura, cor]. */
import { OBJETOS, noTerreno, giroEm } from './map_invasao_morro_planta.js';
import { MEDIDAS } from './map_invasao_morro_chao.js';
import { MATERIA } from './kit_favela_costura.js';
import { tom, sorteDe } from './map_invasao_morro_pincel.js';
import { bancada, C, DESENHO as PECAS_GRANDES } from './map_invasao_morro_pecas.js';
import { MOVEIS } from './map_invasao_morro_moveis.js';
import { CARROS } from './map_invasao_morro_carros.js';
import { COR as TINTAS, caixaDagua } from './map_invasao_morro_volumes.js';

/* Lataria e plástico não são reboco: a cor é a mesma, a matéria é lisa. */
const COR = Object.fromEntries(Object.entries({ ...TINTAS, pneu: C.roda }).map(([k, c]) => [k, c.m === MATERIA.reboco ? Object.assign([...c], { m: MATERIA.liso }) : c]));

const DESENHO = { ...PECAS_GRANDES, ...MOVEIS, ...CARROS };
const pares = (us, vs, f) => us.flatMap((u) => vs.map((v) => f(u, v)));
const PECAS = {
  muro: ([w, h, a]) => [['c', 0, 0, 0, w, h, a, 'tijolo'], ['c', 0, 0, a, w + 0.1, h + 0.08, 0.08, 'concreto']],
  cacamba: ([w, h]) => [['c', 0, 0, 0.05, w, h, 1.3, 'amarelo'], ['c', 0, 0, 1.2, w - 0.3, h - 0.3, 0.16, 'tijolo']],
  banca: ([w, h]) => [['c', 0, 0, 0, w, h, 1, 'madeira'], ...pares([-1.1, 1.1], [-0.7, 0.7], (u, v) => ['c', u, v, 1, 0.08, 0.08, 1.3, 'madeira']), ['c', 0, 0, 2.3, w + 0.5, h + 0.5, 0.1, 'lona']],
  freezer: ([w, h, a]) => [['c', 0, 0, 0, w, h, a, 'claro']],
  churrasco: ([w, h]) => [['c', 0, 0, 0, w, h, 0.9, 'tijolo'], ['c', 0.3, 0.1, 0.9, 0.5, 0.5, 1.1, 'tijolo']],
  tambor: () => [['r', -0.33, 0, 0, 0.3, 0.9, 'azul'], ['r', 0.33, 0, 0, 0.3, 0.9, 'ferrugem']],
  moto: () => [['c', 0, 0, 0.35, 1.2, 0.3, 0.45, 'vermelho'], ['c', -0.2, 0, 0.8, 0.7, 0.28, 0.1, 'preto'], ['c', -0.7, 0, 0, 0.55, 0.12, 0.6, 'preto'], ['c', 0.7, 0, 0, 0.55, 0.12, 0.6, 'preto'], ['c', 0.5, 0, 0.8, 0.08, 0.65, 0.2, 'aluminio']],
  som: ([, h]) => pares([-0.65, 0.65], [0], (u) => [['c', u, 0, 0, 1.2, h, 1.1, 'preto'], ['c', u, 0, 1.12, 1.2, h, 1.05, 'preto'], ['c', u, -0.52, 0.15, 0.8, 0.05, 0.8, 'chumbo'], ['c', u, -0.52, 1.25, 0.8, 0.05, 0.8, 'chumbo']]).flat(),
  piscina: () => [['r', 0, 0, 0, 1.5, 0.55, 'azul'], ['r', 0, 0, 0.5, 1.38, 0.06, 'aguaazul']],
  pneus: () => [[-0.29, -0.29, 1], [0.29, -0.29, 0.8], [0.29, 0.29, 1], [-0.29, 0.29, 0.6]].map(([u, v, a]) => ['r', u, v, 0, 0.32, a, 'pneu']),
  betoneira: ([w]) => [['c', 0, 0, 0, w, 0.9, 0.6, 'laranja'], ['r', 0, 0, 0.6, 0.5, 0.9, 'laranja']],
  tapume: ([w, h, a]) => [['c', 0, 0, 0, w, h, a, 'tapume'], ...[-1.4, 0, 1.4].map((u) => ['c', u, 0, 0, 0.1, h + 0.08, a + 0.05, 'madeira'])],
};

export function espalhaObjetos(t, { alturaNaPlanta }) {
  for (const [tipo, lugar, x, y, graus, z] of OBJETOS) {
    t.naFaixa(y);
    const piso = z ?? alturaNaPlanta(x, y), sorte = sorteDe(x, y);
    if (tipo === 'tanque') { caixaDagua(t, x, y, piso, 0.75, 20); continue; }
    const [cx, cz] = noTerreno(x, y), ry = giroEm(x, y, graus), c = Math.cos(ry), s = Math.sin(ry), g = graus * Math.PI / 180;
    /* Na ladeira o objeto deita junto com a rua. */
    const inclina = (dx, dy) => Math.max(-0.3, Math.min(0.3, (alturaNaPlanta(x + dx, y + dy) - alturaNaPlanta(x - dx, y - dy)) / 1.6)), [ix, iy] = lugar === 'rua-do-blindado' ? [inclina(0.8, 0), inclina(0, 0.8)] : [0, 0];
    const su = ix * Math.cos(g) + iy * Math.sin(g), sv = iy * Math.cos(g) - ix * Math.sin(g), P = (u, v, h) => [cx + u * c - v * s, piso + h + u * su + v * sv, cz - u * s - v * c];
    if (DESENHO[tipo]) { DESENHO[tipo](bancada(t, P, piso, sorte), sorte); continue; }
    for (const [forma, u, v, h, ...m] of PECAS[tipo](MEDIDAS[tipo])) {
      if (forma === 'c') {
        const [w, d, a, cor] = m, q = COR[cor], k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [u + i * w / 2, v + j * d / 2]);
        for (let i = 0; i < 4; i++) { const a0 = k[i], b0 = k[(i + 1) % 4]; t.quad('solido', [P(...a0, h), P(...b0, h), P(...b0, h + a), P(...a0, h + a)], q, { pe: h < 0.1 ? piso : undefined, sorte }); }
        t.quad('solido', k.map((n) => P(...n, h + a)), q); if (h > 0.3) t.quad('solido', [k[3], k[2], k[1], k[0]].map((n) => P(...n, h)), tom(q, 0.6));
      } else {
        const [r, a, cor] = m, q = COR[cor], N = r > 1 ? 20 : 10, e = (i) => [u + Math.cos(i / N * Math.PI * 2) * r, v + Math.sin(i / N * Math.PI * 2) * r], o = P(u, v, h), fora = (i) => { const p = P(...e(i), h), d = [p[0] - o[0], 0, p[2] - o[2]], l = Math.hypot(...d); return d.map((x) => x / l); };
        /* A pilha de pneus usa a matéria da roda: sorte 0,5 na lateral e 0,75 no tampo, que é medido inteiro. */
        const pneu = cor === 'pneu', disco = (i) => (pneu ? { sorte: 0.75, w: 2 * r, d: 2 * r, u: [r, e(i)[0] - u + r, e(i + 1)[0] - u + r], v: [r, e(i)[1] - v + r, e(i + 1)[1] - v + r] } : undefined);
        for (let i = 0; i < N; i++) { t.quad('solido', [P(...e(i), h), P(...e(i + 1), h), P(...e(i + 1), h + a), P(...e(i), h + a)], q, { pe: h < 0.1 ? piso : undefined, sorte: pneu ? 0.5 : sorte, n: [fora(i), fora(i + 1), fora(i + 1), fora(i)] }); t.quad('solido', [P(u, v, h + a), P(...e(i), h + a), P(...e(i + 1), h + a)], q, disco(i)); }
      }
    }
  }
}
