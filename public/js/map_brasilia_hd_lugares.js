/* Planta A da Praça dos Três Poderes HD, em metros de mundo: +X leste, -Z norte.
   Um lugar por linha: desenho, colisão e piso. Posições da maquete, em `eval:brasilia_hd`. */

const GRAU = Math.PI / 180;
export const LIMITES = Object.freeze({ minX: -58, maxX: 58, minZ: -106, maxZ: 106 });

function lugar(id, origem, montar) {
  const volumes = [], colisores = [], pisos = [], lentos = [];
  let peca = 0;
  const giroDe = (g, x0, x1, z0, z1) => (g ? { ang: g.ang * GRAU, cx: g.cx ?? (x0 + x1) / 2, cz: g.cz ?? (z0 + z1) / 2 } : null);
  const l = {
    volume(v) { volumes.push({ ...v, peca }); peca++; },
    /* Volumes de uma peça só da maquete: a régua compara a caixa do conjunto. */
    conjunto(fn) { const antes = volumes.length, minha = peca; fn(); for (let k = antes; k < volumes.length; k++) volumes[k].peca = minha; peca = minha + 1; },
    caixa(mat, x0, x1, y0, y1, z0, z1, giro) { l.volume({ forma: 'caixa', mat, x0, x1, y0, y1, z0, z1, giro: giroDe(giro, x0, x1, z0, z1) }); },
    colisor(x0, x1, y0, y1, z0, z1, giro) { colisores.push({ x0, x1, y0, y1, z0, z1, giro: giroDe(giro, x0, x1, z0, z1) }); },
    solido(mat, x0, x1, y0, y1, z0, z1, giro) { l.caixa(mat, x0, x1, y0, y1, z0, z1, giro); l.colisor(x0, x1, y0, y1, z0, z1, giro); },
    cilindro(mat, x, z, r, y0, y1, lados = 10, r1 = r) { l.volume({ forma: 'cilindro', mat, x, z, r, r1, y0, y1, lados }); },
    /* Três caixas inscritas no círculo: parede redonda sem canto invisível. */
    colisorRedondo(x, z, r, y0, y1) { for (const [a, b] of [[0.92, 0.38], [0.71, 0.71], [0.38, 0.92]]) l.colisor(x - r * a, x + r * a, y0, y1, z - r * b, z + r * b); },
    prisma(mat, eixo, de, ate, perfil, giro) { l.volume({ forma: 'prisma', mat, eixo, de, ate, perfil, giro: giro ? { ang: giro.ang * GRAU, cx: giro.cx, cz: giro.cz } : null }); },
    torno(mat, x, z, perfil, lados = 32) { l.volume({ forma: 'torno', mat, x, z, perfil, lados }); },
    copa(mat, x, y, z, rx, ry, rz) { l.volume({ forma: 'copa', mat, x, y, z, rx, ry, rz }); },
    /* `ate` transforma o piso em rampa ao longo de `eixo`; `cava` abre abaixo do nível da praça. */
    piso(x0, x1, z0, z1, y, extra = {}) { pisos.push({ x0, x1, z0, z1, y, ...extra }); },
    lento(x0, x1, z0, z1) { lentos.push({ x0, x1, z0, z1 }); },
  };
  montar(l);
  return Object.freeze({ id, origem, volumes, colisores, pisos, lentos });
}

export const CAVAS = [[33.05, 48.95, -23.75, 23.75], [-30.1, -25.9, -13.03, -2.8]];

/* Chão cortado em faixas de z para deixar as cavas abertas. */
function chaoVazado(l, mat, x0, x1, y0, y1, z0, z1) {
  const cortes = [...new Set([z0, z1, ...CAVAS.flatMap((c) => [c[2], c[3]])])].sort((a, b) => a - b);
  for (let k = 0; k + 1 < cortes.length; k++) {
    const a = cortes[k], b = cortes[k + 1], furos = CAVAS.filter((c) => c[2] < b && c[3] > a).sort((p, q) => p[0] - q[0]);
    let x = x0;
    for (const f of furos) { l.caixa(mat, x, f[0], y0, y1, a, b); x = f[1]; }
    l.caixa(mat, x, x1, y0, y1, a, b);
  }
}

const terreno = lugar('terreno', [0, 0, 0], (l) => {
  l.conjunto(() => chaoVazado(l, 'piso', -61, 61, -0.3, 0, -86, 86));
  l.conjunto(() => {
    for (const [x0, x1, z0, z1] of [[-260, 260, -260, -86], [-260, 260, 86, 260], [-260, -61, -86, 86], [61, 260, -86, 86]]) l.caixa('cerrado', x0, x1, -0.32, -0.02, z0, z1);
  });
});

const vias = lugar('vias', [0, 0, 0], (l) => {
  l.caixa('asfalto', -120, 120, 0, 0.012, -55, -48);
  for (const s of [-1, 1]) l.caixa('asfalto', Math.min(s * 61.5, s * 70.5), Math.max(s * 61.5, s * 70.5), -0.15, 0.01, -200, 200);
  for (const [x0, x1, z0, z1] of [[-120, 120, -56.17, -55.83], [-61, 59, -47.77, -47.42]]) { l.caixa('baixo', x0, x1, 0, 0.16, z0, z1); l.piso(x0, x1, z0, z1, 0.16); }
});

