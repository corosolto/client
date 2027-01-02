/* Invasão do Morro: as peças grandes, desenhadas em metros a partir do centro da base: `u` no comprido, `v` na largura e `h` para cima.
   Cada peça enche a caixa de MEDIDAS e para tiro onde a caixa parava; friso, vidro e ferragem são só desenho. */
import { MATERIA } from './kit_favela_costura.js';

const { lata, vidro, madeira, liso, concreto, roda } = MATERIA;
export const de = (m, c) => Object.assign(c, { m });
export const C = {
  ocre: de(lata, [0.5, 0.31, 0.05]), ocreEscuro: de(lata, [0.36, 0.21, 0.035]), faixa: de(lata, [0.028, 0.026, 0.024]), sucata: de(lata, [0.46, 0.27, 0.045]), turquesa: de(lata, [0.1, 0.27, 0.26]), telhaVelha: de(lata, [0.3, 0.075, 0.04]), ferro: de(lata, [0.055, 0.048, 0.042]),
  creme: de(lata, [0.6, 0.5, 0.33]), menta: de(lata, [0.25, 0.44, 0.31]), azul: de(lata, [0.03, 0.09, 0.24]), oliva: de(lata, [0.13, 0.14, 0.06]),
  roda: de(roda, [0.21, 0.2, 0.185]), aro: de(lata, [0.12, 0.11, 0.1]), cromo: de(liso, [0.5, 0.49, 0.47]), escuro: de(liso, [0.01, 0.01, 0.01]), lanterna: de(liso, [0.3, 0.02, 0.012]), pisca: de(liso, [0.5, 0.17, 0.02]), farol: de(liso, [0.55, 0.53, 0.46]),
  rua: de(vidro, [0.3, 0.17, 0.09]), travessa: de(liso, [0.27, 0.18, 0.1]), tabua: de(madeira, [0.17, 0.115, 0.07]), escura: de(madeira, [0.1, 0.055, 0.03]), clara: de(madeira, [0.3, 0.2, 0.115]), cal: de(concreto, [0.56, 0.54, 0.5]),
};
const VOLTA = Math.PI * 2;

