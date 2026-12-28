#!/usr/bin/env node
/* mutantes-juntos.mjs — OS MUTANTES DE UMA RÉGUA, QUATRO DE CADA VEZ

   Para a régua de mapa, em que o mutante sai 0 quando a cláusula dele acende. É o mesmo processo do
   `regua.mjs --mutante=x && regua.mjs --mutante=y`; o que muda é a fila. Todos rodam, mesmo depois de um cego.

   uso: node tools/eval/mutantes-juntos.mjs tools/eval/<regua>.mjs --mutante=<nome> [--mutante=<nome> …] */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

const [regua, ...resto] = process.argv.slice(2);
const nomes = resto.map((arg) => /^--mutante=([\w-]+)$/.exec(arg)?.[1]);
if (!regua?.endsWith('.mjs') || !nomes.length || nomes.includes(undefined) || new Set(nomes).size !== nomes.length) {
  console.error('uso: node tools/eval/mutantes-juntos.mjs tools/eval/<regua>.mjs --mutante=<nome> [--mutante=<nome> …], sem repetir');
  process.exit(2);
}
const fila = [...nomes];
let cegos = 0;
const um = (nome) => new Promise((fim) => {
  const filho = spawn(process.execPath, [regua, `--mutante=${nome}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  let saida = '';
  for (const cano of [filho.stdout, filho.stderr]) cano.on('data', (d) => { saida += d; });
  filho.on('close', (status, sinal) => {
    const linha = status === 0 && saida.split('\n').find((l) => l.includes(`mutante ${nome}`));
    if (!linha) cegos++;
    console.log(linha ? `✓ ${linha.trim().slice(0, 160)}` : `✗ mutante ${nome} saiu ${status ?? sinal}\n${saida.trim().split('\n').slice(-8).join('\n')}`);
    fim();
  });
});
await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => { while (fila.length) await um(fila.shift()); }));
process.exit(cegos ? 1 : 0);
