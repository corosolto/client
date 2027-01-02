/* A plataforma do site: liga conta, ranking e medição ao jogo. A página carrega este módulo antes do main.js. */
import { usarHost } from './host.js';
import { medicao } from './host-medicao.js';
import { ranking } from './host-ranking.js';
import { conta, social } from './host-conta.js';
import { loja, passe } from './host-loja.js';
import { apiUrl, fetchComRetry } from './apibase.js';
import { getAnonId, clientUuid } from './client-id.js';
import { getSessionId, getToken } from './host-api.js';
import { startVisibleRotation } from './media-rotation.js';

/* Telas do menu Treta Pop: loja, perfil, resenha e as partes do lobby. Baixam só quando a interface sobe. */
const TELAS = {
  loja: () => import('./tp/loja.js'),
  perfil: () => import('./tp/perfil.js'),
  social: () => import('./tp/social.js'),
};

/* Status do passe da conta ATUAL: espera a resposta (o pedido tem prazo de 12 s em passe.js) ou a falha;
   o login no boot troca a conta e descarta o status anterior, então vale o evento, não a promessa. */
function esperarPasse({ passeEstado, passeFalhou, carregarPasse, PASSE_EVENTO }) {
  if (passeEstado() || passeFalhou()) return Promise.resolve();
  return new Promise((resolve) => {
    const ouvir = () => { if (passeEstado() || passeFalhou()) { document.removeEventListener(PASSE_EVENTO, ouvir); resolve(); } };
    document.addEventListener(PASSE_EVENTO, ouvir);
    void carregarPasse();
  });
}

export const telas = {
  async doMenu() {
    const prontas = await Promise.all(Object.entries(TELAS).map(async ([nome, baixa]) => [nome, (await baixa()).ligar]));
    return Object.fromEntries(prontas);
  },
  async doLobby() {
    const [ranking, passe, tela, festa, anuncio, login, loja] = await Promise.all([
      import('./tp/ranking.js'), import('./passe.js'), import('./tp/passe.js'), import('./tp/passe-festa.js'),
      import('./passe-anuncio.js'), import('./login-prompt.js'), import('./treta-store.js'),
    ]);
    return {
      placar: { montar: ranking.montarPlacar },
      passe: {
        estado: passe.passeEstado,
        pronto: () => esperarPasse(passe),
        aoMudar(fn) { document.addEventListener(passe.PASSE_EVENTO, fn); },
        abrir: tela.abrirPasse,
        anunciar: ({ seguir }) => anuncio.anunciarPasseNaVez({ abrirPasse: tela.abrirPasse, entrar: () => login.abrirLoginPrompt('passe') }, { seguir }),
        ligarFesta: festa.ligarFestaPasse,
        liberarFesta: festa.liberarFestaPasse,
      },
      vitrine: { skins: loja.tretaLoja, abrir: loja.abrirTretaSkin },
    };
  },
};

/* Quantas partidas cada mapa teve, do contador que as escolhas alimentam. */
export const mapas = {
  async partidasPorMapa() {
    const r = await fetchComRetry(apiUrl('/api/map-plays'));
    return (r.ok ? await r.json() : null)?.plays || null;
  },
};

const api = { url: apiUrl, buscarComRetry: fetchComRetry };
const identidade = { anonId: getAnonId, token: getToken, sessaoId: getSessionId, uuid: clientUuid };
const midia = { girar: startVisibleRotation };

usarHost({ nome: 'site', medicao, ranking, conta, social, loja, passe, mapas, telas, api, identidade, midia }, { estrito: true });
