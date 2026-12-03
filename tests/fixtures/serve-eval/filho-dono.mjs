import http from 'node:http';
const porta = Number(process.argv[2]);
const ruido = 'x'.repeat(Number(process.env.FILHO_RUIDO || 0));
http.createServer((_, res) => res.end('dono')).listen(porta, '127.0.0.1', () => process.stdout.write(`eval server -> http://localhost:${porta}\n${ruido}\n`));
