/* Monumentos do Rossio: Teatro D. Maria II, Arco do Bandeira, coluna de D. Pedro IV e as duas fontes. */
import * as THREE from 'three';
import { TEATRO, BIOMBO, ARCO, FONTES, COLUNA, COLUNATA } from './map_lisboa_lugares.js';
import { face, linear, LADRILHO } from './map_lisboa_fachadas.js';
import { VAOS } from './map_lisboa_vaos.js';

const PEDRA = [1, 1, 1], LISA = [0.97, 0.92, 0.84], CREME = linear(0xf4e7c6), SALAO = linear(0xefdcb4);
const TEJO = [[0.001, 0.998], [0.749, 0.998], [0.749, 0.002], [0.001, 0.002]], FLORES = [[0.751, 0.788], [0.999, 0.788], [0.999, 0.002], [0.751, 0.002]];

/* Sólido de revolução: `perfil` é [raio, y] de baixo para cima, com normal suave na volta. */
export function torno(t, mat, x, z, perfil, lados, cor = PEDRA, m = LADRILHO[mat] || 1) {
  for (let i = 0; i + 1 < perfil.length; i++) {
    const [r0, y0] = perfil[i], [r1, y1] = perfil[i + 1], dr = r1 - r0, dy = y1 - y0, h = Math.hypot(dr, dy) || 1, ny = -dr / h, nh = dy / h;
    if (h < 1e-6) continue;
    for (let k = 0; k < lados; k++) {
      const a = k / lados * Math.PI * 2, b = (k + 1) / lados * Math.PI * 2, P = (r, y, g) => [x + Math.sin(g) * r, y, z + Math.cos(g) * r], N = (g) => [Math.sin(g) * nh, ny, Math.cos(g) * nh], volta = Math.max(r0, r1) / m;
      t.quad(mat, [P(r0, y0, a), P(r0, y0, b), P(r1, y1, b), P(r1, y1, a)], [[a * volta, -y0 / m], [b * volta, -y0 / m], [b * volta, -(y1 + Math.abs(dr)) / m], [a * volta, -(y1 + Math.abs(dr)) / m]], cor, [N(a), N(b), N(b), N(a)]);
    }
  }
}

/* Tubo de seção redonda ao longo de `pontos`. */
function tubo(t, mat, pontos, r, lados, cor) {
  const eixo = new THREE.Vector3(), lado = new THREE.Vector3(), alto = new THREE.Vector3(), aneis = pontos.map((p, k) => {
    const a = pontos[Math.max(0, k - 1)], b = pontos[Math.min(pontos.length - 1, k + 1)]; eixo.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    lado.set(-eixo.z, 0, eixo.x); if (lado.lengthSq() < 1e-6) lado.set(1, 0, 0); lado.normalize(); alto.crossVectors(lado, eixo);
    return Array.from({ length: lados + 1 }, (_, i) => { const g = i / lados * Math.PI * 2, n = [0, 1, 2].map((q) => lado.getComponent(q) * Math.cos(g) + alto.getComponent(q) * Math.sin(g)); return { n, p: p.map((v, q) => v + n[q] * r) }; });
  });
  for (let k = 0; k + 1 < aneis.length; k++) for (let i = 0; i < lados; i++) { const q = [aneis[k][i], aneis[k][i + 1], aneis[k + 1][i + 1], aneis[k + 1][i]]; t.quad(mat, q.map((v) => v.p), [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], cor, q.map((v) => v.n)); }
}

