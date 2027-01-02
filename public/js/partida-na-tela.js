/* A partida que alguém vê: a regra do game.js com as peças que só quem joga enxerga.
   O Game puro chama os mesmos momentos e não desenha nada. */
import { Game as Regra, BLOOD, GUNFEEL, PUNCH } from './game.js';
import { ArmaNaMao } from './arma-na-mao.js';
import { comMapa } from './partida-com-mapa.js';
import { Corpo3P } from './corpo-3p.js';
import { ItensNoChao } from './itens-no-chao.js';
import { TelasDaPartida } from './telas-da-partida.js';
import { PaginaDaPartida } from './pagina-da-partida.js';
import { QuadroDaPartida } from './quadro-da-partida.js';
import { comEfeitos } from './efeitos.js';
import { portasModosNaTela } from './portas-modos-na-tela.js';

const PECAS = [ArmaNaMao, Corpo3P, ItensNoChao, TelasDaPartida, PaginaDaPartida, QuadroDaPartida, comEfeitos(Object, { BLOOD, GUNFEEL, PUNCH })];

export class Game extends comMapa(Regra) {
  get portasModos() { return portasModosNaTela; }
}
for (const { prototype: peca } of PECAS) {
  for (const nome of Object.getOwnPropertyNames(peca)) {
    if (nome === 'constructor') continue;
    if (Object.prototype.hasOwnProperty.call(Game.prototype, nome)) throw new Error(`duas peças da tela trazem ${nome}`);
    Object.defineProperty(Game.prototype, nome, Object.getOwnPropertyDescriptor(peca, nome));
  }
}
