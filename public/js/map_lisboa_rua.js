/* Chão, escadinhas, trilhos e o que pendura entre as casas. A curva da onda vem de lisboa-walk
   (Copyright 2026 ricardosilva1998, Apache-2.0); aqui ela virou máscara de shader. Ver FONTE.md. */
import * as THREE from 'three';
import { PISOS, ESCADAS, TRILHO, TAPUMES, PRACA, FONTES } from './map_lisboa_lugares.js';
import { LADRILHO, linear, semente } from './map_lisboa_fachadas.js';

const PEDRA = [1, 1, 1];
const pinta = (l, x, z) => 0.9 + 0.1 * Math.sin(x * 0.7 + l) * Math.cos(z * 0.53 - l);

export function calcaChao(t) {
  t.setor = 'chao';
  PISOS.forEach((p, i) => {
    const mat = { ondas: 'calcada', calcada: 'calcada', paralelo: 'paralelo', salao: 'salao' }[p.chao], m = LADRILHO[mat] || 1;
    if (mat === 'salao') { const L = 1.5; for (let x = p.x0; x < p.x1 - 0.01; x += L) for (let z = p.z0; z < p.z1 - 0.01; z += L) { const k = (Math.round((x + z) / L) & 1) ? 0.3 : 0.98; t.plano('salao', x, x + L, z, Math.min(z + L, p.z1), p.y, [k, k * 0.97, k * 0.93], 5); } return; }
    if (mat === 'paralelo') { const nx = Math.ceil((p.x1 - p.x0) / 4), nz = Math.ceil((p.z1 - p.z0) / 4), X = (k) => p.x0 + (p.x1 - p.x0) * k / nx, Z = (k) => p.z0 + (p.z1 - p.z0) * k / nz, c = (x, z) => { const v = pinta(i, x, z); return [v * 1.62, v * 1.52, v * 1.38]; }; for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const [x0, x1, z0, z1] = [X(a), X(a + 1), Z(b), Z(b + 1)]; t.quad(mat, [[x0, p.y, z1], [x1, p.y, z1], [x1, p.y, z0], [x0, p.y, z0]], [[x0 / m, z1 / m], [x1 / m, z1 / m], [x1 / m, z0 / m], [x0 / m, z0 / m]], [c(x0, z1), c(x1, z1), c(x1, z0), c(x0, z0)]); } return; }
    /* A cor da calçada carrega o desenho: vermelho é onda, verde e azul são o meio e o tamanho para a borda preta. */
    t.plano('calcada', p.x0, p.x1, p.z0, p.z1, p.y, p.chao === 'ondas' ? [1, 1, 1] : [0, 1, 1], m);
  });
  /* Lancil de lioz onde o passeio cai para a rua. */
  for (const [x, z0, z1, s] of [[-PRACA.x, PRACA.z0, PRACA.z1, -1], [PRACA.x, PRACA.z0, PRACA.z1, 1], [-25, -70, 64, 1], [25, -70, 64, -1]]) t.caixa('lioz', Math.min(x, x - s * 0.32), Math.max(x, x - s * 0.32), 0, PRACA.y + 0.012, z0, z1, [0.92, 0.9, 0.87]);
  for (const s of [-1, 1]) for (const e of [-0.45, 0.45]) { const x = s * TRILHO + e; t.caixa('aco', x - 0.035, x + 0.035, 0, 0.012, -82, 80); t.plano('sulco', x + 0.035, x + 0.075, -82, 80, 0.006, [0.05, 0.05, 0.05]); }
}

export function assentaEscadas(t) {
  t.setor = 'chao';
  for (const e of ESCADAS) {
    const [a, ya] = e.de, [b, yb] = e.ate, n = e.degraus, desce = yb < ya, emX = e.eixo === 'x', alto = Math.abs(yb - ya) / n;
    for (let k = 0; k < n; k++) {
      const p0 = a + (b - a) * k / n, p1 = a + (b - a) * (k + 1) / n, y = desce ? ya + (yb - ya) * k / n : ya + (yb - ya) * (k + 1) / n, base = Math.min(ya, yb) - 0.1, tom = 0.9 + 0.08 * ((k * 7) % 3 - 1);
      const [q0, q1] = desce ? [p0, p1 + 0.03] : [p0 - 0.03, p1], fio = desce ? [q1 - 0.13, q1 + 0.025] : [q0 - 0.025, q0 + 0.13], caixa = (mat, r0, r1, y0, y1, c) => (emX ? t.caixa(mat, r0, r1, y0, y1, e.z0, e.z1, c) : t.caixa(mat, e.x0, e.x1, y0, y1, r0, r1, c));
      caixa(e.pedra, q0, q1, e.pedra === 'lioz' ? base : Math.max(base, y - alto * 1.6), y - 0.006, e.pedra === 'lioz' ? [tom, tom * 0.98, tom * 0.95] : [tom * 1.62, tom * 1.52, tom * 1.38]); caixa('lioz', fio[0], fio[1], y - alto, y, [0.94, 0.92, 0.88]);
    }
  }
}