function lustre(t, x, z, teto) {
  const volta = (R, y, n) => Array.from({ length: n + 1 }, (_, k) => [x + Math.sin(k / n * Math.PI * 2) * R, y, z + Math.cos(k / n * Math.PI * 2) * R]);
  tubo(t, 'ferro', [[x, 5.15, z], [x, teto, z]], 0.018, 6, PEDRA);
  torno(t, 'ouro', x, z, [[0, 4.02], [0.05, 4.06], [0.03, 4.12], [0.13, 4.22], [0.17, 4.34], [0.12, 4.46], [0.05, 4.54], [0.09, 4.62], [0.05, 4.7], [0.04, 4.98], [0.09, 5.06], [0.03, 5.18]], 18, PEDRA);
  for (const [R, y, n] of [[1, 4.36, 12], [0.56, 4.82, 8]]) {
    tubo(t, 'ouro', volta(R, y, 32), 0.026, 6, PEDRA); tubo(t, 'ouro', volta(R, y - 0.07, 32), 0.012, 4, PEDRA);
    for (let k = 0; k < n; k++) {
      const a = (k + 0.5) / n * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a), em = (r, h) => [x + sx * r, h, z + cz * r];
      if (k % 2) tubo(t, 'ouro', [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((s) => em(0.08 + (R - 0.08) * s, y - 0.16 * Math.sin(Math.PI * s) * (1 - 0.4 * s))), 0.014, 6, PEDRA);
      const [px, , pz] = em(R, y); torno(t, 'ouro', px, pz, [[0.015, y + 0.02], [0.055, y + 0.06], [0.06, y + 0.08], [0.024, y + 0.08]], 10, PEDRA); torno(t, 'lona', px, pz, [[0.022, y + 0.08], [0.022, y + 0.2], [0, y + 0.2]], 8, LISA); torno(t, 'luz', px, pz, [[0.008, y + 0.2], [0.024, y + 0.235], [0.018, y + 0.27], [0, y + 0.32]], 8);
    }
  }
}

/* Forro de caixotões. A normal é toda para baixo: a luz de fora não risca a lateral das vigas. */
function forro(t, x0, x1, z0, z1, y) {
  const BAIXO = [0, -1, 0], tinta = linear(0xfaf6ea), tom = (k) => tinta.map((v) => v * k), nx = 8, nz = 5, X = (k) => x0 + (x1 - x0) * k / nx, Z = (k) => z0 + (z1 - z0) * k / nz, viga = 0.15, fundura = 0.3, borda = 0.42;
  const chapa = (mat, a, b, c, d, h, cor) => t.quad(mat, [[a, h, c], [b, h, c], [b, h, d], [a, h, d]], [[a / 3.4, c / 3.4], [b / 3.4, c / 3.4], [b / 3.4, d / 3.4], [a / 3.4, d / 3.4]], cor, BAIXO);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const a = X(i) + viga, b = X(i + 1) - viga, c = Z(j) + viga, d = Z(j + 1) - viga, h = y - fundura, f = (q) => [[a + q, c + q], [b - q, c + q], [b - q, d - q], [a + q, d - q]], fora = f(0), dentro = f(borda), junto = f(borda + 0.05);
    chapa('forro', a + borda, b - borda, c + borda, d - borda, y, tom(0.98));
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4, [p, q, r, s] = [fora[k], fora[n], dentro[n], dentro[k]], uv = [[0, 0], [0.5, 0], [0.5, 0.1], [0, 0.1]];
      t.quad('forro', [[p[0], y, p[1]], [q[0], y, q[1]], [r[0], y, r[1]], [s[0], y, s[1]]], uv, [tom(0.58), tom(0.58), tom(0.98), tom(0.98)], BAIXO);
      t.quad('forro', [[p[0], h, p[1]], [q[0], h, q[1]], [q[0], y, q[1]], [p[0], y, p[1]]], uv, [tom(0.86), tom(0.86), tom(0.5), tom(0.5)], BAIXO);
      const [e, g] = [junto[k], junto[n]]; t.quad('ouro', [[s[0], y - 0.012, s[1]], [r[0], y - 0.012, r[1]], [g[0], y - 0.012, g[1]], [e[0], y - 0.012, e[1]]], uv, PEDRA, BAIXO);
    }
  }
  for (let i = 0; i <= nx; i++) chapa('forro', X(i) - viga, X(i) + viga, z0, z1, y - fundura, tom(1)); for (let j = 0; j <= nz; j++) chapa('forro', x0, x1, Z(j) - viga, Z(j) + viga, y - fundura - 0.002, tom(1));
}

