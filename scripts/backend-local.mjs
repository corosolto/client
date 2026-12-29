/* Backend de mentira em loopback para o servidor de desenvolvimento: responde o que um visitante
   sem conta recebe e não guarda nada. `recebidas` é a lista que a régua eval:apilocal confere. */
import { createServer } from 'node:http';
import { criarPasseMock } from '../tools/eval/passe-mock.mjs';

const passe = criarPasseMock({ autenticado: false });
// As rotas que o backend só aceita com a origem do site; de localhost ele responde 403.
const SO_DO_SITE = new Set(['clans', 'passe', 'social', 'social-auth', 'treta', 'unique']);
const SEM_ARMAZEM = new Set(['avatar', 'gameplay-upload', 'mp-ticket', 'social-avatar']);

const leitura = {
  clans: (q) => (q.has('id') ? [404, { error: 'clan_not_found' }] : [200, { clans: [] }]),
  health: () => [200, { ok: true, service: 'backend-local', database: false }],
  leaderboard: () => [200, { players: [] }],
  'live-map': () => [200, []],
  'map-plays': () => [200, { plays: {} }],
  online: () => [200, { online: 0 }],
  passe: () => { const { status, body } = passe.handle('GET', ''); return [status, body]; },
  social: (q) => {
    if (q.get('action') === 'profile') return [404, { error: 'not_found' }];
    if (q.get('action') === 'ranking' || q.get('action') === 'search') return [200, { players: [] }];
    return [401, { error: 'session_expired' }];
  },
  'social-auth': (q) => (q.get('action') === 'providers'
    ? [200, { providers: [], email: false, linking: false, password: false }] : [200, { authenticated: false }]),
  'social-avatar': () => [404, { error: 'not_found' }],
  treta: () => [503, { error: 'treta_unavailable' }],
};

const gravacao = (rota, corpo) => {
  if (SO_DO_SITE.has(rota)) return [403, { error: 'origin_invalid' }];
  if (SEM_ARMAZEM.has(rota)) return [503, { error: 'not_configured' }];
  if (rota === 'register') return [200, { ok: true, nick: corpo?.nick, identity: 'guest' }];
  return [200, { ok: true, stored: false }];
};

export async function subirBackendLocal(porta = 0) {
  const recebidas = [];
  const servidor = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://loopback');
    const rota = url.pathname.replace(/^\/api\//, '');
    let texto = '';
    for await (const parte of req) texto += parte;
    recebidas.push({ metodo: req.method, rota, headers: req.headers, corpo: texto });
    let corpo = null;
    try { corpo = JSON.parse(texto); } catch { /* corpo ausente ou binário */ }
    const ler = Object.hasOwn(leitura, rota) ? leitura[rota] : null;
    const [status, resposta] = req.method === 'GET' || req.method === 'HEAD'
      ? ler?.(url.searchParams) ?? [404, { error: 'not_found' }]
      : gravacao(rota, corpo);
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(resposta));
  });
  await new Promise((ok, falha) => { servidor.once('error', falha); servidor.listen(porta, '127.0.0.1', ok); });
  servidor.unref();
  return { url: `http://127.0.0.1:${servidor.address().port}`, recebidas, fechar: () => servidor.close() };
}
