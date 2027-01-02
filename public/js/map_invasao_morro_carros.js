/* Invasão do Morro: carro e perua parados na rua. Mesmas medidas e regras de map_invasao_morro_pecas.js; a frente é -u. */
import { MATERIA } from './kit_favela_costura.js';
import { C, de } from './map_invasao_morro_pecas.js';

const { lata, liso } = MATERIA, vermelho = de(lata, [0.36, 0.034, 0.026]), vermelhoEscuro = de(lata, [0.2, 0.02, 0.016]), azul = de(lata, [0.035, 0.125, 0.25]), branco = de(lata, [0.62, 0.6, 0.53]), forro = de(liso, [0.02, 0.019, 0.018]), placa = de(liso, [0.34, 0.33, 0.3]);
const espelha = (d) => [...d, ...[...d].reverse().map(([v, h]) => [-v, h])];

/* Vidro e friso que acompanham a lateral inclinada: `perfil` é a parte da seção em que eles encostam. */
const encosta = (b, perfil, lado) => {
  const v = (h) => { for (let i = 0; i + 1 < perfil.length; i++) { const [[a, p], [c, q]] = [perfil[i], perfil[i + 1]]; if (h <= q || i + 2 === perfil.length) return a + (c - a) * Math.max(0, Math.min(1, (h - p) / (q - p || 1))); } };
  return (pts, cor, sobra = 0.006, mais) => { const p = pts.map(([u, h]) => [u, (v(h) + sobra) * lado, h]); return b.face(lado > 0 ? p.reverse() : p, cor, 'detalhe', mais); };
};
const reta = (a, z, h0, h1) => [[a, h0], [z, h0], [z, h1], [a, h1]];
/* Encolhe um contorno na direção do centro: a borracha fica por fora e o vidro por dentro. */
const dentro = (p, k) => { const c = [0, 1].map((e) => p.reduce((s, q) => s + q[e], 0) / p.length); return p.map((q) => q.map((x, e) => x + Math.sign(c[e] - x) * Math.min(k, Math.abs(c[e] - x)))); };
const vidraca = (cola, pts, fundo = 1.2) => { cola(pts, C.escuro); cola(dentro(pts, 0.035), C.rua, 0.012, { sorte: fundo / 4 }); };