/* Cortina de veludo: canudos na horizontal, presa a meia altura. */
function cortina(t, f, u, y0, y1, lado) {
  const n = 18, alturas = [[0, 0.5], [0.34, 0.3], [0.42, 0.24], [0.5, 0.32], [1, 0.62]], P = (k, [h, larga]) => { const s = k / n; return f.p(u + lado * s * larga, y0 + (y1 - y0) * h, 0.1 + 0.05 * Math.sin(s * Math.PI * 10)); }, cor = (k, h) => linear(0x8e1f24, 0.62 + 0.38 * Math.sin(k / n * Math.PI * 10) * (h > 0.4 && h < 0.45 ? 0.4 : 1));
  for (let j = 0; j + 1 < alturas.length; j++) for (let k = 0; k < n; k++) { const q = [P(k, alturas[j]), P(k + 1, alturas[j]), P(k + 1, alturas[j + 1]), P(k, alturas[j + 1])], c = [cor(k, alturas[j][0]), cor(k + 1, alturas[j][0]), cor(k + 1, alturas[j + 1][0]), cor(k, alturas[j + 1][0])], v = lado > 0 ? [0, 1, 2, 3] : [1, 0, 3, 2]; t.quad('lona', v.map((i) => q[i]), [[0, 0], [1, 0], [1, 1], [0, 1]], v.map((i) => c[i])); }
  const [a, b] = lado > 0 ? [u - 0.02, u + 0.27] : [u - 0.27, u + 0.02]; t.relevo('ouro', f, a, b, y0 + (y1 - y0) * 0.405, y0 + (y1 - y0) * 0.43, 0.02, 0.19);
}

function colunaCompleta(t, x, z, r, y0, y1, lados = 20) {
  t.caixa('cantaria', x - r * 1.36, x + r * 1.36, y0, y0 + r * 0.42, z - r * 1.36, z + r * 1.36);
  torno(t, 'cantaria', x, z, [[r * 1.32, y0 + r * 0.42], [r * 1.36, y0 + r * 0.62], [r * 1.14, y0 + r * 0.8], [r, y0 + r * 0.95], [r * 0.99, y0 + (y1 - y0) * 0.35], [r * 0.86, y1 - r * 1.5], [r * 0.98, y1 - r * 1.42], [r * 0.9, y1 - r * 1.3], [r * 1.3, y1 - r * 0.42]], lados, LISA);
  t.caixa('cantaria', x - r * 1.36, x + r * 1.36, y1 - r * 0.42, y1, z - r * 1.36, z + r * 1.36);
}

const janela = (t, f, tipo, u, y, alto, d = 0) => {
  const v = VAOS[tipo], w = alto * v.aspecto / 2, m = 0.2;
  t.quad('vaos', [f.p(u - w, y, d + 0.035), f.p(u + w, y, d + 0.035), f.p(u + w, y + alto, d + 0.035), f.p(u - w, y + alto, d + 0.035)], [[v.u0, v.v1], [v.u1, v.v1], [v.u1, v.v0], [v.u0, v.v0]]);
  for (const s of [-1, 1]) t.relevo('lioz', f, u + s * (w + m / 2) - m / 2, u + s * (w + m / 2) + m / 2, y, y + alto, d, d + 0.14);
  t.relevo('lioz', f, u - w - m, u + w + m, y + alto, y + alto + 0.26, d, d + 0.18); t.relevo('lioz', f, u - w - m - 0.1, u + w + m + 0.1, y - 0.16, y, d, d + 0.24);
};

