import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {leCatalogo} from './catalogo-jogo.mjs';
const root=new URL('../',import.meta.url),file=new URL('public/js/profile-character-catalog.js',root);
const characters=leCatalogo().personagens.map(({id,nome})=>({id,nome,portrait:`/img/resultado/${id}-vitoria.webp`}));
if(!characters.length || new Set(characters.map(c=>c.id)).size!==characters.length)throw Error('Catálogo vazio ou duplicado');
for(const c of characters)if(!/^[a-z0-9_-]+$/.test(c.id) || !existsSync(new URL('public'+c.portrait,root)))throw Error('Retrato indisponível: '+c.id);
const output='// Gerado de data/elenco.js por scripts/profile-character-catalog.mjs.\nexport const PROFILE_CHARACTERS=Object.freeze({\n'+characters.map(c=>`  ${JSON.stringify(c.id)}:Object.freeze(${JSON.stringify(c)}),`).join('\n')+'\n});\n';
if(process.argv.includes('--check')){if(!existsSync(file) || readFileSync(file,'utf8')!==output)throw Error('Catálogo de perfis desatualizado: rode npm run gen:catalogo');}
else writeFileSync(file,output);
console.log(`Catálogo de perfis: ${characters.length} personagens · ${fileURLToPath(file)}`);