const jardins = lugar('jardins', [-64.5, 0, 0], (l) => {
  for (const [x, z, w, d] of [[-58, -50, 20, 22], [-58, 28, 20, 22], [-58, -86, 20, 20], [38, -86, 20, 20], [-57, 70, 30, 16], [27, 70, 30, 16], [45, -48, 10, 24], [45, 24, 10, 24]]) l.caixa('grama', x, x + w, 0, 0.05, z, z + d);
  l.caixa('grama', -230, -70, -0.1, 0.02, -115, 115);
  l.caixa('grama', 71, 101, -0.1, 0.02, -60, 60);
});

const sebes = lugar('sebes', [0, 0, 0], (l) => {
  for (const [x0, x1, z0, z1] of [[-58, -24, 85, 87], [24, 58, 85, 87], [-58, -38, -87, -85], [38, 58, -87, -85], [-36, -26, 73.2, 74.8], [26, 36, 73.2, 74.8], [50.5, 57.5, -20.3, -18.7], [50.5, 57.5, 18.7, 20.3]]) l.solido('sebe', x0, x1, 0, 2.2, z0, z1);
});

/* Cobertura solta que saiu de uma busca, em pares espelhados: curta e afastada, para a praça ver os prédios
   sem abrir linha longa. Troca aqui pede `eval:brasilia_hd` e partidas de bot. */
export const FORA_DA_PLANTA = Object.freeze({
  muros: [[-16, -15, 4, 0.5], [16, 15, 4, 0.5], [-34, 27, 4, 0.5, 10], [34, -27, 4, 0.5, 10]],
  canteiros: [
    [8, -24, 8, 2.4], [-8, 24, 8, 2.4], [-16, -26, 8, 2.4], [16, 26, 8, 2.4], [19, -16, 8, 2.4], [-19, 16, 8, 2.4],
    [-31, -30, 8, 2.4], [31, 30, 8, 2.4], [-10, -6, 8, 2.4], [-10, 6, 8, 2.4], [22, -7, 2, 6], [22, 7, 2, 6],
  ],
});

const muros = lugar('muro-granito', [0.5, 0, -0.375], (l) => {
  const muro = (cx, cz, w, d, ang = 0) => {
    const giro = ang ? { ang } : null;
    l.solido('escuro', cx - w / 2, cx + w / 2, 0, 1.9, cz - d / 2, cz + d / 2, giro);
    l.caixa('branco', cx - w / 2 - 0.03, cx + w / 2 + 0.03, 1.9, 1.96, cz - d / 2 - 0.03, cz + d / 2 + 0.03, giro);
  };
  for (const m of [[-8, -30, 6, 0.5, -6], [8, 30, 6, 0.5, -6], [24, 42, 8, 0.6], [-24, -42, 8, 0.6], [36, 46, 5, 0.5], [36, -46, 5, 0.5], ...FORA_DA_PLANTA.muros]) muro(...m);
});

const barreiras = lugar('barreira', [-13.85, 0, -2.65], (l) => {
  const perfil = [[-0.3, 0], [0.3, 0], [0.3, 0.12], [0.08, 0.95], [-0.08, 0.95], [-0.3, 0.12]];
  const barreira = (cx, cz, ang, eixo = 'x') => {
    const u = eixo === 'x' ? cz : cx, meio = eixo === 'x' ? cx : cz;
    l.prisma('baixo', eixo, meio - 1.6, meio + 1.6, perfil.map(([a, y]) => [u + a, y]), ang ? { ang, cx, cz } : null);
    const [hx, hz] = eixo === 'x' ? [1.6, 0.3] : [0.3, 1.6];
    l.colisor(cx - hx, cx + hx, 0, 0.95, cz - hz, cz + hz, ang ? { ang } : null);
  };
  barreira(-5, -14); barreira(5, 14); barreira(2, -9, 20); barreira(-2, 9, 20); barreira(-34, 9, 0, 'z'); barreira(-34, -18, 0, 'z');
});

const bancos = lugar('banco', [0, 0, 0], (l) => {
  for (const [x, z] of [[-15, -20], [15, 20], [19, -10], [-19, 10]]) {
    l.caixa('baixo', x - 0.3, x + 0.3, 0.33, 0.45, z - 3, z + 3);
    for (const d of [-2.2, 2.2]) l.caixa('baixo', x - 0.25, x + 0.25, 0, 0.33, z + d - 0.175, z + d + 0.175);
    l.piso(x - 0.3, x + 0.3, z - 3, z + 3, 0.45);
  }
});

const canteiros = lugar('canteiro', [9, 0, 14.5], (l) => {
  const canteiro = (x, z, w, d, alto) => { l.solido('baixo', x, x + w, 0, 0.6, z, z + d); l.solido('sebe', x + 0.2, x + w - 0.2, 0.55, alto, z + 0.2, z + d - 0.2); };
  for (const [x, z, w, d] of [[12.5, -31.5, 9, 3], [-21.5, 28.5, 9, 3], [44, 30.8, 6, 2.4], [44, -33.2, 6, 2.4], [-32, 59.8, 8, 2.4], [24, 59.8, 8, 2.4]]) canteiro(x, z, w, d, 1.05);
  /* Arbusto acima do olho (1,62): corta a visada longa como o muro cortava. */
  for (const [cx, cz, w, d] of FORA_DA_PLANTA.canteiros) canteiro(cx - w / 2, cz - d / 2, w, d, 1.95);
});

