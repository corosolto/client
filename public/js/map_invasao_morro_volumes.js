/* Invasão do Morro: casas, pisos, escadas e muros. Tudo sai da tabela da planta e é só desenho;
   o corpo está em map_invasao_morro_chao.js. */
import { PISOS, LAJES, ESCADAS, RUA, RUA_MEIA, CASAS, PORTOES, BLOCOS, CILINDROS, MURETAS, POSTES, FIOS, VARAIS, noTerreno } from './map_invasao_morro_planta.js';
import { alturaNaEscada, topoDaCasa } from './map_invasao_morro_chao.js';
import { MATERIA } from './kit_favela_costura.js';
import { tom, sorteDe } from './map_invasao_morro_pincel.js';
import { bancada, balcao } from './map_invasao_morro_pecas.js';

/* Cor de cada material em luz linear. A das paredes é a das artes de fim de tarde, casa por casa. */
const { reboco, bloco, concreto, liso, janela, porta, telha, asfalto, cimento, degrau, faixa, quadra, madeira, mural, lata } = MATERIA, de = (m, cores) => Object.fromEntries(Object.entries(cores).map(([k, c]) => [k, Object.assign(c, { m })]));
export const COR = {
  ...de(concreto, { laje: [0.42, 0.4, 0.36], concreto: [0.36, 0.35, 0.32], meiofio: [0.38, 0.37, 0.34] }), ...de(degrau, { degrau: [0.4, 0.38, 0.34] }),
  ...de(asfalto, { asfalto: [0.165, 0.158, 0.148] }), ...de(cimento, { cimento: [0.29, 0.283, 0.267] }), ...de(faixa, { faixa: [0.52, 0.5, 0.45] }), ...de(quadra, { pisoquadra: [0.085, 0.2, 0.115] }),
  ...de(reboco, { azul: [0.12, 0.32, 0.43], ceu: [0.32, 0.53, 0.58], lilas: [0.33, 0.39, 0.52], amarelo: [0.68, 0.5, 0.19], verde: [0.3, 0.5, 0.4], menta: [0.42, 0.58, 0.42], rosa: [0.66, 0.31, 0.28], creme: [0.66, 0.59, 0.46], laranja: [0.6, 0.29, 0.1], salmao: [0.64, 0.37, 0.23], barro: [0.5, 0.2, 0.1], cinza: [0.36, 0.41, 0.45] }),
  ...de(bloco, { tijolo: [0.42, 0.15, 0.07] }), ...de(porta, { porta: [0.1, 0.06, 0.04] }), ...de(janela, { janela: [0.03, 0.045, 0.06] }), ...de(telha, { zinco: [0.3, 0.31, 0.31] }), ...de(madeira, { madeira: [0.25, 0.14, 0.07], tapume: [0.085, 0.2, 0.32] }), ...de(mural, { mural: [0.17, 0.026, 0.085] }), ...de(lata, { viga: [0.075, 0.05, 0.035] }),
  ...de(liso, {
    vidro: [0.03, 0.045, 0.06], aluminio: [0.6, 0.62, 0.63], claro: [0.75, 0.74, 0.7], caixadagua: [0.02, 0.13, 0.42], preto: [0.015, 0.015, 0.017], chumbo: [0.055, 0.065, 0.075], onibus: [0.65, 0.5, 0.1], carro: [0.45, 0.06, 0.05], lona: [0.1, 0.3, 0.5], pano: [0.02, 0.25, 0.1], vinho: [0.25, 0.03, 0.05], ferrugem: [0.28, 0.1, 0.04], plastico: [0.8, 0.78, 0.72],
    vermelho: [0.55, 0.05, 0.04], saco: [0.48, 0.4, 0.26], aguaazul: [0.1, 0.5, 0.62], fio: [0.01, 0.01, 0.01], aco: [0.19, 0.19, 0.185], mato: [0.09, 0.14, 0.04], folha: [0.04, 0.1, 0.02], tronco: [0.12, 0.08, 0.05], areiapraia: [0.72, 0.6, 0.42], mar: [0.03, 0.14, 0.2], granito: [0.2, 0.19, 0.18],
  }),
};
export const semente = (n) => { let h = (n + 1) * 2654435761 >>> 0; return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
const TRECHO = 4, VIADUTO = [-61.2, -52.8, 6], GALPAO = [-13.6, 13.6, 51, 62.4, 22.1];

/* ---------- casas ---------- */
function paredes(t, casa, pisosEm, sorte) {
  const [lugar, nomeCor, , z0, z1, p, empena] = casa; let area = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) area += p[j] * p[i + 1] - p[i] * p[j + 1];
  const lados = [];
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length, [x0, y0, x1, y1] = area > 0 ? [p[i], p[i + 1], p[j], p[j + 1]] : [p[j], p[j + 1], p[i], p[i + 1]], w = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / w, uy = (y1 - y0) / w, n = Math.max(1, Math.ceil(w / 3)), cor = COR[empena && ux < -0.7 ? empena : nomeCor];
    const em = (u) => [x0 + ux * u, y0 + uy * u], fora = (u) => { const l = [0.05, 0.3].map((f) => { const [x, y] = em(Math.max(f, Math.min(w - f, u))); return pisosEm(...noTerreno(x + uy * 0.6, y - ux * 0.6))[0]; }).filter((z) => z !== undefined); return l.length ? Math.min(...l) : undefined; };
    const pes = Array.from({ length: n + 1 }, (_, k) => fora(w * k / n)), base = Math.min(z1 - 1, ...pes.filter((z) => z !== undefined)); lados.push({ lugar, w, ux, uy, em, fora, sorte });
    for (let k = 0; k < n; k++) {
      const u0 = w * k / n, u1 = w * (k + 1) / n, A = em(u0), B = em(u1), ga = pes[k] ?? pes[k + 1], gb = pes[k + 1] ?? ga, desce = (g) => (g === undefined ? z0 : Math.min(g, z1) - 0.6);
      t.quad('solido', [t.ponto(...A, desce(ga)), t.ponto(...B, desce(gb)), t.ponto(...B, z1), t.ponto(...A, z1)], cor, { u: [u0, u1, u1, u0], w, base: Number.isFinite(base) ? base : z0, topo: z1, pe: ga === undefined ? undefined : [ga, gb, gb, ga], sorte });
    }
  }
  return lados;
}
/* Barra presa na parede, de `u0` a `u1` e de `za` a `zb`, saindo `s` metros. */
function barra(t, tipo, l, u0, u1, za, zb, s, cor, { pontas = true, cai = 0 } = {}) {
  const P = (u, f, z) => { const [x, y] = l.em(u); return t.ponto(x + l.uy * f, y - l.ux * f, z - (f ? cai : 0)); }, f = { sorte: l.sorte };
  t.quad(tipo, [P(u0, s, za), P(u1, s, za), P(u1, s, zb), P(u0, s, zb)], cor, f); t.quad(tipo, [P(u0, s, zb), P(u1, s, zb), P(u1, 0, zb), P(u0, 0, zb)], cor, f); t.quad(tipo, [P(u0, 0, za), P(u1, 0, za), P(u1, s, za), P(u0, s, za)], cor, f);
  if (pontas) { t.quad(tipo, [P(u0, 0, za), P(u0, s, za), P(u0, s, zb), P(u0, 0, zb)], cor, f); t.quad(tipo, [P(u1, s, za), P(u1, 0, za), P(u1, 0, zb), P(u1, s, zb)], cor, f); }
}
/* Vão com moldura de massa: a folha fica no fundo e a moldura sai 5 cm da parede. */
function vao(t, l, u, w, za, zb, cor, sorte, comSoleira) {
  const P = (x, z, s) => { const [a, b] = l.em(u + x); return t.ponto(a + l.uy * s, b - l.ux * s, z); }, m = w / 2, e = 0.09, S = 0.05, D = 0.012, K = COR.concreto, f = { sorte };
  t.quad('detalhe', [P(-m, za, D), P(m, za, D), P(m, zb, D), P(-m, zb, D)], cor, { sorte, pe: comSoleira ? undefined : za });
  const dentro = [[-m, za], [m, za], [m, zb], [-m, zb]], fora = [[-m - e, comSoleira ? za - e : za], [m + e, comSoleira ? za - e : za], [m + e, zb + e], [-m - e, zb + e]];
  for (const i of comSoleira ? [0, 1, 2, 3] : [1, 2, 3]) {
    const j = (i + 1) % 4; t.quad('detalhe', [P(...fora[i], S), P(...fora[j], S), P(...dentro[j], S), P(...dentro[i], S)], K, f); t.quad('detalhe', [P(...fora[i], 0), P(...fora[j], 0), P(...fora[j], S), P(...fora[i], S)], K, f);
    t.quad('detalhe', [P(...dentro[i], S), P(...dentro[j], S), P(...dentro[j], D), P(...dentro[i], D)], K, f);
  }
  if (comSoleira) barra(t, 'detalhe', l, u - m - 0.14, u + m + 0.14, za - e - 0.05, za - e + 0.02, 0.12, K);
}
const VAO_LARGO = [0.8, 1, 1.2];
/* No lugar do portão a casa não ganha janela nem porta; o sorteio anda igual, para o resto dela não mudar. */
const NADA = { ponto: () => [0, 0, 0], quad() {} };
const noPortao = ([x, y], z) => PORTOES.some(([a, b, c, d, , topo]) => { const w = Math.hypot(c - a, d - b), ux = (c - a) / w, uy = (d - b) / w, u = (x - a) * ux + (y - b) * uy; return z < topo + 0.45 && u > -0.9 && u < w + 0.9 && Math.abs((x - a) * uy - (y - b) * ux) < 0.3; });
const LAMINA = 0.155;
function portao(t, [a, b, c, d, z0, z1], pisosEm) {
  const w = Math.hypot(c - a, d - b), ux = (c - a) / w, uy = (d - b) / w, l = { ux, uy, sorte: 0.62, em: (u) => [a + ux * u, b + uy * u] }, P = (u, s, z) => { const [x, y] = l.em(u); return t.ponto(x + uy * s, y - ux * s, z); };
  const pe = Math.min(z0, ...[0.1, w / 2, w - 0.1].map((u) => { const [x, y] = l.em(u); return pisosEm(...noTerreno(x + uy * 0.5, y - ux * 0.5))[0] ?? z0; })), n = Math.ceil((z1 - pe) / LAMINA), f = { sorte: l.sorte, w, u: [0, w, w, 0] };
  for (let i = 0; i < n; i++) {
    const z = z1 - (i + 1) * LAMINA, alto = z + LAMINA * 0.8;
    t.quad('detalhe', [P(0, 0.05, z), P(w, 0.05, z), P(w, 0.02, alto), P(0, 0.02, alto)], COR.aco, f); t.quad('detalhe', [P(0, 0.02, alto), P(w, 0.02, alto), P(w, 0.05, z + LAMINA), P(0, 0.05, z + LAMINA)], tom(COR.aco, 0.45), f);
  }
  for (const u of [-0.12, w]) barra(t, 'detalhe', l, u, u + 0.12, pe, z1, 0.07, COR.aco);
  barra(t, 'detalhe', l, -0.15, w + 0.15, z1, z1 + 0.4, 0.16, tom(COR.aco, 1.15));
}
/* Porta, janela, cinta de laje e marquise: desenho preso na parede, sem corpo. Marquise só sai acima de 2,3 m do piso. */
function vaos(t, lados, z1, R) {
  for (const l of lados) {
    if (l.w < 1.6) continue;
    const n = Math.max(1, Math.floor(l.w / 2.6)), daPorta = Math.floor(R() * n);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * l.w / n, g = l.fora(u); if (g === undefined) continue;
      for (let k = 0; g + 2.9 * k + 2.4 < z1; k++) {
        const b = g + 2.9 * k;
        const d = noPortao(l.em(u), b) ? NADA : t;
        if (k) { const c = l.w / n; barra(d, 'detalhe', l, i * c, (i + 1) * c, b - 0.18, b, 0.035, COR.concreto, { pontas: false }); }
        if (!k && i === daPorta) { vao(d, l, u, 0.9, b, b + 2.1, COR.porta, R(), false); continue; }
        if (R() >= 0.82) continue;
        const w = VAO_LARGO[Math.floor(R() * 3)]; vao(d, l, u, w, b + 1.1, b + 2.05, COR.janela, R(), true);
      }
      if (R() < 0.3 && g + 2.6 < z1) { const m = Math.min(l.w / n, 2.2) / 2, alto = Math.max(g, l.fora(u - m) ?? g, l.fora(u + m) ?? g) + 2.36; if (alto + 0.12 < z1) barra(noPortao(l.em(u), g) ? NADA : t, 'enfeite', l, u - m, u + m, alto, alto + 0.09, 0.6, COR.concreto, { cai: 0.04 }); }
    }
  }
}
function telhado(t, [, , , , z1, p], R) {
  const n = p.length / 2, cx = p.reduce((s, v, i) => (i % 2 ? s : s + v), 0) / n, cy = p.reduce((s, v, i) => (i % 2 ? s + v : s), 0) / n, k = (e) => p.map((v, i) => (i % 2 ? cy + (v - cy) * e : cx + (v - cx) * e));
  t.prisma('solido', k(1.03), z1, z1 + 0.16, COR.concreto, { base: true });
  const cantos = (e) => { const q = k(e); return Array.from({ length: n }, (_, i) => [q[i * 2], q[i * 2 + 1]]); }, pilar = (x, y, z, e, h) => t.caixa('detalhe', x - e / 2, x + e / 2, y - e / 2, y + e / 2, z, z + h, COR.concreto);
  if (R() < 0.45) {
    const h = 1.6 + R() * 0.7, emX = R() < 0.5, agua = (x, y) => z1 + h + 0.55 + 0.12 * (emX ? x - cx : y - cy);
    for (const [x, y] of cantos(0.8)) pilar(x, y, z1 + 0.16, 0.18, h + 0.2);
    t.tampo('enfeite', p, agua, COR.zinco); t.tampo('detalhe', p, (x, y) => agua(x, y) - 0.06, tom(COR.zinco, 0.5), true);
  } else {
    caixaDagua(t, cx + R() * 1.4 - 0.7, cy + R() * 1.4 - 0.7, z1 + 0.16);
    for (const [x, y] of cantos(0.92)) pilar(x, y, z1 + 0.16, 0.2, 0.5 + R() * 0.6);
  }
}
export function caixaDagua(t, x, y, z, r = 0.75) { t.cilindro('solido', x, y, z, r * 0.85, 1.15, COR.caixadagua, { r2: r, topo: false }); t.cilindro('solido', x, y, z + 1.15, r * 1.05, 0.12, COR.caixadagua, { r2: r * 0.8 }); }