const curva = (a, b, n, cai) => Array.from({ length: n + 1 }, (_, k) => { const s = k / n; return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s - cai * 4 * s * (1 - s), a[2] + (b[2] - a[2]) * s]; });
function corda(t, pts, r = 0.012, mat = 'ferro') {
  for (let k = 0; k + 1 < pts.length; k++) { const [a, b] = [pts[k], pts[k + 1]]; t.quad(mat, [[a[0], a[1] - r, a[2]], [b[0], b[1] - r, b[2]], [b[0], b[1] + r, b[2]], [a[0], a[1] + r, a[2]]], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
}
const FESTA = [0xd8352a, 0xf2b705, 0x1c7c54, 0x2a5fa5, 0xf4ecd8, 0xe8638c].map((c) => linear(c));

/* Bandeirolas dos Santos Populares e roupa no varal, só nos becos: a praça fica limpa. */
export function pendura(t) {
  const sorte = semente('varal');
  t.setor = 'oeste-alto';
  const lancos = [];
  for (let z = -66; z < 62; z += 7.4) { lancos.push([-53, -45, z, z > 14 ? 9.3 : 8.1, 'oeste-alto']); lancos.push([45, 52, z + 3, 5.4, 'leste-alto']); }
  lancos.forEach(([x0, x1, z, y, setor], i) => {
    t.setor = setor;
    if (i % 5 < 3) {
      const pts = curva([x0, y, z], [x1, y + 0.4, z + (sorte() - 0.5) * 3], 16, 0.55); corda(t, pts);
      for (let k = 0; k < 16; k++) { const a = pts[k], b = pts[k + 1], c = FESTA[(k + i) % FESTA.length], m = [(a[0] + b[0]) / 2, a[1] - 0.36, (a[2] + b[2]) / 2 + 0.05]; t.quad('lona', [m, b, a, a].map((p) => [...p]), [[0, 0], [1, 0], [1, 1], [0, 1]], c, [0, 0.35, 0.94]); }
    } else {
      const pts = curva([x0, y - 0.6, z], [x1, y - 0.5, z + 0.6], 12, 0.3); corda(t, pts);
      for (let k = 1; k < 11; k += 1) { if (sorte() < 0.25) continue; const p = pts[k], q = pts[k + 1], abre = 0.06 + sorte() * 0.2, a = p.map((v, i) => v + (q[i] - v) * abre), b = p.map((v, i) => v + (q[i] - v) * (1 - abre * 0.6)), h = 0.45 + sorte() * 0.6, c = linear([0xf3efe6, 0xe9e3d6, 0x8fb0c9, 0xc9584a, 0xe7c878][Math.floor(sorte() * 5)], 0.92); for (let j = 0; j < 8; j++) {
          const barra = (n) => { const [x, y, w] = a.map((v, i) => v + (b[i] - v) * n / 8), onda = Math.sin(n * 1.7 + k); return { cima: [x, y, w], baixo: [x, y - h * (1 - 0.02 * onda), w + 0.02 + 0.075 * onda], tom: 0.88 + 0.12 * onda }; };
          const e = barra(j), d = barra(j + 1), cor = (q, f) => c.map((v) => v * q.tom * f);
          t.quad('lona', [e.baixo, d.baixo, d.cima, e.cima], [[0, 0], [1, 0], [1, 1], [0, 1]], [cor(e, 0.88), cor(d, 0.88), cor(d, 1.05), cor(e, 1.05)]);
        } }
    }
  });
  t.setor = 'fios';
  for (const s of [-1, 1]) { t.caixa('ferro', s * TRILHO - 0.012, s * TRILHO + 0.012, 5.72, 5.745, -70, 64); }
  for (let z = -62; z < 60; z += 15.5) corda(t, curva([-32, 7.6, z], [32, 7.6, z], 22, 1.5), 0.01);
}

/* Tapume com lona de azulejo impressa, moldura e pé de cimento. */
export function montaTapumes(t, alturaEm) {
  for (const { x0, x1, z0, z1 } of TAPUMES) {
    t.setor = x0 < 0 ? 'oeste' : 'leste';
    const emX = x1 - x0 > z1 - z0, y = alturaEm((x0 + x1) / 2, z0), n = Math.max(1, Math.round((emX ? x1 - x0 : z1 - z0) / 1.9)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const placa = (mat, a, b, ya, yb, e) => (emX ? t.caixa(mat, a, b, ya, yb, cz - e, cz + e) : t.caixa(mat, cx - e, cx + e, ya, yb, a, b));
    const [a0, a1] = emX ? [x0, x1] : [z0, z1], L = (a1 - a0) / n;
    placa('azulejo-azul', a0 + 0.03, a1 - 0.03, y + 0.42, y + 2.5, 0.05); placa('esmalte', a0, a1, y + 2.48, y + 2.6, 0.08); placa('esmalte', a0, a1, y + 0.14, y + 0.44, 0.08);
    for (let k = 0; k <= n; k++) { const p = Math.min(a1 - 0.07, Math.max(a0 + 0.07, a0 + L * k)); placa('esmalte', p - 0.07, p + 0.07, y, y + 2.6, 0.1); }
    for (let k = 0; k < n; k++) placa('lioz', a0 + L * (k + 0.2), a0 + L * (k + 0.8), alturaEm(cx, cz) - 0.16, y + 0.16, 0.24);
  }
}

/* Colina do Castelo por cima dos telhados: só silhueta, sem corpo. */
export function ergueColina(t) {
  const sorte = semente('castelo'); t.setor = 'colina';
  const onde = (a, d) => [150 + Math.cos(a) * d, 10 + Math.sin(a) * d * 1.5], verde = linear(0x84936f), barro = linear(0xb9aa8d);
  for (let anel = 0; anel < 4; anel++) for (let k = 0; k < 22; k++) {
    const R = [96, 74, 50, 30, 0], H = [0, 30, 52, 63, 64], a = k / 22 * Math.PI * 2, b = (k + 1) / 22 * Math.PI * 2, P = (r, g, h) => { const [x, z] = onde(g, r); return [x + 60, h, z]; };
    t.quad('longe', [P(R[anel], b, H[anel]), P(R[anel], a, H[anel]), P(R[anel + 1], a, H[anel + 1]), P(R[anel + 1], b, H[anel + 1])], [[0, 0], [1, 0], [1, 1], [0, 1]], anel < 3 ? verde : barro);
  }
  for (let k = 0; k < 150; k++) {
    const a = Math.PI * (0.55 + sorte() * 0.9), r = 34 + sorte() * 58, [x, z] = onde(a, r), h = r > 74 ? (96 - r) / 22 * 30 : r > 50 ? 30 + (74 - r) / 24 * 22 : 52 + (50 - r) / 20 * 11, w = 3 + sorte() * 3, d = 3 + sorte() * 4, alto = 6 + sorte() * 5, cor = linear([0xe6e2da, 0xe5dbc8, 0xdcc6ab, 0xecebe6][k % 4]);
    const X = x + 60; t.caixa('longe', X - w, X + w, h - 5, h + alto, z - d, z + d, cor); const y = h + alto, c = linear(0xbd8068, 0.95 + sorte() * 0.2); for (let j = 0; j < 4; j++) { const zj = z - d + (j % 2 + 0.7) * d * 0.85, yj = y - 2.3 - (j >> 1) * 2.7; t.quad('longe', [[X - w - 0.06, yj, zj - 0.5], [X - w - 0.06, yj, zj + 0.5], [X - w - 0.06, yj + 1.5, zj + 0.5], [X - w - 0.06, yj + 1.5, zj - 0.5]], [[0, 0], [1, 0], [1, 1], [0, 1]], linear(0x8b93a0)); }
    t.quad('longe', [[X - w - 0.3, y, z + d], [X - w - 0.3, y, z - d], [X, y + 2.4, z - d], [X, y + 2.4, z + d]].reverse(), [[0, 0], [1, 0], [1, 1], [0, 1]], c); t.quad('longe', [[X + w + 0.3, y, z - d], [X + w + 0.3, y, z + d], [X, y + 2.4, z + d], [X, y + 2.4, z - d]].reverse(), [[0, 0], [1, 0], [1, 1], [0, 1]], c);
  }
  const muro = linear(0xbdb09b), ameia = (x0, x1, y0, y1, z0, z1) => { t.caixa('longe', x0, x1, y0, y1, z0, z1, muro); for (let z = z0; z < z1 - 1; z += 3) t.caixa('longe', x0, x0 + 1.4, y1, y1 + 1.8, z, z + 1.6, muro); };
  ameia(180, 184, 55, 72, -34, 58); for (const [z, h] of [[-36, 77], [-12, 75], [12, 80], [34, 75], [56, 77]]) ameia(177, 187, 55, h, z - 5, z + 5);
}

/* Onda do Rossio: meios círculos que alternam de lado, passo 2,46 m, faixa 0,60 m. */
const ONDA = `
float cruza(float v, float d){ float w = max(fwidth(v), 1e-4); return smoothstep(-w, w, d); }
float onda(vec2 p){
  float P = 2.46, B = 0.60, u = fract(p.x / P + 0.25), q = P * 0.25, m = u < 0.5 ? u : u - 0.5;
  float c = (m * P - q) / q, e = (u < 0.5 ? 1.0 : -1.0) * B * sqrt(max(0.0, 1.0 - c * c)), v = (p.y - e) / (2.0 * B);
  float f = abs(fract(v) - 0.5) - 0.25, w = max(fwidth(v), 1e-4);
  return mix(smoothstep(-w, w, f), 0.5, smoothstep(0.22, 0.6, w));
}`;
export function materialCalcada(material, preta) {
  material.vertexColors = true;
  material.onBeforeCompile = (s) => {
    s.uniforms.uPreta = { value: preta }; s.uniforms.uFontes = { value: FONTES.map((f) => new THREE.Vector3(f.x, f.z, f.r)) };
    s.vertexShader = `varying vec3 vChao;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvChao = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = `varying vec3 vChao;\nuniform sampler2D uPreta;\nuniform vec3 uFontes[2];\n${ONDA}\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `
  vec2 pc = vChao.xz; float preto = 0.0;
  if (vColor.r > 0.5) {
    float beira = min(${PRACA.x.toFixed(1)} - abs(pc.x), min(pc.y + 43.0, ${PRACA.z1.toFixed(1)} - pc.y));
    for (int k = 0; k < 2; k++) beira = min(beira, distance(pc, uFontes[k].xy) - uFontes[k].z - 0.1);
    beira = min(beira, max(abs(pc.x), abs(pc.y)) - 3.2);
    float g = fwidth(beira);
    preto = onda(pc) * smoothstep(1.3 - g, 1.3 + g, beira);
    preto = max(preto, smoothstep(0.55 - g, 0.55 + g, beira) * (1.0 - smoothstep(0.85 - g, 0.85 + g, beira)));
  } else {
    float d = min(abs(abs(pc.x) - 25.75), abs(abs(pc.x) - 31.25)), g = fwidth(pc.x) + 1e-4;
    preto = 1.0 - smoothstep(0.14 - g, 0.14 + g, d);
    float h = 1.0 - abs(abs(pc.x) - 28.5) / 0.9 - abs(fract(pc.y / 4.0) - 0.5) * 4.0 / 0.9, w = fwidth(h) + 1e-4;
    preto = max(preto, smoothstep(-w, w, h) * step(25.0, abs(pc.x)));
  }
  vec3 pedraPreta = texture2D(uPreta, vMapUv).rgb;
  diffuseColor.rgb = mix(diffuseColor.rgb, pedraPreta, preto);
  float gasto = texture2D(map, vMapUv * 0.071).g * 0.6 + texture2D(map, vMapUv * 0.0193 + 0.37).g * 0.4;
  diffuseColor.rgb *= mix(0.72, 1.18, smoothstep(0.35, 0.72, gasto));`);
  };
  material.customProgramCacheKey = () => 'lisboa-calcada';
  return material;
}
