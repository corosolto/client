import { readFileSync } from 'node:fs';

/* Lê o catálogo gerado, sem importar `maps.js`: o módulo em Node carrega `three`,
 * que o CI de assets não tem. `eval:pacote` reprova catálogo atrasado. */
export function carregarMapIds(caminho = new URL('../../public/jogo/catalogo.json', import.meta.url)) {
  const ids = JSON.parse(readFileSync(caminho, 'utf8')).mapas.map((mapa) => mapa.id);
  if (!ids.length) throw new Error(`catálogo sem mapas em ${caminho}`);
  return ids;
}
