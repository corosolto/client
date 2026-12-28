/* Planta do Rossio comprimido, em metros de mundo: +X leste, -Z norte, coluna de D. Pedro IV na origem.
   Medidas de fachada, onda e fonte: public/models/lisboa/FONTE.md. */
export const LIMITES = Object.freeze({ minX: -53, maxX: 52, minZ: -82, maxZ: 80 });
export const PRACA = Object.freeze({ x: 18, z0: -52, z1: 56, y: 0.14 });
export const FONTES = Object.freeze([-27, 27].map((z) => Object.freeze({ x: 0, z, r: 6, borda: 1.05, agua: 0.84 })));
export const TEATRO = Object.freeze({ x: 18, z0: -70, z1: -52, portico: 12, frente: -46, degraus: -43, fundo: -73, piso: 0.9, teto: 6, portas: [[-8, -5], [-1.5, 1.5], [5, 8]], saida: [-3, 3] });
/* Biombo do salão: sem ele a porta dos fundos mira a praça inteira. */
export const BIOMBO = Object.freeze({ x: 3, z0: -61.3, z1: -60.9 });
export const ARCO = Object.freeze({ x: 2.5, z0: 56, z1: 68, nasce: 3.1, alto: 6.2 });
export const TRILHO = 20.5;
export const COLUNA = Object.freeze({ base: 9.7, fuste: 21, topo: 22.8, r: 0.64 });

/* Prédio: pegada, beiral e a face que se vê de cada lado (y do pé, estilo, largura de cada casa). */
const p = (id, x0, x1, z0, z1, faces, extra = {}) => Object.freeze({ id, x0, x1, z0, z1, alto: 15.6, faces, ...extra });
const praca = (y = 0) => ({ y, estilo: 'praca' }), beco = (y) => ({ y, estilo: 'beco' }), passagem = { y: 0, estilo: 'passagem' };
export const PREDIOS = Object.freeze([
  p('carmo-norte', -45, -32, -60, -14, { L: praca(), O: beco(3), N: passagem, S: passagem }),
  p('carmo-sul', -45, -32, -8, 56, { L: praca(), O: beco(3), N: passagem, S: passagem }),
  p('ginja-norte', 32, 45, -60, 8, { O: praca(), L: beco(0.14), N: passagem, S: passagem }),
  p('ginja-sul', 32, 45, 14, 56, { O: praca(), L: beco(0.14), N: passagem, S: passagem }),
  p('restauradores-oeste', -53, -25, -82, -70, { S: beco(0), L: praca() }),
  p('restauradores-leste', 25, 52, -82, -70, { S: beco(0), O: praca() }),
  p('aurea', -53, -22, 64, 80, { N: beco(0), L: praca() }),
  p('augusta', 22, 52, 64, 80, { N: beco(0), O: praca() }),
  p('bandeira-oeste', -18, -2.5, 56, 68, { N: praca(), S: praca(), O: beco(0), L: passagem }),
  p('bandeira-leste', 2.5, 18, 56, 68, { N: praca(), S: praca(), L: beco(0), O: passagem }),
  p('encosta-carmo', -63, -53, -70, 64, { L: beco(3) }, { alto: 17.4 }),
  p('encosta-castelo', 52, 62, -70, 64, { O: beco(0.14) }, { alto: 14.4 }),
  p('fundo-norte', -25, 25, -92, -82, { S: praca() }, { alto: 14.6 }),
  p('fundo-sul', -22, 22, 80, 90, { N: praca() }, { alto: 14.6 }),
  p('ressalto-carmo-n', -53, -48.6, -40, -34, { L: beco(3), N: beco(3), S: beco(3) }, { alto: 9.8 }),
  p('ressalto-carmo-s', -49.4, -45, 26, 32, { O: beco(4.2), N: beco(4.2), S: beco(4.2) }, { alto: 11.6 }),
  p('ressalto-ginja-n', 48.5, 52, -36, -30, { O: beco(0.14), N: beco(0.14), S: beco(0.14) }, { alto: 8 }),
  p('ressalto-ginja-s', 45, 48.5, 30, 36, { L: beco(0.14), N: beco(0.14), S: beco(0.14) }, { alto: 8 }),
]);