const guaritas = lugar('guarita', [0, 0, 1], (l) => {
  for (const [x, z] of [[-43, -58], [-43, 60], [43, -58], [43, 60]]) {
    l.conjunto(() => {
      l.caixa('branco', x - 1.2, x + 1.2, 0, 1, z - 1.2, z + 1.2);
      for (const a of [-1.12, 1.12]) for (const b of [-1.12, 1.12]) l.caixa('branco', x + a - 0.08, x + a + 0.08, 1, 2.35, z + b - 0.08, z + b + 0.08);
    });
    l.caixa('vidro', x - 1.125, x + 1.125, 1, 2.35, z - 1.125, z + 1.125);
    l.caixa('branco', x - 1.6, x + 1.6, 2.35, 2.63, z - 1.6, z + 1.6);
    l.colisor(x - 1.2, x + 1.2, 0, 2.35, z - 1.2, z + 1.2);
  }
});

const barracas = lugar('barraca', [-0.538, 0, 56.025], (l) => {
  for (const [x, z, ang] of [[-13, 55, 5], [-17, 57, -7], [16, 55, 4]]) {
    const giro = { ang, cx: x, cz: z };
    l.volume({ forma: 'cilindro', mat: 'lona', x, z, r: 2.333, r1: 0.02, y0: 2.1, y1: 2.9, lados: 4, giro: { ang: (ang + 45) * GRAU, cx: x, cz: z } });
    l.solido('lona', x - 1.4, x + 1.4, 0, 2, z - 1.4, z - 1.32, giro);
    l.solido('baixo', x - 1.3, x + 1.3, 0, 1, z + 0.85, z + 1.55, giro);
    for (const a of [-1.5, 1.5]) for (const b of [-1.5, 1.5]) l.solido('escuro', x + a - 0.035, x + a + 0.035, 0, 2.1, z + b - 0.035, z + b + 0.035, giro);
  }
});

const onibus = lugar('onibus', [26.005, 0, -51.5], (l) => {
  const giro = { ang: 4, cx: 26, cz: -51.5 };
  l.caixa('branco', 20, 32, 0.35, 3.1, -52.775, -50.225, giro);
  l.caixa('fume', 20.2, 31.8, 1.55, 2.6, -52.8, -50.2, giro);
  l.caixa('fume', 31.95, 32.03, 1.3, 2.7, -52.575, -50.425, giro);
  l.caixa('baixo', 19.98, 32.02, 0.95, 1.13, -52.8, -50.2, giro);
  for (const x of [22.3, 29.9]) for (const z of [-52.57, -50.43]) l.prisma('escuro', 'z', z - 0.2, z + 0.2, Array.from({ length: 10 }, (_, k) => [x + 0.5 * Math.cos(k * 36 * GRAU), 0.5 + 0.5 * Math.sin(k * 36 * GRAU)]), giro);
  l.colisor(20, 32, 0, 3.1, -52.775, -50.225, giro);
});

const luminarias = lugar('luminaria', [-14.5, 0, 0], (l) => {
  for (const [x, z] of [[-31.5, -47], [-31, 47], [31, -40], [31, 47], [-31, -24], [31, 24], [-60, -66], [-60, 66], [-60, -12]]) {
    const s = x < 0 ? 1 : -1;
    l.solido('escuro', x - 0.09, x + 0.09, 0, 9, z - 0.09, z + 0.09);
    l.solido('baixo', x - 0.2, x + 0.2, 0, 0.35, z - 0.2, z + 0.2);
    l.caixa('escuro', Math.min(x, x + s * 1.5), Math.max(x, x + s * 1.5), 8.94, 9.08, z - 0.1, z + 0.1);
  }
});

const palmeiras = lugar('palmeira-imperial', [-47.865, 0, 0.082], (l) => {
  for (const [x, z, h] of [
    [-53.95, 29.9, 14.5], [-54.17, 36.08, 14], [-53.98, 42.08, 13.3], [-53.8, 47.82, 14.1], [-48.13, 29.86, 14.9], [-48.19, 35.95, 12.7], [-48.15, 41.95, 13.6], [-47.84, 48.05, 13.5],
    [-41.95, 30.18, 12.75], [-41.88, 36.19, 14.3], [-42.14, 42.14, 13.4], [-42.2, 48.17, 14.5], [-54.08, -29.98, 14.6], [-53.93, -35.91, 12.6], [-54.01, -42.15, 13.5], [-53.81, -48.13, 14.85],
    [-48.05, -29.84, 14.25], [-47.86, -36.06, 14.9], [-48.08, -41.85, 13.7], [-48.09, -48.18, 14.2], [-41.96, -29.86, 13.1], [-42.02, -36.06, 14.9], [-41.84, -41.87, 12.8], [-42.16, -47.94, 12.7],
  ]) {
    l.cilindro('tronco', x, z, 0.35, 0, h, 7, 0.2);
    l.colisorRedondo(x, z, 0.35, 0, h);
    l.copa('folhagem', x, h + 0.7, z, 3.4, 1.9, 3.4);
  }
});

const arvores = lugar('arvore-cerrado', [0.602, 0, 0.14], (l) => {
  for (const [x, z] of [[53, 28], [34, 34], [50, 42], [53, -28], [34, -34], [50, -42], [-31, 66], [-46, 76], [-47, -78], [-51, -68], [31, 66], [46, 76], [47, -78], [51, -68]]) {
    l.cilindro('tronco', x, z, 0.22, 0, 4.4, 6, 0.14);
    l.colisor(x - 0.2, x + 0.2, 0, 4.4, z - 0.2, z + 0.2);
    l.copa('folhagem', x, 5.6, z, 2.4, 1.6, 2.4);
  }
});

