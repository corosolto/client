import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leCatalogo } from './catalogo-jogo.mjs';

const noSite = (arquivo) => resolve(fileURLToPath(new URL(`../src/data/${arquivo}`, import.meta.url)));
const outputPath = noSite('catalog.generated.ts'), mapasPath = noSite('mapas-em-pasta.generated.ts');

/* Texto público do site segue o CONTRIBUTING.md (régua travessao:check): ` - ` no lugar de
   `—`/`–`. O jogo (data/elenco.js) mantém o texto dele; o catálogo era escrito assim à mão. */
const textoDoSite = (value) => value.replace(/\s*[—–]\s*/g, ' - ');

export const personagensDoSite = ({ personagens }) => personagens.map(({ id, time, tribo, nome, blurb, passe }) => ({
  id, grupoChave: tribo || time, nome: textoDoSite(nome), blurb: textoDoSite(blurb), ...(passe && { passe }),
}));

const renderEntries = (characters) => characters.map((character) => `  ${JSON.stringify(character)},`).join('\n');

export function renderCatalog(characters) {
  return `// Gerado de public/js/data/elenco.js por scripts/site-catalog.mjs.\n// Não edite: rode npm run gen:catalogo após alterar CHARACTERS.\nimport { FACTIONS } from '../../public/js/factions.js';\n\nexport interface Personagem {\n  id: string;\n  grupo: string;\n  nome: string;\n  blurb: string;\n  passe?: { season: string; level: number };\n}\n\nexport interface Grupo {\n  id: string;\n  nome: string;\n  lema: string;\n  cor: string;\n  nota: string;\n  art: string | null;\n}\n\nconst CATALOG_CHARACTERS = [\n${renderEntries(characters)}\n] as const;\n\nconst grupoId = (key: string) =>\n  FACTIONS.find((f) => f.catalogId === key || f.id === key || f.slug === key)?.catalogId || key;\n\nexport const PERSONAGENS: readonly Personagem[] = Object.freeze(CATALOG_CHARACTERS.map((character) => ({\n  id: character.id,\n  grupo: grupoId(character.grupoChave),\n  nome: character.nome,\n  blurb: character.blurb,\n  ...('passe' in character ? { passe: character.passe } : {}),\n})));\n\nconst POLITICAL_GROUP: Grupo = {\n  id: 'P',\n  nome: 'Políticos',\n  lema: 'A treta atravessa os dois lados!',\n  cor: '#d6b55a',\n  nota: 'Caricaturas satíricas de figuras públicas. Na escalação do menu, é o primeiro grupo.',\n  art: null,\n};\n\nconst factionGroups = FACTIONS\n  .filter((f) => f.ready && PERSONAGENS.some((character) => character.grupo === f.catalogId))\n  .map((f): Grupo => ({\n    id: f.catalogId,\n    nome: f.catalogName,\n    lema: f.slogan,\n    cor: f.color,\n    nota: f.description,\n    art: f.art || null,\n  }));\n\nconst politicalPosition = factionGroups.findIndex((group) => group.id === 'B');\nif (politicalPosition < 0) factionGroups.unshift(POLITICAL_GROUP);\nelse factionGroups.splice(politicalPosition + 1, 0, POLITICAL_GROUP);\n\nexport const GRUPOS: readonly Grupo[] = Object.freeze(factionGroups);\nexport const capaDoGrupo = (id: string) => {\n  const art = GRUPOS.find((group) => group.id === id)?.art;\n  return art ? \`/img/faccoes/\${art}.webp\` : null;\n};\n`;
}

export function renderMapas(mapas) {
  const linhas = mapas.filter((m) => m.site && !m.parado).sort((a, b) => (a.site.ordem ?? Infinity) - (b.site.ordem ?? Infinity) || 0)
    .map(({ id, nome, modo, site: { ordem, resumo, detalhe, en } }) => `  ${JSON.stringify({ ordem, id, nome, modo: modo === 'ctf' ? 'CTF · rounds opcional' : 'Rounds', ctf: modo === 'ctf', resumo, detalhe, en })},\n`).join('');
  return `// Gerado de public/js/mapas/<id>/ por scripts/site-catalog.mjs.\n// Não edite: mude o site.js do mapa e rode npm run conteudo.\nimport type { Mapa } from './jogo';\n\nexport const MAPAS_EM_PASTA: (Mapa & { ordem?: number })[] = [\n${linhas}];\n`;
}

const catalogo = leCatalogo();
const characters = personagensDoSite(catalogo);
const saidas = [[outputPath, renderCatalog(characters)], [mapasPath, renderMapas(catalogo.mapas)]];
if (process.argv.includes('--check')) {
  for (const [destino, output] of saidas) {
    let current;
    try { current = readFileSync(destino, 'utf8'); } catch { current = null; }
    if (current !== output) throw new Error(`${destino} desatualizado: rode npm run gen:catalogo`);
  }
} else {
  for (const [destino, output] of saidas) writeFileSync(destino, output);
}
console.log(`Catálogo do site: ${characters.length} personagens · ${outputPath}`);