/* Escadinhas: `de` e `ate` são [posição, altura] no eixo, `degraus` só para o desenho. */
export const ESCADAS = Object.freeze([
  { x0: -45, x1: -32, z0: -70, z1: -60, eixo: 'x', de: [-45, 3], ate: [-32, 0.14], degraus: 18, pedra: 'paralelo' },
  { x0: -45, x1: -32, z0: -14, z1: -8, eixo: 'x', de: [-45, 3], ate: [-32, 0.14], degraus: 18, pedra: 'paralelo' },
  { x0: -45, x1: -32, z0: 56, z1: 64, eixo: 'x', de: [-45, 4.2], ate: [-32, 0.14], degraus: 26, pedra: 'paralelo' },
  { x0: -53, x1: -45, z0: 12, z1: 18, eixo: 'z', de: [12, 3], ate: [18, 4.2], degraus: 8, pedra: 'paralelo' },
  { x0: -TEATRO.portico, x1: TEATRO.portico, z0: TEATRO.frente, z1: TEATRO.degraus, eixo: 'z', de: [TEATRO.frente, TEATRO.piso], ate: [TEATRO.degraus, PRACA.y], degraus: 5, pedra: 'lioz' },
  { x0: -4, x1: 4, z0: TEATRO.fundo, z1: TEATRO.z0, eixo: 'z', de: [TEATRO.fundo, 0], ate: [TEATRO.z0, TEATRO.piso], degraus: 6, pedra: 'lioz' },
]);
/* `chao`: calcada (com borda preta), ondas, paralelo ou salao. */
export const PISOS = Object.freeze([
  { x0: -PRACA.x, x1: PRACA.x, z0: -43, z1: PRACA.z1, y: PRACA.y, chao: 'ondas' },
  { x0: -PRACA.x, x1: -TEATRO.portico, z0: PRACA.z0, z1: -43, y: PRACA.y, chao: 'calcada' }, { x0: TEATRO.portico, x1: PRACA.x, z0: PRACA.z0, z1: -43, y: PRACA.y, chao: 'calcada' },
  { x0: -32, x1: -25, z0: -70, z1: 64, y: PRACA.y, chao: 'calcada' }, { x0: 25, x1: 32, z0: -70, z1: 64, y: PRACA.y, chao: 'calcada' },
  { x0: -53, x1: -45, z0: -70, z1: 12, y: 3, chao: 'paralelo' }, { x0: -53, x1: -45, z0: 18, z1: 64, y: 4.2, chao: 'paralelo' },
  { x0: 45, x1: 52, z0: -70, z1: 64, y: PRACA.y, chao: 'paralelo' },
  ...[[-70, -60], [8, 14], [56, 64]].map(([z0, z1]) => ({ x0: 32, x1: 45, z0, z1, y: PRACA.y, chao: 'paralelo' })),
  { x0: -TEATRO.portico, x1: TEATRO.portico, z0: TEATRO.z0, z1: TEATRO.frente, y: TEATRO.piso, chao: 'salao' },
  { x0: -ARCO.x, x1: ARCO.x, z0: ARCO.z0, z1: ARCO.z1, y: PRACA.y, chao: 'calcada' },
  { x0: -25, x1: 25, z0: -82, z1: TEATRO.z0, y: 0, chao: 'paralelo' }, { x0: -22, x1: 22, z0: ARCO.z1, z1: 80, y: 0, chao: 'paralelo' },
  { x0: -25, x1: -PRACA.x, z0: TEATRO.z0, z1: ARCO.z1, y: 0, chao: 'paralelo' }, { x0: PRACA.x, x1: 25, z0: TEATRO.z0, z1: ARCO.z1, y: 0, chao: 'paralelo' },
]);

