#!/usr/bin/env node
// BUG-85: amostra o WebP servido no UV real; identidade declarada não detecta punho nu.
// Landmarks K/L: Blender de 06/09 (hand-continuity/inspection.json); UV espelhado é compartilhado.
import sharp from 'sharp';
import path from 'node:path';
import { TEAM_HANDS } from '../../public/js/vmhands.js';
import { GLOVE_SKINS } from '../../public/js/data/glove-skin-definitions.js';

const root = path.resolve(import.meta.dirname, '../..');
const mutant = process.argv.find(a => a.startsWith('--mutante='))?.split('=')[1];
if (mutant && !['punho-descoberto', 'dedos-cobertos', 'punho-rasgado', 'estrela-na-palma', 'estrela-na-borda', 'sem-estrela'].includes(mutant)) throw Error('mutante desconhecido');
const landmarks = [
  { layout: 'pistol', role: 'glove', part: 'distal-unmarked-lr', face: 2333,
    uv: [.09654478232065837, .9323899348576864], style: 'E', palette: 'glove' },
  // Malha do punho: a estrela projetada ali virava cacos claros entre a luva e a manga.
  { layout: 'pistol', role: 'glove', part: 'cuff-knit-lr', face: 16830,
    uv: [.3963762025038402, .9262879689534505], style: 'E', palette: 'glove' },
  // Estrela do time: na palma e na borda do polegar a câmera via só uma ponta bege; nas costas ela aparece inteira.
  { layout: 'pistol', role: 'glove', part: 'palm-lr', uv: [.76855, .84863], style: 'E', palette: 'glove' },
  { layout: 'pistol', role: 'glove', part: 'back-thumb-side-lr', uv: [0.2627, 0.82129], style: 'E', palette: 'glove' },
  { layout: 'pistol', role: 'glove', part: 'back-star-lr', uv: [.18652, .77832], style: 'E', palette: 'accent' },
  { layout: 'pistol', role: 'skin', part: 'wrist-r', face: 26, uv: [.908698, .753654] },
  { layout: 'pistol', role: 'skin', part: 'wrist-l', face: 976, uv: [.903908, .748036] },
  { layout: 'pistol', role: 'glove', part: 'tip-lr', face: 6569, uv: [.536971, .528138] },
  { layout: 'knife', role: 'combined', part: 'wrist-lr', face: 8718, uv: [.362979, .758996] },
  { layout: 'knife', role: 'combined', part: 'tip-r', face: 6898, uv: [.170617, .561062] },
  { layout: 'knife', role: 'combined', part: 'tip-l', face: 2672, uv: [.414327, .821607] },
  // Rig A (AK golden), faces da luva lidas do GLB por tools/viewmodels/lib/hand-rigs.mjs.
  { layout: 'ak', role: 'glove', part: 'wrist-l', face: 20292, uv: [.28809, .877717] },
  { layout: 'ak', role: 'glove', part: 'wrist-r', face: 3090, uv: [.331697, .85609] },
  { layout: 'ak', role: 'glove', part: 'tip-l', face: 18, uv: [.297267, .348223] },
  { layout: 'ak', role: 'glove', part: 'tip-r', face: 72, uv: [.962543, .37037] },
];
const skin = [183, 137, 104];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const distance = (a, b) => {
  const bb = b.reduce((sum, value) => sum + value * value, 0) || 1;
  const scale = Math.max(0.2, Math.min(1.05, a.reduce((sum, value, i) => sum + value * b[i], 0) / bb));
  return Math.hypot(...a.map((value, i) => value - scale * b[i]));
};
const checks = [], cache = new Map();
let mutations = 0;
const styles = [
  ...['E', 'F', 'U'].map((faction) => ({ id: faction, style: TEAM_HANDS[faction] })),
  ...Object.values(GLOVE_SKINS).map((style) => ({ id: style.id, style })),
];
for (const { id, style } of styles) for (const point of landmarks) {
  if (point.style && point.style !== id) continue;
  const file = `public/models/viewmodels/coro/hands/${point.layout}/${point.role}-${style.id}.webp`;
  if (!cache.has(file)) cache.set(file, await sharp(path.join(root, file)).removeAlpha().raw().toBuffer({ resolveWithObject: true }));
  const { data, info } = cache.get(file);
  if (info.width !== 512 || info.height !== 512 || info.channels !== 3) throw Error(`atlas/landmark incompatível: ${file}`);
  const x = Math.floor(point.uv[0] * info.width), y = Math.floor((1 - point.uv[1]) * info.height);
  let pixel = [...data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3)];
  const tip = point.part.startsWith('tip');
  if (mutant === 'punho-descoberto' && !tip) { pixel = skin; mutations++; }
  if (mutant === 'dedos-cobertos' && tip && style.fingerless) { pixel = rgb(style.glove); mutations++; }
  if (mutant === 'punho-rasgado' && point.part === 'cuff-knit-lr') { pixel = rgb(style.accent); mutations++; }
  const estrela = { 'estrela-na-palma': 'palm-lr', 'estrela-na-borda': 'back-thumb-side-lr', 'sem-estrela': 'back-star-lr' }[mutant];
  if (estrela === point.part) { pixel = rgb(mutant === 'sem-estrela' ? style.glove : style.accent); mutations++; }
  const skinDistance = Math.hypot(...pixel.map((value, i) => value - skin[i]));
  const clothDistance = Math.min(...['glove', 'sleeve', 'accent'].map(k => distance(pixel, rgb(style[k]))));
  const exposed = skinDistance < 8;
  const expectExposed = tip && style.fingerless;
  const palette = point.palette ? { glove: distance(pixel, rgb(style.glove)), accent: distance(pixel, rgb(style.accent)) } : null;
  checks.push({ name: `${id}/${point.layout}/${point.part}: ${point.palette ? point.palette === 'accent' ? 'estrela inteira nas costas' : 'cor da luva sem estrela' : expectExposed ? 'dedos expostos' : 'tecido coberto'}`,
    ok: exposed === expectExposed && (!palette || (palette.glove < palette.accent) === (point.palette === 'glove')),
    file, uv: point.uv, face: point.face, pixel, skinDistance, clothDistance, ...(palette ? { palette } : {}) });
}
if (mutant && !mutations) throw Error('mutação não aplicada');
const ok = checks.every(c => c.ok);
console.log(JSON.stringify({ ok, scope: 'pixels do atlas; não certifica movimento, silhueta ou toda a superfície', mutant, mutations, checks }, null, 2));
process.exitCode = ok ? 0 : 1;
