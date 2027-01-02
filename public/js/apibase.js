/* Para onde vai cada chamada /api. As de banco foram para o backend privado; três ficaram.
   O recorte e o motivo de cada uma: docs/APIS.md. */

/* Migradas. O portão `eval:apis` cobra que esta lista não divirja da rede de segurança 307. */
const NO_BACKEND = new Set([
  'treta', 'passe',
  'social','social-auth','social-avatar','gameplay-upload','acquisition', 'avatar', 'clans', 'count', 'feedback', 'funnel', 'health', 'heartbeat', 'jserror',
  'leaderboard', 'live-map', 'map-plays', 'match', 'mp-ticket', 'online', 'perf', 'pick', 'presence', 'register',
  'submit-match', 'telemetry', 'train-frames', 'unique',
]);

/* Estas gravam país/cidade e usam o IP no rate limit: o run.app não tem borda que injete geo,
   então elas passam pelo proxy same-origin da Vercel (src/lib/api-proxy.mjs). backend#22. */
const VIA_SITE = new Set(['heartbeat', 'perf', 'presence', 'submit-match', 'telemetry']);

// Ficam no site: og, badge (imagens DO SITE) e geo-lang (lê o header da borda da Vercel).

let forcado = '';
try { forcado = new URLSearchParams(location.search).get('api') || ''; } catch { /* sem location (harness) */ }

/* Máquina de quem desenvolve (loopback e rede privada): a página fala com o servidor que a serviu,
   que não grava fora do loopback (src/lib/saida-local.mjs). */
const HOST_LOCAL = /^(localhost|.+\.local(host)?|0\.0\.0\.0|127(\.\d{1,3}){3}|\[::1\]|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})$/;
const BASE = (() => {
  try {
    if (forcado) return forcado === '1' ? 'http://localhost:8080' : forcado.replace(/\/$/, '');
    if (location.hostname?.endsWith('.vercel.app')) return '';
    if (HOST_LOCAL.test(location.hostname || '')) return '';
  } catch { /* sem location (harness) */ }
  return 'https://csbrasil-backend-hupd3weo5q-rj.a.run.app';
})();

export function apiUrl(caminho) {
  const nome = String(caminho).replace(/^\/api\//, '').split(/[/?]/)[0];
  if (['treta','passe','social','social-auth','social-avatar','gameplay-upload','register','avatar','mp-ticket','clans'].includes(nome)) return caminho;
  if (!NO_BACKEND.has(nome)) return caminho;
  if (VIA_SITE.has(nome) && !forcado) return caminho;
  // Contadores públicos usam o cache da borda nos domínios do jogo.
  if (!forcado && (nome === 'online' || nome === 'map-plays') &&
      HOST_PROPRIO.test(globalThis.location?.hostname || '')) return caminho;
  return `${BASE}${caminho}`;
}

/* Build servida fora dos nossos domínios (espelho de terceiro) marca a versão com o host,
   para a telemetria separar o canal sem campo novo no backend (p_version corta em 40). */
const HOST_PROPRIO = /(^|\.)csbrasil\.online$|(^|\.)corosolto\.com\.br$|^csbrasil\.vercel\.app$|-rubenmarcus-projects\.vercel\.app$|^(localhost|127\.0\.0\.1|\[::1\])$/;

export function versaoComOrigem(versao, host = globalThis.location?.hostname) {
  const h = String(host || '').toLowerCase();
  if (!h || HOST_PROPRIO.test(h)) return versao;
  return `${versao}@${h.replace(/\.vercel\.app$/, '')}`.slice(0, 40);
}

export const ROTAS_NO_BACKEND = NO_BACKEND;
export const ROTAS_VIA_SITE = VIA_SITE;

/* GET com nova tentativa em 5xx ou falha de rede — o cold start do Cloud Run (medido em
   06/09/2026: /api/online e /api/map-plays 503 na 1ª chamada da página, 200 na seguinte)
   deixava o menu sem contador. 4xx não repete. Espera 400 ms, depois 800 ms. */
export async function fetchComRetry(url, init = {}, { tentativas = 3, esperaMs = 400, fetchFn = (...a) => globalThis.fetch(...a), dorme = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let ultimo = null;
  for (let i = 0; i < tentativas; i++) {
    try {
      const r = await fetchFn(url, init);
      if (r.status < 500) return r;
      ultimo = r;
    } catch (e) { ultimo = e; }
    if (i < tentativas - 1) await dorme(esperaMs * 2 ** i);
  }
  if (ultimo instanceof Error) throw ultimo;
  return ultimo;
}
