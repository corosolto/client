/* Quanto a arma pode andar por quadro a 60 Hz, em alturas do corpo, no espaço do modelo.
   Dono do número de PS6 (postura-check.mjs) e CT5 (cotovelo-3p-check.mjs). Procedência: censo de
   63 corpos em docs/ANIM-3P.md, "O contrato de postura": quem passava media até 0,028; os
   reprovados, 0,039 a 0,075. */
export const TREMOR_MAX = 0.035;
