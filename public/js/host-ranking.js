/* RANKING DO SITE: cadastro do nick, envio de partida, presença no mapa ao vivo e foto do jogador. */
import { getAnonId } from './client-id.js';
import { api, getToken, sendJsonKeepalive } from './host-api.js';

let jogo = { testMode: true, game: null };
let bloqueio = '';           // recusa do cadastro nesta partida (nick de outro dono, charset…)
let presencaRecusada = false;

async function registrar({ nick, redes, ...perfil }) {
  const resposta = await api('/api/register', { nick, token: getToken(), uid: getAnonId(), socials: redes, ...perfil });
  if (resposta?.error) bloqueio = String(resposta.message || resposta.error);
  return resposta;
}

/* ---------------- fila de reenvio (rate limit do servidor) ---------------- */
const PENDING_KEY = 'awpbr_pending_submit';
function isSubmitCooldown(res) {
  const error = typeof res?.error === 'string' ? res.error : '';
  const message = typeof res?.message === 'string' ? res.message : '';
  return error === 'submit_cooldown' || /aguarde/i.test(error) || /aguarde/i.test(message);
}
async function submitGlobal(pl) {
  const res = await api('/api/submit-match', pl);
  if (isSubmitCooldown(res)) {
    localStorage.setItem(PENDING_KEY, JSON.stringify(pl));
    setTimeout(retryPending, 95_000);   // reenvia sozinho quando a janela abrir
  }
  return res;
}
async function retryPending() {
  const raw = localStorage.getItem(PENDING_KEY);
  if (!raw) return;
  const res = await api('/api/submit-match', JSON.parse(raw));
  if (res && !res.error) localStorage.removeItem(PENDING_KEY);
  else if (isSubmitCooldown(res)) setTimeout(retryPending, 95_000);
}
function submitNote(msg) {
  console.warn('[ranking]', msg);
}
function traduErroSubmit(msg) {
  if (/identity|identidade|token|uid/i.test(msg) || bloqueio)
    return bloqueio || 'não foi possível recuperar seu jogador; recarregue e tente de novo';
  return msg;
}
const comIdentidade = (partida) => ({ uid: getAnonId(), token: getToken(), ...partida });

/* A tela do ranking só abre por clique: desce no primeiro uso, ou antes, quando o jogo chama `preparar`. */
const tela = () => import('./host-ranking-tela.js');
const espera = (caixa) => { caixa.textContent = 'Carregando o ranking global…'; };
const semTela = (caixa) => (erro) => { console.warn('[ranking]', erro); caixa.textContent = 'Ranking global indisponível no momento.'; };
function abre(caixa, mostra) {
  espera(caixa);
  return tela().then(mostra).catch(semTela(caixa));
}

function ligar(quem) {
  jogo = quem;
  setInterval(async () => {
    if (!jogo.game || !jogo.registeredNick || jogo.testMode || presencaRecusada) return;
    const res = await api('/api/heartbeat', { uid: getAnonId(), nick: jogo.registeredNick, token: getToken() });
    if (res && res.error) presencaRecusada = true;
  }, 30_000);
}

export const ranking = {
  ligar,
  partidaAberta() { presencaRecusada = false; bloqueio = ''; },
  registrar,
  async cla() { return (await api('/api/clans', { action: 'me', uid: getAnonId(), token: getToken() }))?.clan?.tag || null; },
  enviarFoto: (nick, imagem) => api('/api/avatar', { uid: getAnonId(), nick, token: getToken(), image: imagem }),
  semente: () => getAnonId(),
  reenviar: retryPending,
  async partidaTerminou(partida) {
    const res = await submitGlobal(comIdentidade(partida));
    if (!res) submitNote('ranking global indisponível');
    else if (res.error) submitNote(res.message || traduErroSubmit(res.error));
  },
  partidaAbandonada(partida, { fechando = false } = {}) {
    if (fechando) sendJsonKeepalive('/api/submit-match', comIdentidade(partida));
    else void submitGlobal(comIdentidade(partida));
  },
  preparar() { tela().catch(() => {}); },
  mostrar: (caixa, quem) => abre(caixa, (m) => m.mostraRanking(caixa, quem)),
  mostrarNoHub: (caixa, acoes) => abre(caixa, (m) => m.mostraRankingNoHub(caixa, acoes)),
};