/* Sedã quadrado de três volumes. */
function carro(b) {
  const lombo = (m, piso, ombro, topo) => espelha([[m - 0.06, piso], [m, piso + 0.1], [m, ombro - 0.02], [m - 0.025, topo - 0.05], [m - 0.09, topo]]), cor = (i) => (i === 9 ? C.escuro : vermelho);
  const corpo = [[-2, 0.76, 0.33, 0.6, 0.76], [-1.94, 0.82, 0.27, 0.62, 0.8], [-0.86, 0.84, 0.2, 0.64, 0.89], [0.98, 0.84, 0.2, 0.64, 0.91], [1.9, 0.82, 0.27, 0.62, 0.87], [1.98, 0.77, 0.33, 0.6, 0.83]];
  b.casca(corpo.map(([u, ...m]) => [u, lombo(...m)]), cor); b.caixa(0, 0, 0.1, 3.3, 1.3, 0.16, C.escuro, 'solido');
  /* Cabine: coluna fina, para-brisa deitado e teto levemente abaulado. */
  const [H0, H1, B, T] = [0.885, 1.35, 0.755, 0.605], base = [[-0.9, -B], [1.18, -B], [1.18, B], [-0.9, B]], alto = [[-0.3, -T], [0.82, -T], [0.82, T], [-0.3, T]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.face([[...base[i], H0], [...base[j], H0], [...alto[j], H1], [...alto[i], H1]], vermelho, 'solido'); }
  b.haste([0.26, 0, H1], [0.26, 0, 1.4], [1.12, 1.21], [0.92, 0.95], vermelho, 'solido', true);
  for (const lado of [1, -1]) {
    const cola = encosta(b, [[B, H0], [T, H1]], lado), porta = encosta(b, [[0.84, 0.3], [0.84, 0.62], [0.815, 0.85]], lado);
    vidraca(cola, [[-0.7, 0.92], [0.13, 0.92], [0.13, 1.31], [-0.24, 1.31]]); vidraca(cola, [[0.2, 0.92], [0.98, 0.92], [0.77, 1.31], [0.2, 1.31]]);
    for (const u of [-0.76, 0.16, 0.9]) porta(reta(u, u + 0.012, 0.3, 0.84), vermelhoEscuro); porta(reta(-1.88, 1.88, 0.53, 0.56), C.cromo, 0.01); porta(reta(-0.86, 1.02, 0.235, 0.31), C.escuro);
    for (const u of [-0.02, 0.74]) b.caixa(u, 0.838 * lado, 0.73, 0.14, 0.03, 0.025, C.cromo);
    for (const u of [-1.28, 1.26]) { b.caixaDeRoda(u, 0.845, 0.36, 0.3, 0.22, lado); b.roda(u, 0.838, 0.295, lado, 0.2); }
    b.caixa(-0.62, 0.86 * lado, 0.92, 0.09, 0.13, 0.09, C.escuro);
  }
  const deitado = (u0, h0, u1, h1, m0, m1, s) => { const p = [[u0, -m0, h0], [u0, m0, h0], [u1, m1, h1], [u1, -m1, h1]], f = (k, e) => { const c = p.map((q) => q.map((x, i) => x + [s * e, 0, 0.004][i] - (i === 1 ? Math.sign(x) * k : 0))); return s > 0 ? c : c.reverse(); }; b.face(f(0, 0.008), C.escuro); b.face(f(0.04, 0.016), C.rua, 'detalhe', { sorte: 0.3 }); };
  deitado(-0.84, 0.93, -0.36, 1.305, 0.69, 0.56, -1); deitado(1.12, 0.93, 0.87, 1.305, 0.69, 0.56, 1);
  for (const [ponta, em] of [[-1, 2.004], [1, 1.984]]) {
    b.caixa(ponta * 2.01, 0, 0.36, 0.08, 1.64, 0.13, C.escuro); b.caixa(ponta * 2.03, 0, 0.4, 0.05, 1.62, 0.05, C.cromo); b.recorte({ ponta, em: em + 0.004, a: -0.7, z: 0.7, h0: 0.52, h1: 0.71, quina: 0.02 }, C.escuro);
    b.recorte({ ponta, em: em + (ponta < 0 ? 0.052 : 0.074), a: -0.19, z: 0.19, h0: ponta < 0 ? 0.375 : 0.37, h1: 0.48, quina: 0 }, placa);
    for (const v of [-0.55, 0.55]) if (ponta < 0) { b.recorte({ ponta, em: em + 0.01, a: v - 0.14, z: v + 0.14, h0: 0.535, h1: 0.695, quina: 0.03 }, C.farol); } else { b.recorte({ ponta, em: em + 0.01, a: v - 0.15, z: v + 0.15, h0: 0.535, h1: 0.695, quina: 0.015 }, C.lanterna); b.recorte({ ponta, em: em + 0.016, a: v + Math.sign(v) * 0.08 - 0.06, z: v + Math.sign(v) * 0.08 + 0.06, h0: 0.55, h1: 0.61, quina: 0 }, C.pisca); }
  }
  for (let i = 0; i < 4; i++) b.recorte({ ponta: -1, em: 2.014, a: -0.38, z: 0.38, h0: 0.545 + i * 0.038, h1: 0.555 + i * 0.038, quina: 0 }, C.aro);
}

