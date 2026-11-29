// subirServe só aceita a resposta HTTP depois que o PRÓPRIO filho anuncia que ligou a porta.
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { subirServe } from '../tools/eval/lib/serve-eval.mjs';

const fixture = (nome) => fileURLToPath(new URL(`./fixtures/serve-eval/${nome}`, import.meta.url));
const portaLivre = () => new Promise((resolve) => {
  const s = net.createServer();
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

test('intruso que pega a porta entre a sonda e o spawn não vira servidor pronto', async () => {
  const porta = await portaLivre();
  let atendidas = 0;
  const intruso = http.createServer((_, res) => { atendidas++; res.end('intruso'); });
  // Tenta ligar a cada 2 ms: entra assim que a sonda do subirServe solta a porta.
  const insiste = setInterval(() => { if (!intruso.listening) intruso.listen(porta, '127.0.0.1').once('error', () => {}); }, 2);
  try {
    await assert.rejects(
      subirServe(porta, { script: fixture('filho-sem-porta.mjs') }),
      /filho-sem-porta\.mjs saiu com código 1/,
    );
    assert.ok(atendidas > 0, 'o intruso precisa ter respondido ao subirServe para o teste medir a corrida');
  } finally {
    clearInterval(insiste);
    await new Promise((resolve) => (intruso.listening ? intruso.close(resolve) : resolve()));
  }
});

test('filho que liga a porta e anuncia é aceito, mesmo com saída longa colada no anúncio', async () => {
  const porta = await portaLivre();
  const srv = await subirServe(porta, { script: fixture('filho-dono.mjs'), env: { ...process.env, FILHO_RUIDO: '400' } });
  try {
    assert.equal(await (await fetch(`${srv.base}/`)).text(), 'dono');
  } finally {
    srv.kill();
    await srv.saiu;
  }
});
