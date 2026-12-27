/* Onde o kit favela prende fio, varal e lâmpada na Quebrada. Laje e parede são lidas do mapa pronto. */
import { montaPecas } from './kit_favela_montagem.js';
import { cordoesDeLuz, varaisDeRua } from './kit_favela_corda.js';

/* Os dez postes que já existem na calçada: a cruzeta olha para a rua, abaixo do braço da luminária. */
const CRUZETAS = Array.from({ length: 5 }, (_, k) => -16 + 9.5 * k).flatMap((z, k) => [[-12.1, 5.75, z, 1, 0, k % 2 === 1], [12.1, 5.75, z + 4.75, -1, 0, k % 2 === 0]]);
/* Da calçada para a fachada. Cada ponto tem parede na caixa do mapa e também na casa em GLB, que é mais recuada. */
const PRENDE = [[-1, -19.4, 3.4], [-1, -4], [-1, 10.6], [-1, 19.5], [1, -9.4, 3.4], [1, -6.4, 4.4], [1, 5, 3.4], [1, 14.4, 3.4]].map(([s, z, y = 3.9]) => [s * 11.4, y, z, s, 0]);
const LIGA = [...[0, 2, 4, 6].map((k) => [`c${k}`, `c${k + 2}`, 6, 0.55]), ...[1, 3, 5, 7].map((k) => [`c${k}`, `c${k + 2}`, 6, 0.55]), ['c0', 'c1', 3, 0.7], ['c4', 'c5', 3, 0.8], ['c8', 'c7', 3, 0.7],
  ['c0', 'a0', 2, 0.2], ['c2', 'a1', 2, 0.2], ['c4', 'a2', 2, 0.25], ['c8', 'a3', 2, 0.2], ['c1', 'a4', 2, 0.2], ['c3', 'a5', 2, 0.3], ['c5', 'a6', 2, 0.25], ['c7', 'a7', 2, 0.2]];
/* Meio da viela ou do beco, e para que lado ficam as paredes. */
const VARAIS = [[-23, -22, 1, 0], [-23, -31, 1, 0], [-23, 8, 1, 0], [-23, 21, 1, 0], [23, -30, 1, 0], [23, -18, 1, 0], [23, 14, 1, 0], [23, 4, 1, 0], [-16.6, 2.5, 0, 1], [-16.6, 16.5, 0, 1], [16.6, -3.5, 0, 1], [16.6, 20.5, 0, 1]];
/* O baile: três cordões que se cruzam no meio da praça, de laje a laje. */
const CORDOES = [[[-14.4, -36.6], [14.4, -26]], [[-14.4, -26], [14.4, -34.8]], [[-14.4, -31.2], [14.4, -31]]];

export const pecasDaQuebrada = (mundo, { leve = false } = {}) => montaPecas(mundo, { leve, nome: 'quebrada', semente: 1947, cruzetas: CRUZETAS, prende: PRENDE, liga: LIGA, longeX: 28,
  extra: (k) => { varaisDeRua(k, VARAIS); return cordoesDeLuz(k, CORDOES); } });
