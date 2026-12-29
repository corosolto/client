/* As telas do jogo são HTML puro em public/jogo/telas, e o jogo as abre também sem o site.
   Aqui o site as põe na página: tira as quebras de linha como o Astro tira das dele e versiona o brasão. */
import { urlDoBrasao } from '../../public/js/brasoes_versao.js';

const arquivos = import.meta.glob<string>('../../public/jogo/telas/*.html', { query: '?raw', import: 'default', eager: true });

/* Nestas marcas a quebra de linha tem sentido, e semQuebras a apagaria. */
const QUEBRA_TEM_SENTIDO = /<(pre|textarea|script|style)\b/i;
const foraDeComentario = (html: string, muda: (parte: string) => string) => html.split(/(<!--[\s\S]*?-->)/).map((parte, i) => (i % 2 ? parte : muda(parte))).join('');
const semQuebras = (html: string) => foraDeComentario(html, (parte) => parte
  .replace(/^\s*\n\s*|\s*\n\s*$|(?<=>)\s*\n\s*|\s*\n\s*(?=<)/g, '').replace(/\s*\n\s*/g, ' '));

export function tela(nome: string, trocas: [string, string][] = []): string {
  const html = arquivos[`../../public/jogo/telas/${nome}.html`];
  if (!html) throw new Error(`tela do jogo ausente: ${nome}`);
  const semComentario = html.replace(/<!--[\s\S]*?-->/g, '');
  const marca = semComentario.match(QUEBRA_TEM_SENTIDO)?.[1];
  if (marca) throw new Error(`public/jogo/telas/${nome}.html traz <${marca}>: a página junta as linhas das telas e estragaria o conteúdo dele`);
  if (/=\s*(?:"[^"<>]*\n[^"<>]*"|'[^'<>]*\n[^'<>]*')/.test(semComentario)) throw new Error(`public/jogo/telas/${nome}.html tem atributo com quebra de linha: ponha o valor numa linha só`);
  let pronta = semQuebras(html);
  for (const [padrao, valor] of trocas) {
    let vezes = 0;
    pronta = foraDeComentario(pronta, (parte) => { vezes += parte.split(padrao).length - 1; return parte.replace(padrao, () => valor); });
    if (vezes !== 1) throw new Error(`public/jogo/telas/${nome}.html tem ${vezes} vez(es) o trecho ${padrao}, e a página troca um só: deixe exatamente um fora de comentário`);
  }
  return pronta.replace(/\/img\/brasoes\/([\w-]+)\.png/g, (_, letra) => `/${urlDoBrasao(letra)}`);
}