/* Peça pronta: [modelo, x, z, giro em graus]. A altura sai do chão embaixo dela. */
export const PECAS = Object.freeze([
  ['pedestal', 0, 0, 0],
  ['eletrico', -TRILHO, -14, 90], ['eletrico', TRILHO, 3, -90], ['eletrico', TRILHO, 49.5, -90], ['eletrico', -TRILHO, 49.5, 90],
  ['quiosque', -11, -13, 0], ['quiosque', 11, 13, 0], ['quiosque', -27.2, -38, 0], ['quiosque', 27.2, 40, 0],
  ['flores', 11.5, -17, -90], ['flores', -1.75, 51.6, 180], ['flores', 1.75, 51.6, 180], ['flores', -17.3, 40.6, 90], ['flores', 17.3, 40.6, -90], ['flores', -14.6, 5.2, 90], ['flores', 14.6, -5.2, -90],
  ['galo', -8.5, 44, 20],
  ['tuktuk', 23.4, -40, 82], ['tuktuk', -24, 30, -98], ['tuktuk', -8, -75.6, 12],
  ['esplanada', -30, 17, 0], ['esplanada', -29.6, 21.5, 20], ['esplanada', -30, 33, 0], ['esplanada', -29.8, 37, -15],
  ['esplanada', 30, -33, 0], ['esplanada', 29.6, -37, 25], ['esplanada', 30, -18, 0], ['esplanada', 29.8, -14, -15],
  ['castanhas', -8.5, -36, 25], ['castanhas', 28.4, 46, 100], ['castanhas', -49.8, 60.5, 0],
  ...[[-52.3, -55], [-45.7, -44], [-52.3, -29], [-45.7, -16], [-52.3, 9], [-45.7, 20.5], [-52.3, 43], [45.7, -57], [51.3, -42], [45.7, -22], [51.3, -4], [45.7, 5.5], [51.3, 18], [45.7, 40], [51.3, 55]].map(([x, z]) => ['vasos', x, z, x < 0 ? (x < -49 ? 90 : -90) : (x > 49 ? -90 : 90)]),
  ['barris', -46.2, -22, 0], ['barris', -51.8, -6, 90], ['barris', -46.2, 40, 0], ['barris', -51.8, 50, 90], ['barris', 46.2, -48, 180], ['barris', 50.8, -20, 90],
  ['barris', 46.2, 2, 180], ['barris', 50.8, 24, 90], ['barris', 46.2, 52, 180], ['barris', -14, -34, 40], ['barris', 14, 36, 220], ['barris', 5, -75.4, 90], ['barris', -6, 73, 0],
].map(([id, x, z, graus]) => Object.freeze({ id, x, z, ang: graus * Math.PI / 180 })));
export const POSTES = Object.freeze([-40, -20, -8, 8, 20, 40].flatMap((z) => [[-16.6, z, 90], [16.6, z, 90]]).concat([[-26, -55, 90], [26, -55, 90], [-26, 52, 90], [26, 52, 90]]));
export const ARVORES = Object.freeze([-37, -16, 12, 33].flatMap((z, k) => [[-14.6, z + 1, 1 + k * 0.7], [14.6, z - 1, 3 + k * 0.9]]));
/* Candeeiro de parede dos becos: [x, z, y do pé, giro]; o braço do modelo aponta para o lado da rua. */
export const CANDEEIROS = Object.freeze([-52, -26, -2, 38, 56].flatMap((z) => { const y = z > 18 ? 7.3 : 6.1; return [[-52.47, z, y, 0], [-45.53, z + 9, z + 9 > 18 ? 7.3 : 6.1, 180]]; }).concat([-52, -24, -6, 20, 42].flatMap((z) => [[45.53, z, 3.5, 0], [51.47, z + 9, 3.5, 180]])));
/* Peça repetida vai em InstancedMesh; a dos arranjos segura tiro por cópias invisíveis. */
export const EM_LOTE = new Set(['esplanada', 'poste', 'candeeiro', 'arvore', 'arvore-b', 'pipa', 'caixote']);
/* Coluna de anúncio (Morris): 0,7 m de raio e 4,9 m, corta visada longa sem tirar passagem. */
export const ANUNCIOS = Object.freeze([[-23.4, -30], [22.2, 40], [-22.2, 40], [26.4, -48], [-31, -22], [31, 22], [25.5, -3], [47.6, 47], [-19.6, 72], [22.4, -72]]);

/* Tapume de obra, 2,6 m de alto, desencontrado de par em par: nenhuma base mira a rua inteira. */
export const TAPUMES = Object.freeze([-1, 1].flatMap((s) => [[18.1, 21.9, -57.2, -57], [21.3, 27.4, -51.4, -51.2], [17.2, 17.4, 44, 47.4], [25.2, 28.6, 52, 52.2]].map(([a, b, z0, z1]) => Object.freeze({ x0: s < 0 ? -b : a, x1: s < 0 ? -a : b, z0, z1 }))));

/* Arranjo que vira várias peças prontas: [modelo, dx, dy, dz, giro em graus, escala], no espaço do arranjo.
   A banca de flores não tem modelo: é desenhada em map_lisboa_flores.js. */
export const ARRANJOS = Object.freeze({
  barris: [['pipa', -0.38, 0, -0.5, 20, 1], ['pipa', 0.36, 0, -0.47, 200, 0.94], ['caixote', -0.12, 0, 0.4, 93, 1], ['caixote', -0.1, 0.4, 0.42, 85, 1], ['caixote', -0.16, 0.8, 0.38, 98, 1]],
  flores: [],
});
export const desmonta = (alturaEm) => PECAS.filter((p) => ARRANJOS[p.id]).flatMap((p) => { const c = Math.cos(p.ang), s = Math.sin(p.ang), y = alturaEm(p.x, p.z); return ARRANJOS[p.id].map(([id, dx, dy, dz, graus, e]) => ({ id, x: p.x + dx * c + dz * s, y: y + dy, z: p.z - dx * s + dz * c, ang: p.ang + graus * Math.PI / 180, e })); });

