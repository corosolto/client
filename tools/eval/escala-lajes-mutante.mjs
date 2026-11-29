import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const conclusao = 'ESCALA-LAJES MUTANTE DETECTADO: porta-ana';
const cm = (n) => Math.round(n * 100) / 100;

export function medianaPassos(niveis) {
  const passos = niveis.slice(1).map((n, i) => cm(n - niveis[i])).sort((a, b) => a - b);
  if (!passos.length) return null;
  const meio = Math.floor(passos.length / 2);
  return passos.length % 2 ? passos[meio] : cm((passos[meio - 1] + passos[meio]) / 2);
}

export function mutanteDetectado(checks, portas) {
  return portas >= 8 && checks.length === 3 && !checks[0] && checks[1] && checks[2];
}

export function executaMutante(script, exibir = true) {
  const resultado = spawnSync(process.execPath, [script, '--mutante=porta-ana'], { encoding: 'utf8' });
  if (exibir) {
    if (resultado.stdout) process.stdout.write(resultado.stdout);
    if (resultado.stderr) process.stderr.write(resultado.stderr);
  }
  return !resultado.error && resultado.status === 0 && resultado.stdout.split(/\r?\n/).includes(conclusao);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!executaMutante(fileURLToPath(new URL('./escala-lajes-check.mjs', import.meta.url)))) {
    console.error('Mutante não concluiu com detecção válida.');
    process.exitCode = 1;
  }
}
