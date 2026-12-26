/* Onde o kit favela prende poste e fio no Escadão. Laje, janela e frente de rua são lidas do mapa pronto. */
import { montaPecas } from './kit_favela_montagem.js';

/* Poste em cima de laje ou atrás do muro: nenhum pisa onde se joga. */
const POSTES = [[-6.9, 15.6, 2.6, true, 9], [-18.9, 23, 8.6, true], [18.9, 27, 8.8, true], [18.9, 6, 9.6, false], [-18.9, 6, 9.8, true], [-18.9, -14, 13.2, true], [18.9, -22, 13.4, true]];
/* Do meio da subida para cada fachada: três braços de cada lado, cada vez mais altos. */
const PRENDE = [[12.4, 5.6], [5, 7.6], [-3.4, 9.6]].flatMap(([z, y]) => [[0, y, z, 1, 0], [0, y, z, -1, 0]]);
const LIGA = [['p0', 'p1', 6, 0.7], ['p0', 'p4', 4, 0.6], ['p0', 'a1', 4, 0.3], ['p2', 'p3', 5, 0.9], ['p1', 'p4', 5, 0.8], ['p4', 'p5', 4, 0.8], ['p3', 'p6', 4, 1.0], ['p5', 'p6', 4, 1.3],
  ['a0', 'a1', 3, 0.25], ['a2', 'a3', 3, 0.3], ['a4', 'a5', 3, 0.3], ['a0', 'a2', 3, 0.3], ['a1', 'a3', 3, 0.3], ['a2', 'a4', 3, 0.3], ['a3', 'a5', 3, 0.3]];

export function pecasDoEscadao(mundo, { leve = false } = {}) {
  const velha = mundo.root.getObjectByName('escadao_fiacao'), ramais = (velha?.userData.escadaoRamais || []).filter(({ a }) => Math.abs(a[0]) >= 14); velha?.removeFromParent();
  return montaPecas(mundo, { leve, nome: 'escadao', postes: POSTES, prende: PRENDE, liga: LIGA, ramais, longeX: 24.5, alturasFrente: [5.2, 8.1], frente: (l) => Math.abs(l.x) < 24.5 && l.z < 42 });
}
