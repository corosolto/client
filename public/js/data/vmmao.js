// Pega em 1ª pessoa das armas da fábrica. Quem aplica: vm-mao.js.

// Quanto da ponta do dedo pode passar do plano do gatilho, em metros: meia largura do arco da m4.
export const PONTA_ALEM = 0.007;

/* Mão de apoio: [graus em volta do cano, topo, direita], em metros. Só a G3 tem guarda-mão com rasgo
   vazado na altura dos dedos. */
export const APOIO = Object.freeze({
  g3: [15, -0.003, -0.008],
  g3sg1: [15, -0.003, -0.008],
});
