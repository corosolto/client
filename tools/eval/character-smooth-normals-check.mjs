#!/usr/bin/env node
/* NL: o corpo do elenco não pode parecer feito de cacos.
   Caso real (25/12/2026): 53 dos 63 corpos de public/ guardavam normal por face, com até 97% dos pontos em quina.
   NL1 = arestas dobradas até 90° em que os dois lados discordam mais de 20° na normal. Teto 1%:
   os 10 corpos que já eram lisos medem até 0,0% nesta mesma conta, e os 53 corpos em cacos mediam de 4,6% a 46,8%.
   NL2 = o arquivo é a própria saída de smooth-normals.mjs --crease 120: reproduz e mantém as quinas de verdade.
   uso: node tools/eval/character-smooth-normals-check.mjs [--medir] [--mutante=caco|tudo-liso] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { processGLB } from '../characters/smooth-normals.mjs';

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const DIR = process.env.CHAR_DIR || path.join(RAIZ, 'public/models/characters');
const VINCO = 120, TETO = 0.01, DOBRA = 90, SALTO = 20;
/* Nasceram lisos: trazem TANGENT próprio, que a ferramenta não reescreve. */
const LISOS_DE_ORIGEM = new Set(['barbudo', 'capitao', 'dama', 'professor', 'senador', 'ministro', 'deputado', 'juiz', 'julia-zanatta', 'marina-silva']);
const arg = process.argv.find((a) => a.startsWith('--mutante='));
const MUT = arg ? arg.slice(10) : '';
if (MUT && !['caco', 'tudo-liso'].includes(MUT)) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }

function elenco() {
  const fonte = fs.readFileSync(path.join(RAIZ, 'public/js/glbchars.js'), 'utf8');
  const lista = fonte.match(/export const GLB_CHARS = new Set\(\[([\s\S]*?)\]\);/)?.[1];
  const ids = [...(lista || '').replace(/\/\/.*/g, '').matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
  if (ids.length < 60) throw new Error(`só achei ${ids.length} corpos em GLB_CHARS; a leitura da lista quebrou`);
  return ids;
}

function malhas(buf) {
  const fim = 20 + buf.readUInt32LE(12), json = JSON.parse(buf.subarray(20, fim)), bin = fim + 8;
  const visao = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView];
    return { a, base: bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), passo: v.byteStride };
  };
  const vec3 = (i) => {
    const { a, base, passo = 12 } = visao(i);
    if (a.componentType !== 5126) throw new Error('vetor não é FLOAT');
    return { base, passo, v: Array.from({ length: a.count }, (_, k) => [0, 4, 8].map((o) => buf.readFloatLE(base + k * passo + o))) };
  };
  return json.meshes.flatMap((m) => m.primitives).map((p) => {
    const { a, base } = visao(p.indices), largo = a.componentType === 5125;
    const indice = Array.from({ length: a.count }, (_, k) => (largo ? buf.readUInt32LE(base + k * 4) : buf.readUInt16LE(base + k * 2)));
    return { pos: vec3(p.attributes.POSITION), nor: vec3(p.attributes.NORMAL), indice };
  });
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a); return l > 0 ? a.map((x) => x / l) : null; };
const face = ([a, b, c]) => {
  const u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k]);
  return unit([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
};

function cacos(buf) {
  const cosDobra = Math.cos(DOBRA * Math.PI / 180), cosSalto = Math.cos(SALTO * Math.PI / 180);
  let duras = 0, total = 0;
  for (const { pos, nor, indice } of malhas(buf)) {
    const arestas = new Map();
    for (let f = 0; f < indice.length; f += 3) {
      const tri = [0, 1, 2].map((k) => indice[f + k]), n = face(tri.map((i) => pos.v[i]));
      if (!n) continue;
      for (let k = 0; k < 3; k++) {
        const par = [tri[k], tri[(k + 1) % 3]].map((i) => ({ i, p: pos.v[i].join() })).sort((x, y) => (x.p < y.p ? -1 : 1));
        const chave = par.map((x) => x.p).join('|');
        if (!arestas.has(chave)) arestas.set(chave, []);
        arestas.get(chave).push({ n, par });
      }
    }
    for (const lados of arestas.values()) {
      if (lados.length !== 2 || dot(lados[0].n, lados[1].n) < cosDobra) continue;
      total++;
      const salta = [0, 1].some((k) => {
        const [a, b] = lados.map((l) => unit(nor.v[l.par[k].i]));
        return !a || !b || dot(a, b) < cosSalto;
      });
      if (salta) duras++;
    }
  }
  if (!total) throw new Error('nenhuma aresta medida');
  return duras / total;
}

function facetado(buf) {
  const out = Buffer.from(buf);
  for (const { pos, nor, indice } of malhas(buf)) for (let f = 0; f < indice.length; f += 3) {
    const tri = [0, 1, 2].map((k) => indice[f + k]), n = face(tri.map((i) => pos.v[i]));
    if (n) for (const i of tri) n.forEach((x, k) => out.writeFloatLE(x, nor.base + i * nor.passo + k * 4));
  }
  return out;
}

const falhas = [], ids = elenco();
for (const id of ids) {
  const arquivo = path.join(DIR, `${id}.glb`);
  let buf = fs.readFileSync(arquivo);
  if (id === 'mandrake' && MUT) {
    const antes = buf;
    buf = MUT === 'caco' ? facetado(buf) : Buffer.from(processGLB(buf, { creaseDeg: 180 }).out);
    if (antes.equals(buf)) throw new Error(`mutante ${MUT} não aplicou`);
  }
  const fracao = cacos(buf);
  if (process.argv.includes('--medir')) console.log(`${id}\t${(fracao * 100).toFixed(1)}%`);
  if (fracao > TETO) falhas.push(['NL1', `${id}: ${(fracao * 100).toFixed(1)}% das arestas suaves têm normal quebrada (teto ${TETO * 100}%)`]);
  if (!LISOS_DE_ORIGEM.has(id) && !Buffer.from(processGLB(buf, { creaseDeg: VINCO }).out).equals(buf))
    falhas.push(['NL2', `${id}: o GLB não é a saída da ferramenta; rode node tools/characters/smooth-normals.mjs ${path.relative(RAIZ, arquivo)} --crease ${VINCO} -o <saida.glb>`]);
}
for (const [codigo, frase] of falhas) console.log(`x ${codigo} ${frase}`);
if (MUT) {
  const quer = MUT === 'caco' ? 'NL1' : 'NL2', mordeu = falhas.some(([c, frase]) => c === quer && frase.startsWith('mandrake'));
  console.log(mordeu ? `mutante ${MUT} reprovado por ${quer}` : `MUTANTE VIVO: ${MUT}`);
  process.exit(mordeu ? 0 : 1);
}
console.log(falhas.length ? `NL: ${falhas.length} falha(s)` : `NL: verde, ${ids.length} corpos lisos`);
process.exit(falhas.length ? 1 : 0);
