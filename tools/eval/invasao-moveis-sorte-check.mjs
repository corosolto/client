import { spawnSync } from 'node:child_process';
import { OBJETOS } from '../../public/js/map_invasao_morro_planta.js';
import { sorteDe } from '../../public/js/map_invasao_morro_pincel.js';
import { bancada } from '../../public/js/map_invasao_morro_pecas.js';
import { MOVEIS } from '../../public/js/map_invasao_morro_moveis.js';

if (process.argv.includes('--mutantes')) {
  for (const [kind, marker] of [['sorte-constante', 'FALHA sorte-por-objeto'], ['geometria-constante', 'FALHA geometria']]) {
    const child = spawnSync(process.execPath, [new URL(import.meta.url).pathname, `--mutante=${kind}`], { encoding: 'utf8' });
    if (child.status !== 1 || !child.stdout.includes(marker)) throw Error(`mutante ${kind} não detectado: ${child.status}\n${child.stdout}\n${child.stderr}`);
    if (kind === 'geometria-constante' && child.stdout.includes('FALHA sorte-por-objeto')) throw Error('mutante de geometria também alterou as sementes observadas');
    console.log(`mutante ${kind}: detectado`);
  }
  process.exit(0);
}
const mutant = process.argv.find(a => a.startsWith('--mutante='))?.slice(10);
if (mutant && !['sorte-constante', 'geometria-constante'].includes(mutant)) throw Error(`mutante desconhecido: ${mutant}`);
const observed = { areia: [], tijolos: [] };
for (const type of Object.keys(observed)) {
  const original = MOVEIS[type];
  MOVEIS[type] = (builder, seed) => {
    const placementSeed = mutant === 'sorte-constante' ? 0.5 : seed;
    const effectiveSeed = mutant === 'geometria-constante' ? 0.5 : placementSeed;
    const geometry = [], probe = bancada({ quad: (kind, points) => geometry.push([kind, points]) }, (u, v, h) => [u, h, v], 0, placementSeed);
    original(probe, effectiveSeed);
    original(builder, effectiveSeed);
    observed[type].push({ seed: placementSeed, geometry: JSON.stringify(geometry) });
  };
}
const { bootGame, initTextures } = await import('./harness.mjs');
bootGame('invasao_morro', { textures: initTextures(), ctf: true, seed: 25122, bots: 4 });
let ok = true;
for (const type of Object.keys(observed)) {
  const expected = OBJETOS.filter(o => o[0] === type).map(o => sorteDe(o[2], o[3])), actual = observed[type];
  const sameSeeds = actual.length === expected.length && actual.every((v, i) => v.seed === expected[i]);
  const seedCount = new Set(actual.map(v => v.seed)).size, geometryCount = new Set(actual.map(v => v.geometry)).size;
  const fractional = actual.some(v => v.seed > 0 && v.seed < 1 && !Number.isInteger(v.seed));
  const seedsOk = sameSeeds && fractional && seedCount > 1, geometryOk = actual.every(v => v.geometry !== '[]') && geometryCount > 1;
  ok &&= seedsOk && geometryOk;
  console.log(`${seedsOk ? 'OK' : 'FALHA'} sorte-por-objeto ${type}: posições=${expected.length}, chamadas=${actual.length}, sementes=${seedCount}, fracionária=${fractional}`);
  console.log(`${geometryOk ? 'OK' : 'FALHA'} geometria ${type}: geometrias=${geometryCount}`);
}
if (!ok) process.exitCode = 1;
