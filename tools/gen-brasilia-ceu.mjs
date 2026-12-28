/* Assa a luz do céu da Praça HD: por célula da grade, quanto céu e quanto rebote de chão e parede chega, e de que lado.
 * Lê a praça vestida como o jogo monta, sem navegador. Refaça quando a C30 de `eval:brasilia_hd` reprovar:
 *   npm run gen:brasilia-ceu */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { arvoreDe, direcoes, tracador } from './eval/brasilia-hd-raio.mjs';

const RAIOS = 192, VOLTAS = 2, AVESSO = 0.3, SAIDA = fileURLToPath(new URL('../public/models/brasilia-hd/kit/ceu-assado.webp', import.meta.url));

if (isMainThread) {
  const [{ triangulosDaPraca }, { GRADE, xDaColuna }, { default: sharp }] = await Promise.all([import('./eval/brasilia-hd-malha.mjs'), import('../public/js/map_brasilia_hd_ceu_assado.js'), import('sharp')]);
  const { nx, ny, nz, lado, colunas } = GRADE, t0 = Date.now(), pos = await triangulosDaPraca(), arvore = arvoreDe(pos), total = nx * ny * nz, linhas = Math.ceil(ny / colunas);
  const le = new Float32Array(new SharedArrayBuffer(total * 16)), grava = new Float32Array(new SharedArrayBuffer(total * 16)), solido = new Uint8Array(new SharedArrayBuffer(total)), xs = Float32Array.from({ length: nx }, (_, i) => xDaColuna(i));
  console.log(`${pos.length / 9} triângulos`);
  for (let volta = 0; volta <= VOLTAS; volta++) {
    const vez = new Int32Array(new SharedArrayBuffer(4));
    await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Promise((ok, erro) => { new Worker(new URL(import.meta.url), { workerData: { arvore, grade: { ...GRADE }, le, grava, solido, xs, vez, volta } }).on('message', ok).on('error', erro); })));
    /* Célula dentro de parede copia as vizinhas válidas, senão a face ao lado dela escurece. */
    const valido = Uint8Array.from(solido, (v) => 1 - v);
    for (let passo = 0; passo < 3; passo++) {
      const novos = [];
      for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const i = x + nx * (y + ny * z), s = [0, 0, 0, 0]; if (valido[i]) continue; let q = 0;
        for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          const X = x + a, Y = y + b, Z = z + c, j = X + nx * (Y + ny * Z); if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz || !valido[j]) continue;
          q++; for (let e = 0; e < 4; e++) s[e] += grava[4 * j + e];
        }
        if (q) novos.push([i, s.map((v) => v / q)]);
      }
      for (const [i, s] of novos) { grava.set(s, 4 * i); valido[i] = 1; }
    }
    le.set(grava); console.log(`volta ${volta}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  const L = nx * colunas, A = linhas * nz, img = Buffer.alloc(L * A * 4), byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const i = 4 * (x + nx * (y + ny * z)), p = (Math.floor(y / colunas) * nz + z) * L + (y % colunas) * nx + x;
    for (let e = 0; e < 4; e++) img[e * L * A + p] = byte(e < 3 ? (le[i + e] / lado + 1) / 2 : le[i + 3]);
  }
  const { size } = await sharp(img, { raw: { width: L, height: A * 4, channels: 1 } }).webp({ quality: 96, effort: 6 }).toFile(SAIDA);
  console.log(`${SAIDA}: ${(size / 1024).toFixed(0)} KB em ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} else {
  const { arvore, grade, le, grava, solido, xs, vez, volta } = workerData, { nx, ny, nz, y0, z0 } = grade, traca = tracador(arvore, grade, direcoes(RAIOS));
  for (let z; (z = Atomics.add(vez, 0, 1)) < nz;) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const i = x + nx * (y + ny * z), c = traca(xs[x], y0 + y + 0.5, z0 + z + 0.5, volta ? le : null);
    solido[i] = c[4] > AVESSO ? 1 : 0; grava.set(c.slice(0, 4), 4 * i);
  }
  parentPort.postMessage('ok');
}