const espelhos = lugar('espelhos-dagua', [-37.75, 0, -18.5], (l) => {
  for (const [x0, x1, z0, z1] of [[-111, -73, -32, 32], [-34.5, -21.5, -69, -63], [24.5, 35.5, -69, -63], [-58, -42, -24, 24]]) {
    l.caixa('agua', x0, x1, -0.02, 0.08, z0, z1);
    l.lento(x0, x1, z0, z1);
    l.conjunto(() => {
      for (const [a, b, c, d] of [[x0 - 0.25, x1 + 0.25, z0 - 0.25, z0], [x0 - 0.25, x1 + 0.25, z1, z1 + 0.25], [x0 - 0.25, x0, z0, z1], [x1, x1 + 0.25, z0, z1]]) { l.caixa('baixo', a, b, 0, 0.38, c, d); l.piso(a, b, c, d, 0.38); }
    });
  }
  for (let k = 0; k < 16; k++) { const z = -23.8 + 3 * k; l.caixa('branco', -51.5, -48.5, 0.1, 0.38, z, z + 2.6); l.piso(-51.5, -48.5, z, z + 2.6, 0.38); }
});

/* Os Operários: volumes medidos em operarios.glb, 10 cm abaixo do chão para a base virar um degrau só. */
const candangos = lugar('candangos', [-3, 0, -36], (l) => {
  l.caixa('bronze', -5.55, -0.45, 0, 0.24, -36.93, -35.08); l.piso(-5.55, -0.45, -36.93, -35.08, 0.24);
  for (const [x0, x1, y0, y1, z0, z1] of [
    [-4.6, -3.72, 0.24, 2.9, -36.73, -35.85], [-4.77, -3.7, 2.9, 6, -36.8, -35.83],
    [-2.8, -1.9, 0.24, 2, -35.72, -35.3], [-1.55, -1.05, 0.24, 2, -36.1, -35.64], [-2.4, -1, 2, 6.1, -36.15, -35.15],
  ]) l.solido('bronze', x0, x1, y0, y1, z0, z1);
  l.caixa('bronze', -4.3, -3.35, 6, 7.2, -36.7, -35.75); l.caixa('bronze', -2.05, -1.05, 6.1, 7.9, -36.2, -35.2);
  l.prisma('bronze', 'z', -36.16, -35.84, [[-5.58, 6.1], [-0.43, 6.85], [-0.43, 7.4], [-5.58, 6.65]]);
});

/* A Espera: volumes medidos em espera.glb, sobre a base de mármore. */
const justica = lugar('justica', [3, 0, 46], (l) => {
  l.solido('baixo', 1.7, 4.3, 0, 0.8, 44.5, 47.5);
  for (const caixa of [
    [2.2, 3.66, 0.8, 2.05, 45.76, 47.28], [3.59, 4.21, 0.8, 2.92, 45.38, 46.23], [3.63, 4.22, 0.8, 1.32, 46.24, 46.98],
    [2.18, 2.86, 2.04, 2.3, 46.6, 47.22], [2.44, 3.12, 0.85, 2.6, 45.05, 45.88], [2.71, 3.46, 2.05, 3.54, 45.87, 46.48],
    [3.1, 3.53, 3.54, 4.31, 45.56, 46.21],
  ]) l.solido('escuro', ...caixa);
});

const pombal = lugar('pombal', [10, 0, 7], (l) => {
  const lente = [[0.6, 0.31], [1.02, 0.455], [1.44, 0.515], [1.86, 0.48], [2.28, 0.355], [2.7, 0.17], [3.1, 0.02]];
  const furos = [0, 5.04, 10.08].flatMap((sobe) => lente.map(([y, m]) => [y + sobe, m]));
  for (const s of [-1, 1]) {
    const borda = [[0, 0.03], [0.4, 0.03], ...furos, [20, 0.03]].filter(([y]) => y <= 20).map(([y, m]) => [7 + s * m, y]);
    l.prisma('branco', 'x', 8.95, 11.05, [...borda, [7 + s * 1.1, 20], [7 + s * 1.1, 0]]);
  }
  for (const y of [1.44, 6.06, 6.48, 11.1, 11.52, 15.3]) l.caixa('madeira', 9.55, 10.45, y, y + 0.05, 6.49, 7.51);
  l.colisor(8.95, 11.05, 0, 20, 5.9, 8.1);
});

const museu = lugar('museu-cidade', [-24.97, 0, 38.5], (l) => {
  l.solido('branco', -28, -22, 0, 3, 38.7, 45.3);
  for (const [x0, x1] of [[-27.5, -25.6], [-24.4, -22.5]]) l.solido('branco', x0, x1, 3, 6.2, 21, 56);
  for (const [y0, y1] of [[3, 3.35], [5.7, 6]]) l.caixa('branco', -25.65, -24.35, y0, y1, 21.2, 55.8);
  l.caixa('escuro', -22.02, -21.94, 0, 2.2, 39.85, 40.95);
});

