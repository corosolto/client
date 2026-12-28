/* Invasão do Morro: o que o morador deixou na laje e no pátio. Mesmas medidas e regras de map_invasao_morro_pecas.js. */
import { MATERIA } from './kit_favela_costura.js';
import { C, de, reto } from './map_invasao_morro_pecas.js';
import { sorteDe } from './map_invasao_morro_pincel.js';

const { liso, pilha, madeira } = MATERIA, plastico = de(liso, [0.72, 0.7, 0.64]), vao = de(liso, [0.3, 0.29, 0.27]), courino = de(liso, [0.2, 0.022, 0.026]), costura = de(liso, [0.07, 0.01, 0.012]), pano = de(liso, [0.02, 0.17, 0.08]), mogno = de(madeira, [0.2, 0.085, 0.04]), saco = de(liso, [0.42, 0.34, 0.215]), sacoVelho = de(liso, [0.33, 0.265, 0.17]), telha = de(pilha, [0.42, 0.15, 0.07]);
const semFundo = (cor) => (i) => (i === 0 ? null : cor);
const LADOS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/* Banquinho de plástico: assento com saia, furo no meio e quatro pernas abertas. */
function banco(b, u, v) {
  b.haste([u, v, 0.33], [u, v, 0.43], 0.33, 0.31, plastico); b.haste([u, v, 0.43], [u, v, 0.45], 0.31, 0.27, plastico, 'solido', true); b.face(LADOS.map(([i, j]) => [u + i * 0.045, v + j * 0.018, 0.4515]), C.escuro);
  for (const [i, j] of LADOS) b.haste([u + i * 0.165, v + j * 0.165, 0], [u + i * 0.13, v + j * 0.13, 0.36], 0.05, 0.075, plastico);
}
function mesa(b) {
  b.haste([0, 0, 0.66], [0, 0, 0.735], 0.94, 1, plastico); b.haste([0, 0, 0.735], [0, 0, 0.75], 1, 0.97, plastico, 'solido', true); b.face(LADOS.map(([i, j]) => [i * 0.47, -j * 0.47, 0.67]), vao, 'solido');
  for (const [i, j] of LADOS) b.haste([i * 0.45, j * 0.45, 0], [i * 0.39, j * 0.39, 0.68], 0.05, 0.085, plastico);
  banco(b, 0.68, 0.06); banco(b, -0.67, -0.1);
}

/* Sofá de courino: encosto alto, três almofadas e braços roliços. */
function sofa(b) {
  const rolo = (v0, v1, h0, h1, q) => [[v0, h0], [v1, h0], [v1, h1 - q], [v1 - q * 0.3, h1 - q * 0.3], [v1 - q, h1], [v0 + q, h1], [v0 + q * 0.3, h1 - q * 0.3], [v0, h1 - q]];
  const corpo = (u0, u1, v0, v1, h0, h1, q, r = 0.03) => b.casca([[u0, rolo(v0 + r, v1 - r, h0, h1 - r, q)], [u0 + r, rolo(v0, v1, h0, h1, q)], [u1 - r, rolo(v0, v1, h0, h1, q)], [u1, rolo(v0 + r, v1 - r, h0, h1 - r, q)]], courino);
  for (const u of [-0.95, 0.95]) for (const v of [-0.37, 0.37]) b.haste([u, v, 0], [u, v, 0.1], 0.05, 0.07, C.tabua);
  b.caixa(0, -0.02, 0.09, 2, 0.84, 0.21, courino, 'solido'); corpo(-1.02, 1.02, 0.17, 0.45, 0.12, 0.9, 0.12);
  for (const k of [-1, 0, 1]) { corpo(k * 0.58 - 0.285, k * 0.58 + 0.285, -0.43, 0.2, 0.29, 0.47, 0.06); b.face([[k * 0.58 - 0.24, 0.166, 0.76], [k * 0.58 - 0.24, 0.166, 0.5], [k * 0.58 + 0.24, 0.166, 0.5], [k * 0.58 + 0.24, 0.166, 0.76]].reverse().map(([u, v, h]) => [u, v - 0.004, h]), courino); }
  for (const k of [-0.29, 0.29]) b.recorte({ lado: -1, em: -0.166, a: k - 0.006, z: k + 0.006, h0: 0.47, h1: 0.79, quina: 0 }, costura);
  for (const s of [-1, 1]) corpo(s * 0.95 - 0.1, s * 0.95 + 0.1, -0.45, 0.3, 0.1, 0.62, 0.08);
}