/* ---------- chão ---------- */
function piso(t, x0, x1, y0, y1, z, cor, tipo = 'chao') {
  const nx = Math.max(1, Math.ceil((x1 - x0) / TRECHO)), ny = Math.max(1, Math.ceil((y1 - y0) / TRECHO)), X = (i) => x0 + (x1 - x0) * i / nx, Y = (k) => y0 + (y1 - y0) * k / ny;
  for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) t.quad(tipo, [t.ponto(X(i), Y(k), z), t.ponto(X(i + 1), Y(k), z), t.ponto(X(i + 1), Y(k + 1), z), t.ponto(X(i), Y(k + 1), z)], cor);
}
/* Beiras da rua na planta: [esquerda, direita, altura] em cada ponto do eixo. */
export function beiras(meia = RUA_MEIA) {
  return RUA.map(([x, y, z], i) => { const a = RUA[Math.max(0, i - 1)], b = RUA[Math.min(RUA.length - 1, i + 1)], w = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / w * meia, ny = (b[0] - a[0]) / w * meia; return [[x + nx, y + ny], [x - nx, y - ny], z]; });
}
/* Meio-fio, asfalto e a linha branca velha de cada beira, lado a lado na mesma altura. */
function rua(t) {
  const m = RUA_MEIA, P = (p, z) => t.ponto(p[0], p[1], z), fora = beiras(), tiras = [[m, m - 0.35, 'meiofio'], [m - 0.35, m - 0.7, 'asfalto'], [m - 0.7, m - 0.8, 'faixa']].flatMap(([a, b, cor]) => [[beiras(a), 0, beiras(b), 0, cor], [beiras(b), 1, beiras(a), 1, cor]]);
  tiras.push([beiras(m - 0.8), 0, beiras(m - 0.8), 1, 'asfalto']);
  for (let i = 0; i + 1 < RUA.length; i++) {
    const a = fora[i], b = fora[i + 1]; t.naFaixa(RUA[i][1]);
    for (const [e, le, d, ld, cor] of tiras) t.quad('chao', [P(d[i][ld], a[2]), P(d[i + 1][ld], b[2]), P(e[i + 1][le], b[2]), P(e[i][le], a[2])], COR[cor]);
    t.quad('solido', [P(b[0], -1), P(a[0], -1), P(a[0], a[2]), P(b[0], b[2])], COR.concreto); t.quad('solido', [P(a[1], -1), P(b[1], -1), P(b[1], b[2]), P(a[1], a[2])], COR.concreto);
  }
}
/* Pintura velha da avenida: tracejado no meio e linha dupla do lado do viaduto. */
function faixas(t) {
  t.naFaixa(-52); const risca = (x0, x1, y) => t.quad('detalhe', [t.ponto(x0, y, 0.015), t.ponto(x1, y, 0.015), t.ponto(x1, y + 0.11, 0.015), t.ponto(x0, y + 0.11, 0.015)], COR.faixa);
  for (let x = -33; x < 33; x += 4.4) { risca(x, x + 2, -51); for (const y of [-58.6, -58.35]) risca(x, x + 4.4, y); }
}
function escada(t, e) {
  const [, x0, x1, y0, y1, z0, z1, eixo] = e, emX = eixo === 'x', n = Math.round((z1 - z0) / 0.2), h = (z1 - z0) / n, C = (k, lado, z) => { const v = k / n; return emX ? t.ponto(x0 + (x1 - x0) * v, lado ? y0 : y1, z) : t.ponto(lado ? x1 : x0, y0 + (y1 - y0) * v, z); };
  const largo = emX ? y1 - y0 : x1 - x0, fundo = (emX ? x1 - x0 : y1 - y0) / n, u = [0, largo, largo, 0], pisa = { u, w: largo, v: [0, 0, fundo, fundo], d: fundo }, espelho = tom(COR.degrau, 0.86);
  for (let k = 0; k < n; k++) {
    const z = z0 + h * (k + 0.5), de = k ? z - h : z0 - 0.3;
    t.quad('chao', [C(k, 0, de), C(k, 1, de), C(k, 1, z), C(k, 0, z)], espelho, { u, w: largo }); t.quad('chao', [C(k, 0, z), C(k, 1, z), C(k + 1, 1, z), C(k + 1, 0, z)], tom(COR.degrau, k % 2 ? 0.94 : 1), pisa);
  }
  t.quad('chao', [C(n, 0, z1 - h / 2), C(n, 1, z1 - h / 2), C(n, 1, z1), C(n, 0, z1)], espelho, { u, w: largo });
  const topo = (x, y) => alturaNaEscada(e, x, y) + 0.75;
  for (const p of emX ? [[x0, y0 - 0.02, x1, y0 - 0.02, x1, y0 + 0.18, x0, y0 + 0.18], [x0, y1 - 0.18, x1, y1 - 0.18, x1, y1 + 0.02, x0, y1 + 0.02]] : [[x0 - 0.02, y0, x0 + 0.18, y0, x0 + 0.18, y1, x0 - 0.02, y1], [x1 - 0.18, y0, x1 + 0.02, y0, x1 + 0.02, y1, x1 - 0.18, y1]]) t.prisma('solido', p, z0 - 1, topo, COR.concreto);
}

