// Pega em 1ª pessoa das armas da fábrica. Quem aplica: vm-mao.js.

// Quanto da ponta do dedo pode passar do plano do gatilho, em metros: meia largura do arco da m4.
export const PONTA_ALEM = 0.007;

/* Graus que o dedo do gatilho desce: rente ao receptor, metade da ponta sumia atrás da chapa. O teto
   é o fundo do arco de cada arma. */
export const QUEDA = Object.freeze({ m4: 6, md97: 6, akm: 5, mp5: 10 });

/* Mão de apoio: [graus em volta do cano, topo, direita], em metros. Negativo sobe os dedos até as pontas
   passarem por cima do guarda-mão; a G3 vai para o outro lado porque o rasgo dela mostra os dedos. */
export const APOIO = Object.freeze({
  m4: [-30, 0.012, 0.005],
  md97: [-30, 0.012, 0.005],
  m400: [-34, 0.012, 0],
  mp5: [-28, 0.012, 0.005],
  carbine: [-23, 0.010, 0.003],
  g3: [15, -0.003, -0.008],
  g3sg1: [15, -0.003, -0.008],
});

/* Graus que as duas últimas juntas dos dedos de apoio fecham por cima do guarda-mão: [meio, ponta]. Esticadas, só as
   pontas apareciam do outro lado, longe do trilho, como bolinhas soltas. */
export const DOBRA = Object.freeze({
  m4: [0, 50],
  md97: [0, 50],
  m400: [0, 50],
  mp5: [0, 50],
  carbine: [0, 50],
});

// Na G3 o polegar vinha esticado ao lado da arma e parecia o dedo do gatilho; aqui ele dobra como na m4.
const DOBRADO = Object.freeze({ thumb_01_r: [-0.0107, -0.1451, -0.0204, 0.9892], thumb_02_r: [0.1044, -0.0727, -0.0871, 0.988], thumb_03_r: [-0.0578, 0.0027, 0.2735, 0.9601] });
export const POLEGAR = Object.freeze({ g3: DOBRADO, g3sg1: DOBRADO });

/* Posição da peça na palma (cm) e fator de cada junta. Gerado: tools/viewmodels/gen-pega-granada.mjs. */
export const GRANADA = Object.freeze({
  he: {
    peca: { p: [-12.0507, -6.7, 2.3336], q: [-0.1106, 0.6984, 0.6984, 0.1106] },
    dedos: {
      index_01_r: [-0.0209, -0.0446, 0.2282, 0.9724],
      index_02_r: [0, 0.0096, -0.3826, 0.9239],
      index_03_r: [0, -0.0009, 0.2588, 0.9659],
      middle_01_r: [-0.0069, 0.0003, 0.0519, 0.9986],
      middle_02_r: [0, -0.0081, -0.1821, 0.9833],
      middle_03_r: [0, -0.0017, -0.1305, 0.9914],
      ring_01_r: [-0.0067, 0.004, 0.025, 0.9997],
      ring_02_r: [0, 0.0054, -0.2334, 0.9724],
      ring_03_r: [0, 0.0031, -0.1045, 0.9945],
      pinky_01_r: [-0.0082, 0.0084, 0.0234, 0.9997],
      pinky_02_r: [0, 0.0148, -0.3824, 0.9239],
      pinky_03_r: [0, 0.0019, -0.0784, 0.9969],
      thumb_01_r: [0.1196, -0.1219, -0.0637, 0.9833],
      thumb_02_r: [-0.1671, 0.2316, -0.1181, 0.9511],
      thumb_03_r: [0.0999, -0.1377, 0.1195, 0.9781],
    },
  },
  flash: {
    peca: { p: [-11.2828, -6.2, 0.1828], q: [-0.2706, 0.6533, 0.6533, 0.2706] },
    dedos: {
      index_01_r: [0.0094, 0.02, -0.1022, 0.9945],
      index_02_r: [0, 0.0059, -0.2334, 0.9724],
      index_03_r: [0, -0.0014, 0.4305, 0.9026],
      middle_01_r: [-0.0034, 0.0002, 0.0259, 0.9997],
      middle_02_r: [0, -0.0058, -0.1304, 0.9914],
      middle_03_r: [0, 0.001, 0.0785, 0.9969],
      ring_01_r: [-0.04, 0.024, 0.1493, 0.9877],
      ring_02_r: [0, 0.0048, -0.2079, 0.9781],
      ring_03_r: [0, -0.0008, 0.0262, 0.9997],
      pinky_01_r: [-0.0409, 0.0418, 0.1167, 0.9914],
      pinky_02_r: [0, 0.0129, -0.3336, 0.9426],
      pinky_03_r: [0, -0.0019, 0.0784, 0.9969],
      thumb_01_r: [0.1337, -0.1202, -0.0301, 0.9833],
      thumb_02_r: [-0.1129, 0.15, -0.0893, 0.9781],
      thumb_03_r: [0.0765, -0.1187, 0.1526, 0.9781],
    },
  },
  smoke: {
    peca: { p: [-11.2828, -7, 0.1828], q: [-0.2706, 0.6533, 0.6533, 0.2706] },
    dedos: {
      index_01_r: [0.007, 0.015, -0.0767, 0.9969],
      index_02_r: [0, 0.0096, -0.3826, 0.9239],
      index_03_r: [0, -0.0012, 0.3584, 0.9336],
      middle_01_r: [0, 0, 0, 1],
      middle_02_r: [0, -0.0138, -0.3087, 0.9511],
      middle_03_r: [0, 0.0014, 0.1045, 0.9945],
      ring_01_r: [-0.0267, 0.0161, 0.0998, 0.9945],
      ring_02_r: [0, 0.0083, -0.3583, 0.9336],
      ring_03_r: [0, -0.0008, 0.0262, 0.9997],
      pinky_01_r: [-0.0164, 0.0168, 0.0468, 0.9986],
      pinky_02_r: [0, 0.012, -0.3088, 0.9511],
      pinky_03_r: [0, 0.0071, -0.2839, 0.9588],
      thumb_01_r: [0.0792, -0.0676, -0.0087, 0.9945],
      thumb_02_r: [-0.1396, 0.1588, -0.1493, 0.9659],
      thumb_03_r: [0.075, -0.1173, 0.1544, 0.9781],
    },
  },
});
