/* O bot inteiro. `Game` herda daqui: servidor, modos e réguas trocam estes métodos pelo nome. */
import { comRotaDeBot } from './bot-rota.js';
import { comTiroDeBot } from './bot-tiro.js';
import { comCerebroDeBot } from './bot-cerebro.js';

export const comBots = (regras) => comCerebroDeBot(comTiroDeBot(comRotaDeBot(class {}, regras), regras), regras);