const casaDeCha = lugar('casa-cha', [41, 0, 0], (l) => {
  l.caixa('branco', 33, 49, -1.9, -1.7, -23.1, 23.1);
  for (const [x0, x1] of [[32.8, 33.1], [48.9, 49.2]]) l.solido('branco', x0, x1, -1.9, 0.02, -23.2, 23.2);
  l.piso(33.1, 48.9, -16.9, 16.9, -1.7, { cava: true });
  for (const s of [-1, 1]) {
    const z = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    for (const [x0, x1] of [[33.05, 38.75], [43.25, 48.95]]) {
      l.solido('branco', x0, x1, -1.7, 0.2, ...z(16.85, 17.15));
      l.solido('piso', x0, x1, -1.7, 0, ...z(17.2, 24));
      l.solido('vidro', x0, x1, 0.2, 1.5, ...z(16.96, 17.04));
    }
    for (const [x0, x1] of [[38.55, 38.75], [43.25, 43.45]]) l.solido('vidro', x0, x1, -0.02, 0.98, ...z(17.2, 24));
    l.conjunto(() => { for (let k = 0; k < 9; k++) l.caixa('escuro', 38.75, 43.25, -1.72, -1.72 + 0.19 * (k + 1), ...z(17.3 + 0.72 * k, 17.3 + 0.72 * (k + 1))); });
    l.piso(38.75, 43.25, ...z(16.85, 23.78), -1.7, { cava: true, eixo: 'z', de: [s * 17.12, -1.7], ate: [s * 23.6, 0] });
  }
  for (const [x0, x1] of [[33.06, 33.14], [48.86, 48.94]]) l.solido('vidro', x0, x1, 0.02, 1.5, -17, 17);
  for (const x of [34.5, 47.5]) for (const z of [14, 5, -5, -14]) l.solido('escuro', x - 0.225, x + 0.225, -1.7, 1.5, z - 0.225, z + 0.225);
  l.caixa('branco', 32, 50, 1.5, 2.1, -19, 19); l.colisor(32, 50, 1.49, 2.1, -19, 19);
  l.solido('madeira', 43.4, 44.6, -1.7, -0.6, -4.5, 4.5); l.caixa('branco', 43.25, 44.75, -0.6, -0.52, -4.65, 4.65);
  l.solido('branco', 36, 41, -1.7, 1.5, -8.15, -7.85); l.solido('branco', 41, 46, -1.7, 1.5, 7.85, 8.15);
});

/* Fora do anel de captura e das passagens: cinco mesas na vidraça oeste, três na leste e o armário atrás do balcão. */
const salaoCha = lugar('salao-cha', [41, 0, 0], (l) => {
  for (const [x, z] of [[34.6, -11.2], [34.6, -3.7], [34.6, 3.7], [34.6, 8.2], [34.6, 11.2], [47.4, -11.2], [47.4, -8.2], [47.4, 11.2]]) {
    l.cilindro('escuro', x, z, 0.05, -1.7, -1.01); l.cilindro('branco', x, z, 0.42, -1.01, -0.953, 16); l.colisorRedondo(x, z, 0.42, -1.7, -0.95);
    for (const s of [-1, 1]) {
      const f = z + s * 0.94;
      l.caixa('madeira', x - 0.24, x + 0.24, -1.31, -1.21, Math.min(z + s * 0.46, f), Math.max(z + s * 0.46, f)); l.caixa('madeira', x - 0.24, x + 0.24, -1.21, -0.88, f - 0.04, f + 0.04);
      l.colisor(x - 0.24, x + 0.24, -1.7, -0.88, Math.min(z + s * 0.4, z + s * 0.98), Math.max(z + s * 0.4, z + s * 0.98));
    }
  }
  l.solido('madeira', 48.36, 48.86, -1.7, -0.78, -3.4, 3.4);
});

const lucioCosta = lugar('espaco-lucio-costa', [-28.65, 0, -8], (l) => {
  l.conjunto(() => {
    l.solido('branco', -30.25, -29.95, -3.6, 0.9, -13.3, -2.7);
    l.solido('branco', -26.05, -25.75, -3.6, 0.9, -13.3, -2.7);
    l.solido('branco', -29.95, -26.05, -3.6, 0.9, -3, -2.7);
  });
  l.solido('escuro', -31.55, -31.25, 0, 1.9, -6.1, -3.1);
  l.conjunto(() => { for (let k = 0; k < 18; k++) l.caixa('escuro', -29.95, -26.05, -3.6, -0.2 * (k + 1), -13.03 + 0.36 * k, -13.03 + 0.36 * (k + 1)); });
  l.caixa('escuro', -29.95, -26.05, -3.7, -3.6, -6.55, -2.9);
  l.solido('blindado', -29.8, -26.2, -3.6, -1, -3.1, -3);
  l.solido('baixo', -29.95, -26.05, -1, -0.75, -3.18, -3.03);
  l.piso(-29.95, -26.05, -13.03, -3, -3.6, { cava: true, eixo: 'z', de: [-6.7, -3.6], ate: [-13.03, 0] });
});

