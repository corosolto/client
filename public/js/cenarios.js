import { CHAVES_DE_TELA } from './rotas.js';

// cenários de link (GE-007): mapa, posição e arma fixos, lidos do `?cenario=`
const CENARIOS = Object.freeze({
  'piscina-vestiario-canto': Object.freeze({ map: 'piscina_treta', rounds: 5, character: 'esquerdomacho', team: 'E', weapon: 'ak', x: -12, y: 0, z: -21.5, yaw: Math.PI, pitch: -0.03 }),
  'corrego-margem-ponte': Object.freeze({ map: 'corrego', rounds: 5, character: 'esquerdomacho', team: 'E', weapon: 'ak', x: -4.1, y: 0, z: -19, yaw: -2.611743584133727, pitch: -0.11, cena: Object.freeze({ cenaTravessia: '1' }) }),
  // prévia isolada: FOV do jogo, mais aberto que o close do juiz; o Distrito dá o ponto `entrada`, quem anda é o jogador
  'cidade-lixo-avenida': Object.freeze({ map: 'invasao_javaporcos', rounds: 5, character: 'esquerdomacho', team: 'E', weapon: 'ak', x: 1.6, y: 0, z: 19.8, yaw: -0.8139618212362084, pitch: -0.45783350840494963 }),
  'distrito-entrada': Object.freeze({ map: 'distrito_rural', rounds: 5, character: 'esquerdomacho', team: 'E', weapon: 'ak', x: -4, y: 0, z: 10, yaw: -Math.PI / 2, pitch: -0.04 }),
});

export function cenarioDaUrl(search) {
  const params = new URLSearchParams(search);
  const name = params.get('cenario');
  return !params.get('sala') && Object.prototype.hasOwnProperty.call(CENARIOS, name) ? CENARIOS[name] : null;
}

export const IDS_DE_CENARIO = Object.freeze(Object.keys(CENARIOS));
// bandeiras de cena que o módulo do mapa lê da URL ao ser avaliado: vêm da linha, não do link
export const CENAS_DE_CENARIO = Object.freeze(Object.fromEntries(Object.entries(CENARIOS).filter(([, c]) => c.cena).map(([id, c]) => [id, c.cena])));
// atribuição de campanha passa pela limpeza: conta a origem e não muda a cena (`treta` abre um aviso, sai)
export const PARAMETROS_DE_ORIGEM = Object.freeze(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref', 'fbclid', 'gclid', 'msclkid', 'ttclid']);

// link limpo: `?cenario=`, `jogo=1` (abrir o cenário é escolher jogar; sem ele a WebView vai para /app) e a origem
export function buscaLimpaDoCenario(search) {
  const params = new URLSearchParams(search);
  const cenario = cenarioDaUrl(params);
  if (!cenario) return null;
  const limpa = new URLSearchParams({ cenario: params.get('cenario'), jogo: '1' });
  for (const [chave, valor] of Object.entries(cenario.cena || {})) limpa.set(chave, valor);
  for (const chave of PARAMETROS_DE_ORIGEM) if (params.has(chave)) limpa.set(chave, params.get(chave));
  return `?${limpa}`;
}

// sair do cenário é pedir o menu: volta à raiz e tira o que o boot seguinte abriria sozinho
export function urlDeSaidaDoCenario(href) {
  const url = new URL(href);
  url.pathname = '/';
  const cenas = Object.values(CENAS_DE_CENARIO).flatMap(Object.keys);
  for (const chave of ['cenario', 'auto', 'tela', ...CHAVES_DE_TELA, ...cenas]) url.searchParams.delete(chave);
  return url.href;
}
