/* Servidor local (astro dev, eval:serve, wrangler dev) não grava fora do loopback: quem encaminha
   é o processo, então a recusa mora aqui. No site publicado o host nunca é local. */
export const ehLoopback = (host) => /^(?:localhost|.+\.localhost|127(?:\.\d{1,3}){3}|\[::1\])$/.test(host);

// Quem PEDE também é local pela rede (celular no wrangler dev), com a lista de public/js/apibase.js. O DESTINO não.
const ehHostLocal = (host) => ehLoopback(host)
  || /^(?:.+\.local|0\.0\.0\.0|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/.test(host);

export const servidorLocal = (request, dev) => Boolean(dev) || ehHostLocal(new URL(request.url).hostname);

export function saidaPara(request, dev, buscar = fetch) {
  if (!servidorLocal(request, dev)) return buscar;
  return async (alvo, init = {}) => {
    const { hostname, origin, pathname } = new URL(alvo);
    // Sem seguir redirect: um 307 do loopback levaria a gravação para fora.
    if (ehLoopback(hostname)) return buscar(alvo, { ...init, redirect: 'manual' });
    const metodo = (init.method || 'GET').toUpperCase();
    if (metodo !== 'GET' && metodo !== 'HEAD') {
      console.warn(`[api] ${metodo} ${pathname} recusado: servidor local não grava em ${origin}`);
      return Response.json({ error: 'local_write_refused', target: origin }, { status: 403, headers: { 'cache-control': 'no-store' } });
    }
    // Com cookie de sessão, leitura também grava no backend (renovação, passe, callback de login).
    const headers = new Headers(init.headers);
    headers.delete('cookie');
    return buscar(alvo, { ...init, headers });
  };
}
