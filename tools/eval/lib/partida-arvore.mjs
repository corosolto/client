/* Processo-filho de lib/compara-partidas.mjs: joga os cenários com a árvore em que ESTE
   arquivo está (Game, mapas e three de lá) e grava as transcrições em JSON. */
import { writeFileSync } from 'node:fs';
import { initTextures } from '../harness.mjs';
import { jogarPartida } from './partida.mjs';

const { cenarios, segundos, sementes, saida } = JSON.parse(process.argv[2]);
const textures = initTextures();
const partidas = [];
for (const cenario of cenarios) {
  for (const regra of sementes) {
    const { quadros, sorteios, abates, hash } = jogarPartida(cenario, { textures, segundos, regra });
    partidas.push({ nome: `${cenario.nome}#${regra}`, quadros, sorteios, abates, hash });
  }
}
writeFileSync(saida, JSON.stringify(partidas));
process.exit(0);
