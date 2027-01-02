#!/usr/bin/env node
/* Junta as fichas de public/js/mapas/<id>/ num índice, porque o jogo é servido sem build e o
   navegador não lista pastas. O índice leva só dado; a cena de cada mapa continua sob demanda.
     node tools/gen-conteudo.mjs            grava
     node tools/gen-conteudo.mjs --check    sai 1 se o índice está velho ou uma ficha está errada */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AVISO = '/* GERADO por `npm run conteudo`. Não edite: mude a ficha do mapa. */\n';
const CATEGORIAS = ['ARENA', 'CIDADES', 'FAVELA', 'AMAZONIA', 'COMUNIDADE', 'AI'];
const PASSOS = ['concrete', 'dirt', 'grass', 'gravel', 'metal', 'wood'];
const texto = (v) => typeof v === 'string' && v.trim() !== '';
const lista = (v) => Array.isArray(v) && v.every(texto);

/* campo: [obrigatório, serve?, o que se espera] */
const CAMPOS = {
  nome: [true, texto, 'um texto'],
  descricao: [true, texto, 'um texto'],
  bandeira: [true, (v) => typeof v === 'boolean', 'true (abre em capture a bandeira) ou false (abre em rounds)'],
  parado: [true, (v) => typeof v === 'boolean', 'true (só na oficina) ou false (no menu; pede site.js ao lado)'],
  ordem: [false, (v) => Number.isInteger(v) && v >= 0, 'a posição na lista do jogo, a partir de 0; sem ela o mapa vai para o fim'],
  en: [false, (v) => v && texto(v.descricao) && (v.nome === undefined || texto(v.nome)), '{ nome, descricao } em inglês; sem nome, vale o de cima'],
  categorias: [true, (v) => lista(v) && v.length > 0 && v.every((c) => CATEGORIAS.includes(c)), `uma lista com ${CATEGORIAS.join(', ')}`],
  autor: [true, texto, 'um texto'],
  data: [true, (v) => /^\d{2}\/\d{2}\/\d{4}$/.test(v), 'dd/mm/aaaa'],
  passo: [true, (v) => PASSOS.includes(v), PASSOS.join(', ')],
  props: [true, lista, 'uma lista de objetos de public/models/props'],
  ambience: [false, lista, 'uma lista de bichos'],
  look: [true, (v) => v === null || (typeof v === 'object' && v.sol && v.hemi && v.neblina && v.grade), 'sky, horizonte, zenite, sol, hemi, neblina e grade, ou null quando a cena monta a própria luz'],
  luz: [false, (v) => v && typeof v === 'object', 'os ajustes de luz-global.js'],
  arte: [false, lista, 'os grafites e cartazes que só este mapa usa'],
};

export function errosDaFicha(id, ficha, raiz = RAIZ) {
  if (!ficha || typeof ficha !== 'object') return [`${id}: ficha.js não exporta a ficha em \`export default\``];
  const erros = Object.entries(CAMPOS).filter(([campo, [exige, serve]]) => (campo in ficha ? !serve(ficha[campo]) : exige))
    .map(([campo, [, , espera]]) => `${id}: \`${campo}\` ${campo in ficha ? 'não serve' : 'falta'}; espera ${espera}`);
  for (const campo of Object.keys(ficha)) if (!CAMPOS[campo]) erros.push(`${id}: \`${campo}\` não existe na ficha; os campos são ${Object.keys(CAMPOS).join(', ')}`);
  if (!/^[a-z][a-z0-9_]*$/.test(id)) erros.push(`${id}: o nome da pasta usa só minúsculas, números e _`);
  for (const [arquivo, pede] of [['cena.js', true], ['site.js', ficha.parado === false]]) if (pede && !existsSync(path.join(raiz, 'public/js/mapas', id, arquivo))) erros.push(`${id}: falta ${arquivo} ao lado da ficha`);
  return erros;
}

export async function leFichas(raiz = RAIZ) {
  const pasta = path.join(raiz, 'public/js/mapas');
  const ids = readdirSync(pasta, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  const fichas = [];
  for (const id of ids) fichas.push([id, (await import(pathToFileURL(path.join(pasta, id, 'ficha.js')).href)).default]);
  return Object.fromEntries(fichas.sort(([, a], [, b]) => (a?.ordem ?? Infinity) - (b?.ordem ?? Infinity) || 0));
}

export const textosDoIndice = (fichas) => ({
  'public/js/mapas/indice.js': `${AVISO}export const FICHAS = {\n${Object.entries(fichas).map(([id, f]) => `  ${id}: ${JSON.stringify(f)},\n`).join('')}};\n`,
  'public/js/mapas/cenas.js': `${AVISO}export const CENAS = {\n${Object.keys(fichas).map((id) => `  ${id}: () => import('./${id}/cena.js'),\n`).join('')}};\n`,
});

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const fichas = await leFichas(), erros = Object.entries(fichas).flatMap(([id, f]) => errosDaFicha(id, f));
  const conferir = process.argv.includes('--check');
  for (const [arquivo, novo] of erros.length ? [] : Object.entries(textosDoIndice(fichas))) {
    const destino = path.join(RAIZ, arquivo);
    if (!conferir) writeFileSync(destino, novo);
    else if (!existsSync(destino) || readFileSync(destino, 'utf8') !== novo) erros.push(`${arquivo} está velho: rode \`npm run conteudo\` e comite o resultado`);
  }
  for (const erro of erros) console.error(`✗ ${erro}`);
  if (!erros.length) console.log(`✓ ${Object.keys(fichas).length} mapa(s) em pasta; índice em dia`);
  process.exit(erros.length ? 1 : 0);
}
