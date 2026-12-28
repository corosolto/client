#!/usr/bin/env node
/* Gera a versão 512 de cada textura dos kits HD (public/img/textures/hd_*), usada pelos degraus sem-ao e abaixo.
   node scripts/hd-512.mjs           # escreve <nome>_512.webp ao lado de cada <nome>.webp
   node scripts/hd-512.mjs --check   # valida dimensões e conteúdo da fonte e do derivado */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const PUBLICO = fileURLToPath(new URL('../public', import.meta.url));
const DIR = join(PUBLICO, 'img', 'textures');
const PASTA_MANIFESTO = join(PUBLICO, 'img', 'hd-512');
const MANIFESTO = join(PASTA_MANIFESTO, 'manifest.json');
const INVENTARIO = fileURLToPath(new URL('./hd-512-inventory.json', import.meta.url));
const PROVENIENCIA = fileURLToPath(new URL('./hd-512-source-hashes.json', import.meta.url));
const CHECK = process.argv.includes('--check');
const CHAVE = /^img\/textures\/hd_[^/]+\/(?!.*_512\.webp$)[^/]+\.webp$/;
const le = (arquivo) => { try { return readFileSync(arquivo, 'utf8'); } catch { return ''; } };
const json = (arquivo, teste) => { try { const lido = JSON.parse(le(arquivo)); return teste(lido) ? lido : null; } catch { return null; } };
const sha256 = (arquivo) => createHash('sha256').update(readFileSync(arquivo)).digest('hex');
const derivadaDe = (rel) => rel.replace(/\.webp$/, '_512.webp');

// O universo é o inventário commitado: varrer o diretório faz a régua passar verde quando a fonte some do disco.
const inventariadas = json(INVENTARIO, (x) => Array.isArray(x) && x.length > 0 && x.every((c) => typeof c === 'string' && CHAVE.test(c)));
const fontes = [...new Set(inventariadas ?? [])].sort();
const registrados = json(PROVENIENCIA, (x) => !!x && typeof x === 'object' && !Array.isArray(x)) ?? {};
const comFalha = new Set();
const falha = (rel, motivo) => { comFalha.add(rel); console.log(`FALHA ${rel}: ${motivo}`); };

for (const rel of fontes) {
  const fonte = join(PUBLICO, rel), saida = join(PUBLICO, derivadaDe(rel));
  if (!existsSync(fonte)) { falha(rel, 'fonte ausente'); continue; }
  const meta = await sharp(fonte).metadata().catch(() => null);
  if (!meta) { falha(rel, 'fonte ilegível'); continue; }
  const { source: fonteRegistrada, derived: registrado } = registrados[rel] ?? {};
  if (CHECK) {
    if (!fonteRegistrada) falha(rel, 'fonte sem hash registrado');
    else if (fonteRegistrada !== sha256(fonte)) falha(rel, 'fonte fora do registro');
  }
  const { width, height } = meta;
  const codifica = () => sharp(fonte).resize(Math.round(width / 2), Math.round(height / 2), { kernel: 'lanczos3' })
    .webp({ quality: 88, alphaQuality: 92, effort: 6 });
  if (!CHECK) await codifica().toFile(saida);
  const m = await sharp(saida).metadata().catch(() => null);
  if (!m) { falha(rel, 'derivada ausente'); continue; }
  const certo = m.width === Math.round(width / 2) && m.height === Math.round(height / 2);
  if (certo) console.log(`ok    ${rel.slice('img/textures/'.length)} ${width}×${height} → ${m.width}×${m.height}`);
  else falha(rel, `${width}×${height} → ${m.width}×${m.height}`);
  if (!CHECK) continue;
  if (!registrado) falha(rel, 'derivada sem hash registrado');
  else if (registrado !== sha256(saida)) falha(rel, 'derivada fora do registro');
  else if (!(await codifica().toBuffer()).equals(readFileSync(saida))) falha(rel, 'derivada não reproduz a fonte');
}

const esperadas = new Set([...fontes, ...fontes.map(derivadaDe)]);
const noDisco = existsSync(DIR) ? readdirSync(DIR, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name.startsWith('hd_'))
  .flatMap((d) => readdirSync(join(DIR, d.name)).filter((a) => a.endsWith('.webp')).map((a) => `img/textures/${d.name}/${a}`)) : [];
const foraDoInventario = noDisco.filter((x) => !esperadas.has(x)).sort();
for (const x of foraDoInventario) console.log(`FALHA ${x}: fora do inventário`);

// Manifesto lido pela eval:lixo (LX5): cada 512 citada pelo caminho, já que o jogo monta o nome a partir da 1024.
const lista = `${JSON.stringify(fontes.map(derivadaDe).sort(), null, 2)}\n`;
const hashes = `${JSON.stringify(Object.fromEntries(fontes.map((rel) => [rel, {
  source: existsSync(join(PUBLICO, rel)) ? sha256(join(PUBLICO, rel)) : null,
  derived: existsSync(join(PUBLICO, derivadaDe(rel))) ? sha256(join(PUBLICO, derivadaDe(rel))) : null,
}])), null, 2)}\n`;
let artefatos = 0;
if (!inventariadas) { artefatos++; console.log('FALHA scripts/hd-512-inventory.json ausente, vazio ou inválido'); }
else if (!CHECK) {
  if (comFalha.size === 0) { mkdirSync(PASTA_MANIFESTO, { recursive: true }); writeFileSync(MANIFESTO, lista); writeFileSync(PROVENIENCIA, hashes); }
} else {
  if (le(MANIFESTO) !== lista) { artefatos++; console.log('FALHA public/img/hd-512/manifest.json fora de dia'); }
  if (le(PROVENIENCIA) !== hashes) { artefatos++; console.log('FALHA scripts/hd-512-source-hashes.json fora de dia'); }
}
console.log(`HD-512: ${fontes.length - comFalha.size}/${fontes.length} em dia`);
process.exit(comFalha.size || artefatos || foraDoInventario.length ? 1 : 0);
