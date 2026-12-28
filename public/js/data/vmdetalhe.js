// Peças pequenas que a malha da fábrica não tem, por arma. Alvo: pranchas de 25/12/2026.

/* Triângulos a mais por arma, somando as peças e a silhueta refeita (brief de 26/12/2026). */
export const VM_DETALHE_TETO = 2000;

const mm = (x) => x / 1000;
/* `em` = posição na chapa em milímetros a partir da mira: [cano, topo] nos lados, [direita, topo] atrás.
   A altura sai da própria malha. */
const redonda = (tipo) => (material, em, r, h, lados = ['esq']) => Object.freeze({ tipo, material, em: em.map(mm), r: mm(r), h: mm(h), lados });
const rebite = redonda('rebite'), pino = redonda('pino'), bucha = redonda('bucha'), parafuso = redonda('parafuso');
const caixa = (material, em, [w, a], h, canto, lados = ['esq'], giro = 0) => Object.freeze({ tipo: 'caixa', material, em: em.map(mm), w: mm(w), a: mm(a), h: mm(h), canto: mm(canto), lados, giro });
const VINCO = Math.cos((52 * Math.PI) / 180), DOIS = ['esq', 'dir'], QUINA = Object.freeze([1.4, 0.5, 1]), QUINA_CURTA = Object.freeze([1, 0.45, 1]);

const ACO = 'CoroSolto_M_Finish_Milled', ALU = 'CoroSolto_finish_alu', ESCURO = 'CoroSolto_finish_dark', SEG = 'CoroSolto_finish_secondary', LISO = 'CoroSolto_Fbx Default Material 1', INOX = 'CoroSolto_chrome';

/* `quina` = [raio, largura do gasto, irregularidade], como em VM_KIT_QUINA: vira para a luz em mais espaço, com gasto fino e em manchas;
   arma de mão tem face de poucos milímetros e pede quina curta.
   `olho` = câmera do jogo em repouso, em metros a partir da mira; decide que faceta importa primeiro. */
export const VM_DETALHE = Object.freeze({
  m4: Object.freeze({
    olho: [-0.36, 0.132, -0.328], quina: QUINA, vinco: VINCO,
    pecas: [
      pino(ALU, [140.1, -86.2], 4.7, 1.3, DOIS), pino(ALU, [-18, -86.2], 4.7, 1.3, DOIS),
      rebite(ALU, [29.1, -103.4], 2.9, 0.9, DOIS), rebite(ALU, [49.8, -95.4], 2.9, 0.9, DOIS),
      pino(ALU, [1.1, -97], 5.2, 1.4), pino(ALU, [62.9, -99.4], 3.2, 1),
      parafuso(ALU, [132.7, -34.9], 5.6, 1.2), parafuso(ALU, [27.4, -34.9], 5.6, 1.2), parafuso(ALU, [0.6, -7.8], 4.2, 1),
      caixa(ESCURO, [21, -88], [12, 4.6], 1.8, 1.4), caixa(ESCURO, [-13, -100], [9, 4.6], 1.8, 1.4),
    ],
  }),
  akm: Object.freeze({
    olho: [-0.513, 0.123, -0.273], quina: QUINA, vinco: VINCO,
    pecas: [
      rebite(ACO, [7.7, -52], 4, 1.3, DOIS), rebite(ACO, [-9.4, -52], 4, 1.3, DOIS), rebite(ACO, [-43.3, -70], 4, 1.3),
      pino(ACO, [-108.7, -76.8], 4.4, 1.5), pino(ACO, [-124.8, -73.5], 4.4, 1.5), pino(ACO, [-166.2, -81.9], 4.4, 1.5),
      rebite(ACO, [-190, -58], 3.2, 1), rebite(ACO, [-212.8, -65.4], 4, 1.3, DOIS),
      rebite(ACO, [-240.4, -41.5], 3.8, 1.2), rebite(ACO, [-240.5, -51.3], 4, 1.3), rebite(ACO, [-237, -80.9], 4, 1.3),
      bucha(ACO, [-237.5, -66.1], 5.8, 1.8),
    ],
  }),
  mp5: Object.freeze({
    olho: [-0.316, 0.125, -0.255], quina: QUINA, vinco: Math.cos((64 * Math.PI) / 180),
    pecas: [
      bucha(SEG, [143.4, -103.1], 4, 1.4, DOIS), bucha(SEG, [143.4, -88.3], 4, 1.4, DOIS), bucha(SEG, [-41.3, -82.1], 7.2, 2, DOIS),
      pino(SEG, [327.7, -39.9], 4.6, 1.2, DOIS), pino(SEG, [43, -95], 4.6, 1.2),
    ],
  }),
  pistol: Object.freeze({
    olho: [-0.384, 0.128, -0.194], quina: QUINA_CURTA, vinco: VINCO,
    pecas: [
      rebite(LISO, [-5.8, -11.6], 1.1, 0.5, ['tras']), rebite(LISO, [5.8, -11.6], 1.1, 0.5, ['tras']),
      ...[-14, -16, -18].map((y) => caixa(LISO, [0, y], [9.4, 1], 0.5, 0.4, ['tras'])), caixa(LISO, [0, -21], [8.4, 1.5], 0.8, 0.6, ['tras']),
      rebite(LISO, [75.7, -37.3], 2.8, 0.7, DOIS), rebite(LISO, [72.5, -30.3], 1.7, 0.6, DOIS), rebite(LISO, [11, -54.2], 2.3, 0.6, DOIS),
    ],
  }),
  revolver38: Object.freeze({
    olho: [-0.465, 0.053, -0.133], quina: QUINA_CURTA, vinco: VINCO,
    pecas: [
      parafuso(INOX, [25.3, -58], 3.2, 0.7), parafuso(INOX, [-38.8, -44.3], 3.5, 0.7), rebite(INOX, [-4, -27], 4.6, 2.4),
      parafuso(INOX, [-11.3, -49.1], 3.8, 0.7, ['dir']), parafuso(INOX, [44.7, -58.4], 4.2, 0.7, ['dir']), parafuso(INOX, [-53.8, -91.3], 4.6, 0.8, DOIS),
    ],
  }),
});
