/* As telas do jogo são HTML puro em public/jogo/telas, e o jogo as abre também sem o site.
   Aqui o site as põe na página: tira as quebras de linha como o Astro tira das dele e versiona o brasão. */
import { urlDoBrasao } from '../../public/js/brasoes_versao.js';

const arquivos = import.meta.glob<string>('../../public/jogo/telas/*.html', { query: '?raw', import: 'default', eager: true });

const semQuebras = (html: string) => html.split(/(<!--[\s\S]*?-->)/).map((parte, i) => (i % 2 ? parte : parte
  .replace(/^\s*\n\s*|\s*\n\s*$|(?<=>)\s*\n\s*|\s*\n\s*(?=<)/g, '').replace(/\s*\n\s*/g, ' '))).join('');

export function tela(nome: string): string {
  const html = arquivos[`../../public/jogo/telas/${nome}.html`];
  if (!html) throw new Error(`tela do jogo ausente: ${nome}`);
  return semQuebras(html).replace(/\/img\/brasoes\/([\w-]+)\.png/g, (_, letra) => `/${urlDoBrasao(letra)}`);
}
