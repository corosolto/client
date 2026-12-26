/* Invasão do Morro: volumes simples da primeira etapa. Cada casa, piso, escada e mureta sai da tabela da planta;
   trocar o volume por peça de kit é trocar o desenho daqui, sem mexer em chão nem em colisão. */
import * as THREE from 'three';
import { PISOS, LAJES, ESCADAS, RUA, RUA_MEIA, CASAS, BLOCOS, CILINDROS, MURETAS, POSTES, FIOS, VARAIS, noTerreno } from './map_invasao_morro_planta.js';
import { alturaNaEscada, topoDaCasa } from './map_invasao_morro_chao.js';

/* Cor de cada material em luz linear, a mesma tabela da maquete aprovada. */
export const COR = {
  asfalto: [0.125, 0.122, 0.12], cimento: [0.33, 0.31, 0.28], degrau: [0.4, 0.38, 0.34], laje: [0.42, 0.4, 0.36], concreto: [0.36, 0.35, 0.32], meiofio: [0.5, 0.49, 0.45], tijolo: [0.42, 0.15, 0.07], azul: [0.1, 0.33, 0.44], amarelo: [0.62, 0.42, 0.12], verde: [0.18, 0.38, 0.24], rosa: [0.6, 0.25, 0.22], creme: [0.62, 0.53, 0.38], laranja: [0.6, 0.24, 0.07], cinza: [0.36, 0.36, 0.35],
  porta: [0.1, 0.06, 0.04], vidro: [0.03, 0.045, 0.06], aluminio: [0.6, 0.62, 0.63], claro: [0.75, 0.74, 0.7], zinco: [0.3, 0.31, 0.31], caixadagua: [0.02, 0.13, 0.42], preto: [0.015, 0.015, 0.017], chumbo: [0.055, 0.065, 0.075], onibus: [0.65, 0.5, 0.1], carro: [0.45, 0.06, 0.05], madeira: [0.25, 0.14, 0.07], lona: [0.1, 0.3, 0.5], pano: [0.02, 0.25, 0.1], vinho: [0.25, 0.03, 0.05], ferrugem: [0.28, 0.1, 0.04], plastico: [0.8, 0.78, 0.72],
  vermelho: [0.55, 0.05, 0.04], saco: [0.48, 0.4, 0.26], aguaazul: [0.1, 0.5, 0.62], mural: [0.55, 0.18, 0.4], tapume: [0.1, 0.25, 0.42], pisoquadra: [0.08, 0.24, 0.16], fio: [0.01, 0.01, 0.01], mato: [0.09, 0.14, 0.04], folha: [0.04, 0.1, 0.02], tronco: [0.12, 0.08, 0.05], areiapraia: [0.72, 0.6, 0.42], mar: [0.03, 0.14, 0.2], granito: [0.2, 0.19, 0.18],
};
export const semente = (n) => { let h = (n + 1) * 2654435761 >>> 0; return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
const tom = (c, k) => [c[0] * k, c[1] * k, c[2] * k], FAIXAS = [[-42, 'avenida'], [-18.4, 'baixo'], [18.4, 'quadra'], [35.6, 'vista'], [Infinity, 'alto']];
const TRECHO = 4, METROS_POR_TEXTURA = 2.6;

/* Junta quadriláteros do mesmo tipo e da mesma faixa do morro em uma malha só. Pontos já no jogo: [x, altura, z]. */
export function pincel() {
  const baldes = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const self = {
    faixa: 'quadra',
    naFaixa(y) { self.faixa = FAIXAS.find(([ate]) => y < ate)[1]; return self; },
    ponto(x, y, z) { const [X, Z] = noTerreno(x, y); return [X, z, Z]; },
    /* Três ou quatro cantos em sentido anti-horário vistos de fora; uma cor ou uma por canto. */
    quad(tipo, p, cor, uv) {
      const k = `${self.faixa}-${tipo}`; if (!baldes.has(k)) baldes.set(k, { nome: k, tipo, pos: [], nor: [], cor: [], uv: [] });
      const o = baldes.get(k), cores = Array.isArray(cor[0]) ? cor : [cor, cor, cor, cor];
      const f = p[3] || p[2]; a.set(p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]); b.set(f[0] - p[1][0], f[1] - p[1][1], f[2] - p[1][2]); a.cross(b).normalize();
      for (const i of p.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) {
        const q = p[i]; o.pos.push(...q); o.nor.push(a.x, a.y, a.z); o.cor.push(...cores[i]);
        if (uv) o.uv.push(...uv[i]); else if (Math.abs(a.y) > 0.7) o.uv.push(q[0] / METROS_POR_TEXTURA, q[2] / METROS_POR_TEXTURA); else o.uv.push((Math.abs(a.x) > Math.abs(a.z) ? q[2] : q[0]) / METROS_POR_TEXTURA, q[1] / METROS_POR_TEXTURA);
      }
    },
    /* Tampo de `p` [x, y, ...] em leque, com altura fixa ou por ponto. */
    tampo(tipo, p, z, cor, paraBaixo = false) {
      const alt = typeof z === 'function' ? z : () => z, v = (i) => self.ponto(p[i * 2], p[i * 2 + 1], alt(p[i * 2], p[i * 2 + 1])), t = THREE.ShapeUtils.triangulateShape(Array.from({ length: p.length / 2 }, (_, i) => new THREE.Vector2(p[i * 2], p[i * 2 + 1])), []);
      const area = (i, j, k) => (p[j * 2] - p[i * 2]) * (p[k * 2 + 1] - p[i * 2 + 1]) - (p[k * 2] - p[i * 2]) * (p[j * 2 + 1] - p[i * 2 + 1]);
      for (const [i, j, k] of t) { const [q, r, s] = (area(i, j, k) > 0) !== paraBaixo ? [i, j, k] : [i, k, j]; self.quad(tipo, [v(q), v(r), v(s)], cor); }
    },
    prisma(tipo, p, z0, z1, cor, { topo = true, base = false, corTopo = cor } = {}) {
      const area = p.reduce((s, _, i) => (i % 2 ? s : s + p[i] * p[(i + 3) % p.length] - p[(i + 2) % p.length] * p[i + 1]), 0), alt = typeof z1 === 'function' ? z1 : () => z1;
      for (let i = 0; i < p.length; i += 2) {
        const j = (i + 2) % p.length, [x0, y0, x1, y1] = area > 0 ? [p[i], p[i + 1], p[j], p[j + 1]] : [p[j], p[j + 1], p[i], p[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8));
        for (let k = 0; k < n; k++) { const q = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t], c = q(k / n), d = q((k + 1) / n); self.quad(tipo, [self.ponto(...c, z0), self.ponto(...d, z0), self.ponto(...d, alt(...d)), self.ponto(...c, alt(...c))], cor); }
      }
      if (topo) self.tampo(tipo, p, z1, corTopo);
      if (base) self.tampo(tipo, p, z0, tom(cor, 0.7), true);
    },
    caixa(tipo, x0, x1, y0, y1, z0, z1, cor, extra) { self.prisma(tipo, [x0, y0, x1, y0, x1, y1, x0, y1], z0, z1, cor, extra); },
    cilindro(tipo, x, y, z, r, alto, cor, { r2 = r, lados = 12, topo = true, base = false } = {}) {
      const [cx, cz] = noTerreno(x, y), v = (i, q, h) => { const t = i / lados * Math.PI * 2; return [cx + Math.cos(t) * q, h, cz - Math.sin(t) * q]; };
      for (let i = 0; i < lados; i++) {
        self.quad(tipo, [v(i, r, z), v(i + 1, r, z), v(i + 1, r2, z + alto), v(i, r2, z + alto)], cor);
        if (topo) self.quad(tipo, [[cx, z + alto, cz], v(i, r2, z + alto), v(i + 1, r2, z + alto)], cor);
        if (base) self.quad(tipo, [[cx, z, cz], v(i + 1, r, z), v(i, r, z)], tom(cor, 0.7));
      }
    },
    malhas(material, aoCriar) {
      return [...baldes.values()].map((o) => {
        const g = new THREE.BufferGeometry();
        for (const [nome, lista, n] of [['position', o.pos, 3], ['normal', o.nor, 3], ['color', o.cor, 3], ['uv', o.uv, 2]]) g.setAttribute(nome, new THREE.BufferAttribute(new Float32Array(lista), n));
        g.computeBoundingSphere();
        const m = new THREE.Mesh(g, material); m.name = `invasao-${o.nome}`; m.userData.tipo = o.tipo; aoCriar(m); return m;
      });
    },
  };
  return self;
}

