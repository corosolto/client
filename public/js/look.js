/* look.js — LOOK por mapa (RC1 do plans/23): céu, névoa, sol e grade nascem do MESMO
   lugar e bloom.js deriva desta tabela. Cores medidas por tools/eval/look-horizonte.py. */
export const LOOK = {
  amazonia: {   // equador úmido: céu lavado de água, névoa verde densa
    sky: '/img/textures/sky_amazonia.webp',
    horizonte: 0xc9d0cd,   // look-horizonte.py sobre sky_amazonia.webp (banda 429-441 de 887)
    zenite: 0x7c919f,
    sol: { cor: 0xfff2dc, i: 1.45, pos: [12, 38, 10] },
    hemi: { ceu: 0xdfe8e4, chao: 0x3d4a33, i: 1.05 },
    neblina: { d: 0.0112, solDir: [12, 38, 10], forca: 0.18 },
    grade: { exposicao: 1.50, piso: 0.0050, expAces: 1.60 },
  },

  mansao: {   // Joá: sol de fim de tarde sobre o mar
    sky: '/img/textures/sky_mansao.webp', brilhoCeu: 2.4,
    horizonte: 0x606366,
    zenite: 0x323c4c,
    sol: { cor: 0xffefd8, i: 1.8, pos: [15, 30, -15] },
    hemi: { ceu: 0xf6f3ea, chao: 0x665c50, i: 1.02 },
    neblina: { d: 0.0068, solDir: [30, 32, 24], forca: 0.94 },
    grade: { exposicao: 1.36, piso: 0.0043, expAces: 1.46 },
    horizonte3d: {
      ilhas: [{ az: -1.02, dist: 128, r: 20, h: 14, cor: 0x3f5a42, mistura: 0.10, praia: 0xc0b49b }],
      morros: [
        { az: -2.55, dist: 172, r: 50, h: 28, cor: 0x3a5540, mistura: 0.16 },
        { az: -0.38, dist: 158, r: 44, h: 25, cor: 0x3a5340, mistura: 0.13 },
        { az: -1.95, dist: 258, r: 90, h: 62, cor: 0x445c46, mistura: 0.36 },
        { az: -0.82, dist: 222, r: 74, h: 46, cor: 0x3d5742, mistura: 0.28 },
        { az: -1.42, dist: 298, r: 115, h: 84, cor: 0x4a604c, mistura: 0.46 },
      ],
      bruma: { cor: 0xe2be89, y: 2.4, raio: 330, altura: 17, opacidade: 0.34 },
    },
  },
  corrego: {   // SP abafado: céu cinza de chuva que não cai
    sky: '/img/textures/sky_sp.webp',
    horizonte: 0xd6dad9,
    zenite: 0x98a4b1,
    sol: { cor: 0xffc888, i: 1.7, pos: [20, 35, 15] },
    hemi: { ceu: 0xd8b89a, chao: 0x4a3830, i: 0.85 },
    neblina: { d: 0.0102, solDir: [20, 35, 15], forca: 0.72 },
    grade: { exposicao: 1.42, piso: 0.0054, expAces: 1.52 },
  },
  campomorro: {   // várzea do RJ: azul aberto, terra quente
    sky: '/img/textures/sky_morro.webp', brilhoCeu: 2.4,
    horizonte: 0x6c6f7b,
    zenite: 0x898e9e,
    sol: { cor: 0xffd9a8, i: 1.65, pos: [30, 42, 10] },
    hemi: { ceu: 0xeaf2f6, chao: 0x67584a, i: 1.16 },
    neblina: { d: 0.0082, solDir: [28, 38, 18], forca: 0.84 },
    grade: { exposicao: 1.60, piso: 0.0048, expAces: 1.70 },
  },
  velho_oeste: {   // sertão (map2 retheme): fim de tarde quente, sol baixo raspando, ar seco
    sky: { kind: 'procedural', model: 'dry-afternoon', horizonHold: 0.10, curve: 0.55,
      halo: 0xffcf9e, haloStrength: 0.56, haloFocus: 7 },
    horizonte: 0xd7a477,   // banda baixa laranja; fog deriva deste mesmo horizonte
    zenite: 0x6d86a3,
    sol: { cor: 0xffd0a0, i: 1.9, pos: [-30, 14, -18] },
    hemi: { ceu: 0xf0d0b2, chao: 0x73523a, i: 1.16 },
    neblina: { d: 0.0056, solDir: [-30, 14, -18], forca: 0 },
    grade: { exposicao: 1.48, piso: 0.0050, expAces: 1.58 },
  },
  parque_treta: {   // Madureira no fim de tarde: sol baixo, céu roxo e sombras longas
    sky: '/img/textures/sky_parque.webp',
    horizonte: 0x7b739a,   // look-horizonte.py sobre sky_parque.webp (banda 498-510 de 1024)
    zenite: 0x193660,
    sol: { cor: 0xffc890, i: 1.75, pos: [-38, 16, -8] },
    hemi: { ceu: 0xd9c2e0, chao: 0x4f4034, i: 1.0 },
    neblina: { d: 0.0075, solDir: [-38, 16, -8], forca: 0.88 },
    grade: { exposicao: 1.42, piso: 0.0050, expAces: 1.52 },
  },

  praca_poderes_hd: {   // Brasília às 9 h na seca: sol a nascente, céu lavado no horizonte, pedra clara devolvendo luz
    sky: '/img/textures/sky_brasilia_hd_manha.webp',
    assado: true, forcaCeu: 2.5,         // o panorama guarda luz da cena, não cor de tela: passa de 1 no horizonte e nas nuvens
    limiarBrilho: 3.2,     // mármore no sol passa de 1 aqui; com o limiar comum o prédio inteiro ganha halo
    franja: 0,             // caixilho e grade finos contra o céu viravam risco vermelho e azul
    grao: 0.012,           // o grão cheio do filme lia como ruído no céu e no mármore lisos
    zenite: 0x1c2e57,
    horizonte: 0x7a7864,   // look-horizonte.py sobre sky_brasilia_hd_manha.webp (banda 1010-1022 de 2048)
    sol: { cor: 0xffeed8, i: 5.6, pos: [120, 95, -45] },
    hemi: { ceu: 0xb7ac88, chao: 0xfff6ec, i: 0.34 },
    neblina: { d: 0.0006, solDir: [120, 95, -45], forca: 0.05 },
    rebote: '#23211d',     // a calçada no sol devolve mais luz do que o chão pintado no panorama
    grade: { exposicao: 1.5, piso: 0.0042, expAces: 1.58 },
  },

  lisboa_rossio: {   // Rossio às 16 h: sol de sudoeste na fachada do teatro, calçada clara devolvendo luz
    sky: '/img/textures/sky_lisboa_rossio.webp',
    assado: true, forcaCeu: 2.2,
    limiarBrilho: 3.2,
    franja: 0,
    zenite: 0x1d2f59,
    horizonte: 0x787763,   // look-horizonte.py sobre sky_lisboa_rossio.webp (banda 1010-1022 de 2048)
    sol: { cor: 0xffe3bf, i: 5.4, pos: [-57.7, 101.2, 123.8] },
    hemi: { ceu: 0xdcdcdc, chao: 0xf0dcb8, i: 1.45 },
    neblina: { d: 0.0012, solDir: [-57.7, 101.2, 123.8], forca: 0.12 },
    grade: { exposicao: 1.35, piso: 0.0042, expAces: 1.45 },
  },

  invasao_morro: {   // fim de tarde na ladeira: sol baixo de oeste, sombra comprida nos becos
    sky: '/img/textures/sky_brasilia_hd_tarde.webp',
    assado: true, forcaCeu: 4,
    limiarBrilho: 3.2,
    franja: 0,
    zenite: 0x191f38,
    horizonte: 0x5b3e2f,   // look-horizonte.py sobre sky_brasilia_hd_tarde.webp (banda 1010-1022 de 2048)
    sol: { cor: 0xffc981, i: 8.6, pos: [-120, 53.6, -8.4] },
    hemi: { ceu: 0xfcf8fe, chao: 0xffe2cc, i: 0.6 },   // só 30% do chão das rotas pega sol: a sombra precisa de céu
    neblina: { d: 0.0014, solDir: [-120, 53.6, -8.4], forca: 0.35 },
    grade: { exposicao: 1.5, piso: 0.0042, expAces: 1.58 },
  },

  penitenciaria: {   // fim de tarde de presídio: azul-chumbo, glow de vapor de sódio; os holofotes quentes carregam a cena
    sky: '/img/textures/sky_penitenciaria.webp',
    horizonte: 0x567186,   // look-horizonte.py sobre sky_penitenciaria.webp (banda 498-510 de 1024)
    zenite: 0x5e85a3,
    sol: { cor: 0x9db8d8, i: 0.55, pos: [25, 40, -18] },
    hemi: { ceu: 0x5e7f9d, chao: 0x2a2b26, i: 0.5 },
    neblina: { d: 0.0085, solDir: [25, 40, -18], forca: 0.6 },
    /* grade calibrada por medição (25/08): com 1,50 a média dos 4 frames 3:2 media
       L* 20,1 — buraco preto. Alvo noturno L* ≈ 37 (mapa de dia mira 42-48);
       piso·exposicao ≈ 0,022 segura blk < 1 % (mesma receita do loja_h R9). */
    grade: { exposicao: 2.60, piso: 0.0085, expAces: 2.80 },
  },
};