/* Tijolo baiano em fiadas desencontradas, com a de cima pela metade e alguns soltos. */
function tijolos(b, sorte) {
  const s = (i) => sorteDe(sorte * 9 + i, i * 1.7) - 0.5, A = 0.19;
  for (let i = 0; i < 5; i++) b.caixa(s(i) * 0.03, s(i + 9) * 0.03, i * A, 2.17, 1.07, A, semFundo(telha), 'solido');
  for (let i = 0; i < 5; i++) b.caixa(-0.41 + i * 0.295, 0.27 + s(i + 20) * 0.04, 5 * A, 0.285, 0.5, A, semFundo(telha), 'solido');
  for (let i = 0; i < 4; i++) b.caixa(-0.1 + i * 0.295, -0.26 + s(i + 30) * 0.05, 5 * A, 0.285, 0.5, A, semFundo(telha), 'solido');
}

function sinuca(b) {
  for (const u of [-1, 1]) for (const v of [-0.5, 0.5]) { b.haste([u, v, 0], [u, v, 0.5], 0.12, 0.17, mogno); b.haste([u, v, 0.5], [u, v, 0.56], 0.21, 0.21, mogno); }
  b.haste([0, 0, 0.5], [0, 0, 0.82], [2.2, 1.2], [2.36, 1.36], mogno); b.face(LADOS.map(([i, j]) => [i * 1.1, -j * 0.6, 0.5]), C.escura, 'solido');
  b.caixa(0, 0, 0.8, 2.06, 1.06, 0.1, pano, 'solido');
  for (const s of [-1, 1]) { b.caixa(0, s * 0.62, 0.82, 2.4, 0.16, 0.13, mogno, 'solido'); b.caixa(s * 1.12, 0, 0.82, 0.16, 1.08, 0.13, mogno, 'solido'); b.caixa(0, s * 0.525, 0.88, 2, 0.04, 0.05, pano); b.caixa(s * 1.02, 0, 0.88, 0.04, 1, 0.05, pano); }
  for (const u of [-1.02, 0, 1.02]) for (const s of [-1, 1]) b.face(Array.from({ length: 8 }, (_, i) => [u + Math.cos(i * Math.PI / 4) * 0.075, s * 0.535 + Math.sin(i * Math.PI / 4) * 0.075, 0.952]), C.escuro);
}

/* Saco de areia: travesseiro de boca amarrada. Três fiadas, a de cima mais curta. */
function areia(b, sorte) {
  const s = (i) => sorteDe(sorte * 7 + i, i * 2.3) - 0.5, fatia = (v, w, h, a) => [[v - w * 0.4, h], [v + w * 0.4, h], [v + w / 2, h + a * 0.5], [v + w * 0.26, h + a], [v - w * 0.26, h + a], [v - w / 2, h + a * 0.5]];
  for (const [f, n, A] of [[0, 4, 0.36], [1, 4, 0.35], [2, 3, 0.34]]) for (const lado of [-1, 1]) for (let i = 0; i < n; i++) {
    const w = f ? 0.6 : 0.63, k = f * 20 + i * 2 + (lado + 1) / 2, u = (i - (n - 1) / 2) * w + s(k) * 0.05, v = lado * (0.22 - f * 0.03) + s(k + 5) * 0.03, h = [0, 0.33, 0.67][f], L = w * 0.55, tinta = s(k + 11) > 0 ? saco : sacoVelho, dentro = lado > 0 ? 5 : 1, meio = i > 0 && i < n - 1, cor = (q) => (q === 0 || (f < 2 && meio && q === dentro) || (!f && meio && (q === 3 || q === (lado > 0 ? 4 : 2))) ? null : tinta);
    b.casca([[u - L, fatia(v, 0.3, h + 0.08, A * 0.55)], [u - L * 0.72, fatia(v, 0.45, h, A)], [u + L * 0.72, fatia(v, 0.45, h, A * 0.96)], [u + L, fatia(v, 0.3, h + 0.08, A * 0.55)]], cor, 'solido', i ? i === n - 1 && 'fim' : 'inicio', ([a, c, z]) => [(a - u) * 0.9, (c - v) * 1.5, (z - h - A * 0.42) * 2]);
  }
}

export const MOVEIS = { mesa, sofa, tijolos, sinuca, areia };
