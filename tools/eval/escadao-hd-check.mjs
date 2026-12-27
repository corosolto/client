/* ============================================================================
   escadao-hd-check.mjs: O KIT FAVELA VESTE O ESCADÃO SEM MEXER NO JOGO
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O kit troca material e soma enfeite atrás de `?hd=1`. Enfeite não tem corpo:
   se ele descer à altura do jogador, esconde alguém que a bala acerta. E o kit
   é para os outros mapas de favela, então não pode saber que o Escadão existe.

   COMO MEDE: sobe o jogo de verdade duas vezes com a mesma semente, sem e com a
   opção, e compara. Os números de altura saem dos vértices, não da intenção.

   E1 sem a opção, nada do kit entra.
   E2 colisão, alvo de bala, piso, nascimento, bandeira e arma no chão iguais.
   E3 cada família vestiu malhas, e nenhuma tinta de hoje sobrou (casa em GLB não sobe em Node).
   E4 módulo do kit não cita mapa nenhum.
   E5 enfeite que avança sobre o piso fica a 2,3 m dele (ALTURA_LIVRE, brief) ou é
      peitoril rente (até 20 cm da parede). Fio fica a 2,4 m.
   E6 mato e lixo não passam de 30 cm: abaixo do joelho de quem está agachado.
   E7 o morro fecha a volta inteira e não sobe mais de 24 graus vista a rua ou o
      mirante, a altura que as fachadas de hoje já tapam no meio da rua.
   E8 a linha de captura de cada bandeira dá a volta inteira, no raio de sempre e
      a até 6 cm do piso ou do espelho do degrau; o disco de tinta não aparece.

   Mutantes: ligado-sempre, parede-com-corpo, familia-perdida, mapa-no-kit,
   peca-baixa, fio-baixo, mato-alto, morro-alto, linha-curta, disco-de-volta.
   Uso: node tools/eval/escadao-hd-check.mjs [--mutante=<nome>]
   ============================================================================ */
import { confereKitNoMapa } from './lib/kit-no-mapa.mjs';
import { morroDoKit } from '../../public/js/kit_favela_horizonte.js';
import { PEDRAS, PICOS } from '../../public/js/map_escadao_hd.js';

await confereKitNoMapa({
  id: 'escadao', rotulo: 'ESCADAO-HD', campo: [17, 39], dentro: [17.25, 39.25], olhos: [[0, 1.62, 26], [0, 9.18, -20]], teto: 24, serra: 14,
  minimo: { reboco: 40, bloco: 30, concreto: 60, janela: 20, porta: 10, veneziana: 4, telha: 10, asfalto: 1, cimento: 3, terra: 2 },
  sobrou: (o) => !o.material.name && o.material.map && ['8ba7a4', 'd7ccb1', 'bf9176', 'a9b38d'].find((c) => c === o.material.color?.getHexString()),
  morro: ({ planta }, vezes) => morroDoKit({ planta, picos: PICOS.map(([rumo, alto, larg]) => [rumo, alto * vezes, larg]), pedras: PEDRAS }),
});