/* ---------- casas ---------- */
function paredes(t, casa, pisosEm) {
  const [lugar, nomeCor, , z0, z1, p] = casa, cor = COR[nomeCor], tipo = nomeCor === 'tijolo' ? 'solido' : 'reboco'; let area = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) area += p[j] * p[i + 1] - p[i] * p[j + 1];
  const lados = [];
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length, [x0, y0, x1, y1] = area > 0 ? [p[i], p[i + 1], p[j], p[j + 1]] : [p[j], p[j + 1], p[i], p[i + 1]], w = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / w, uy = (y1 - y0) / w, n = Math.max(1, Math.ceil(w / 8));
    const em = (u) => [x0 + ux * u, y0 + uy * u], fora = (u) => { const l = [0.05, 0.3].map((f) => { const [x, y] = em(Math.max(f, Math.min(w - f, u))); return pisosEm(...noTerreno(x + uy * 0.6, y - ux * 0.6))[0]; }).filter((z) => z !== undefined); return l.length ? Math.min(...l) : undefined; };
    lados.push({ lugar, w, ux, uy, em, fora });
    for (let k = 0; k < n; k++) {
      const u0 = w * k / n, u1 = w * (k + 1) / n, A = em(u0), B = em(u1), ga = fora(u0) ?? fora(u1), gb = fora(u1) ?? ga;
      const faixa = (a0, b0, a1, b1, c0, c1) => t.quad(tipo, [t.ponto(...A, a0), t.ponto(...B, b0), t.ponto(...B, b1), t.ponto(...A, a1)], [tom(cor, c0), tom(cor, c0), tom(cor, c1), tom(cor, c1)]);
      if (ga === undefined || Math.max(ga, gb) + 1.4 > z1) { faixa(ga === undefined ? z0 : Math.min(ga, z1) - 0.6, ga === undefined ? z0 : Math.min(gb, z1) - 0.6, z1, z1, 0.85, 1); continue; }
      faixa(ga - 0.6, gb - 0.6, ga + 1.4, gb + 1.4, 0.55, 1); faixa(ga + 1.4, gb + 1.4, z1, z1, 1, 1.06);
    }
  }
  return lados;
}
const VAO_LARGO = [0.8, 1, 1.2];
/* Porta, janela, cinta de laje e toldo: desenho colado na parede, sem corpo. */
function vaos(t, lados, z1, R) {
  const cola = (l, u, w, za, zb, cor, sai) => { const [ax, ay] = l.em(u - w / 2), [bx, by] = l.em(u + w / 2), nx = l.uy * sai, ny = -l.ux * sai; t.quad('detalhe', [t.ponto(ax + nx, ay + ny, za), t.ponto(bx + nx, by + ny, za), t.ponto(bx + nx, by + ny, zb), t.ponto(ax + nx, ay + ny, zb)], cor); };
  for (const l of lados) {
    if (l.w < 1.6) continue;
    const n = Math.max(1, Math.floor(l.w / 2.6)), daPorta = Math.floor(R() * n);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * l.w / n, g = l.fora(u); if (g === undefined) continue;
      for (let k = 0; g + 2.9 * k + 2.4 < z1; k++) {
        const b = g + 2.9 * k;
        if (k) cola(l, u, l.w / n + 0.02, b - 0.18, b, COR.concreto, 0.04);
        if (!k && i === daPorta) { cola(l, u, 1.1, b, b + 2.2, COR.concreto, 0.03); cola(l, u, 0.9, b, b + 2.1, COR.porta, 0.05); continue; }
        if (R() >= 0.82) continue;
        const w = VAO_LARGO[Math.floor(R() * 3)]; cola(l, u, w + 0.2, b + 1, b + 2.15, COR.concreto, 0.03); cola(l, u, w, b + 1.1, b + 2.05, COR.vidro, 0.05); cola(l, u, 0.06, b + 1.1, b + 2.05, COR.aluminio, 0.065);
      }
      if (R() < 0.3 && g + 2.6 < z1) { const w = Math.min(l.w / n, 2.2), P = (v, s, z) => { const [x, y] = l.em(u + v * w / 2); return t.ponto(x + l.uy * s, y - l.ux * s, z); }; t.quad('detalhe', [P(-1, 0.75, g + 2.32), P(1, 0.75, g + 2.32), P(1, 0, g + 2.5), P(-1, 0, g + 2.5)], COR.zinco); t.quad('detalhe', [P(1, 0.75, g + 2.3), P(-1, 0.75, g + 2.3), P(-1, 0, g + 2.48), P(1, 0, g + 2.48)], tom(COR.zinco, 0.6)); }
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
    t.tampo('detalhe', p, agua, COR.zinco); t.tampo('detalhe', p, (x, y) => agua(x, y) - 0.06, tom(COR.zinco, 0.5), true);
  } else {
    caixaDagua(t, cx + R() * 1.4 - 0.7, cy + R() * 1.4 - 0.7, z1 + 0.16);
    for (const [x, y] of cantos(0.92)) pilar(x, y, z1 + 0.16, 0.2, 0.5 + R() * 0.6);
  }
}
export function caixaDagua(t, x, y, z, r = 0.75) { t.cilindro('solido', x, y, z, r * 0.85, 1.15, COR.caixadagua, { r2: r, topo: false }); t.cilindro('solido', x, y, z + 1.15, r * 1.05, 0.12, COR.caixadagua, { r2: r * 0.8 }); }