export function ergueTeatro(t) {
  const T = TEATRO, P = T.portico, alto = 13.1; t.setor = 'norte';
  const frente = face([-T.x, T.z1], [T.x, T.z1]), fundo = face([T.x, T.z0], [-T.x, T.z0]), leste = face([T.x, T.z1], [T.x, T.z0]), oeste = face([-T.x, T.z0], [-T.x, T.z1]);
  /* Embasamento, parede corrida e cornija dão a volta; o miolo da frente e do fundo é cortado pelas portas. */
  const pele = (f, u0, u1, y0 = 0) => {
    if (y0 < 5.6) { t.pano('rustico', f, u0, u1, y0, 5.6); t.relevo('lioz', f, u0, u1, 5.6, 6.05, 0, 0.2); }
    t.pano('reboco', f, u0, u1, 6.05, 11.5, 0, CREME); t.relevo('lioz', f, u0, u1, 11.5, 12.2, 0, 0.12); t.relevo('lioz', f, u0, u1, 12.2, alto, 0, 0.55);
  };
  const ala = T.x - P;
  for (const f of [frente, fundo]) for (const u0 of [0, f.w - ala]) { pele(f, u0, u0 + ala); t.relevo('lioz', f, u0, u0 + ala, 0, 0.95, 0, 0.12); for (const u of [u0 + ala * 0.27, u0 + ala * 0.73]) { janela(t, f, 'guilhotina', u, 1.9, 2.5); janela(t, f, 'sacada', u, 7, 3); } }
  for (const f of [leste, oeste]) { pele(f, 0, f.w); t.relevo('lioz', f, 0, f.w, 0, 0.95, 0, 0.12); for (let k = 0; k < 5; k++) { const u = f.w * (k + 0.5) / 5; janela(t, f, 'guilhotina', u, 1.9, 2.5); janela(t, f, 'sacada', u, 7, 3); } }
  const bloco = (f, u0, u1, ya, yb, d0, d1) => { const [p, q] = [f.p(u0, 0, d0), f.p(u1, 0, d1)]; t.caixa('lioz', Math.min(p[0], q[0]), Math.max(p[0], q[0]), ya, yb, Math.min(p[2], q[2]), Math.max(p[2], q[2])); };
  const miolo = (f, furos, topoPorta) => {
    let u = ala;
    for (const [a, b] of [...furos, [f.w - ala, f.w - ala]]) {
      t.pano('rustico', f, u, a, 0, 5.6);
      if (b > a) { t.pano('rustico', f, a, b, topoPorta, 5.6); for (const s of [a, b]) bloco(f, s - 0.18, s + 0.18, T.piso - 0.02, topoPorta + 0.2, -0.64, 0.12); bloco(f, a - 0.3, b + 0.3, topoPorta, topoPorta + 0.36, -0.66, 0.24); }
      u = b;
    }
    t.relevo('lioz', f, ala, f.w - ala, 5.6, 6.05, 0, 0.12); t.pano('reboco', f, ala, f.w - ala, 6.05, alto, 0, CREME);
  };
  const emU = (f, sinal) => (lista) => lista.map(([a, b]) => (sinal > 0 ? [a + T.x, b + T.x] : [T.x - b, T.x - a])).sort((p, q) => p[0] - q[0]);
  miolo(frente, emU(frente, 1)(T.portas), 4.6); miolo(fundo, emU(fundo, -1)([T.saida]), 4.6);
  for (const x of [-6.5, 0, 6.5]) janela(t, frente, 'sacada', x + T.x, 6.5, 2.4);
  for (const x of [-9, -5.5, 0, 5.5, 9]) janela(t, fundo, 'sacada', x + T.x, 7, 3);

  /* Salão: paredes de dentro, colunas, sanca e lustres. */
  const sombreada = (f, a, b, ya, yb) => { const m = LADRILHO.reboco, tom = (u, y) => { const beira = Math.min(1, Math.min(u, f.w - u) / 3.5), alto = (y - T.piso) / (T.teto - T.piso), k = (0.5 + 0.34 * beira) * (1 - 0.35 * alto * alto); return SALAO.map((c) => c * k); }, nu = Math.max(1, Math.round((b - a) / 2)), nv = Math.max(1, Math.round((yb - ya) / 1.6)); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u0 = a + (b - a) * i / nu, u1 = a + (b - a) * (i + 1) / nu, v0 = ya + (yb - ya) * j / nv, v1 = ya + (yb - ya) * (j + 1) / nv; t.quad('reboco', [f.p(u0, v0), f.p(u1, v0), f.p(u1, v1), f.p(u0, v1)], [[u0 / m, -v0 / m], [u1 / m, -v0 / m], [u1 / m, -v1 / m], [u0 / m, -v1 / m]], [tom(u0, v0), tom(u1, v0), tom(u1, v1), tom(u0, v1)]); } };
  const y0 = T.piso, y1 = T.teto, zi0 = T.z0 + 0.6, zi1 = T.z1 - 0.6;
  for (const f of [face([-P, zi1], [-P, zi0]), face([P, zi0], [P, zi1])]) { t.pano('lioz', f, 0, f.w, y0, y0 + 1.1); sombreada(f, 0, f.w, y0 + 1.1, y1); t.relevo('cantaria', f, 0, f.w, y1 - 0.45, y1, 0, 0.3, LISA, 'b'); t.relevo('ouro', f, 0, f.w, y1 - 0.62, y1 - 0.5, 0, 0.08, PEDRA, 'tb'); for (let k = 0; k < 4; k++) { const u = f.w * (k + 0.5) / 4; t.relevo('ouro', f, u - 1.07, u + 1.07, y0 + 1.38, y0 + 4.22, 0, 0.05, PEDRA); t.quad('mural', [f.p(u - 0.975, y0 + 1.5, 0.08), f.p(u + 0.975, y0 + 1.5, 0.08), f.p(u + 0.975, y0 + 4.1, 0.08), f.p(u - 0.975, y0 + 4.1, 0.08)], FLORES); if (k) t.relevo('cantaria', f, u - 2.3, u - 1.95, y0 + 1.1, y1 - 0.62, 0, 0.14, LISA, 'ed'); } }
  const dentro = (f, furos) => { for (const [a, b] of furos) { cortina(t, f, a - 0.42, y0, 4.86, 1); cortina(t, f, b + 0.42, y0, 4.86, -1); t.relevo('ouro', f, a - 0.6, b + 0.6, 4.84, 4.92, 0, 0.24); } let u = 0; for (const [a, b] of [...furos, [f.w, f.w]]) { sombreada(f, u, a, y0, y1); if (b > a) sombreada(f, a, b, 4.6, y1); u = b; } t.relevo('cantaria', f, 0, f.w, y1 - 0.45, y1, 0, 0.3, LISA, 'b'); t.relevo('ouro', f, 0, f.w, y1 - 0.62, y1 - 0.5, 0, 0.08, PEDRA, 'tb'); };
  dentro(face([P, zi1], [-P, zi1]), T.portas.map(([a, b]) => [P - b, P - a]).sort((p, q) => p[0] - q[0])); dentro(face([-P, zi0], [P, zi0]), [[T.saida[0] + P, T.saida[1] + P]]);
  forro(t, -P, P, zi0, zi1, y1);
  for (const x of [-7.5, 7.5]) for (const z of [-65, -57]) colunaCompleta(t, x, z, 0.4, y0, y1 - 0.02, 14);
  for (const z of [-65, -57]) lustre(t, 0, z, y1);

  const b = BIOMBO; t.caixa('lioz', -b.x, b.x, y0, y0 + 0.5, b.z0, b.z1); t.caixa('lioz', -b.x + 0.1, b.x - 0.1, y0 + 0.5, 3.9, b.z0 + 0.1, b.z1 - 0.1); t.caixa('lioz', -b.x, b.x, 3.85, 4, b.z0, b.z1);
  for (const x of [-b.x, -2.24, 2.24, b.x]) t.caixa('lioz', x - 0.1, x + 0.1, y0 + 0.5, 3.9, b.z0 - 0.02, b.z1 + 0.02);
  for (const f of [face([-b.x, b.z1], [b.x, b.z1]), face([b.x, b.z0], [-b.x, b.z0])]) t.quad('mural', [f.p(0.86, y0 + 0.5, -0.06), f.p(5.14, y0 + 0.5, -0.06), f.p(5.14, 3.85, -0.06), f.p(0.86, 3.85, -0.06)], TEJO);

  /* Pórtico: seis colunas, entablamento e o frontão esculpido. */
  const zf = T.frente; t.setor = 'norte';
  t.caixa('lioz', -P - 0.3, P + 0.3, 0, T.piso - 0.02, T.z1 - 0.1, zf);
  for (const x of COLUNATA) colunaCompleta(t, x, zf - 0.9, 0.62, T.piso, 9);
  t.caixa('lioz', -P + 0.4, P - 0.4, 9, 9.75, T.z1, zf - 0.15); t.caixa('lioz', -P + 0.5, P - 0.5, 9.75, 10.35, T.z1, zf - 0.25); t.caixa('lioz', -P, P, 10.35, 10.7, T.z1, zf + 0.25);
  const L = P * 2, subida = L * 0.2, yb = 10.7, timpano = face([-P, zf - 0.2], [P, zf - 0.2]);
  t.quad('frontao', [timpano.p(0.3, yb, 0), timpano.p(L - 0.3, yb, 0), timpano.p(P, yb + subida, 0), timpano.p(P, yb + subida, 0)], [[0.02, 0.83], [0.98, 0.83], [0.495, 0.04], [0.495, 0.04]]);
  for (const s of [-1, 1]) {
    const beira = P + 0.35, alto2 = yb + subida + 0.36, a = [s * beira, yb - 0.02], b = [0, alto2], q = (p) => (s < 0 ? p : [p[1], p[0], p[3], p[2]]), z1 = zf + 0.35, z0 = T.z1;
    t.quad('lioz', q([[a[0], a[1], z1], [b[0], b[1] - 0.45, z1], [b[0], b[1], z1], [a[0], a[1] + 0.42, z1]]), [[0, 0], [5.5, 0], [5.5, -0.2], [0, -0.2]]);
    t.quad('lioz', q([[b[0], b[1] - 0.45, z1], [a[0], a[1], z1], [a[0], a[1], zf - 0.2], [b[0], b[1] - 0.45, zf - 0.2]]), [[0, 0], [5.5, 0], [5.5, 0.25], [0, 0.25]], [0.7, 0.68, 0.66]);
    t.quad('telha', q([[a[0], a[1] + 0.42, z1], [b[0], b[1], z1], [b[0], b[1], z0], [a[0], a[1] + 0.42, z0]]), [[0, 0], [0, -5.4], [2.6, -5.4], [2.6, 0]]);
    t.caixa('grade-lioz', s < 0 ? -P - 0.3 : P, s < 0 ? -P : P + 0.3, T.piso, T.piso + 0.98, T.z1, zf);
  }
  torno(t, 'lioz', 0, zf - 0.4, [[0.55, yb + subida + 0.2], [0.55, yb + subida + 0.7], [0.3, yb + subida + 0.8], [0.42, yb + subida + 1.5], [0.18, yb + subida + 2.5], [0.02, yb + subida + 2.9]], 12);
  /* Platibanda e telhado de quatro águas atrás do frontão. */
  for (const f of [frente, fundo, leste, oeste]) t.relevo('lioz', f, 0, f.w, alto, alto + 1, -0.5, 0.05);
  const r = [T.x - 0.5, T.x - 6.5], z = [T.z0 + 0.5, T.z1 - 0.5], zm = [T.z0 + 6.5, T.z1 - 6.5], ya = alto + 0.4, yc = alto + 4.6;
  t.quad('telha', [[-r[0], ya, z[1]], [r[0], ya, z[1]], [r[1], yc, zm[1]], [-r[1], yc, zm[1]]], [[0, 0], [15, 0], [12, -3], [3, -3]]); t.quad('telha', [[r[0], ya, z[0]], [-r[0], ya, z[0]], [-r[1], yc, zm[0]], [r[1], yc, zm[0]]], [[0, 0], [15, 0], [12, -3], [3, -3]]);
  t.quad('telha', [[r[0], ya, z[1]], [r[0], ya, z[0]], [r[1], yc, zm[0]], [r[1], yc, zm[1]]], [[0, 0], [7, 0], [5, -3], [2, -3]]); t.quad('telha', [[-r[0], ya, z[0]], [-r[0], ya, z[1]], [-r[1], yc, zm[1]], [-r[1], yc, zm[0]]], [[0, 0], [7, 0], [5, -3], [2, -3]]);
}