/* Corpo de cada peça no espaço dela: [x0, x1, z0, z1, altura]. */
const CORPO = {
  eletrico: [[-4.1, 4.1, -1.05, 1.05, 3.2]], pedestal: [[-3.15, 3.15, -3.15, 3.15, 0.42], [-2.5, 2.5, -2.5, 2.5, 9.6]],
  quiosque: [[-1.2, 1.2, -0.5, 0.5, 4], [-0.88, 0.88, -0.88, 0.88, 4], [-0.5, 0.5, -1.2, 1.2, 4]], flores: [[-1.38, 1.38, -0.89, -0.8, 2.5], [-1.38, 1.38, -0.8, 1.05, 1.5]], galo: [[-0.48, 0.48, -0.6, 0.7, 2.5]],
  tuktuk: [[-1.4, 1.4, -0.66, 0.66, 1.7]], vasos: [[-0.5, 0.5, -0.36, 0.36, 0.95]], castanhas: [[-0.8, 0.8, -0.42, 0.42, 1.3]], esplanada: [[-0.42, 0.42, -0.95, 0.95, 0.95]], barris: [[-0.74, 0.72, -0.86, -0.12, 1.05], [-0.62, 0.38, 0.03, 0.78, 1.2]],
};

export function corposSolidos(alturaEm) {
  const corpos = [], poe = (dono, x0, x1, y0, y1, z0, z1, giro) => corpos.push({ dono, x0, x1, y0, y1, z0, z1, giro });
  const redondo = (dono, x, z, r, y0, y1) => { const n = r > 3 ? 13 : 5; for (let k = 1; k <= n; k++) { const g = Math.PI / 2 * k / (n + 1), a = Math.cos(g), b = Math.sin(g); poe(dono, x - r * a, x + r * a, y0, y1, z - r * b, z + r * b); } };
  for (const e of PREDIOS) poe(e.id, e.x0, e.x1, 0, e.alto, e.z0, e.z1);
  poe('arco', -ARCO.x, ARCO.x, ARCO.alto, 15.6, ARCO.z0, ARCO.z1);
  const T = TEATRO, muro = (x0, x1, z0, z1, y0 = 0, y1 = 13) => poe('teatro', x0, x1, y0, y1, z0, z1);
  muro(-T.x, -T.portico, T.z0, T.z1); muro(T.portico, T.x, T.z0, T.z1); muro(-T.portico, T.portico, T.z0, T.z1, T.teto, 13);
  const vao = (z0, z1, furos, alto) => { let x = -T.portico; for (const [a, b] of furos) { muro(x, a, z0, z1, 0, T.teto); muro(a, b, z0, z1, alto, T.teto); x = b; } muro(x, T.portico, z0, z1, 0, T.teto); };
  vao(T.z1 - 0.6, T.z1, T.portas, 4.6); vao(T.z0, T.z0 + 0.6, [T.saida], 4.6);
  poe('biombo', -BIOMBO.x, BIOMBO.x, 0.9, 4, BIOMBO.z0, BIOMBO.z1);
  for (const x of COLUNATA) redondo('colunata', x, T.frente - 0.9, 0.66, 0.9, 9);
  for (const s of [-1, 1]) {
    poe('guarda', s < 0 ? -T.portico - 0.3 : T.portico, s < 0 ? -T.portico : T.portico + 0.3, 0, 1.9, T.z1, T.frente);
    for (const z of [-65, -57]) redondo('salao', s * 7.5, z, 0.42, 0.9, 6);
  }
  for (const f of FONTES) redondo('fonte', f.x, f.z, f.r, 0, f.borda);
  for (const q of PECAS) for (const [x0, x1, z0, z1, alto] of CORPO[q.id]) { const y = alturaEm(q.x, q.z); poe(q.id, q.x + x0, q.x + x1, y, y + alto, q.z + z0, q.z + z1, { ang: q.ang, cx: q.x, cz: q.z }); }
  for (const [x, z] of ANUNCIOS) { const y = alturaEm(x, z); redondo('morris', x, z, 0.72, y, y + 4.3); }
  for (const c of TAPUMES) { const y = alturaEm((c.x0 + c.x1) / 2, c.z0); poe('tapume', c.x0, c.x1, y - 0.2, y + 2.6, c.z0, c.z1); }
  for (const [x, z] of POSTES) { const y = alturaEm(x, z); poe('poste', x - 0.17, x + 0.17, y, y + 4.6, z - 0.17, z + 0.17); }
  for (const [x, z] of ARVORES) { const y = alturaEm(x, z); poe('arvore', x - 0.2, x + 0.2, y, y + 3, z - 0.2, z + 0.2); }
  return corpos;
}
export const COLUNATA = Object.freeze([-10.2, -6.4, -2.7, 2.7, 6.4, 10.2]);

