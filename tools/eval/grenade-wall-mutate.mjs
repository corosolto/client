import { spawnSync } from 'node:child_process';

for (const [map, mutation, expected] of [
  ['praca_poderes', 'sem-parede', 'praca_poderes: 50/50 lançamentos atravessaram o colisor'],
  ['lajes', 'sem-teto', 'lajes: atravessou a ponte por baixo = true'],
  ['praca_poderes', 'sem-limite', 'limite do mapa: saiu da área jogável = true'],
]) {
  const result = spawnSync(process.execPath, ['tools/eval/grenade-wall-check.mjs', map, `--mutante=${mutation}`], { encoding: 'utf8' });
  if (result.status !== 1 || !result.stdout.includes(expected)) {
    console.error(`Mutante ${mutation} não reprovou a cláusula esperada: status ${result.status}\n${result.stdout}\n${result.stderr}`);
    process.exit(1);
  }
  console.log(`Mutante ${mutation} detectado: ${expected}`);
}