/* `P(u, v, h)` dá o ponto no jogo; `piso` é o chão em volta, para a sujeira do pé. */
export function bancada(t, P, piso, sorte) {
  const b = {
    /* `mais` troca a sorte da face. A medida é a da face inteira, também nos triângulos em que ela é cortada. */
    face(pts, cor, tipo = 'detalhe', mais) {
      const m = mais?.eixos ? mais : { ...medida(pts), sorte, ...mais }, n = pts.length;
      if (n > 4) { for (let i = 1; i + 1 < n; i++) b.face([pts[0], pts[i], pts[i + 1]], cor, tipo, m); return b; }
      const o = P(0, 0, 0), gira = (v) => { const q = P(...v).map((x, i) => x - o[i]), l = Math.hypot(...q) || 1; return q.map((x) => x / l); };
      if (magra(pts)) return b;
      const [[a, w, volta], [c, d]] = m.eixos; t.quad(tipo, pts.map((p) => P(...p)), cor, { pe: piso, sorte: m.sorte, u: pts.map((p) => (volta ? a + w - p[m.x] : p[m.x] - a)), w, v: pts.map((p) => p[m.y] - c), d, n: m.normal && pts.map((p) => gira(m.normal(p))) }); return b;
    },
    caixa(u, v, h, w, d, a, cor, tipo = 'detalhe', fundo = true) { return b.casca([[u - w / 2, reto(v - d / 2, v + d / 2, h, h + a)], [u + w / 2, reto(v - d / 2, v + d / 2, h, h + a)]], cor, tipo, fundo); },
    /* Seções [u, [[v, h], ...]] no sentido anti-horário de quem olha de +u. `cor` pode mudar por aresta da seção; `pontas` 'inicio' ou 'fim' fecha só uma. */
    casca(secoes, cor, tipo = 'solido', pontas = true, normal = undefined) {
      const tinta = typeof cor === 'function' ? cor : () => cor;
      for (let k = 0; k + 1 < secoes.length; k++) {
        const [u0, a] = secoes[k], [u1, z] = secoes[k + 1], n = a.length;
        for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = tinta(i); if (c) b.face([[u1, ...z[i]], [u0, ...a[i]], [u0, ...a[j]], [u1, ...z[j]]], c, tipo, normal && { normal }); }
      }
      if (pontas) { const [u0, a] = secoes[0], [u1, z] = secoes.at(-1), c = tinta(-1), x = normal && { normal }; if (pontas !== 'fim') b.face([...a].reverse().map((p) => [u0, ...p]), c, tipo, x); if (pontas !== 'inicio') b.face(z.map((p) => [u1, ...p]), c, tipo, x); }
      return b;
    },
    /* Haste de quatro lados do ponto `a` ao ponto `z`, com grossura em cada ponta. Serve de perna, travessa e tronco. */
    haste(a, z, ga, gz, cor, tipo = 'solido', tampa = false) {
      const canto = ([u, v, h], [g, l = g]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [u + i * g / 2, v + j * l / 2, h]), p = canto(a, [ga].flat()), q = canto(z, [gz].flat());
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.face([p[i], p[j], q[j], q[i]], cor, tipo); }
      if (tampa) b.face(q, cor, tipo); return b;
    },
    /* Recorte de canto quebrado colado numa lateral (`lado` 1 ou -1 em v) ou numa ponta (`ponta` 1 ou -1 em u). */
    recorte({ lado, ponta, em, a, z, h0, h1, quina = 0.06, mais }, cor) {
      const q = Math.min(quina, (z - a) / 3, (h1 - h0) / 3), c = q ? [[a + q, h0], [z - q, h0], [z, h0 + q], [z, h1 - q], [z - q, h1], [a + q, h1], [a, h1 - q], [a, h0 + q]] : [[a, h0], [z, h0], [z, h1], [a, h1]], s = lado || ponta, p = c.map(([x, h]) => (lado ? [x, em * lado, h] : [em * ponta, x, h]));
      return b.face(lado ? (s > 0 ? p.reverse() : p) : (s > 0 ? p : p.reverse()), cor, 'detalhe', mais);
    },
    janela(o, fundura = 2.3) {
      const e = 0.05; b.recorte(o, C.escuro);
      return b.recorte({ ...o, em: o.em + 0.008, a: o.a + e, z: o.z - e, h0: o.h0 + e, h1: o.h1 - e, mais: { sorte: fundura / 4 } }, C.rua);
    },
    /* Roda em pé na lateral `lado`, com a face de fora em `v`. O disco é medido inteiro, e a banda leva no quarto número o metro em volta dela. */
    roda(u, v, r, lado, largura = 0.26, N = 14) {
      const c = Array.from({ length: N }, (_, i) => [Math.cos(i / N * VOLTA), Math.sin(i / N * VOLTA)]), disco = { eixos: [[u - r, 2 * r], [0, 2 * r]], x: 0, y: 2, sorte: 1 }, banda = { eixos: [[lado > 0 ? v - largura : -v, largura], [0, VOLTA * r]], x: 1, y: 3, sorte: 0 };
      const anel = (r0, v0, r1, v1, m) => { for (let i = 0; i < N; i++) { const p = (j, k, w) => [u + c[j % N][0] * k, w * lado, r + c[j % N][1] * k, VOLTA * r * j / N], f = [p(i, r0, v0), p(i, r1, v1), p(i + 1, r1, v1), p(i + 1, r0, v0)]; b.face(lado > 0 ? f : f.reverse(), C.roda, 'detalhe', m); } };
      anel(r, v, r * 0.62, v + 0.06, disco); anel(r * 0.62, v + 0.06, r * 0.5, v + 0.016, disco); anel(r * 0.5, v + 0.016, r * 0.2, v + 0.036, disco); anel(r * 0.2, v + 0.036, r * 0.02, v + 0.055, disco); anel(r, v - largura, r, v, banda); return b;
    },
    /* Vão escuro da roda, cortado na barra da saia. */
    caixaDeRoda(u, em, r, hr, barra, lado) {
      const a0 = Math.asin(Math.max(-1, (barra - hr) / r)), p = Array.from({ length: 11 }, (_, i) => { const a = a0 + (Math.PI - 2 * a0) * i / 10; return [u + Math.cos(a) * r, em * lado, hr + Math.sin(a) * r]; });
      return b.face(lado > 0 ? p.reverse() : p, C.escuro);
    },
    tampa(u, v, h, r, a, cor, N = 16) {
      const c = Array.from({ length: N }, (_, i) => [Math.cos(i / N * VOLTA), Math.sin(i / N * VOLTA)]);
      for (let i = 0; i < N; i++) { const [x, y] = c[i], [w, z] = c[(i + 1) % N], q = (k, X, Y, H) => [u + X * r * k, v + Y * r * k, H]; b.face([q(0.92, x, y, h), q(0.92, w, z, h), q(1, w, z, h + a * 0.75), q(1, x, y, h + a * 0.75)], cor); b.face([q(1, x, y, h + a * 0.75), q(1, w, z, h + a * 0.75), q(0.75, w, z, h + a), q(0.75, x, y, h + a)], cor); b.face([q(0.75, x, y, h + a), q(0.75, w, z, h + a), [u, v, h + a * 1.1]], cor); }
      return b;
    },
  };
  return b;
}
export const reto = (v0, v1, h0, h1) => [[v0, h0], [v1, h0], [v1, h1], [v0, h1]];
const magra = (p) => { const q = p[3] || p[2], [a, b, c, d, e, f] = [0, 1, 2].flatMap((k) => [p[2][k] - p[0][k], q[k] - p[1][k]]); return Math.hypot(c * f - e * d, e * b - a * f, a * d - c * b) < 1e-6; };
/* Em que eixos a face corre, com origem e tamanho. Vista de fora, a medida cresce para a direita, como nas paredes da costura. */
function medida(pts) {
  const lado = (k) => { const x = pts.map((p) => p[k]), a = Math.min(...x); return [a, Math.max(Math.max(...x) - a, 1e-3)]; }, [a, b, c] = pts, n = [0, 1, 2].map((k) => { const i = (k + 1) % 3, j = (k + 2) % 3; return (b[i] - a[i]) * (c[j] - a[j]) - (b[j] - a[j]) * (c[i] - a[i]); }), q = n.map(Math.abs);
  if (q[2] > q[0] && q[2] > q[1]) return { x: 0, y: 1, eixos: [lado(0), lado(1)] };
  const x = q[1] >= q[0] ? 0 : 1; return { x, y: 2, eixos: [[...lado(x), x ? n[0] < 0 : n[1] > 0], lado(2)] };
}