/* Perua de duas cores, cantos redondos e fileira de janelas. */
function kombi(b) {
  const D = [[0.7, 0.24], [0.84, 0.34], [0.87, 0.7], [0.865, 1.06], [0.835, 1.13], [0.765, 1.62], [0.67, 1.8], [0.4, 1.9]], seccao = (k, dy = 0) => espelha(D.map(([v, h]) => [v * k, h > 1.7 ? h - dy : h])), cor = (i) => (i === 15 ? C.escuro : i < 3 || (i > 11 && i < 15) || i < 0 ? azul : branco);
  b.casca([[-2.18, seccao(0.88, 0.12)], [-2.1, seccao(0.955, 0.05)], [-1.92, seccao(1)], [1.94, seccao(1)], [2.1, seccao(0.955, 0.05)], [2.18, seccao(0.88, 0.12)]], cor); b.caixa(0, 0, 0.14, 3.6, 1.3, 0.16, C.escuro, 'solido');
  for (const lado of [1, -1]) {
    const cola = encosta(b, D.slice(4, 6), lado), chapa = encosta(b, D.slice(1, 5), lado);
    for (const [a, z] of [[-1.86, -1.02], [-0.92, -0.04], [0.06, 0.94], [1.04, 1.9]]) vidraca(cola, [[a + 0.06, 1.17], [z - 0.06, 1.17], [z, 1.23], [z, 1.55], [z - 0.06, 1.61], [a + 0.06, 1.61], [a, 1.55], [a, 1.23]], 1.5);
    chapa(reta(-1.92, 1.94, 1.05, 1.085), C.cromo, 0.008); for (const u of [-1.9, -0.98, 0, 0.99]) chapa(reta(u, u + 0.012, 0.4, 1.04), C.azul, 0.005);
    for (const u of [-1.12, -0.14]) b.caixa(u, 0.88 * lado, 0.92, 0.14, 0.03, 0.025, C.cromo);
    for (let i = 0; i < 5; i++) chapa(reta(1.52 + i * 0.07, 1.555 + i * 0.07, 0.86, 1), C.escuro);
    for (const u of [-1.35, 1.32]) { b.caixaDeRoda(u, 0.874, 0.37, 0.32, 0.26, lado); b.roda(u, 0.868, 0.31, lado, 0.2); }
  }
  for (const ponta of [-1, 1]) {
    const em = 2.184; b.caixa(ponta * 2.17, 0, 0.36, 0.09, 1.7, 0.14, branco); const cima = seccao(0.88, 0.12).filter(([, h]) => h > 1.05).map(([v, h]) => [ponta * 2.183, v, h]); b.face(ponta > 0 ? cima : cima.reverse(), branco); b.recorte({ ponta, em, a: -0.77, z: 0.77, h0: 1.05, h1: 1.085, quina: 0 }, C.cromo);
    if (ponta < 0) for (const s of [-1, 1]) b.janela({ ponta, em, a: s < 0 ? -0.69 : 0.02, z: s < 0 ? -0.02 : 0.69, h0: 1.16, h1: 1.61, quina: 0.08 }, 1.5); else b.janela({ ponta, em, a: -0.6, z: 0.6, h0: 1.17, h1: 1.58, quina: 0.1 }, 1.5);
    for (const v of [-0.56, 0.56]) if (ponta < 0) { b.recorte({ ponta, em: em + 0.004, a: v - 0.13, z: v + 0.13, h0: 0.66, h1: 0.92, quina: 0.09 }, C.cromo); b.recorte({ ponta, em: em + 0.01, a: v - 0.1, z: v + 0.1, h0: 0.69, h1: 0.89, quina: 0.07 }, C.farol); } else b.recorte({ ponta, em: em + 0.006, a: v - 0.06, z: v + 0.06, h0: 0.66, h1: 0.92, quina: 0.04 }, C.lanterna);
    b.recorte({ ponta, em: em + 0.006, a: -0.19, z: 0.19, h0: 0.56, h1: 0.68, quina: 0 }, placa);
  }
}

export const CARROS = { carro, kombi };
