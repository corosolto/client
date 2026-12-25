/* Ótica das armas de luneta, em centímetros no referencial da mira da fábrica: x direita, y cima, z boca.
   `olho` é a borda da ocular, `alvo` a da objetiva; `raio` é o vidro e `fora` o aro. Medido na malha por eval:miralente, que reprova se o GLB mudar. */
export const OTICAS = Object.freeze({
  awp: { olho: [1.64, -0.98, -2.35], alvo: [1.64, -0.98, 37.4], raio: 2.05, fora: 2.66 },
  rem700: { olho: [0.09, 0.2, -0.8], alvo: [0.09, 0.4, 22], raio: 1.4, fora: 2.0 },
  m400: { olho: [-0.14, -0.08, -1.0], alvo: [-0.14, -0.08, 27.1], raio: 2.1, fora: 2.6 },
  g3sg1: { olho: [-0.6, -0.03, -1.3], alvo: [-0.6, 0, 28], raio: 1.62, fora: 2.15 },
  sks: { olho: [0.03, -0.03, -0.3], alvo: [0.03, -0.03, 13], raio: 1.32, fora: 1.72 },
  svd: { olho: [1.1, 0, -0.8], alvo: [1.1, 0, 29.8], raio: 2.15, fora: 2.65 },
  lmg: { olho: [-0.02, -0.01, -0.15], alvo: [-0.02, -0.01, 11.9], raio: 1.55, fora: 2.1 },
});
