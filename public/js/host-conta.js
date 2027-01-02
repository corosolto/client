/* CONTA DO SITE: entrada, convite de login, preferências do perfil, opinião enviada e botões de compartilhar. */
import { initAccountEntry, mountProfilePreferences } from './account-entry.js';
import { initLoginPrompt, noteLoginPromptMatch } from './login-prompt.js';
import { compartilhar, ligarCompartilhar, linkCompartilhavel, origemCompartilhamento, textoDaPartida } from './compartilhar.js';
import { getAnonId } from './client-id.js';
import { api } from './host-api.js';
import { conviteDeLogin } from './host-medicao.js';

export const conta = {
  iniciar({ semConvite, aoAbrir, aoTrocar }) {
    void initAccountEntry({
      skipPrompt: semConvite,
      onSession: (auth) => aoAbrir(auth?.profile || null),
      onReady: (pronto) => initLoginPrompt({ ...pronto, skip: semConvite, track: conviteDeLogin }),
    });
    document.addEventListener('cs-account-change', (e) => aoTrocar(e.detail?.profile?.nick || ''));
  },
  presente() { void api('/api/social', { action: 'presence', uid: getAnonId() }); },
  contouPartida: noteLoginPromptMatch,
  mostrarPreferencias: (caixa) => mountProfilePreferences(caixa),
  enviarOpiniao: (opiniao) => api('/api/feedback', opiniao),
};

export const social = {
  compartilharPartida(botao, partida) {
    ligarCompartilhar(botao, () => {
      const { venceu, mapa, nomeDoMapa } = partida();
      return { titulo: 'CORO SOLTO', texto: textoDaPartida({ venceu, mapa: nomeDoMapa }), url: linkCompartilhavel(`/?map=${encodeURIComponent(mapa)}`, 'fim-de-partida') };
    });
  },
  compartilharResultado(botao, dados, aoCompartilhar) {
    botao?.addEventListener('click', async () => {
      const { titulo, texto, caminho } = dados();
      const url = linkCompartilhavel(caminho, 'fim-de-partida');
      aoCompartilhar(await compartilhar({ titulo, texto, url }));
    });
  },
  compartilharRanking(botao) {
    ligarCompartilhar(botao, () => ({ titulo: 'Ranking do CORO SOLTO', texto: 'Quem manda na treta essa semana? Olha o ranking do CORO SOLTO.', url: linkCompartilhavel('/comunidade/ranking', 'ranking') }));
  },
  compartilharSala(botao, { convite, url }) {
    ligarCompartilhar(botao, () => ({ titulo: 'Sala no CORO SOLTO', texto: `Entra na minha sala ${convite} no CORO SOLTO.`, url }));
  },
  origemCompartilhamento,
};