/* ---------- fios e roupa ---------- */
function fio(t, a, b, barriga, r = 0.02) {
  const N = 6, w = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, ux = -(b[2] - a[2]) / w * r, uz = (b[0] - a[0]) / w * r, q = (i) => { const k = i / N; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - barriga * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k]; };
  for (let i = 0; i < N; i++) { const c = q(i), d = q(i + 1); for (const s of [1, -1]) t.quad('detalhe', [[c[0] - ux * s, c[1], c[2] - uz * s], [d[0] - ux * s, d[1], d[2] - uz * s], [d[0] + ux * s, d[1] + r, d[2] + uz * s], [c[0] + ux * s, c[1] + r, c[2] + uz * s]], COR.fio); }
}
const ROUPA = ['vermelho', 'claro', 'azul', 'amarelo', 'plastico', 'verde'];
function varal(t, [, x0, y0, x1, y1, z, n], R) {
  t.naFaixa(y0); const a = t.ponto(x0, y0, z), b = t.ponto(x1, y1, z), w = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / w, uz = (b[2] - a[2]) / w; fio(t, a, b, 0.12, 0.012);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.6) * w / n, m = 0.17 + R() * 0.13, h = 0.5 + R() * 0.45, cor = COR[ROUPA[Math.floor(R() * 6)]], P = (s, y) => [a[0] + ux * (u + s * m), y, a[2] + uz * (u + s * m)];
    t.quad('detalhe', [P(-1, z - h - 0.1), P(1, z - h - 0.1), P(1, z - 0.06), P(-1, z - 0.06)], cor); t.quad('detalhe', [P(1, z - h - 0.1), P(-1, z - h - 0.1), P(-1, z - 0.06), P(1, z - 0.06)], cor);
  }
}

