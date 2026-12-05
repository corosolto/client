#!/usr/bin/env node
/* Autoteste do leitor de QR da régua social (lib/qr-ler.mjs): lê dois QR de outro codificador e o que o qr.js do jogo
   desenha na escala do ui-v3-social (420 px), e recusa o que um celular não leria. node tools/eval/qr-ler-check.mjs */
import { lerQr } from './lib/qr-ler.mjs';
import { qrMatriz } from '../../public/js/tp/qr.js';

const LADO = 420;
function raster(m, { escuro = 9, claro = 240, margem = 4 } = {}) {
  const n = m.length, data = new Uint8ClampedArray(LADO * LADO * 4), passo = (n + 2 * margem) / LADO;
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
    const u = Math.floor(x * passo) - margem, w = Math.floor(y * passo) - margem;
    const c = u >= 0 && w >= 0 && u < n && w < n && m[w][u] ? escuro : claro, i = (y * LADO + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = c; data[i + 3] = 255;
  }
  return { data, width: LADO, height: LADO };
}
/* Resposta conhecida de outro codificador: python-qrcode 8.2 (pipx vastai), border=0, linhas em hex. */
const deHex = (n, linhas) => linhas.split(' ').map((h) => [...BigInt(`0x${h}`).toString(2).padStart(n, '0')].map((b) => b === '1'));
const EXTERNOS = [
  ['https://corosol.to/sala/BR-7K3M', 'v3 Q', deHex(29, '1fc1c97f 10519e41 174d775d 175cda5d 175c2e5d 10402141 1fd5557f 00122000 0bd2f0da 1a115f3a 0f5451f8 0b9caa01 194b93ca 14020855 16e5bfe9 030f73dd 13d5a4a8 1c82c91c 18ca1711 1aab71d7 1df55bf4 001f751e 1fc6a754 105b8b18 17579bf0 1750cc2e 1744e9b7 1052c19d 1fc48370')],
  ['CORO SOLTO 0123456789 ação', 'v7 H', deHex(45, '1fc30aaa917f 10456ae35241 175bb077a25d 17568cb92b5d 174f59fd0f5d 104d5d1ef041 1fd55555557f 000bb31c5200 036ad3f2e70c 1783d364797b 02ea4c8159e9 0c1440800bd2 0f6d035d83cf 1f99d374a2d7 1760e15a5cc9 0a2983e8563c 0e4bd29751ee 0c9e1f95c674 02d41b5846fa 0223f343be2e 0ff467f90bf2 0912b1119b14 1f53c55ceb55 1519571aa71f 1bf2f3f075f6 16aa4bb35089 12e57dd2a672 1284335e115b 14fc6e446e4d 1f9b7242138c 1b45a7c7cfc4 1ca9936c1c76 1fc4abc0ab7d 089e31e4f223 017d08e058b5 0f1c9465bb2a 135b45f0abfb 0019d7115f18 1fdd0d591d50 10497d1aa51c 17569ff283f6 1754fb138730 174f057d77bb 1040c366be6a 1fc49d45dbf6')],
];
const falhas = [];
for (const [t, nome, m] of EXTERNOS) {
  const lido = lerQr(raster(m));
  if (lido !== t) falhas.push(`externo ${nome}: leu ${JSON.stringify(lido)}`);
}
const versao = (m) => `v${(m.length - 17) / 4}`;
const textos = ['https://corosol.to/sala/BR-7K3M', 'BR-9QX2', 'ação ñ 🎮', 'x'.repeat(40), 'y'.repeat(150), 'z'.repeat(180)];
for (const t of textos) {
  const m = qrMatriz(t), lido = lerQr(raster(m));
  if (lido !== t) falhas.push(`jogo ${versao(m)} "${t.slice(0, 24)}…": leu ${JSON.stringify(lido)}`);
}
/* Mutantes: o leitor tem que recusar o que um celular leria errado ou não leria. */
const base = EXTERNOS[0][2], n = base.length, copia = () => base.map((l) => [...l]);
const trocado = copia(); trocado[n - 1][n - 1] = !trocado[n - 1][n - 1];
/* (0,12) cai num codeword de correção: só a síndrome RS nula recusa */
const soRs = copia(); soRs[12][0] = !soRs[12][0];
const mascara = copia(); for (let y = 9; y < n - 9; y++) for (let x = 9; x < n - 9; x++) if (y !== 6 && x !== 6 && (x + y) % 2 === 0) mascara[y][x] = !mascara[y][x];
const semFinder = copia(); for (let y = 2; y <= 4; y++) for (let x = n - 5; x <= n - 3; x++) semFinder[y][x] = false;
const MUT = [
  ['módulo de dado trocado', raster(trocado)], ['módulo de correção trocado', raster(soRs)], ['máscara trocada', raster(mascara)],
  ['quatro módulos a menos', raster(base.slice(0, n - 4).map((l) => l.slice(0, n - 4)))],
  ['finder apagado', raster(semFinder)], ['contraste de 40%', raster(base, { escuro: 80, claro: 182 })],
  ['sem zona de silêncio', raster(base, { margem: 1 })],
];
for (const [nome, img] of MUT) {
  const lido = lerQr(img);
  if (lido !== null) falhas.push(`mutante ${nome} lido como ${JSON.stringify(lido)}`);
}
for (const f of falhas) console.log(`VERMELHO ${f}`);
console.log(falhas.length ? `qr-ler: ${falhas.length} falha(s)` : `qr-ler: QR externos (${EXTERNOS.map(([, nome]) => nome).join(', ')}) e ${textos.length} do jogo (${[...new Set(textos.map((t) => versao(qrMatriz(t))))].join(', ')}) lidos; ${MUT.length} mutantes recusados`);
process.exit(falhas.length ? 1 : 0);