/* Ônibus de linha parado. A frente é -u, com as portas do lado +v. */
function onibus(b) {
  const seccao = (m, teto = 0) => { const d = [[m, 0.32], [m, 0.95], [m, 1.38], [m, 1.72], [m, 2.62], [m - 0.05, 2.86 - teto], [m - 0.25, 3 - teto]]; return [...d, ...[...d].reverse().map(([v, h]) => [-v, h])]; };
  const cor = (i) => (i === 2 || i === 10 ? C.faixa : i === 13 ? C.escuro : C.ocre);
  b.casca([[-5.49, seccao(1.1, 0.1)], [-5.36, seccao(1.19, 0.03)], [-5.12, seccao(1.22)], [5.15, seccao(1.22)], [5.39, seccao(1.19, 0.03)], [5.49, seccao(1.1, 0.1)]], cor);
  b.caixa(0, 0, 0.12, 9.6, 1.9, 0.22, C.escuro, 'solido');
  for (const lado of [1, -1]) {
    const em = 1.226, porta = lado > 0 ? [[-5.02, -4.32], [0.02, 1.1]] : [];
    for (const u of [-3.62, 2.5]) { b.caixaDeRoda(u, em, 0.6, 0.5, 0.32, lado); b.roda(u, em - 0.005, 0.49, lado); b.roda(u, 0.86, 0.49, -lado, 0.02); }
    b.janela({ lado, em, a: -5.06, z: -4.34, h0: lado > 0 ? 0.42 : 1.42, h1: 2.56 });
    for (let i = 0; i < 7; i++) { const a = -4.18 + i * 1.34; if (porta.some(([p, q]) => a + 0.6 > p && a + 0.6 < q)) continue; b.janela({ lado, em, a, z: a + 1.22, h0: 1.75, h1: 2.58, quina: 0.1 }); }
    if (lado > 0) { b.janela({ lado, em, a: 0, z: 0.6, h0: 0.42, h1: 2.56 }); b.janela({ lado, em, a: 0.6, z: 1.18, h0: 0.42, h1: 2.56 }); }
    /* Friso da saia, emenda de chapa, tampa do motor e luz de lado. */
    for (const [a, z] of [[-5.1, -4.25], [-3, 1.88], [3.12, 5.1]]) b.recorte({ lado, em, a, z, h0: 0.93, h1: 0.965, quina: 0 }, C.faixa);
    for (const u of [-2.9, -1.52, -0.16, 1.2, 3.4, 4.7]) b.recorte({ lado, em, a: u, z: u + 0.012, h0: 0.34, h1: 1.37, quina: 0 }, C.ocreEscuro);
    b.recorte({ lado, em, a: -0.1, z: 1.1, h0: 0.63, h1: 0.642, quina: 0 }, C.ocreEscuro);
    for (const u of [-1.9, 0.4, 4.9]) b.recorte({ lado, em, a: u, z: u + 0.12, h0: 0.72, h1: 0.77, quina: 0 }, C.pisca);
  }
  for (const [ponta, h0, h1] of [[-1, 1.42, 2.6], [1, 1.75, 2.5]]) {
    const em = 5.496; b.janela({ ponta, em, a: -1, z: ponta < 0 ? -0.01 : 1, h0, h1 }); if (ponta < 0) b.janela({ ponta, em, a: 0.01, z: 1, h0, h1 });
    b.recorte({ ponta, em, a: -0.8, z: 0.8, h0: 2.63, h1: 2.86 }, C.escuro); b.recorte({ ponta, em, a: -1.08, z: 1.08, h0: 1.2, h1: 1.38, quina: 0 }, C.faixa);
    b.caixa(ponta * 5.5, 0, 0.3, 0.1, 2.26, 0.26, C.faixa);
    for (const v of [-0.86, 0.86]) { b.recorte({ ponta, em, a: v - 0.17, z: v + 0.17, h0: 0.7, h1: 0.92 }, C.escuro); b.recorte({ ponta, em: em + 0.006, a: v - 0.13, z: v + 0.13, h0: 0.735, h1: 0.885 }, ponta < 0 ? C.farol : C.lanterna); }
  }
  for (let i = 0; i < 5; i++) b.recorte({ ponta: 1, em: 5.496, a: -0.55, z: 0.55, h0: 0.62 + i * 0.09, h1: 0.66 + i * 0.09, quina: 0 }, C.escuro);
  for (const u of [-2.4, 2.2]) b.caixa(u, 0, 3, 0.75, 0.7, 0.07, C.ocreEscuro);
}