/* Longarina e travessa por baixo do viaduto; viga e terça por baixo do zinco do galpão. Ficam a mais de 4 m do piso. */
function vigas(t) {
  const [a, b, z] = VIADUTO, k = [a + 0.55, (a + b) / 2, b - 0.55]; t.naFaixa(a);
  for (const y of k) t.caixa('enfeite', -62, 62, y - 0.28, y + 0.28, z - 0.55, z, COR.concreto, { topo: false, base: true });
  for (let x = -59.5; x < 60; x += 7) for (const y of k.slice(0, 2)) t.caixa('enfeite', x - 0.16, x + 0.16, y + 0.28, y + (b - a) / 2 - 0.83, z - 0.38, z, COR.concreto, { topo: false, base: true });
  const [x0, x1, y0, y1, teto] = GALPAO; t.naFaixa(y0);
  for (let x = x0 + 0.8; x < x1; x += 3.2) t.caixa('detalhe', x - 0.07, x + 0.07, y0 + 0.1, y1 - 0.4, teto - 0.34, teto - 0.1, COR.viga, { base: true });
  for (let y = y0 + 0.15; y < y1; y += 1.55) t.caixa('detalhe', x0 + 0.1, x1 - 0.1, y - 0.04, y + 0.04, teto - 0.11, teto, COR.viga, { topo: false, base: true });
}

