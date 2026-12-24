import { spawn } from 'node:child_process';
import http from 'node:http';
import { writeFileSync } from 'node:fs';
const porta = Number(process.argv[2]);
if (process.env.FILHO_IGNORA_TERM) process.on('SIGTERM', () => {});
const ruido = 'x'.repeat(Number(process.env.FILHO_RUIDO || 0));
if (process.env.FILHO_PID_FILE) writeFileSync(process.env.FILHO_PID_FILE, String(process.pid));
// O servidor real abre um `workerd`; aqui o neto é um node que não sai sozinho.
if (process.env.FILHO_NETO_FILE) writeFileSync(process.env.FILHO_NETO_FILE, String(spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }).pid));
http.createServer((_, res) => { if (!process.env.FILHO_SEM_RESPOSTA) res.end(process.argv[3] || 'dono'); }).listen(porta, '127.0.0.1', () => {
  const anuncio = `eval server -> http://localhost:${process.env.FILHO_ANUNCIO_PORTA || porta}\n${ruido}\n`;
  if (process.env.FILHO_PARCIAL) {
    process.stdout.write(anuncio.slice(0, 7));
    setTimeout(() => process.stdout.write(anuncio.slice(7)), 20);
  } else process.stdout.write(anuncio);
  if (process.env.FILHO_ANUNCIO_PORTA) setTimeout(() => process.exit(1), 500);
});
