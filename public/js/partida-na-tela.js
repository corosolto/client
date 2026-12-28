/* A partida que alguém vê: a regra do game.js com as peças que só quem joga enxerga.
   O Game puro chama os mesmos momentos e não desenha nada. */
import { Game as Regra } from './game.js';

export class Game extends Regra {}