/* ---------- chão ---------- */
const grao = (x, y) => 0.93 + 0.14 * (Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1);
function piso(t, x0, x1, y0, y1, z, cor, tipo = 'chao') {
  const nx = Math.max(1, Math.ceil((x1 - x0) / TRECHO)), ny = Math.max(1, Math.ceil((y1 - y0) / TRECHO)), X = (i) => x0 + (x1 - x0) * i / nx, Y = (k) => y0 + (y1 - y0) * k / ny;
  for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) t.quad(tipo, [[X(i), Y(k)], [X(i + 1), Y(k)], [X(i + 1), Y(k + 1)], [X(i), Y(k + 1)]].map(([x, y]) => t.ponto(x, y, z)), [[X(i), Y(k)], [X(i + 1), Y(k)], [X(i + 1), Y(k + 1)], [X(i), Y(k + 1)]].map(([x, y]) => tom(cor, grao(x, y))));
}
/* Beiras da rua na planta: [esquerda, direita, altura] em cada ponto do eixo. */
export function beiras(meia = RUA_MEIA) {
  return RUA.map(([x, y, z], i) => { const a = RUA[Math.max(0, i - 1)], b = RUA[Math.min(RUA.length - 1, i + 1)], w = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / w * meia, ny = (b[0] - a[0]) / w * meia; return [[x + nx, y + ny], [x - nx, y - ny], z]; });
}
function rua(t) {
  const fora = beiras(), dentro = beiras(RUA_MEIA - 0.35), P = (p, z) => t.ponto(p[0], p[1], z);
  for (let i = 0; i + 1 < RUA.length; i++) {
    const a = fora[i], b = fora[i + 1], c = dentro[i], d = dentro[i + 1]; t.naFaixa(RUA[i][1]);
    const meio = tom(COR.asfalto, grao(a[0][0], a[0][1]) * 1.15); t.quad('chao', [P(a[1], a[2]), P(b[1], b[2]), P(b[0], b[2]), P(a[0], a[2])], meio);
    for (const [q, r, s, u] of [[c[0], d[0], b[0], a[0]], [a[1], b[1], d[1], c[1]]]) t.quad('detalhe', [P(q, a[2] + 0.02), P(r, b[2] + 0.02), P(s, b[2] + 0.02), P(u, a[2] + 0.02)], COR.meiofio);
    t.quad('solido', [P(b[0], -1), P(a[0], -1), P(a[0], a[2]), P(b[0], b[2])], COR.concreto); t.quad('solido', [P(a[1], -1), P(b[1], -1), P(b[1], b[2]), P(a[1], a[2])], COR.concreto);
  }
}
function escada(t, e) {
  const [, x0, x1, y0, y1, z0, z1, eixo] = e, emX = eixo === 'x', n = Math.round((z1 - z0) / 0.2), h = (z1 - z0) / n, C = (k, lado, z) => { const v = k / n; return emX ? t.ponto(x0 + (x1 - x0) * v, lado ? y0 : y1, z) : t.ponto(lado ? x1 : x0, y0 + (y1 - y0) * v, z); };
  for (let k = 0; k < n; k++) {
    const z = z0 + h * (k + 0.5), sujo = tom(COR.degrau, k % 2 ? 0.94 : 1);
    t.quad('chao', [C(k, 0, k ? z - h : z0 - 0.3), C(k, 1, k ? z - h : z0 - 0.3), C(k, 1, z), C(k, 0, z)], tom(COR.degrau, 0.72)); t.quad('chao', [C(k, 0, z), C(k, 1, z), C(k + 1, 1, z), C(k + 1, 0, z)], sujo);
  }
  t.quad('chao', [C(n, 0, z1 - h / 2), C(n, 1, z1 - h / 2), C(n, 1, z1), C(n, 0, z1)], tom(COR.degrau, 0.72));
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

export function ergueMorro(t, { pisosEm, alturaNaPlanta }) {
  for (const [, x0, x1, y0, y1, z, mat] of PISOS) { t.naFaixa((y0 + y1) / 2); piso(t, x0, x1, y0, y1, z, COR[mat]); t.caixa('solido', x0, x1, y0, y1, -1, z - 0.005, COR.concreto, { topo: false }); }
  for (const [, x0, x1, y0, y1, z] of LAJES) { t.naFaixa((y0 + y1) / 2); piso(t, x0, x1, y0, y1, z, COR.laje, 'solido'); t.caixa('solido', x0, x1, y0, y1, z - 0.25, z, COR.laje, { topo: false, base: true }); }
  ESCADAS.forEach((e) => { t.naFaixa((e[3] + e[4]) / 2); escada(t, e); });
  rua(t);
  CASAS.forEach((c, i) => {
    t.naFaixa(c[5].reduce((s, v, k) => (k % 2 ? s + v : s), 0) / (c[5].length / 2));
    const R = semente(i + 11), lados = paredes(t, c, pisosEm); vaos(t, lados, c[4], R);
    if (c[2] === 'telhado') telhado(t, c, R); else t.tampo('solido', c[5], topoDaCasa(c), COR.laje);
  });
  for (const [, x0, x1, y0, y1, z0, z1, cor, corpo] of BLOCOS) { t.naFaixa((y0 + y1) / 2); t.caixa(corpo ? 'solido' : 'detalhe', x0, x1, y0, y1, z0, z1, COR[cor], { base: z0 > 0 }); }
  for (const [, x, y, z, r, alto, cor] of CILINDROS) t.naFaixa(y).cilindro('solido', x, y, z, r, alto, COR[cor], { lados: 20, base: z > 1 });
  /* Cada mureta passa 9 cm das pontas: sem isso a quina abre uma fresta de tiro. */
  for (const [, x0, y0, x1, y1, z, h] of MURETAS) { const w = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / w * 0.09, uy = (y1 - y0) / w * 0.09; t.naFaixa((y0 + y1) / 2).prisma('solido', [x0 - ux + uy, y0 - uy - ux, x1 + ux + uy, y1 + uy - ux, x1 + ux - uy, y1 + uy + ux, x0 - ux - uy, y0 - uy + ux], z - 0.3, z + h, COR.concreto); }
  const topos = POSTES.map(([x, y]) => {
    const z = alturaNaPlanta(x, y), alto = 7.5; t.naFaixa(y).cilindro('detalhe', x, y, z, 0.14, alto, COR.concreto, { r2: 0.09, lados: 8 });
    t.caixa('detalhe', x - 0.75, x + 0.75, y - 0.05, y + 0.05, z + alto - 0.7, z + alto - 0.58, COR.madeira, { base: true }); t.caixa('detalhe', x, x + 0.4, y - 0.2, y + 0.2, z + alto - 1.6, z + alto - 0.9, COR.chumbo, { base: true });
    return [x, y, z + alto - 0.62];
  });
  for (const [i, j] of FIOS) for (const d of [-0.4, 0, 0.4]) { const [a, b] = [topos[i], topos[j]]; t.naFaixa((a[1] + b[1]) / 2); fio(t, t.ponto(a[0] + d, a[1], a[2]), t.ponto(b[0] + d, b[1], b[2]), 1 + 0.3 * Math.abs(d)); }
  const R = semente(5); VARAIS.forEach((v) => varal(t, v, R));
}
