import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { DESENHO as LEGADO } from '../../public/js/map_invasao_morro_pecas.js';
import { MOVEIS } from '../../public/js/map_invasao_morro_moveis.js';
import { OBJETOS } from '../../public/js/map_invasao_morro_planta.js';
import { chaoDoMorro } from '../../public/js/map_invasao_morro_chao.js';
import { pincel } from '../../public/js/map_invasao_morro_pincel.js';

const mutant = process.argv.find(a => a.startsWith('--mutante='))?.slice(10);
if (process.argv.includes('--mutantes')) {
  for (const [kind, marker] of [['legado-duplo', 'FALHA legado'], ['moveis-sem-semente', 'FALHA moveis'], ['legado-primeiro', 'FALHA legado'], ['moveis-tipo-trocado', 'FALHA moveis']]) {
    const child = spawnSync(process.execPath, [new URL(import.meta.url).pathname, `--mutante=${kind}`], { encoding: 'utf8' });
    if (child.status !== 1 || !child.stdout.includes(marker)) throw Error(`mutante ${kind} não detectado: ${child.status}\n${child.stdout}\n${child.stderr}`);
    console.log(`mutante ${kind}: detectado`);
  }
  process.exit(0);
}
if (mutant && !['legado-duplo', 'moveis-sem-semente', 'legado-primeiro', 'moveis-tipo-trocado'].includes(mutant)) throw Error(`mutante desconhecido: ${mutant}`);
const observed = { legado: [], moveis: [] };
for (const [group, entries] of [['legado', LEGADO], ['moveis', MOVEIS]]) for (const type of Object.keys(entries)) {
  const original = entries[type];
  entries[type] = (...args) => { observed[group].push({ type, count: args.length, seed: args[1] }); return original(...args); };
}
if (Object.hasOwn(LEGADO, 'mesa')) throw Error('controle de precedência já existe no legado');
LEGADO.mesa = (...args) => { observed.legado.push({ type: 'mesa', count: args.length, seed: args[1] }); };
let module;
if (mutant) {
  const file = new URL('../../public/js/map_invasao_morro_objetos.js', import.meta.url), source = await readFile(file, 'utf8');
  const changes = {
    'legado-duplo': ['PECAS_GRANDES[tipo](bancada(t, P, piso, sorte))', 'PECAS_GRANDES[tipo](bancada(t, P, piso, sorte), sorte)'],
    'moveis-sem-semente': ['MOVEIS[tipo](bancada(t, P, piso, sorte), sorte)', 'MOVEIS[tipo](bancada(t, P, piso, sorte))'],
    'legado-primeiro': ['if (MOVEIS[tipo]) { MOVEIS[tipo](bancada(t, P, piso, sorte), sorte); continue; }\n    if (PECAS_GRANDES[tipo]) { PECAS_GRANDES[tipo](bancada(t, P, piso, sorte)); continue; }', 'if (PECAS_GRANDES[tipo]) { PECAS_GRANDES[tipo](bancada(t, P, piso, sorte)); continue; }\n    if (MOVEIS[tipo]) { MOVEIS[tipo](bancada(t, P, piso, sorte), sorte); continue; }'],
    'moveis-tipo-trocado': ['MOVEIS[tipo](bancada(t, P, piso, sorte), sorte)', 'MOVEIS.sofa(bancada(t, P, piso, sorte), sorte)'],
  };
  const [before, after] = changes[mutant];
  if (source.split(before).length !== 2) throw Error(`mutação não aplicada: ${mutant}`);
  const changed = source.replace(before, after).replaceAll(/from '(\.\/[^']+)'/g, (_, relative) => `from '${new URL(relative, file).href}'`);
  module = await import(`data:text/javascript;base64,${Buffer.from(changed).toString('base64')}`);
} else module = await import('../../public/js/map_invasao_morro_objetos.js');
module.espalhaObjetos(pincel(), chaoDoMorro());
let ok = true;
for (const [group, entries, argc] of [['legado', LEGADO, 1], ['moveis', MOVEIS, 2]]) {
  const expected = OBJETOS.filter(o => Object.hasOwn(entries, o[0]) && (group !== 'legado' || !Object.hasOwn(MOVEIS, o[0]))).map(o => o[0]), actual = observed[group];
  const pass = expected.length > 0 && actual.length === expected.length && actual.every((a, i) => a.type === expected[i] && a.count === argc && (group !== 'moveis' || Number.isFinite(a.seed)));
  console.log(`${pass ? 'OK' : 'FALHA'} ${group}: esperados=${expected.length}, chamadas=${actual.length}, argumentos esperados=${argc}, diferentes=${actual.filter(a => a.count !== argc).length}`);
  ok &&= pass;
}
if (!ok) process.exitCode = 1;
