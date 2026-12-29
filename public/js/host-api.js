/* Transporte das plataformas do site: rota certa por apiUrl, falha sempre calada. */
import { apiUrl } from './apibase.js';
import { clientUuid } from './client-id.js';

const SESSION_KEY = 'cs_session';
const TOKEN_KEY = 'awpbr_token';

export function getSessionId() {
  let s = sessionStorage.getItem(SESSION_KEY);
  if (!s) { s = clientUuid(); sessionStorage.setItem(SESSION_KEY, s); }
  return s;
}
export function getToken() {
  let t = localStorage.getItem(TOKEN_KEY);
  if (!t) { t = clientUuid(); localStorage.setItem(TOKEN_KEY, t); }
  return t;
}
/* fetch keepalive sobrevive ao fechar da aba; sendBeacon forçaria credencial e preflight entre origens. */
export function sendJsonKeepalive(path, payload) {
  try {
    void fetch(apiUrl(path), {
      method: 'POST',
      keepalive: true,
      credentials: 'omit',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
    return true;
  } catch { return false; }
}
export async function api(path, body) {
  try {
    const r = await fetch(apiUrl(path), body
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
      : undefined);
    const j = await r.json().catch(() => ({}));
    return r.ok ? j : { error: j.error || `http_${r.status}`, message: j.message };
  } catch { return null; }
}
