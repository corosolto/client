#!/usr/bin/env node
/* ============================================================================
   sem-hasown-check.mjs — O JOGO AINDA ABRE NO CHROMIUM 89 A 92?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   Esses navegadores têm import map, então carregam o jogo, mas não têm `Object.hasOwn`:
   quem a chama lança (#718). A B9 do eval:boot só vê o que roda no menu.

   COMO MEDE: lê cada módulo de public/js com o acorn, fora comentário e texto.

   Cláusulas:
     HO1 nenhum módulo usa `Object.hasOwn`. O substituto é `Object.prototype.hasOwnProperty.call`.
     HO2 cada isenção ainda é necessária: arquivo já trocado sai da lista.

   Mutantes: volta (a chamada retorna), por-nome (`const { hasOwn } = Object`) e
   isencao-velha (o arquivo isento já não usa a função).

   LIMITE: só esta função. Não prova que o resto do jogo roda num navegador desses.

   Uso: node tools/eval/sem-hasown-check.mjs [--mutantes]
   ============================================================================ */
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'acorn';

const JS = new URL('../../public/js/', import.meta.url);
/* O servidor roda este módulo: trocá-lo é mudança coordenada com o nó. */
const ISENTOS = ['netcodec.js'];
const ALVO = 'data/content-releases.js';
const MUTANTES = {
  volta: ['HO1', ALVO, (t) => `${t}\nObject.hasOwn({}, 'x');\n`],
  'por-nome': ['HO1', ALVO, (t) => `${t}\nconst { hasOwn } = Object;\n`],
  'isencao-velha': ['HO2', ISENTOS[0], (t) => t.replaceAll('Object.hasOwn(', 'Object.prototype.hasOwnProperty.call(')],
};

const nomeDe = (chave) => chave?.name ?? chave?.value;
const usa = (no) => {
  if (no.type === 'MemberExpression') return no.object.name === 'Object' && nomeDe(no.property) === 'hasOwn';
  return no.type === 'VariableDeclarator' && no.init?.name === 'Object' && no.id.type === 'ObjectPattern' && no.id.properties.some((p) => nomeDe(p.key) === 'hasOwn');
};
function linhas(fonte) {
  if (!fonte.includes('hasOwn')) return [];
  const achadas = [], fila = [parse(fonte, { ecmaVersion: 'latest', sourceType: 'module', locations: true })];
  for (const no of fila) {
    if (usa(no)) achadas.push(no.loc.start.line);
    for (const filho of Object.values(no)) for (const n of Array.isArray(filho) ? filho : [filho]) if (typeof n?.type === 'string') fila.push(n);
  }
  return achadas;
}

const modulos = new Map(readdirSync(JS, { recursive: true }).filter((n) => n.endsWith('.js')).map((n) => [n, readFileSync(new URL(n, JS), 'utf8')]));
function mede([, alvo, muda] = []) {
  const falhas = [];
  for (const [nome, texto] of modulos) {
    const onde = linhas(nome === alvo ? muda(texto) : texto), isento = ISENTOS.includes(nome);
    if (onde.length && !isento) falhas.push(`HO1 public/js/${nome}:${onde.join(',')} usa Object.hasOwn, que o Chromium 89 a 92 não tem`);
    if (!onde.length && isento) falhas.push(`HO2 public/js/${nome} já não usa Object.hasOwn: tire da lista de isentos`);
  }
  for (const nome of ISENTOS) if (!modulos.has(nome)) falhas.push(`HO2 public/js/${nome} está isento e não existe`);
  return falhas;
}

const falhas = mede();
if (process.argv.includes('--mutantes')) {
  for (const [nome, mutante] of Object.entries(MUTANTES)) {
    if (mede(mutante).some((f) => f.startsWith(mutante[0]) && f.includes(mutante[1]) && !falhas.includes(f))) console.log(`  mutante "${nome}": ${mutante[0]} acendeu`);
    else falhas.push(`mutante "${nome}" não acendeu ${mutante[0]}: régua cega`);
  }
}
for (const f of falhas) console.log(`  \x1b[31m✗\x1b[0m ${f}`);
if (falhas.length) process.exit(1);
console.log(`  \x1b[32m✓\x1b[0m ${modulos.size} módulos sem Object.hasOwn, ${ISENTOS.length} isento`);
