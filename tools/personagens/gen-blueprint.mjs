// Folha de blueprint de personagem (skill qualidade-personagem §10): uma prancha por chamada.
// A geração é PAGA (OpenRouter, via tools/gen-image.mjs do repo irmão studio) e só roda com --gerar.
//
// Uso:
//   node tools/personagens/gen-blueprint.mjs <ficha.json> --prancha <nome> [--item <id>]            # imprime o prompt
//   node tools/personagens/gen-blueprint.mjs <ficha.json> --prancha <nome> --gerar [--ref <png>]... [--n 2] [--model <id>]
//   node tools/personagens/gen-blueprint.mjs <ficha.json> --lista                                   # ordem das pranchas
//
// Ordem: item (um por item fixo) → p1-traco → p1-cor → p2-maos → p3-expressoes. Cada prancha só
// roda depois de a anterior passar no blueprint-check.mjs e no olho. Só a p1-cor alimenta o 3D.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { dentroDe, montarPrancha, PRANCHAS } from './blueprint.mjs';

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
const args = (n) => argv.flatMap((a, i) => (a === `--${n}` && argv[i + 1] ? [argv[i + 1]] : []));
const fichaPath = argv.find((a) => a.endsWith('.json'));
if (!fichaPath) { console.error('uso: gen-blueprint.mjs <ficha.json> --prancha <nome> [--item <id>] [--gerar] [--ref <png>] [--n 2]'); process.exit(2); }
const ficha = JSON.parse(readFileSync(fichaPath, 'utf8'));

if (argv.includes('--lista')) {
  const itens = (ficha.blueprint?.itensFixos || []).map((i) => `item --item ${i.id}`);
  for (const p of [...itens, ...PRANCHAS.filter((p) => p !== 'item')]) console.log(p);
  process.exit(0);
}

let prancha;
try { prancha = montarPrancha(ficha, arg('prancha'), { item: arg('item') }); } catch (e) { console.error(`ERRO: ${e.message}`); process.exit(2); }

if (!argv.includes('--gerar')) {
  console.log(prancha.prompt);
  console.error(`\n[${prancha.id}] aspect ${prancha.aspect} · referências: ${prancha.refs}`);
  process.exit(0);
}

const refs = args('ref');
if (arg('prancha') !== 'p1-traco' && arg('prancha') !== 'item' && !refs.length) {
  console.error(`ERRO: ${arg('prancha')} exige --ref com a P1 de traço aprovada (camada de cima não redesenha a de baixo)`);
  process.exit(2);
}
const MODELO = arg('model', 'openai/gpt-image-2.6-sunburst');
const N = arg('n', '2');
const RAW = '/tmp/gen-image';
const reciboPath = dentroDe(RAW, `${prancha.id}.recibo.json`);
const inicio = Date.now();
// O Studio é o repo irmão do client; o caminho sai deste arquivo, não do diretório de quem chama.
const GERADOR = process.env.CSBRASIL_GEN_IMAGE || fileURLToPath(new URL('../../../studio/tools/gen-image.mjs', import.meta.url));
if (!existsSync(GERADOR)) { console.error(`ERRO: gerador ausente em ${GERADOR} (clone corosolto/studio ao lado do client ou aponte CSBRASIL_GEN_IMAGE)`); process.exit(2); }
const flags = [GERADOR, '--id', prancha.id, '--raw-only', '--n', N, '--aspect', prancha.aspect, '--model', MODELO];
for (const r of refs) flags.push('--ref', r);
flags.push('--prompt', prancha.prompt);
execFileSync('node', flags, { stdio: 'inherit' });

const saidas = readdirSync(RAW).filter((n) => n.startsWith(prancha.id) && n.endsWith('.png'))
  .map((n) => join(RAW, n)).filter((p) => statSync(p).mtimeMs >= inicio);
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const recibo = {
  personagem: ficha.id,
  prancha: prancha.id,
  ferramenta: 'studio/tools/gen-image.mjs (OpenRouter)',
  modelo: MODELO,
  prompt: prancha.prompt,
  referencias: refs.map((r) => ({ arquivo: r, sha256: sha(r) })),
  seed: null,
  custo: null,
  segundos: Math.round((Date.now() - inicio) / 1000),
  tentativas: Number(N),
  saidas: saidas.map((p) => ({ arquivo: p, sha256: sha(p) })),
  aprovadoPor: null,
};
writeFileSync(reciboPath, `${JSON.stringify(recibo, null, 2)}\n`);
console.log(`recibo: ${reciboPath} (preencha custo, seed e aprovadoPor)`);
