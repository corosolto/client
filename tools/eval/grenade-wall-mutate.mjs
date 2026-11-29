import { spawnSync } from 'node:child_process';

for (const [map, mutation, expected] of [
  ['praca_poderes', 'sem-parede', 'praca_poderes: 50/50 lançamentos atravessaram o colisor'],
  ['praca_poderes', 'sem-limite', 'limite do mapa: saiu da área jogável = true'],
  ['praca_poderes', 'sem-contato-inicial', 'contato inicial: atravessou a parede = true'],
]) {
  const result = spawnSync(process.execPath, ['tools/eval/grenade-wall-check.mjs', map, `--mutante=${mutation}`], { encoding: 'utf8' });
  if (result.status !== 1 || !result.stdout.includes(expected)) {
    console.error(`Mutante ${mutation} não reprovou a cláusula esperada: status ${result.status}\n${result.stdout}\n${result.stderr}`);
    process.exit(1);
  }
  console.log(`Mutante ${mutation} detectado: ${expected}`);
}
{
  const result = spawnSync(process.execPath, ['tools/eval/grenade-floor-check.mjs', '--mutante=sem-teto-generico'], { encoding: 'utf8' });
  const match = result.stdout.match(/amazonia: (\d+)\/(\d+) atravessaram piso elevado por baixo/);
  if (result.status !== 1 || !match || Number(match[1]) === 0 || Number(match[2]) < 50) {
    console.error(`Mutante de teto genérico não reprovou: status ${result.status}\n${result.stdout}\n${result.stderr}`);
    process.exit(1);
  }
  console.log(`Mutante sem-teto-generico detectado: ${match[1]}/${match[2]} atravessaram piso na Amazônia`);
}