const planalto = lugar('planalto', [0, 0, -81.85], (l) => {
  l.solido('branco', -36.95, 36.95, 4, 4.5, -106.4, -69.6);
  l.caixa('branco', -37.9, 37.9, 12.4, 12.95, -107.7, -68.3);
  l.caixa('branco', -31.2, 31.2, 7, 7.24, -101.7, -76.3); l.caixa('branco', -31.2, 31.2, 9.6, 9.84, -101.7, -76.3);
  l.caixa('fume', -30.8, 30.8, 4.5, 12.4, -101.3, -76.7);
  const vela = [[-69.4, 0], [-69.85, 0], [-70.05, 1.18], [-70.76, 2.12], [-72.23, 3.07], [-75.4, 4.25], [-73.54, 5.16], [-71.62, 6.51], [-70.28, 8.32], [-69.82, 10.14], [-69.75, 12.4], [-69.4, 12.4]];
  for (let k = -4; k <= 4; k++) for (const lado of [1, -1]) {
    const x = 9.1 * k, z = (v) => (lado > 0 ? v : -176 - v), faixa = (a, b) => [Math.min(z(a), z(b)), Math.max(z(a), z(b))];
    l.prisma('branco', 'x', x - 0.225, x + 0.225, vela.map(([v, y]) => [z(v), y]));
    if (lado > 0) { l.colisor(x - 0.225, x + 0.225, 0, 1.6, ...faixa(-69.4, -70.35)); l.colisor(x - 0.225, x + 0.225, 1.6, 4, ...faixa(-69.4, -71.6)); }
  }
  for (let x = -32; x <= 32; x += 8) for (const z of [-77, -86, -95]) { l.cilindro('branco', x, z, 0.5, 0, 4, 12); l.colisorRedondo(x, z, 0.5, 0, 4); }
  l.prisma('branco', 'x', -16.5, -11.5, [[-56, 0.02], [-71, 4.45], [-71, 4], [-56, -0.2]]);
  for (let k = 0; k < 15; k++) l.colisor(-16.5, -11.5, Math.max(0, 0.28 * k - 0.2), 0.02 + 0.2953 * (k + 1), -57 - k, -56 - k);
  l.cilindro('branco', 16, -66, 2.3, 0, 5.6, 16); l.colisorRedondo(16, -66, 2.3, 0, 5.6);
  l.solido('branco', 14.9, 17.1, 4, 4.4, -71.2, -66.8);
});

const respawnPlanalto = lugar('respawn-planalto', [0, 0, -88.25], (l) => {
  l.caixa('piso', -36.3, 36.3, 0, 0.03, -104.5, -70.5);
  l.solido('escuro', -36, 36, 0.03, 4, -106, -102);
  for (const s of [-1, 1]) {
    const x = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    l.solido('branco', ...x(35.6, 36.2), 0.03, 4, -104, -90);
    l.solido('branco', ...x(11, 23), 0.03, 4, -91.1, -89.9);
    l.solido('branco', ...x(6.5, 13.5), 0.03, 4, -81.9, -81.1);
    l.solido('madeira', ...x(23, 29), 0.03, 1.03, -97.55, -96.45); l.caixa('branco', ...x(22.85, 29.15), 1.03, 1.11, -97.7, -96.3);
    for (const [a, b] of [[27.5, 32.5], [7.5, 12.5]]) l.caixa('branco', ...x(a, b), 3.9, 4, -95.25, -94.75);
  }
  for (const x of [-22, 23]) { l.solido('baixo', x - 1.5, x + 1.5, 0.03, 0.68, -74.1, -72.9); l.solido('sebe', x - 1.35, x + 1.35, 0.6, 1.15, -73.95, -73.05); }
  l.caixa('baixo', -4.5, 2.5, 0.03, 0.48, -87.85, -87.35); l.caixa('blindado', -4.5, 2.5, 0.48, 2.98, -87.65, -87.55);
  l.colisor(-4.5, 2.5, 0, 0.48, -87.85, -87.35); l.colisor(-4.5, 2.5, 0.48, 3.05, -87.65, -87.55);
});

const stf = lugar('stf', [0, 0, 89], (l) => {
  l.solido('branco', -18.75, 18.75, 0.75, 1.2, 70, 116); l.piso(-18.75, 18.75, 70, 116, 1.2);
  l.solido('escuro', -15, 15, 0, 0.75, 74, 112);
  l.caixa('branco', -20.7, 20.7, 10.4, 10.9, 68, 118);
  const vela = [[20.2, 0], [19.75, 0], [19.12, 0.53], [17.95, 0.8], [16.54, 1], [14.6, 1.2], [15.53, 1.71], [17.02, 2.73], [18.53, 4.27], [19.52, 6.31], [19.85, 10.4], [20.2, 10.4]];
  for (const s of [-1, 1]) {
    const x = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    for (let k = 0; k < 7; k++) {
      const z = 70.5 + 7.5 * k;
      l.prisma('branco', 'z', z - 0.225, z + 0.225, vela.map(([u, y]) => [s * u, y]));
      l.colisor(...x(18.75, 20.2), 0, 1.3, z - 0.225, z + 0.225); l.colisor(...x(15.45, 20.2), 1.3, 2.2, z - 0.225, z + 0.225); l.colisor(...x(17, 20.2), 2.2, 4, z - 0.225, z + 0.225);
    }
    l.conjunto(() => { for (let k = 0; k < 6; k++) { const lados = x(22.35 - 0.6 * (k + 1), 22.35 - 0.6 * k); l.caixa('branco', ...lados, 0, Math.min(1, 0.2 * (k + 1)), 79.45, 84.05); l.colisor(...lados, 0, 0.2 * k, 79.45, 84.05); } });
    l.piso(...x(18.75, 22.35), 79.45, 84.05, 0, { eixo: 'x', de: [s * 22.5, 0], ate: [s * 18.9, 1.2] });
    for (const z of [76.3, 84.3, 91, 98, 105, 111]) l.solido('escuro', ...x(13.6, 14.6), 1.2, 10.4, z - 0.45, z + 0.45);
    l.solido('escuro', ...x(4.95, 5.85), 1.2, 10.4, 75.6, 76.6);
    l.conjunto(() => { l.solido('vidro', ...x(13.94, 14.06), 1.2, 10.4, 76, 79.5); l.solido('vidro', ...x(13.94, 14.06), 5.4, 10.4, 79.5, 84); l.solido('vidro', ...x(13.94, 14.06), 1.2, 10.4, 84, 111); });
  }
  l.conjunto(() => { l.solido('vidro', -14, -5, 1.2, 10.4, 75.94, 76.06); l.solido('vidro', 5, 14, 1.2, 10.4, 75.94, 76.06); l.solido('vidro', -5, 5, 5.8, 10.4, 75.94, 76.06); });
  l.solido('vidro', -14, 14, 1.2, 10.4, 110.94, 111.06);
  l.prisma('branco', 'x', -9, -1, [[60, 0.02], [70.3, 1.2], [70.3, -0.2], [60, -0.2]]);
  l.piso(-9, -1, 60, 70.3, 0, { eixo: 'z', de: [60, 0.02], ate: [70.3, 1.2] });
  for (let k = 0; k < 10; k++) l.colisor(-9, -1, 0, 0.02 + 0.1146 * k, 60 + k, 61 + k);
});

