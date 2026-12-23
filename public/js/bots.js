/* O bot inteiro. `Game` herda daqui: servidor, modos e réguas trocam estes métodos pelo nome. */
import { comRotaDeBot } from './bot-rota.js';

export const comBots = (regras) => comRotaDeBot(class {}, regras);
