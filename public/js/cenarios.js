import { CHAVES_DE_TELA } from './rotas.js';

// cenários de link (GE-007): mapa, posição e arma fixos, lidos do `?cenario=`
const CENARIOS = Object.freeze({
  'piscina-vestiario-canto': Object.freeze({ map: 'piscina_treta', rounds: 5, character: 'esquerdomacho', team: 'E', weapon: 'ak', x: -12, y: 0, z: -21.5, yaw: Math.PI, pitch: -0.03 }),
});

export function cenarioDaUrl(search) {
  const params = new URLSearchParams(search);
  const name = params.get('cenario');
  return !params.get('sala') && Object.prototype.hasOwnProperty.call(CENARIOS, name) ? CENARIOS[name] : null;
}

// `jogo=1` é a escolha de jogar na WebView: sem ele a borda manda a página de volta para /app
export const PARAMETROS_DE_BORDA = Object.freeze(['jogo']);
export const IDS_DE_CENARIO = Object.freeze(Object.keys(CENARIOS));

// busca do link limpo: `?cenario=` e o que a borda usa; null quando não é link de cenário
export function buscaLimpaDoCenario(search) {
  const params = new URLSearchParams(search);
  if (!cenarioDaUrl(params)) return null;
  const limpa = new URLSearchParams({ cenario: params.get('cenario') });
  for (const chave of PARAMETROS_DE_BORDA) if (params.has(chave)) limpa.set(chave, params.get(chave));
  return `?${limpa}`;
}

// sair do cenário é pedir o menu: volta à raiz e tira o que o boot seguinte abriria sozinho
export function urlDeSaidaDoCenario(href) {
  const url = new URL(href);
  url.pathname = '/';
  for (const chave of ['cenario', 'auto', 'tela', ...CHAVES_DE_TELA]) url.searchParams.delete(chave);
  return url.href;
}