const respawnStf = lugar('respawn-stf', [0, 1.2, 91.75], (l) => {
  l.caixa('piso', -13.9, 13.9, 1.2, 1.23, 76, 111);
  l.solido('escuro', -14, 14, 1.23, 10.23, 102, 106);
  for (const s of [-1, 1]) {
    const x = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    l.solido('escuro', ...x(4.9, 11.9), 1.23, 4.63, 86.9, 87.9);
    l.solido('madeira', ...x(8, 12), 1.23, 2.23, 94.45, 95.55); l.caixa('branco', ...x(7.85, 12.15), 2.23, 2.31, 94.3, 95.7);
    l.solido('baixo', ...x(15.7, 17.1), 1.2, 1.85, 72.5, 75.5); l.solido('sebe', ...x(15.85, 16.95), 1.8, 2.35, 72.65, 75.35);
  }
  l.caixa('baixo', -4, 4, 1.23, 1.68, 80.95, 81.45); l.caixa('blindado', -4, 4, 1.68, 4.18, 81.15, 81.25);
  l.colisor(-4, 4, 1.2, 1.68, 80.95, 81.45); l.colisor(-4, 4, 1.68, 4.25, 81.15, 81.25);
});

const congresso = lugar('congresso', [-162.5, 0, 0], (l) => {
  l.caixa('branco', -181, -135, 8.4, 9.5, -75, 75); l.caixa('fume', -177, -139, 0, 8.4, -70, 70);
  for (const [z0, z1] of [[2.6, 10], [-10, -2.6]]) { l.caixa('branco', -133, -107, 0, 62, z0, z1); l.caixa('fume', -132, -108, 2, 60.4, z0 - 0.1, z1 + 0.1); }
  l.caixa('baixo', -124.5, -115.5, 33, 40, -2.7, 2.7);
  l.prisma('branco', 'z', -5, 5, [[-218, -0.2], [-181, -0.2], [-181, 9.4], [-218, 0]]);
  for (let k = 0; k < 19; k++) for (const x of [-178.8, -137.2]) { const z = -70 + 7.778 * k; l.caixa('branco', x - 0.45, x + 0.45, 0, 8.4, z - 0.45, z + 0.45); }
  l.torno('branco', -156, 40, [[9, 9.4], [16.7, 11], [20.1, 13.3], [22.2, 16.4], [23, 19.9], [22, 19.9], [19, 14], [0, 11.5]]);
  l.torno('branco', -156, -38, [[16, 9.4], [15.1, 12.5], [12.5, 15.3], [8.5, 17.4], [0, 18.9]]);
});

const panteao = lugar('panteao', [75, 0, 34.25], (l) => {
  l.conjunto(() => {
    l.caixa('branco', 78.42, 89.58, 0, 10, 29.5, 38.5);
    l.prisma('branco', 'x', 75, 93, [[29.5, 9], [38.5, 9], [46, 10], [52, 10.5], [40, 11.6], [34, 12.4], [29, 15], [15, 13.4], [25, 10.2]]);
  });
  l.prisma('fume', 'x', 77.5, 90.5, [[25.39, 3.69], [16.4, 12], [16.7, 12], [25.39, 4]]);
  l.caixa('branco', 70.734, 73.2, 0, 5, 16.5, 25.5); l.caixa('branco', 69.734, 72.2, 0, 5, 44.5, 53.5); l.caixa('branco', 57, 77, -0.02, 0.48, 34.5, 37.5); l.piso(57, 77, 34.5, 37.5, 0.48);
});

const pira = lugar('pira', [80.025, 0, 0.375], (l) => {
  l.prisma('branco', 'x', 77.4, 82.6, [[-4.2, 0], [7.5, 0], [0.2, 8.6], [-6.8, 9.4]]);
  l.cilindro('bronze', 80, -3.95, 1.9, 9.4, 10.2, 12); l.copa('lona', 80, 11, -3.95, 0.5, 1.4, 0.5);
});

const mastro = lugar('mastro', [96, 0, -30.75], (l) => {
  l.cilindro('escuro', 96, -26, 2.4, 0, 62, 10, 0.4); l.cilindro('baixo', 96, -26, 3.4, 0, 0.4, 16);
  l.caixa('sebe', 95.47, 96.54, 50.51, 60.9, -38.9, -26.5);
  l.caixa('bronze', 95.4, 96.49, 52.16, 59.26, -37.8, -27.6);
});

