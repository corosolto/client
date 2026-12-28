/* A página do site com as telas do jogo no lugar em que entram. A régua procura o trecho aqui, não
   em src/pages/index.astro: tela que muda de arquivo não pode deixar régua nem mutante cegos. */
import { readFileSync } from 'node:fs';

const RAIZ = new URL('../../../', import.meta.url);
export const PAGINA = 'src/pages/index.astro';
const doDisco = (rel) => readFileSync(new URL(rel, RAIZ), 'utf8');
/* `ler` troca a leitura de um arquivo: é por onde entra o mutante de quem muta por arquivo. */
export function paginaDoJogo(ler = doDisco) {
  let telas = 0;
  const pagina = ler(PAGINA).replace(/<Fragment set:html=\{[^\n]*?\btela\('([\w-]+)'\)[^\n]*\} \/>/g, (_, nome) => {
    telas++;
    return ler(`public/jogo/telas/${nome}.html`).trimEnd();
  });
  if (!telas) throw new Error(`${PAGINA} não põe nenhuma tela do jogo: a régua ficaria cega`);
  return pagina;
}
