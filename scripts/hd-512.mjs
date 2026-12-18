#!/usr/bin/env node
/* Gera a versão 512 de cada textura dos kits HD (public/img/textures/hd_*), usada pelos degraus sem-ao e abaixo.
   node scripts/hd-512.mjs           # escreve <nome>_512.webp ao lado de cada <nome>.webp
   node scripts/hd-512.mjs --check   # valida dimensões e conteúdo da fonte e do derivado */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const DIR = fileURLToPath(new URL('../public/img/textures', import.meta.url));
const CHECK = process.argv.includes('--check');
const fontes = readdirSync(DIR).filter((d) => d.startsWith('hd_')).flatMap((d) => readdirSync(join(DIR, d))
  .filter((a) => a.endsWith('.webp') && !a.endsWith('_512.webp')).map((a) => join(DIR, d, a))).sort();
const sha256 = (arquivo) => createHash('sha256').update(readFileSync(arquivo)).digest('hex');
let falhas = 0;
for (const fonte of fontes) {
  const saida = fonte.replace(/\.webp$/, '_512.webp'), { width, height } = await sharp(fonte).metadata();
  if (!CHECK) await sharp(fonte).resize(Math.round(width / 2), Math.round(height / 2), { kernel: 'lanczos3' }).webp({ quality: 88, alphaQuality: 92, effort: 6 }).toFile(saida);
  const m = await sharp(saida).metadata().catch(() => null);
  const certo = !!m && m.width === Math.round(width / 2) && m.height === Math.round(height / 2);
  if (!certo) falhas++;
  console.log(`${certo ? 'ok   ' : 'FALHA'} ${fonte.slice(DIR.length + 1)} ${width}×${height} → ${m ? `${m.width}×${m.height}` : 'sem arquivo'}`);
}
// Manifesto lido pela eval:lixo (LX5): cada 512 citada pelo caminho, já que o jogo monta o nome a partir da 1024.
const MANIFESTO = join(DIR, '..', 'hd-512', 'manifest.json'), lista = `${JSON.stringify(fontes.map((x) => `img/textures/${x.slice(DIR.length + 1).replace(/\.webp$/, '_512.webp')}`).sort(), null, 2)}\n`;
const PROVENIENCIA = fileURLToPath(new URL('./hd-512-source-hashes.json', import.meta.url));
const hashes = `${JSON.stringify(Object.fromEntries(fontes.map((x) => [`img/textures/${x.slice(DIR.length + 1)}`,
  { source: sha256(x), derived: existsSync(x.replace(/\.webp$/, '_512.webp')) ? sha256(x.replace(/\.webp$/, '_512.webp')) : null }])), null, 2)}\n`;
const le = (arquivo) => { try { return readFileSync(arquivo, 'utf8'); } catch { return ''; } };
if (!CHECK) { mkdirSync(join(DIR, '..', 'hd-512'), { recursive: true }); writeFileSync(MANIFESTO, lista); writeFileSync(PROVENIENCIA, hashes); }
else {
  if (le(MANIFESTO) !== lista) { falhas++; console.log('FALHA public/img/hd-512/manifest.json fora de dia'); }
  if (le(PROVENIENCIA) !== hashes) { falhas++; console.log('FALHA scripts/hd-512-source-hashes.json fora de dia'); }
}
console.log(`HD-512: ${fontes.length - falhas}/${fontes.length} em dia`);
process.exit(falhas ? 1 : 0);