/* Não está na planta A: sem isto o limite do mapa e a rampa do Planalto seriam parede invisível. */
const limites = lugar('limites', [0, 0, 0], (l) => {
  const { minX, maxX, minZ, maxZ } = LIMITES;
  for (const [a, b] of [[minX - 0.4, minX], [maxX, maxX + 0.4]]) l.solido('baixo', a, b, 0, 1, minZ - 0.4, maxZ + 0.4);
  for (const s of [-1, 1]) {
    const x = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    l.solido('baixo', ...x(36, 58), 0, 1, minZ - 0.4, minZ); l.solido('baixo', ...x(18.75, 58), 0, 1, maxZ, maxZ + 0.4);
  }
});

const acrescimos = lugar('acrescimos', [0, 0, 0], (l) => {
  const { maxZ } = LIMITES;
  l.solido('baixo', -18.75, -14, 1.2, 2.2, maxZ, maxZ + 0.4); l.solido('baixo', 14, 18.75, 1.2, 2.2, maxZ, maxZ + 0.4);
  l.solido('baixo', -16.5, -11.5, 0, 1, -56.5, -56);
  /* Fecham bolsões sem saída e as diagonais acima dos 189 m da planta. */
  for (const s of [-1, 1]) {
    const x = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    l.solido('sebe', ...x(35.6, 38), 0, 2.2, -90, -85); l.solido('sebe', ...x(18.75, 24), 0, 2.2, 85, 87);
    for (const z of [-74.5, 74.5]) l.solido('sebe', ...x(41.5, 56), 0, 2.2, z - 0.6, z + 0.6);
    l.solido('escuro', ...x(22.8, 29.2), 0, 4, -102, -97.55); l.solido('escuro', ...x(29.2, 35.6), 0, 4, -102, -90); l.solido('escuro', ...x(12.15, 13.94), 1.2, 4.6, 91, 102);
  }
  l.solido('escuro', -22.8, 22.8, 0, 4, -102, -95); l.solido('escuro', -12.15, 12.15, 1.2, 4.6, 95.55, 102); l.solido('escuro', -7.8, 7.8, 1.2, 4.6, 93.2, 95.55);
});

export const LUGARES = Object.freeze([
  terreno, vias, jardins, sebes, muros, barreiras, bancos, canteiros, guaritas, barracas, onibus, luminarias, palmeiras, arvores, espelhos,
  candangos, justica, pombal, museu, casaDeCha, salaoCha, lucioCosta, planalto, respawnPlanalto, stf, respawnStf, congresso, panteao, pira, mastro, limites, acrescimos,
]);

export const NASCIMENTOS = Object.freeze({
  E: [-9, -3, 3, 9].map((x) => ({ x, z: -90, yaw: Math.PI })),
  B: [-9, -3, 3, 9].map((x) => ({ x, z: 90, yaw: 0 })),
});
/* Nenhuma no eixo da praça: com uma ali, o miolo junta mais da metade das mortes. Nomes curtos
   porque a faixa do celular só mostra uns 24 caracteres. `mastro` cabe sob a laje do salão. */
export const BANDEIRAS = Object.freeze([
  { id: 'N', label: 'PALMAS', x: -45, z: -45 }, { id: 'E', label: 'ÁGUA', x: -39, z: 6 }, { id: 'MID', label: 'LÚCIO', x: -23, z: 0 },
  { id: 'B', label: 'CHÁ', x: 39, z: 0, mastro: 2.6 }, { id: 'S', label: 'JARDIM', x: 53, z: 35 },
]);
export const ROTAS = Object.freeze({
  oeste: [[-3, -90], [-28, -76], [-35, -69], [-38, -58], [-37, -30], [-38, -19], [-37, 0], [-38, 27], [-37, 30], [-38, 58], [-31.5, 67], [-25.5, 73], [-24, 81.5], [-16.5, 81.5], [-5, 86.5], [-4.5, 87], [-3, 90]],
  centro: [[-3, -90], [-5, -88], [-4.5, -85.5], [-1, -76.5], [0, -76], [2, -58], [5, -40], [0, -8], [0, 0], [-0.5, 30.5], [-5, 40], [-5, 62], [-3, 74], [-4.5, 81.5], [-3, 90]],
  leste: [[-3, -90], [15.5, -85], [28, -76], [36, -69], [41, -58], [41, -26], [41, -14], [41.5, -7.5], [38, 0], [41, 14], [41, 26], [40, 56], [31.5, 67], [25.5, 73], [24, 81.5], [16.5, 81.5], [-3, 90]],
});
export const ARMAS = Object.freeze([
  ['oeste', 'awp', -36, -62], ['oeste', 'sks', -36, 62], ['oeste', 'ak', -37, -43], ['oeste', 'm4', -37, 43], ['oeste', 'shotgun', -39, -27], ['oeste', 'mp5', -39, 26], ['oeste', 'svd', -39.5, -7], ['oeste', 'pistol', -39.5, 14],
  ['centro', 'scar', 2, -65], ['centro', 'famas', 2, 65], ['centro', 'lmg', -1, -51], ['centro', 'md97', 1, 51], ['centro', 'uzi', 2, -28], ['centro', 'deagle', -2, 28], ['centro', 'm4', -4, -10], ['centro', 'ak', 4, 10],
  ['leste', 'mosin', 39, -61], ['leste', 'carbine', 39, 61], ['leste', 'm92', 41, -43], ['leste', 'awp', 41, 43], ['leste', 'revolver38', 41, -27], ['leste', 'mp5', 41, 27], ['leste', 'p90', 38, -5], ['leste', 'shotgun', 38, 10],
].map(([rota, arma, x, z]) => Object.freeze({ rota, arma, x, z })));
