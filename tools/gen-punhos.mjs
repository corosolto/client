#!/usr/bin/env node
/* Mede no GLB de cada arma longa onde a mão do gatilho fecha e escreve public/js/data/punhos.js. A leitura de qual parte é o punho está em
   tools/eval/punho-ref.json; daqui saem o meio exato, a grossura, o fim da coronha e onde a mira começa do lado do olho.
   uso: node tools/gen-punhos.mjs [--check] */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCharacterRuntime } from './eval/character-model-node.mjs';
import { malhaDaArma } from './eval/lib/guarda-mao.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), saida = path.join(root, 'public/js/data/punhos.js'), G = Math.PI / 180;
const ref = JSON.parse(fs.readFileSync(path.join(root, 'tools/eval/punho-ref.json'), 'utf8')).armas;
const rt = await createCharacterRuntime(root, fs.readFileSync(path.join(root, 'public/js/glbchars.js'), 'utf8')), W = await import(pathToFileURL(path.join(root, 'public/js/weapons.js')));
const linhas = [];
for (const id of W.WEAPON_IDS.filter((w) => !W.ONE_HANDED.has(w))) {
  const r = ref[id]; if (!r) throw new Error(`${id}: arma longa sem leitura em punho-ref.json`);
  W.setWeaponModel(id, (await rt.load(`models/weapons/${id}.glb`)).scene);
  const { tris } = malhaDaArma(rt.THREE, W.weaponModel(id, null)), [y0, z0] = r.punho, c = Math.cos(r.tomba * G), s = Math.sin(r.tomba * G);
  // pontos a cada 1 mm na superfície de um triângulo
  const varre = (q, f) => { const n = Math.min(80, 2 + Math.ceil(Math.max(Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]), Math.hypot(q[0][0] - q[2][0], q[0][1] - q[2][1])) / PASSO)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) f(...[0, 1, 2].map((k) => q[0][k] * (1 - (i + j) / n) + q[1][k] * i / n + q[2][k] * j / n)); };
  // fatia de 2 cm atravessada no punho: u corre de trás para a frente, na perpendicular do eixo dele
  const PASSO = 0.001, fatia = new Map();
  for (const t of tris) { const q = t.map((p) => [(p.z - z0) * c - (p.y - y0) * s, (p.z - z0) * s + (p.y - y0) * c, p.x]); if (Math.min(...q.map((p) => p[1])) > 0.01 || Math.max(...q.map((p) => p[1])) < -0.01) continue;
    varre(q, (u, v, x) => { if (Math.abs(v) > 0.01) return; const k = Math.round(u / 0.002), a = fatia.get(k) || [Infinity, -Infinity]; fatia.set(k, [Math.min(a[0], x), Math.max(a[1], x)]); }); }
  let a = 0, b = 0; if (!fatia.has(0)) throw new Error(`${id}: a leitura do punho cai fora da malha`); while (fatia.has(a - 1)) a--; while (fatia.has(b + 1)) b++;
  if (b - a > 40) { a = -12; b = 12; }   // mais de 8 cm: o punho emenda no guarda-mato ou na coronha, e aí vale a leitura
  const meio = (a + b) * 0.001, xs = []; for (let k = a; k <= b; k++) if (fatia.has(k)) xs.push(fatia.get(k)); const x = (Math.min(...xs.map((v) => v[0])) + Math.max(...xs.map((v) => v[1]))) / 2, tras = Math.min(...tris.flat().map((p) => p.z));
  let ocular = Infinity; for (const t of tris) if (Math.min(...t.map((p) => p.y)) < r.mira + 0.015 && Math.max(...t.map((p) => p.y)) > r.mira - 0.015) varre(t.map((p) => [p.z, p.y, p.x]), (z, y, px) => { if (Math.abs(y - r.mira) < 0.015 && Math.abs(px - x) < 0.015) ocular = Math.min(ocular, z); });
  linhas.push(`  ${id}: { punho: [${[x, y0 - meio * s, z0 + meio * c].map((v) => +v.toFixed(4)).join(', ')}], fundo: ${((b - a) * 0.002).toFixed(3)}, tomba: ${r.tomba}, mira: ${r.mira}, ocular: ${ocular.toFixed(3)}, coronha: ${tras.toFixed(3)} },`);
}
rt.cleanup();
const texto = `// GERADO por tools/gen-punhos.mjs: metros no espaço da arma (grip na origem, cano +Z). punho = meio de onde a mão do gatilho fecha; tomba em graus; ocular = fim de trás da mira.
export const PUNHOS = Object.freeze({\n${linhas.join('\n')}\n});\n`, atual = fs.existsSync(saida) ? fs.readFileSync(saida, 'utf8') : '';
if (process.argv.includes('--check')) { if (atual !== texto) { console.error('punhos.js não bate com os GLBs. Rode node tools/gen-punhos.mjs'); process.exit(1); } console.log(`punhos.js em dia: ${linhas.length} armas longas`); } else if (atual !== texto) fs.writeFileSync(saida, texto);
process.exit(0);