/* Outras horas do mesmo mapa. `abrigo`: quanto sobra, debaixo de teto, da claridade da manhã. */
const HORAS = {
  praca_poderes_hd: {
    manha: LOOK.praca_poderes_hd,
    tarde: {
      sky: '/img/textures/sky_brasilia_hd_tarde.webp', assado: true, forcaCeu: 4, limiarBrilho: 3.2, franja: 0, grao: 0.012, abrigo: 0.8, frioNoVidro: 0.75, rebote: '#372c22',
      zenite: 0x191f38, horizonte: 0x5b3e2f,
      sol: { cor: 0xffc981, i: 8.6, pos: [-120, 42, -28] },
      hemi: { ceu: 0xfcf8fe, chao: 0xffe2cc, i: 0.264 },
      neblina: { d: 0.0008, solDir: [-120, 42, -28], forca: 0.35 },
      grade: { exposicao: 1.5, piso: 0.0042, expAces: 1.58 },
    },
    noite: {
      sky: '/img/textures/sky_brasilia_hd_noite.webp', assado: true, forcaCeu: 0.8, limiarBrilho: 0.5, franja: 0, grao: 0.012, abrigo: 0.42, eletrica: true, cinza: 0.85,
      zenite: 0x1b1e36, horizonte: 0x2a2832,
      sol: { cor: 0xa3bcff, i: 0.6, pos: [-110, 113, -12] },
      hemi: { ceu: 0xd0dffc, chao: 0x90afff, i: 0.113 },
      neblina: { d: 0.0013, solDir: [-110, 113, -12], forca: 0.2 },
      grade: { exposicao: 1.5, piso: 0.0042, expAces: 1.58 },
    },
  },
};
export const horasDoMapa = (mapId) => Object.keys(HORAS[mapId] || {});

/* A sala inteira vê o mesmo céu: a hora sai da semente que o servidor manda no começo da partida. */
export function defineHora(mapId, semente = 0, pedida = '') {
  const nomes = horasDoMapa(mapId); if (!nomes.length) return null;
  const hora = nomes.includes(pedida) ? pedida : nomes[Math.abs(semente | 0) % nomes.length];
  LOOK[mapId] = HORAS[mapId][hora];
  return hora;
}