/* Blindado de sucata: baú remendado, duas portas de geladeira atrás (-u) e cabine com chapa na frente. */
function sucata(b) {
  const traseira = 2.84, em = 1.19;
  b.casca([[-traseira, reto(-1.18, 1.18, 0.62, 2.55)], [1.35, reto(-1.18, 1.18, 0.62, 2.55)]], C.sucata); b.caixa(-0.74, 0, 2.55, 4.3, 2.46, 0.05, C.ocreEscuro, 'solido');
  b.caixa(0, 0, 0.3, 5.7, 1.5, 0.32, C.escuro, 'solido'); b.caixa(-2.98, 0, 0.42, 0.28, 2.44, 0.14, C.ferro, 'solido');
  /* Cabine: chapa em volta, fresta para olhar e capô curto. */
  b.casca([[1.35, reto(-1.12, 1.12, 0.6, 2.3)], [2.05, reto(-1.12, 1.12, 0.6, 2.3)], [2.42, reto(-1.05, 1.05, 0.6, 1.68)], [3, reto(-1, 1, 0.6, 1.5)]], C.oliva); b.caixa(3.04, 0, 0.42, 0.12, 2.3, 0.3, C.ferro, 'solido');
  for (let i = 0; i < 6; i++) b.recorte({ ponta: 1, em: 3.006, a: -0.6, z: 0.6, h0: 0.82 + i * 0.09, h1: 0.86 + i * 0.09, quina: 0 }, C.escuro);
  b.face([[2.1, -0.95, 2.235], [2.1, 0.95, 2.235], [2.4, 0.95, 1.73], [2.4, -0.95, 1.73]].map(([u, v, h]) => [u + 0.012, v, h + 0.008]).reverse(), C.rua, 'detalhe', { sorte: 0.35 });
  for (const v of [-0.78, 0.78]) { b.recorte({ ponta: 1, em: 3.006, a: v - 0.13, z: v + 0.13, h0: 0.92, h1: 1.16, quina: 0.08 }, C.farol); b.caixa(2.25, v * 0.5, 1.98, 0.42, 0.05, 0.05, C.ferro); }
  for (const lado of [1, -1]) {
    for (const u of [-1.95, 2.1]) { b.caixaDeRoda(u, u > 0 ? 1.126 : em, 0.62, 0.56, 0.6, lado); b.roda(u, em - 0.01, 0.52, lado); }
    /* Remendos: chapa dobrada, porta velha com vigia de máquina de lavar, e madeira por cima. */
    const placas = [[-2.76, -2.05, 1.45, 2.5, C.ocreEscuro], [-2.7, -2.12, 1.18, 1.42, C.telhaVelha], [-2.02, -1.45, 1.18, 1.7, C.telhaVelha], [-2.04, -1.2, 1.66, 2.48, C.sucata], [-1.42, -0.62, 0.7, 2.05, C.turquesa], [-0.6, 0.2, 1.1, 2.5, C.ocreEscuro], [0.22, 1.28, 0.7, 1.55, C.creme], [0.18, 1.3, 1.58, 2.46, C.sucata]];
    placas.forEach(([a, z, h0, h1, cor], i) => { const s = 0.012 + 0.008 * (i % 3); b.casca([[a, reto(em * lado - s, em * lado + s, h0, h1)], [z, reto(em * lado - s, em * lado + s, h0 + 0.02 * (i % 2), h1 - 0.03 * (i % 3))]], cor, 'detalhe'); });
    const vigia = (r, s, cor) => b.face(Array.from({ length: 14 }, (_, i) => { const a = -lado * i / 14 * VOLTA; return [-1.02 + Math.cos(a) * r, (em + s) * lado, 1.42 + Math.sin(a) * r]; }), cor, 'detalhe', { sorte: 0.1 });
    vigia(0.33, 0.05, C.cromo); vigia(0.25, 0.056, C.escuro); vigia(0.2, 0.062, C.rua);
    for (const [u, h, w, a] of [[-1.62, 2.02, 1.15, 0.12], [-2.28, 1.12, 0.95, 0.13], [0.35, 1.02, 1.5, 0.13]]) b.caixa(u, (em + 0.045) * lado, h, w, 0.06, a, C.tabua);
    for (const u of [-1.44, 0.2]) b.caixa(u, (em + 0.03) * lado, 0.72, 0.07, 0.05, 1.78, C.ferro);
    b.janela({ lado, em: 1.13, a: 1.46, z: 1.95, h0: 1.58, h1: 2.1 }, 1.4);
  }
  /* Portas de geladeira: borracha escura em volta, dobradiça de fora e puxador no meio. */
  for (const [v, cor, s] of [[0.57, C.creme, 1], [-0.57, C.menta, -1]]) {
    b.recorte({ ponta: -1, em: traseira + 0.006, a: v - 0.52, z: v + 0.52, h0: 0.84, h1: 2.46, quina: 0.03 }, C.ferro);
    const porta = (e, r) => [[v - 0.47 + e, 0.9 + e + r], [v - 0.47 + e + r, 0.9 + e], [v + 0.47 - e - r, 0.9 + e], [v + 0.47 - e, 0.9 + e + r], [v + 0.47 - e, 2.4 - e - r], [v + 0.47 - e - r, 2.4 - e], [v - 0.47 + e + r, 2.4 - e], [v - 0.47 + e, 2.4 - e - r]];
    b.casca([[-traseira - 0.1, porta(0.025, 0.06)], [-traseira - 0.075, porta(0, 0.07)], [-traseira, porta(0, 0.07)]], cor, 'detalhe');
    b.caixa(-traseira - 0.106, v, 1.92, 0.02, 0.44, 0.24, cor); for (let i = 0; i < 4; i++) b.recorte({ ponta: -1, em: traseira + 0.118, a: v - 0.2, z: v + 0.2, h0: 1.94 + i * 0.03, h1: 1.947 + i * 0.03, quina: 0 }, C.ferro);
    for (const h of [1.12, 2.16]) b.caixa(-traseira - 0.1, v + s * 0.44, h, 0.05, 0.26, 0.055, C.cromo);
    b.caixa(-traseira - 0.13, v - s * 0.31, 1.52, 0.03, 0.3, 0.035, C.cromo); b.caixa(-traseira - 0.11, v - s * 0.4, 1.5, 0.05, 0.1, 0.075, C.cromo);
    b.recorte({ ponta: -1, em: traseira + 0.01, a: v + s * 0.33 - 0.15, z: v + s * 0.33 + 0.15, h0: 0.65, h1: 0.81, quina: 0.02 }, C.lanterna);
  }
  for (const [u, v, r] of [[-1.6, 0.35, 0.56], [-0.42, -0.3, 0.5]]) b.tampa(u, v, 2.6, r, 0.17, C.azul);
}

