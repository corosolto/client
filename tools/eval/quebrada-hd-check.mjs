/* ============================================================================
   quebrada-hd-check.mjs: O KIT FAVELA VESTE A QUEBRADA SEM MEXER NO JOGO
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   É o segundo mapa do kit. As cláusulas E1 a E8 são as do Escadão, no mesmo
   código (lib/kit-no-mapa.mjs); o cabeçalho de escadao-hd-check.mjs explica cada
   uma. O que é próprio daqui:

   E3 a casa de barraco, o muro, a barricada de madeira, o piso e a faixa trocaram
      de matéria, e o fio de cano, a roupa de papelão e a lâmpada de bola saíram.
   E7 bairro plano: o morro não passa de 12 graus vista a rua, o campo ou a praça.
      A casa mais baixa da rua (2,7 m a 12,5 m do meio) tapa 5 graus; sobrado de 5,5 m, 17.
   E9 as casas vizinhas e o muro da beira ficam fora do limite do jogador.

   Mutantes: ligado-sempre, parede-com-corpo, familia-perdida, mapa-no-kit,
   peca-baixa, fio-baixo, mato-alto, morro-alto, linha-curta, disco-de-volta,
   vizinho-dentro.
   Uso: node tools/eval/quebrada-hd-check.mjs [--mutante=<nome>]
   ============================================================================ */
import { confereKitNoMapa } from './lib/kit-no-mapa.mjs';
import { morroDoKit } from '../../public/js/kit_favela_horizonte.js';
import { MORRO } from '../../public/js/map_quebrada_hd.js';

const SAIU = { CylinderGeometry: '141414', BoxGeometry: 'd7cfc0', PlaneGeometry: 'd8d4c8' };
await confereKitNoMapa({
  id: 'quebrada', rotulo: 'QUEBRADA-HD', campo: [28, 47], dentro: [27.5, 46.5], olhos: [[0, 1.62, 2], [0, 1.62, 44], [0, 1.62, -38]], teto: 12, serra: 15,
  minimo: { bloco: 60, concreto: 60, telha: 10, veneziana: 5, alambrado: 8, asfalto: 2, cimento: 3, terra: 3, faixa: 17 },
  sobrou: (o) => !o.material.name && [SAIU[o.geometry.type], 'b5aa99', '9c9488'].find((c) => c && c === o.material.color?.getHexString()),
  morro: ({ planta }, vezes) => morroDoKit({ planta, ...MORRO, base: MORRO.base * vezes, picos: MORRO.picos.map(([rumo, alto, larg]) => [rumo, alto * vezes, larg]) }),
});
