import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function mutanteDetectado(checks, portas) {
  return portas >= 8 && checks.length === 4 && !checks[0] && checks.slice(1).every(Boolean);
}

export function executaMutante(script, exibir = true, tipo = 'porta-ana') {
  const conclusao = `ESCALA-LAJES MUTANTE DETECTADO: ${tipo}`;
  const resultado = spawnSync(process.execPath, [script, `--mutante=${tipo}`], { encoding: 'utf8' });
  if (exibir) {
    if (resultado.stdout) process.stdout.write(resultado.stdout);
    if (resultado.stderr) process.stderr.write(resultado.stderr);
  }
  return !resultado.error && resultado.status === 0 && resultado.stdout.split(/\r?\n/).includes(conclusao);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const tipo = process.argv[2] || 'porta-ana';
  if (!['porta-ana', 'casa-alta'].includes(tipo) || !executaMutante(fileURLToPath(new URL('./escala-lajes-check.mjs', import.meta.url)), true, tipo)) {
    console.error('Mutante não concluiu com detecção válida.');
    process.exitCode = 1;
  }
}
