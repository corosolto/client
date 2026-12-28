/* A página do site com as telas do jogo no lugar em que entram. A régua procura o trecho aqui, não
   em src/pages/index.astro: tela que muda de arquivo não pode deixar régua nem mutante cegos. */
import { readFileSync, readdirSync } from 'node:fs';

const RAIZ = new URL('../../../', import.meta.url);
export const PAGINA = 'src/pages/index.astro';
const TELAS = 'public/jogo/telas/';
const doDisco = (rel) => readFileSync(new URL(rel, RAIZ), 'utf8');
export const arquivosDasTelas = () => readdirSync(new URL(TELAS, RAIZ)).filter((f) => f.endsWith('.html')).map((f) => `${TELAS}${f}`);
/* `ler` troca a leitura de um arquivo: é por onde entra o mutante de quem muta por arquivo.
   Fragmento com mais de uma tela entrega todas: ramo desligado por flag também é texto do jogo. */
export function paginaDoJogo(ler = doDisco) {
  const postas = new Set();
  const pagina = ler(PAGINA).replace(/<Fragment set:html=\{[^\n]*\} \/>/g, (fragmento) => {
    const nomes = [...new Set([...fragmento.matchAll(/\btela\('([\w-]+)'/g)].map((m) => `${TELAS}${m[1]}.html`))];
    if (!nomes.length) return fragmento;
    return nomes.map((nome) => { postas.add(nome); return ler(nome).trimEnd(); }).join('\n');
  });
  const cegas = arquivosDasTelas().filter((nome) => !postas.has(nome));
  if (!postas.size || cegas.length) throw new Error(`${PAGINA} não põe ${cegas.join(', ') || 'nenhuma tela do jogo'}: a régua ficaria cega`);
  return pagina;
}
