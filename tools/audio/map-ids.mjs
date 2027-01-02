import { readFileSync } from 'node:fs';

/* Dado gerado: o preparo dos assets não executa código do jogo. `eval:pacote` reprova catálogo atrasado. */
export function carregarMapIds(caminho = new URL('../../public/jogo/catalogo.json', import.meta.url)) {
  const ids = JSON.parse(readFileSync(caminho, 'utf8')).mapas.map((mapa) => mapa.id);
  if (!ids.length) throw new Error(`catálogo sem mapas em ${caminho}`);
  return ids;
}