export const NASCIMENTOS = Object.freeze({
  E: [-9, -3, 3, 9].map((x) => ({ x, z: -79.5, yaw: Math.PI })),
  B: [-9, -3, 3, 9].map((x) => ({ x, z: 77.5, yaw: 0 })),
});
export const BANDEIRAS = Object.freeze([
  { id: 'N', label: 'BONDE', x: 28.5, z: -26 }, { id: 'E', label: 'CARMO', x: -49, z: 4 }, { id: 'MID', label: 'PEDRO', x: 7.5, z: 3 },
  { id: 'B', label: 'GINJA', x: 48.5, z: -12 }, { id: 'S', label: 'CAFÉ', x: -28, z: 27 },
]);
export const ROTAS = Object.freeze({
  oeste: [[-3, -79.5], [-14, -75], [-22, -72], [-29, -65], [-38, -65], [-48, -65], [-49, -45], [-46.8, -40], [-46.8, -34], [-49, -26], [-49, 4], [-49, 15], [-51, 24], [-51.2, 34], [-49, 44], [-49, 60], [-38, 60], [-28, 60], [-20, 62], [-20, 70], [-3, 77.5]],
  carmo: [[-49, -11], [-38, -11], [-28, -11], [-23, -4], [-16, 0], [-7, 0]],
  centro: [[-3, -79.5], [0, -74], [0, -71], [0, -67.5], [4.6, -64], [4.6, -58], [0, -54], [0, -49], [4.5, -44.5], [7.5, -40], [7.5, -30], [7, -10], [7, 10], [7.5, 27], [7, 40], [5.6, 50], [3.6, 54.6], [0, 57], [0, 62], [0, 70], [-3, 77.5]],
  amparo: [[7, 6], [16, 8], [22, 8], [28, 11], [38, 11], [48.5, 11]],
  leste: [[-3, -79.5], [14, -75], [22, -68], [29, -65], [38, -65], [48.5, -65], [48.5, -45], [46.8, -36], [46.8, -30], [48.5, -20], [48.5, 11], [49, 22], [50.2, 30], [50.2, 36], [48.5, 44], [48.5, 60], [38, 60], [28, 60], [20, 62], [20, 70], [-3, 77.5]],
  passeioOeste: [[-29, -65], [-24, -56], [-29, -48], [-28.5, -30], [-28, -11], [-27.5, 6], [-27.5, 27], [-28, 45], [-28, 60]],
  passeioLeste: [[29, -65], [24, -56], [28, -46], [27.5, -26], [27, -6], [28, 11], [28, 30], [30, 40], [28, 48], [28, 60]],
});
export const ARMAS = Object.freeze([
  ['oeste', 'awp', -49, -56], ['oeste', 'm4', -51, -28], ['oeste', 'shotgun', -39, -11], ['oeste', 'mp5', -48, 9], ['oeste', 'ak', -51, 37], ['oeste', 'svd', -49, 58], ['oeste', 'pistol', -28, -52], ['oeste', 'uzi', -28, 12],
  ['centro', 'scar', 0, -56], ['centro', 'famas', 0, 62], ['centro', 'lmg', -6, -48.5], ['centro', 'md97', 9, 46], ['centro', 'deagle', -7, 0], ['centro', 'm4', -9, -24], ['centro', 'ak', 9, 26], ['centro', 'revolver38', 0, -14],
  ['leste', 'awp', 48.5, 58], ['leste', 'mosin', 48.5, -56], ['leste', 'carbine', 47, -24], ['leste', 'm92', 39, 11], ['leste', 'p90', 48.5, 16], ['leste', 'sks', 50.3, 40], ['leste', 'shotgun', 28, 28], ['leste', 'mp5', 28, -10],
].map(([rota, arma, x, z]) => Object.freeze({ rota, arma, x, z })));