export function ergueArco(t) {
  const { x: R, z0, z1, nasce, alto } = ARCO, n = 14, curva = (k) => { const a = Math.PI * k / n; return [-Math.cos(a) * R, nasce + Math.sin(a) * R]; }; t.setor = 'sul';
  for (const [f, tom] of [[face([R, z0], [-R, z0]), 1], [face([-R, z1], [R, z1]), 1]]) {
    for (let k = 0; k < n; k++) {
      const [ua, ya] = curva(k), [ub, yb] = curva(k + 1), a = ua + R, b = ub + R, m = LADRILHO.rustico, anel = 0.42, fora = (u, y) => { const dx = u - R, dy = y - nasce, d = Math.hypot(dx, dy); return f.p(R + dx / d * (R + anel), nasce + dy / d * (R + anel), 0.12); };
      t.quad('rustico', [f.p(a, ya), f.p(b, yb), f.p(b, alto), f.p(a, alto)], [[a / m, -ya / m], [b / m, -yb / m], [b / m, -alto / m], [a / m, -alto / m]], [tom, tom, tom]);
      t.quad('lioz', [f.p(a, ya, 0.12), f.p(b, yb, 0.12), fora(b, yb), fora(a, ya)], [[a, 0], [b, 0], [b, 0.2], [a, 0.2]]);
    }
    for (const u of [0, 2 * R]) t.relevo('lioz', f, u - 0.42 + (u ? 0.42 : 0), u + (u ? 0.42 : 0), 0, nasce, 0, 0.12);
    t.relevo('lioz', f, -0.6, 2 * R + 0.6, alto, alto + 0.35, 0, 0.3);
    t.pano('reboco', f, 0, 2 * R, alto + 0.35, 15.6, 0, linear(0xf3e3b8)); janela(t, f, 'sacada', R, 7.3, 2.9); janela(t, f, 'guilhotina', R, 11.7, 2); t.relevo('lioz', f, 0, 2 * R, 15.2, 15.7, 0, 0.42);
  }
  const m = LADRILHO['azulejo-azul'], arco = Math.PI * R / n / m, fundo = (z1 - z0) / m;
  for (let k = 0; k < n; k++) { const [xa, ya] = curva(k), [xb, yb] = curva(k + 1); t.quad('azulejo-azul', [[xa, ya, z0], [xa, ya, z1], [xb, yb, z1], [xb, yb, z0]].reverse(), [[arco * (k + 1), 0], [arco * (k + 1), fundo], [arco * k, fundo], [arco * k, 0]], [0.9, 0.9, 0.9]); }
  for (const f of [face([-R, z1], [-R, z0]), face([R, z0], [R, z1])]) { t.pano('lioz', f, 0, f.w, 0, 0.9, 0.02); t.pano('azulejo-azul', f, 0, f.w, 0.9, nasce, 0.02); }
  const y = 15.6; for (const [a, b, s] of [[z0, (z0 + z1) / 2, 1], [(z0 + z1) / 2, z1, -1]]) t.quad('telha', [[-R, s > 0 ? y : y + 3, a], [-R, s > 0 ? y + 3 : y, b], [R, s > 0 ? y + 3 : y, b], [R, s > 0 ? y : y + 3, a]], [[0, 0], [0, 3], [2, 3], [2, 0]]);
}

