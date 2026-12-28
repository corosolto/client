/* O código da página está em main.js e nos módulos que saíram dele. A régua procura o trecho aqui, não
   num arquivo: mover código entre eles não pode deixar régua nem mutante cegos. */
import { readFileSync } from 'node:fs';

const RAIZ = new URL('../../../', import.meta.url);
export const MODULOS = ['public/js/main.js', 'public/js/lobby-online.js', 'public/js/host-api.js', 'public/js/host-medicao.js',
  'public/js/host-ranking.js', 'public/js/host-ranking-tela.js', 'public/js/estatisticas.js', 'public/js/cartao-jogador.js',
  'public/js/host-conta.js', 'public/js/host-loja.js', 'public/js/host-site.js'];
const doDisco = (rel) => readFileSync(new URL(rel, RAIZ), 'utf8');
/* `ler` troca a leitura de um arquivo: é por onde entra o mutante de quem muta por arquivo. */
export const codigoDaPagina = (ler = doDisco) => MODULOS.map((rel) => ler(rel)).join('\n');
