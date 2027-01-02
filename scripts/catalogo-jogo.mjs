/* Grava public/jogo/catalogo.json: personagens, armas, mapas, facções e rotas, lidos dos módulos
   executados. Site e servidor leem este arquivo; ninguém lê o código do jogo com expressão regular.
     node scripts/catalogo-jogo.mjs [--check] */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CATALOGO = 'public/jogo/catalogo.json';

/* Texto do site de quem tem pasta própria: public/js/mapas/<id>/site.js. */
async function textoNoSite(id) {
  const arquivo = path.join(RAIZ, 'public/js/mapas', id, 'site.js');
  return existsSync(arquivo) ? { site: (await import(pathToFileURL(arquivo).href)).default } : {};
}

export async function montaCatalogo() {
  await import('../tools/eval/harness.mjs');   // página de mentira: characters.js lê `location` ao carregar
  const [{ CHARACTERS }, { WEAPONS }, { MAPS, MAPAS_PARADOS }, { MAP_CATS }, { FACTIONS }, { ROTAS_HUB }] = await Promise.all(
    ['characters', 'data/weapons', 'maps', 'mapcat', 'factions', 'rotas'].map((m) => import(`../public/js/${m}.js`)));
  return {
    contrato: 1,
    personagens: CHARACTERS.map(({ id, name, team, tribe, lados, passe, blurb }) => ({ id, nome: name, time: team, tribo: tribe, lados, passe, blurb })),
    armas: Object.entries(WEAPONS).map(([id, a]) => ({ id, nome: a.name, curto: a.short, dano: a.dmg, pente: a.mag, reserva: a.reserve, cadencia: a.rate })),
    mapas: await Promise.all(Object.entries(MAPS).map(async ([id, m]) => ({ id, nome: m.name, modo: m.objectiveMode || (m.ctfMode ? 'ctf' : 'rounds'), parado: MAPAS_PARADOS.has(id), categorias: MAP_CATS[id] || [], ...await textoNoSite(id) }))),
    faccoes: FACTIONS,
    rotas: ROTAS_HUB,
  };
}

const linhas = (lista) => (lista.length ? `[\n${lista.map((item) => `    ${JSON.stringify(item)}`).join(',\n')}\n  ]` : '[]');
export const textoDoCatalogo = (catalogo) => `{\n${Object.entries(catalogo)
  .map(([chave, valor]) => `  ${JSON.stringify(chave)}: ${Array.isArray(valor) ? linhas(valor) : JSON.stringify(valor)}`).join(',\n')}\n}\n`;
export const leCatalogo = (raiz = RAIZ) => JSON.parse(readFileSync(path.join(raiz, CATALOGO), 'utf8'));

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const catalogo = await montaCatalogo();
  const texto = textoDoCatalogo(catalogo);
  const destino = path.join(RAIZ, CATALOGO);
  if (process.argv.includes('--check')) {
    let atual = '';
    try { atual = readFileSync(destino, 'utf8'); } catch { /* ausente conta como velho */ }
    if (atual !== texto) { console.error(`${CATALOGO} desatualizado: rode npm run gen:catalogo`); process.exit(1); }
  } else writeFileSync(destino, texto);
  console.log(`${CATALOGO}: ${Object.entries(catalogo).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${v.length} ${k}`).join(', ')}`);
  process.exit(0);
}
