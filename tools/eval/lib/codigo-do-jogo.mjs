/* O código do Game está em game.js e nos módulos que ele herda. A régua procura o trecho aqui, não
   num arquivo: mover código entre eles não pode deixar régua nem mutante cegos. */
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

const JS = new URL('../../../public/js/', import.meta.url);
export const MODULOS = ['game.js', 'bot-regras.js', 'bot-rota.js', 'bots.js', 'bot-tiro.js', 'bot-cerebro.js', 'efeitos.js', 'granadas.js', 'movimento.js', 'escolhas-da-partida.js', 'arma-na-mao.js', 'montagem-da-arma.js', 'corpo-3p.js', 'itens-no-chao.js', 'telas-da-partida.js', 'pagina-da-partida.js', 'quadro-da-partida.js', 'partida-na-tela.js'];
const le = (modulo) => readFileSync(new URL(modulo, JS), 'utf8');
const nomeDe = (url) => url.split('?')[0].slice(JS.href.length);

export const fontesDoJogo = (alem = []) => new Map([...MODULOS, ...alem].map((m) => [m, le(m)]));
export const codigoDoJogo = () => [...fontesDoJogo().values()].join('\n');

/* Para a régua de navegador, que troca o arquivo a caminho da página. */
export function moduloCom(trecho) {
  const achados = [...fontesDoJogo()].filter(([, texto]) => texto.includes(trecho)).map(([m]) => m);
  if (achados.length !== 1) throw new Error(`o trecho tem de estar em um módulo do jogo, está em ${achados.length}: ${trecho.slice(0, 90)}`);
  return achados[0];
}

/* Troca cada par [antes, depois]. Trecho que não existe, ou existe duas vezes, é erro: mutante que
   não aplica deixaria a régua verde sem medir nada. */
export function fontesCom(trocas, alem) {
  const fontes = fontesDoJogo(alem);
  for (const [antes, depois] of trocas) {
    const vezes = [...fontes.values()].reduce((n, texto) => n + texto.split(antes).length - 1, 0);
    if (vezes !== 1) throw new Error(`o trecho tem de existir uma vez no jogo, existe ${vezes}: ${antes.slice(0, 90)}`);
    for (const [m, texto] of fontes) fontes.set(m, texto.replace(antes, () => depois));
  }
  return fontes;
}

let cargas = 0;
/* Importa módulos do jogo com outra fonte, na memória: arquivo temporário em public/js derruba quem lista a pasta. */
export function modulosMutados(fontes) {
  const marca = `?mutante=${++cargas}`;
  registerHooks({
    resolve(alvo, contexto, proximo) {
      const r = proximo(alvo, contexto);
      return contexto.parentURL?.endsWith(marca) && fontes.has(nomeDe(r.url)) ? { ...r, url: r.url + marca } : r;
    },
    load: (url, contexto, proximo) => url.endsWith(marca)
      ? { format: 'module', source: fontes.get(nomeDe(url)), shortCircuit: true } : proximo(url, contexto),
  });
  return (modulo) => import(new URL(modulo, JS).href + marca);
}
export const moduloMutado = (modulo, fonte) => modulosMutados(new Map([[modulo, fonte]]))(modulo);
/* Devolve o import de uma cópia do jogo com as trocas. `alem` são outros módulos que também mudam. */
export const copiaDoJogo = (trocas, alem) => modulosMutados(fontesCom(trocas, alem));
export async function jogoCom(trocas) {
  const modulo = copiaDoJogo(trocas);
  return { ...await modulo('game.js'), ...await modulo('partida-na-tela.js') };
}
