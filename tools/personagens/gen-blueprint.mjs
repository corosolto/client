// Folha de blueprint de personagem (skill qualidade-personagem §10): uma prancha por chamada.
// A geração é PAGA (OpenRouter, via tools/gen-image.mjs do repo irmão studio) e só roda com --gerar.
//
// Uso:
//   node tools/personagens/gen-blueprint.mjs <ficha.json> --prancha <nome> [--item <id>]            # imprime o prompt
//   node tools/personagens/gen-blueprint.mjs <ficha.json> --prancha <nome> --gerar [--out <dir>] [--ref <png>]... [--n 2] [--model <id>]
//   Recibo e cópia dos PNG vão para --out; sem ele, para um diretório novo desta execução, impresso no fim.
//   Camada acima da p1-traco: a primeira --ref é a P1 de traço aprovada e --recibo <json> é o recibo dela,
//   com `aprovadoPor` preenchido.
//   node tools/personagens/gen-blueprint.mjs <ficha.json> --lista                                   # ordem das pranchas
//
// Ordem: item (um por item fixo) → p1-traco → p1-cor → p2-maos → p3-expressoes. Só a p1-cor alimenta o 3D.
import { existsSync, lstatSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { basename, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { abrirDestino, conferirDestino, conferirDirPrivado, escreverDentro, lerMascara, medirTurnaround, montarPrancha, PRANCHAS } from './blueprint.mjs';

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
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const recusa = (motivo) => { console.error(`ERRO: ${motivo}`); process.exit(2); };

// Camada de cima custa dinheiro: só sai com a P1 de traço aprovada por alguém, a mesma do recibo, e verde na régua.
if (arg('prancha') !== 'p1-traco' && arg('prancha') !== 'item') {
  const tracoId = `${ficha.id}-bp-p1-traco`;
  const reciboTraco = arg('recibo');
  if (!reciboTraco) recusa(`${arg('prancha')} exige --recibo <json> com o recibo da P1 de traço aprovada`);
  if (!existsSync(reciboTraco)) recusa(`recibo da P1 de traço ausente em ${reciboTraco}`);
  let r;
  try { r = JSON.parse(readFileSync(reciboTraco, 'utf8')); } catch (e) { recusa(`recibo ilegível em ${reciboTraco}: ${e.message}`); }
  if (r?.personagem !== ficha.id || r?.prancha !== tracoId) recusa(`recibo ${reciboTraco} é de outra prancha (${r?.personagem}/${r?.prancha}), esperado ${tracoId}`);
  if (typeof r.aprovadoPor !== 'string' || !r.aprovadoPor.trim()) recusa(`recibo ${reciboTraco} sem aprovadoPor: a P1 de traço ainda não foi aprovada`);
  if (!existsSync(refs[0])) recusa(`--ref ausente: ${refs[0]}`);
  const shaRef = sha(refs[0]);
  if (!(Array.isArray(r.saidas) && r.saidas.some((o) => o?.sha256 === shaRef))) recusa(`${refs[0]} não é saída do recibo aprovado (sha256 ${shaRef.slice(0, 12)}…): a primeira --ref tem de ser a P1 de traço aprovada`);
  const { falhas } = medirTurnaround(await lerMascara(refs[0]));
  if (falhas.length) recusa(`${refs[0]} reprova na régua da P1: ${falhas.join('; ')}`);
}
const MODELO = arg('model', 'openai/gpt-image-2.6-sunburst');
const N = arg('n', '2');
// O Studio é o repo irmão do client; o caminho sai deste arquivo, não do diretório de quem chama.
const GERADOR = process.env.CSBRASIL_GEN_IMAGE || fileURLToPath(new URL('../../../studio/tools/gen-image.mjs', import.meta.url));
if (!existsSync(GERADOR)) { console.error(`ERRO: gerador ausente em ${GERADOR} (clone corosolto/studio ao lado do client ou aponte CSBRASIL_GEN_IMAGE)`); process.exit(2); }
// O gerador grava o PNG cru num diretório fixo no fonte dele (RAW_DIR) e não aceita outro. O que se
// confere é esse, lido do próprio arquivo que vai rodar; nenhuma opção daqui o troca.
if (argv.includes('--cru')) recusa('--cru não existe: o diretório do cru é o RAW_DIR declarado no gerador');
const declarados = [...readFileSync(GERADOR, 'utf8').matchAll(/^const RAW_DIR = (['"])([^'"\n]+)\1;/gm)].map((m) => m[2]);
if (declarados.length !== 1 || !isAbsolute(declarados[0])) recusa(`${GERADOR} não declara um RAW_DIR absoluto e literal, uma única vez (achei ${declarados.length}): sem saber onde ele grava, não chamo`);
const CRU = declarados[0];
// Recibo é trabalho de alguém: destino pedido ou diretório novo desta execução, e nada que já está lá é tocado.
let OUT, RAW;
try {
  if (arg('out')) {
    const pedido = conferirDestino(arg('out'));
    const ocupado = existsSync(pedido) ? readdirSync(pedido).filter((n) => n.startsWith(prancha.id)) : [];
    if (ocupado.length) recusa(`${pedido} já tem saída de ${prancha.id} (${ocupado.join(', ')}): use outro --out`);
  }
  RAW = conferirDirPrivado(CRU, 'diretório do gerador');
  OUT = abrirDestino(arg('out'), `blueprint-${ficha.id}-`);
} catch (e) { recusa(e.message); }
const inicio = Date.now();
const corrida = randomBytes(8).toString('hex');
const idCru = `${prancha.id}-${corrida}`;
const flags = [GERADOR, '--id', idCru, '--raw-only', '--n', N, '--aspect', prancha.aspect, '--model', MODELO];
for (const r of refs) flags.push('--ref', r);
flags.push('--prompt', prancha.prompt);
execFileSync('node', flags, { stdio: 'inherit' });

const crus = readdirSync(RAW).filter((n) => n.startsWith(idCru) && n.endsWith('.png')).map((n) => join(RAW, n))
  .filter((p) => { const s = lstatSync(p); return s.isFile() && s.nlink === 1; });
if (!crus.length) { console.error(`ERRO: o gerador não deixou PNG de ${idCru} em ${RAW}`); process.exit(1); }
const saidas = crus.map((p) => {
  const copia = escreverDentro(OUT, basename(p).replace(`-${corrida}`, ''), readFileSync(p));
  unlinkSync(p);
  return copia;
});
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
const reciboPath = escreverDentro(OUT, `${prancha.id}.recibo.json`, `${JSON.stringify(recibo, null, 2)}\n`);
console.log(`recibo: ${reciboPath} (preencha custo, seed e aprovadoPor)`);
