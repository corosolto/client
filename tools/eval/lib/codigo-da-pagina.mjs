/* O código da página está em main.js e nos módulos que saíram dele. A régua procura o trecho aqui, não
   num arquivo: mover código entre eles não pode deixar régua nem mutante cegos. */
import { readFileSync } from 'node:fs';

const RAIZ = new URL('../../../', import.meta.url);
export const MODULOS = ['public/js/main.js', 'public/js/lobby-online.js', 'public/js/host-api.js', 'public/js/host-medicao.js',
  'public/js/host-ranking.js', 'public/js/host-ranking-tela.js', 'public/js/estatisticas.js', 'public/js/cartao-jogador.js',
  'public/js/host-conta.js', 'public/js/host-loja.js', 'public/js/host-site.js', 'public/js/mapas-menu.js',
  'public/js/previa-personagem.js', 'public/js/ajustes.js', 'public/js/papeis-de-parede.js', 'public/js/escolha-personagem.js'];
const doDisco = (rel) => readFileSync(new URL(rel, RAIZ), 'utf8');
/* O módulo que recebe o estado por `app` e liga a tela numa função volta à forma solta que as réguas recortam e executam. */
const solto = (texto) => texto.replace(/\bapp\.(\w+)/g, '$1')
  .replace(/^export (?=const |let |function (?!liga))/gm, '')
  .replace(/^(export function liga\w+\(pagina\) \{\n)([\s\S]*?)(?=^\}\n)/gm, (_, cabeca, corpo) => cabeca + corpo.replace(/^ {2}/gm, ''));
const SOLTOS = new Set(['public/js/mapas-menu.js', 'public/js/previa-personagem.js', 'public/js/ajustes.js', 'public/js/papeis-de-parede.js', 'public/js/escolha-personagem.js']);
/* `ler` troca a leitura de um arquivo: é por onde entra o mutante de quem muta por arquivo. */
export const codigoDaPagina = (ler = doDisco) => MODULOS.map((rel) => (SOLTOS.has(rel) ? solto(ler(rel)) : ler(rel))).join('\n');
