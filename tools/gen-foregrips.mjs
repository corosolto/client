#!/usr/bin/env node
/* Mede no GLB de cada arma longa o ponto da palma de apoio e escreve public/js/data/foregrips.js.
   Tabela, e não medida no boot: custo zero no jogo, e em node (sem GLB carregado) o ponto continua certo.
   A leitura de qual trecho é guarda-mão está em tools/eval/guarda-mao-ref.json.

   uso: node tools/gen-foregrips.mjs [--check | --figura=<pasta>]
     --check   sai 1 se a tabela não bate com o que os GLBs dão hoje
     --figura  um PNG por arma, de lado, com o trecho lido (verde), o pente (vermelho) e o alvo */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCharacterRuntime } from './eval/character-model-node.mjs';
import { alvoDaPalma, lerRef, malhaDaArma } from './eval/lib/guarda-mao.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const saida = path.join(root, 'public/js/data/foregrips.js');
const figura = process.argv.find((a) => a.startsWith('--figura='))?.slice(9);

const rt = await createCharacterRuntime(root, fs.readFileSync(path.join(root, 'public/js/glbchars.js'), 'utf8'));
const W = await import(pathToFileURL(path.join(root, 'public/js/weapons.js')));
const ref = lerRef(root), pontos = {};
for (const id of W.WEAPON_IDS.filter((w) => !W.ONE_HANDED.has(w))) {
  if (!ref[id]) throw new Error(`${id}: arma longa sem leitura em guarda-mao-ref.json`);
  W.setWeaponModel(id, (await rt.load(`models/weapons/${id}.glb`)).scene);
  const malha = malhaDaArma(rt.THREE, W.weaponModel(id, null));
  pontos[id] = alvoDaPalma(malha, ref[id]).map((v) => +v.toFixed(3));
  if (figura) await desenhar(id, malha.tris, ref[id], pontos[id]);
}
rt.cleanup();

const texto = `// GERADO por tools/gen-foregrips.mjs: palma de apoio em metros (grip na origem, cano +Z).
export const FOREGRIPS = Object.freeze({
${Object.entries(pontos).map(([id, p]) => `  ${id}: [${p.join(', ')}],`).join('\n')}
});
`;
const atual = fs.existsSync(saida) ? fs.readFileSync(saida, 'utf8') : '';
if (process.argv.includes('--check')) {
  if (atual !== texto) { console.error('foregrips.js não bate com os GLBs: a mão de apoio miraria o ponto de outra malha. Rode node tools/gen-foregrips.mjs'); process.exit(1); }
  console.log(`foregrips.js em dia: ${Object.keys(pontos).length} armas longas`);
} else if (atual !== texto) fs.writeFileSync(saida, texto);
process.exit(0);

async function desenhar(id, tris, { guarda, pente }, [, y, z]) {
  const { default: sharp } = await import('sharp');
  const E = 1000, W0 = -0.5, X = (v) => ((v - W0) * E).toFixed(1), Y = (v) => ((0.2 - v) * E).toFixed(1);
  const faces = tris.map((t) => [Math.max(...t.map((p) => p.x)), t]).sort((a, b) => a[0] - b[0]).map(([, t]) => {
    const n = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).normalize(), c = Math.round(70 + 120 * Math.abs(n.x * 0.5 + n.y * 0.7 + n.z * 0.4));
    return `<path d="M${t.map((p) => `${X(p.z)} ${Y(p.y)}`).join('L')}Z" fill="rgb(${c},${c},${c})"/>`;
  }).join('');
  const regua = Array.from({ length: 29 }, (_, i) => -0.5 + i * 0.05).map((v) => `<path d="M${X(v)} 0V450" stroke="#4a8" stroke-opacity=".4"/><text x="${X(v)}" y="14">${Math.round(v * 100)}</text>`).join('');
  const caixa = (a, b, topo, cor) => `<rect x="${X(a)}" y="${Y(topo)}" width="${(b - a) * E}" height="${450 - Y(topo)}" fill="${cor}" fill-opacity=".25"/>`;
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="450" font-family="monospace" font-size="12" fill="#9f9"><rect width="1400" height="450" fill="#181818"/>${faces}${regua}${caixa(guarda[0], guarda[1], 0.2, '#3f6')}${pente ? caixa(...pente, '#f33') : ''}<circle cx="${X(z)}" cy="${Y(y)}" r="7" fill="#ff0"/><text x="12" y="440" font-size="26">${id}</text></svg>`))
    .png().toFile(path.join(figura, `${id}.png`));
}
