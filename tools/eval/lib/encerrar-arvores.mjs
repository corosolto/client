/* Encerra processos e tudo o que nasceu deles, pelo pai ou pelo grupo: o Chromium do Playwright abre grupo
 * próprio, e o neto de um pai que já saiu só guarda o grupo. */
import { spawnSync } from 'node:child_process';
import { setTimeout as espera } from 'node:timers/promises';

const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

export function arvoreDe(raizes) {
  const { stdout = '' } = spawnSync('ps', ['-axo', 'pid=,ppid=,pgid='], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const filhos = new Map(), todos = new Set(raizes);
  for (const linha of stdout.split('\n')) {
    const [pid, pai, grupo] = linha.trim().split(/\s+/).map(Number);
    if (pid) filhos.set(pai, [...(filhos.get(pai) ?? []), pid]);
    if (raizes.includes(grupo)) todos.add(pid);
  }
  for (const pid of todos) for (const filho of filhos.get(pid) ?? []) todos.add(filho);
  return [...todos];
}

export async function encerrarArvores(raizes, { folga = 1500 } = {}) {
  if (!raizes.length) return;
  const pids = arvoreDe(raizes);
  const manda = (sinal) => { for (const pid of pids) try { process.kill(pid, sinal); } catch { /* já saiu */ } };
  manda('SIGTERM');
  for (const fim = Date.now() + folga; Date.now() < fim && pids.some(vivo);) await espera(50);
  manda('SIGKILL');
}