export function ergueColuna(t) {
  t.setor = 'centro';
  const { base, fuste, topo, r } = COLUNA;
  torno(t, 'cantaria', 0, 0, [[r, base - 0.3], [r, base + 3], [r * 0.86, fuste], [r * 1.02, fuste + 0.06], [r * 0.9, fuste + 0.2], [r * 1.05, fuste + 0.5], [r * 0.98, fuste + 0.9], [r * 1.42, topo - 0.28]], 24, LISA);
  t.caixa('cantaria', -r * 1.5, r * 1.5, topo - 0.28, topo, -r * 1.5, r * 1.5, LISA); torno(t, 'cantaria', 0, 0, [[0.86, topo], [0.8, topo + 0.12], [0.8, topo + 0.6], [0.88, topo + 0.7], [0, topo + 0.7]], 20);
}
export const PE_DO_REI = COLUNA.topo + 0.7;

export function ergueFontes(t) {
  t.setor = 'centro';
  for (const { x, z, r, borda, agua } of FONTES) {
    torno(t, 'lioz', x, z, [[r + 0.12, 0.1], [r + 0.12, 0.34], [r - 0.02, 0.4], [r - 0.06, borda - 0.24], [r + 0.08, borda - 0.18], [r + 0.08, borda - 0.05], [r + 0.02, borda], [r - 0.5, borda], [r - 0.55, borda - 0.05], [r - 0.55, 0.3]], 72);
    torno(t, 'agua', x, z, [[r - 0.5, agua], [0, agua]], 72, PEDRA, 1); torno(t, 'lioz', x, z, [[1.5, agua - 0.3], [1.5, agua + 0.25], [1.38, agua + 0.32], [0, agua + 0.32]], 16);
  }
}
