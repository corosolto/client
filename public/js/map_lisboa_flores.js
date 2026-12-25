/* Bancas de flores do Rossio. Cada flor é um recorte curvo de kit/flor.cor.webp, posto em cúpula sobre um balde torneado. */
import { PECAS } from './map_lisboa_lugares.js';
import { linear, semente } from './map_lisboa_fachadas.js';

const DEGRAUS = [[0.17, 0.74, 4], [0.62, 0.2, 4], [1.07, -0.38, 3]], TERRA = [0.05, 0.045, 0.03];
/* Casas da folha (4 × 3), quantas flores e o tamanho de cada uma. */
const BUQUES = [{ casas: [0, 1, 1, 0, 0], n: 30, t: 0.155 }, { casas: [4, 5], n: 13, t: 0.25 }, { casas: [2, 3, 3], n: 26, t: 0.175 }];
const soma = (a, b, k) => a.map((v, i) => v + b[i] * k), reta = (v) => { const h = Math.hypot(...v) || 1; return v.map((q) => q / h); };
const vetorial = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const daCasa = (casa, u, v) => [(casa % 4 + 0.01 + u * 0.98) / 4, (Math.floor(casa / 4) + 0.01 + v * 0.98) / 3];

/* Recorte de 2 × 2 quadros, com o miolo para fora e a ponta caída. */
function recorte(t, P, N, centro, frente, giro, lado, casa, cor, copa, quadros = 2) {
  const apoio = Math.abs(frente[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], e = reta(vetorial(apoio, frente)), c = vetorial(frente, e), cs = Math.cos(giro), sn = Math.sin(giro), dir = soma(e.map((v) => v * cs), c, sn), cima = soma(c.map((v) => v * cs), e, -sn);
  const ponto = (i, j) => { const r2 = i * i + j * j, p = soma(soma(soma(centro, dir, i * lado / 2), cima, j * lado / 2), frente, copa * lado * (1 - r2)); return { p: P(...p), n: N(reta(soma(soma(frente, dir, i * 0.7), cima, j * 0.7))), uv: daCasa(casa, (i + 1) / 2, (1 - j) / 2) }; };
  const passo = 2 / quadros; for (let i = -1; i < 1; i += passo) for (let j = -1; j < 1; j += passo) { const q = [ponto(i, j), ponto(i + passo, j), ponto(i + passo, j + passo), ponto(i, j + passo)]; t.quad('flor', q.map((v) => v.p), q.map((v) => v.uv), cor, q.map((v) => v.n)); }
}

function balde(t, P, N, x, y, z, { casas, n, t: lado }, sorte) {
  const L = 16, perfil = [[0.158, 0], [0.212, 0.25], [0.227, 0.262], [0.216, 0.274], [0.234, 0.338], [0.226, 0.352]], tom = 0.92 + sorte() * 0.16;
  for (let k = 0; k + 1 < perfil.length; k++) for (let q = 0; q < L; q++) {
    const [r0, h0] = perfil[k], [r1, h1] = perfil[k + 1], V = (r, h, g) => { const a = g / L * Math.PI * 2, d = [Math.sin(a), 0, Math.cos(a)]; return { p: P(x + d[0] * r, y + h, z + d[2] * r), n: N(reta([d[0] * (h1 - h0), r0 - r1, d[2] * (h1 - h0)])), uv: [0.005 + g / L * 0.99, 0.99 - h / 0.36 * 0.31] }; }, v = [V(r0, h0, q), V(r0, h0, q + 1), V(r1, h1, q + 1), V(r1, h1, q)];
    t.quad('flor', v.map((e) => e.p), v.map((e) => e.uv), [tom * 0.5, tom * 0.54, tom * 0.58].map((c) => c * (k === 0 ? 1 : 1.35)), v.map((e) => e.n));
  }
  t.quad('flor', [P(x - 0.16, y + 0.33, z + 0.16), P(x + 0.16, y + 0.33, z + 0.16), P(x + 0.16, y + 0.33, z - 0.16), P(x - 0.16, y + 0.33, z - 0.16)], [[0.1, 0.9], [0.2, 0.9], [0.2, 0.8], [0.1, 0.8]], TERRA);
  const meio = [x, y + 0.36, z], cupula = (d, r) => [meio[0] + d[0] * r, meio[1] + d[1] * r * 0.86, meio[2] + d[2] * r], R = 0.235;
  for (let k = 0; k < 16; k++) { const a = k * 2.4 + sorte(), alto = -0.12 + (k % 4) * 0.24, d = reta([Math.sin(a), alto, Math.cos(a)]); recorte(t, P, N, cupula(d, R * 1.02), reta([d[0], d[1] + 0.5, d[2]]), sorte() * 1.2 - 0.6 + (alto < 0 ? Math.PI : 0), 0.2, k % 3 ? 7 : 6, [0.72, 0.78, 0.66], 0, 1); }
  for (let k = 0; k < n; k++) {
    const h = 1 - (k + 0.5) / n * 1.06, a = k * 2.39996 + sorte() * 0.25, r = Math.sqrt(Math.max(0, 1 - h * h)), d = [Math.sin(a) * r, h, Math.cos(a) * r], fundo = 0.72 + 0.28 * Math.min(1, h + 0.5), claro = fundo * (0.76 + sorte() * 0.14);
    recorte(t, P, N, cupula(d, R - 0.015 + sorte() * 0.085), reta([d[0], d[1] + 0.12, d[2]]), sorte() * 6.28, lado * (0.88 + sorte() * 0.24), casas[Math.floor(sorte() * casas.length)], [claro, claro, claro], 0.2);
  }
}

/* Banca de flores: degraus de ferro, fundo de tábuas e lona listrada; os baldes são modelos à parte. */
export function armaBancas(t, alturaEm) {
  const VERDE = [1, 1, 1], ESCURO = [0.62, 0.62, 0.62], LISTRAS = [[linear(0x2f6b4a), linear(0xf4ecd8)], [linear(0xa8323c), linear(0xf4ecd8)]];
  PECAS.filter((p) => p.id === 'flores').forEach((p, vez) => {
    t.setor = Math.abs(p.x) < 16 ? 'centro' : p.x < 0 ? 'oeste' : 'leste';
    const y = alturaEm(p.x, p.z), c = Math.cos(p.ang), s = Math.sin(p.ang), P = (x, h, z) => [p.x + x * c + z * s, y + h, p.z - x * s + z * c], N = ([x, h, z]) => [x * c + z * s, h, z * c - x * s], sorte = semente(`banca${vez}`);
    const bloco = (mat, x0, x1, y0, y1, z0, z1, cor = VERDE) => { for (const q of [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]]) t.quad(mat, q.map((v) => P(...v)), [[0, 0], [1, 0], [1, 1], [0, 1]], cor); };
    for (let k = 0; k < 14; k++) bloco('esmalte', -1.36 + k * 0.1943, -1.36 + k * 0.1943 + 0.1943, 0.06, 2.5, -0.885, k % 2 ? -0.815 : -0.807, k % 2 ? VERDE : [0.8, 0.84, 0.8]);
    for (const x of [-0.92, 0, 0.92]) { bloco('esmalte', x - 0.4, x + 0.4, 0.62, 2.22, -0.9, -0.88, [1.5, 1.5, 1.5]); const q = [P(x + 0.36, 0.95, -0.905), P(x - 0.36, 0.95, -0.905), P(x - 0.36, 1.91, -0.905), P(x + 0.36, 1.91, -0.905)]; if (x) t.quad(vez % 2 ? 'azulejo-azul' : 'azulejo-flor', q, [[0, 0.43], [0.32, 0.43], [0.32, 0], [0, 0]]); else t.quad('mural', q, [[0.751, 0.788], [0.999, 0.788], [0.999, 0.002], [0.751, 0.002]]); }
    for (const h of [0.3, 2.4]) bloco('esmalte', -1.38, 1.38, h, h + 0.09, -0.905, -0.785);
    for (const [topo, z0, z1] of DEGRAUS.map(([h, z]) => [h, z - 0.3, z + 0.3])) { bloco('esmalte', -1.36, 1.36, topo - 0.04, topo, z0, z1); bloco('esmalte', -1.34, 1.34, topo - 0.13, topo - 0.04, z1 - 0.05, z1 - 0.02, [0.8, 0.8, 0.8]); for (const x of [-1.33, 0, 1.29]) for (const z of [z0 + 0.02, z1 - 0.06]) bloco('ferro', x, x + 0.04, 0, topo - 0.04, z, z + 0.04, ESCURO); }
    for (const x of [-1.38, 1.34]) { bloco('ferro', x, x + 0.04, 0, 2.86, -0.88, -0.84); bloco('ferro', x, x + 0.04, 0, 2.42, 1.02, 1.06); }
    DEGRAUS.forEach(([topo, meio, quantos], fila) => { for (let k = 0; k < quantos; k++) balde(t, P, N, (k - (quantos - 1) / 2) * (quantos === 4 ? 0.67 : 0.82) + (sorte() - 0.5) * 0.06, topo, meio, BUQUES[(k + fila * 2 + vez) % 3], sorte); });
    const [a, b] = LISTRAS[vez % 2], n = 12, L = 1.52, fundo = -1.02, frente = 1.32, passos = 5, lona = (q) => [2.92 - 0.5 * q - 0.09 * Math.sin(Math.PI * q), fundo + (frente - fundo) * q], uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let k = 0; k < n; k++) {
      const x0 = -L + 2 * L * k / n, x1 = x0 + 2 * L / n, cor = k % 2 ? b : a, tom = (v) => cor.map((w) => w * v);
      for (let j = 0; j < passos; j++) { const [ya, za] = lona(j / passos), [yb, zb] = lona((j + 1) / passos); t.quad('lona', [P(x0, yb, zb), P(x1, yb, zb), P(x1, ya, za), P(x0, ya, za)], uv, tom(0.98)); }
      for (const [z, topo, vira] of [[frente, 2.42, 1], [fundo, 2.92, -1]]) for (let j = 0; j < 5; j++) { const ua = x0 + (x1 - x0) * j / 5, ub = x0 + (x1 - x0) * (j + 1) / 5, h = (q) => topo - 0.13 - 0.09 * Math.sin(Math.PI * q / 5), q = [P(ua, h(j), z), P(ub, h(j + 1), z), P(ub, topo, z), P(ua, topo, z)]; t.quad('lona', vira > 0 ? q : [q[1], q[0], q[3], q[2]], uv, [tom(0.74), tom(0.74), tom(0.9), tom(0.9)]); }
    }
    for (const lado of [-L, L]) for (let k = 0; k < 10; k++) { const cor = k % 2 ? b : a, [ya, za] = lona(k / 10), [yb, zb] = lona((k + 1) / 10), m = (za + zb) / 2, q = [P(lado, ya - 0.14, za), P(lado, (ya + yb) / 2 - 0.23, m), P(lado, yb, zb), P(lado, ya, za)], r = [P(lado, (ya + yb) / 2 - 0.23, m), P(lado, yb - 0.14, zb), P(lado, yb, zb), P(lado, yb, zb)]; for (const v of [q, r]) t.quad('lona', lado < 0 ? v : [v[1], v[0], v[3], v[2]], uv, cor.map((w) => w * 0.82)); }
  });
}
