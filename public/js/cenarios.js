import { CHAVES_DE_TELA } from './rotas.js';

// cenários de link (GE-007): mapa, posição e arma fixos, lidos do `?cenario=`
const CENARIOS = Object.freeze({
  'beco-do-mercado': Object.freeze({ map: 'invasao_do_morro_previa', previewOnly: true, rounds: 1, character: 'esquerdomacho', team: 'E', weapon: 'pistol', x: -6.5, y: 0, z: -4, yaw: 0, pitch: 0 }),
  'piscina-vestiario-canto': Object.freeze({ map: 'piscina_treta', rounds: 5, character: 'esquerdomacho', team: 'E', weapon: 'ak', x: -12, y: 0, z: -21.5, yaw: Math.PI, pitch: -0.03 }),
});

export function cenarioDaUrl(search) {
  const params = new URLSearchParams(search);
  const name = params.get('cenario');
  return !params.get('sala') && Object.prototype.hasOwnProperty.call(CENARIOS, name) ? CENARIOS[name] : null;
}

export function cenarioLocalDoMapa(cenario, map) {
  return cenario?.map === map && Object.values(CENARIOS).includes(cenario);
}

export const IDS_DE_CENARIO = Object.freeze(Object.keys(CENARIOS));
// atribuição de campanha passa pela limpeza: conta a origem e não muda a cena (`treta` abre um aviso, sai)
export const PARAMETROS_DE_ORIGEM = Object.freeze(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref', 'fbclid', 'gclid', 'msclkid', 'ttclid']);

// link limpo: `?cenario=`, `jogo=1` (abrir o cenário é escolher jogar; sem ele a WebView vai para /app) e a origem
export function buscaLimpaDoCenario(search) {
  const params = new URLSearchParams(search);
  if (!cenarioDaUrl(params)) return null;
  const limpa = new URLSearchParams({ cenario: params.get('cenario'), jogo: '1' });
  for (const chave of PARAMETROS_DE_ORIGEM) if (params.has(chave)) limpa.set(chave, params.get(chave));
  return `?${limpa}`;
}

// sair do cenário é pedir o menu: volta à raiz e tira o que o boot seguinte abriria sozinho
export function urlDeSaidaDoCenario(href) {
  const url = new URL(href);
  url.pathname = '/';
  for (const chave of ['cenario', 'auto', 'tela', ...CHAVES_DE_TELA]) url.searchParams.delete(chave);
  return url.href;
}