/* Barreira de concreto caiada: pé largo, costas finas e dois vãos de empilhadeira. */
function barreira(b) {
  const s = (z0, k = 1) => [[-0.3 * k, z0], [0.3 * k, z0], [0.3 * k, 0.1], [0.17 * k, 0.36], [0.115 * k, 0.97], [0.085 * k, 1], [-0.085 * k, 1], [-0.115 * k, 0.97], [-0.17 * k, 0.36], [-0.3 * k, 0.1]];
  b.casca([[-1.3, s(0, 0.9)], [-1.26, s(0)], [-0.86, s(0)], [-0.86, s(0.09)], [-0.44, s(0.09)], [-0.44, s(0)], [0.44, s(0)], [0.44, s(0.09)], [0.86, s(0.09)], [0.86, s(0)], [1.26, s(0)], [1.3, s(0, 0.9)]], C.cal);
}
/* Caixa de tábua. Com `ripas` a tábua é geometria sobre fundo escuro; sem, é a própria face, com moldura e travessa. */
function engradado(b, u, v, h, w, d, a, { ripas = 0, cor = C.tabua } = {}) {
  b.caixa(u, v, h, w - 0.03, d - 0.03, a - 0.01, ripas ? C.escura : C.tabua, 'solido');
  for (const lado of [1, 0]) for (const s of [1, -1]) {
    const m = (lado ? w : d) / 2, g = ripas ? 0.055 : 0.1, c = lado ? u : v, em = lado ? d / 2 + s * v : w / 2 + s * u, ripa = (x0, x1, h0, h1, k = 0) => b.recorte({ ...(lado ? { lado: s } : { ponta: s }), em: em + k, a: c + x0, z: c + x1, h0: h + h0, h1: h + h1, quina: 0 }, cor);
    if (ripas) for (let i = 0; i < ripas; i++) ripa(-m, m, a * (i + 0.12) / ripas, a * (i + 0.86) / ripas);
    else {
      ripa(-m, m, 0, 0.12); ripa(-m, m, a - 0.12, a);
      const p = [[-m + 0.1, 0.12], [-m + 0.2, 0.12], [m - 0.1, a - 0.22], [m - 0.1, a - 0.12], [m - 0.2, a - 0.12], [-m + 0.1, 0.22]].map(([q, g]) => (lado ? [c + q, (em + 0.003) * s, h + g] : [(em + 0.003) * s, c + q, h + g])); b.face(!!lado === s > 0 ? p.reverse() : p, C.travessa);
    }
    ripa(-m, -m + g, 0, a, 0.006); ripa(m - g, m, 0, a, 0.006);
  }
}
/* Balcão do galpão com engradados em cima: enche a caixa de 1,7 m que segura bala. */
export function balcao(b) {
  b.caixa(0, 0, 0, 2.34, 0.84, 1.02, C.tabua, 'solido'); b.caixa(0, 0, 1.02, 2.4, 0.9, 0.05, C.clara, 'solido');
  for (const lado of [1, -1]) { b.recorte({ lado, em: 0.426, a: -1.17, z: 1.17, h0: 0, h1: 0.1, quina: 0 }, C.escura); for (const u of [-1.17, -0.42, 0.32, 1.07]) b.recorte({ lado, em: 0.43, a: u, z: u + 0.1, h0: 0.1, h1: 1.02, quina: 0 }, C.escura); }
  for (const h of [1.07, 1.385]) for (const u of [-0.79, 0, 0.79]) engradado(b, u, 0, h, 0.77, 0.8, 0.31, { ripas: 3, cor: (h > 1.2) === (u === 0) ? C.clara : C.tabua });
}

export const DESENHO = { bus: onibus, blindado: sucata, jersey: barreira, caixote: (b) => engradado(b, 0, 0, 0, 1.2, 1.2, 1.2, { cor: C.clara }) };