export function ergueMorro(t, { pisosEm, alturaNaPlanta }) {
  const pisoAte = (z0, z1) => (x, y) => pisosEm(...noTerreno(x, y)).filter((z) => z < z1 && z > z0 - 1).at(-1);
  for (const [, x0, x1, y0, y1, z, mat] of PISOS) { t.naFaixa((y0 + y1) / 2); piso(t, x0, x1, y0, y1, z, COR[mat]); t.caixa('solido', x0, x1, y0, y1, -1, z - 0.005, COR.concreto, { topo: false }); }
  for (const [, x0, x1, y0, y1, z] of LAJES) { t.naFaixa((y0 + y1) / 2); piso(t, x0, x1, y0, y1, z, COR.laje, 'solido'); t.caixa('solido', x0, x1, y0, y1, z - 0.25, z, COR.laje, { topo: false, base: true }); }
  ESCADAS.forEach((e) => { t.naFaixa((e[3] + e[4]) / 2); escada(t, e); });
  rua(t); faixas(t);
  CASAS.forEach((c, i) => {
    t.naFaixa(c[5].reduce((s, v, k) => (k % 2 ? s + v : s), 0) / (c[5].length / 2));
    const R = semente(i + 11), lados = paredes(t, c, pisosEm, semente(i + 501)()); vaos(t, lados, c[4], R);
    if (c[2] === 'telhado') telhado(t, c, R); else t.tampo('solido', c[5], topoDaCasa(c), COR.laje);
  });
  vigas(t);
  for (const g of PORTOES) portao(t.naFaixa((g[1] + g[3]) / 2), g, pisosEm);
  for (const [, x0, x1, y0, y1, z0, z1, cor, corpo] of BLOCOS) {
    t.naFaixa((y0 + y1) / 2);
    if (cor === 'balcao') { balcao(bancada(t, (u, v, h) => t.ponto((x0 + x1) / 2 + u, (y0 + y1) / 2 + v, z0 + h), z0, sorteDe(x0, y0))); continue; }
    if (cor === 'pisoquadra') { const w = x1 - x0, d = y1 - y0; t.quad('detalhe', [t.ponto(x0, y0, z1), t.ponto(x1, y0, z1), t.ponto(x1, y1, z1), t.ponto(x0, y1, z1)], COR[cor], { u: [0, w, w, 0], w, v: [0, 0, d, d], d }); continue; }
    t.caixa(corpo ? 'solido' : 'detalhe', x0, x1, y0, y1, z0, z1, COR[cor], { base: z0 > 0, pe: pisoAte(z0, z1) });
  }
  for (const [, x, y, z, r, alto, cor] of CILINDROS) t.naFaixa(y).cilindro('solido', x, y, z, r, alto, COR[cor], { lados: 20, base: z > 1 });
  /* Cada mureta passa 9 cm das pontas: sem isso a quina abre uma fresta de tiro. */
  for (const [, x0, y0, x1, y1, z, h] of MURETAS) { const w = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / w * 0.09, uy = (y1 - y0) / w * 0.09; t.naFaixa((y0 + y1) / 2).prisma('solido', [x0 - ux + uy, y0 - uy - ux, x1 + ux + uy, y1 + uy - ux, x1 + ux - uy, y1 + uy + ux, x0 - ux - uy, y0 - uy + ux], z - 0.3, z + h, COR.concreto, { pe: pisoAte(z, z + h) }); }
  const topos = POSTES.map(([x, y]) => {
    const z = alturaNaPlanta(x, y), alto = 7.5; t.naFaixa(y).cilindro('detalhe', x, y, z, 0.14, alto, COR.concreto, { r2: 0.09, lados: 8 });
    t.caixa('detalhe', x - 0.75, x + 0.75, y - 0.05, y + 0.05, z + alto - 0.7, z + alto - 0.58, COR.madeira, { base: true }); t.caixa('detalhe', x, x + 0.4, y - 0.2, y + 0.2, z + alto - 1.6, z + alto - 0.9, COR.chumbo, { base: true });
    return [x, y, z + alto - 0.62];
  });
  for (const [i, j] of FIOS) for (const d of [-0.4, 0, 0.4]) { const [a, b] = [topos[i], topos[j]]; t.naFaixa((a[1] + b[1]) / 2); fio(t, t.ponto(a[0] + d, a[1], a[2]), t.ponto(b[0] + d, b[1], b[2]), 1 + 0.3 * Math.abs(d)); }
  const R = semente(5); VARAIS.forEach((v) => varal(t, v, R));
}
