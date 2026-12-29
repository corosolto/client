/* Servidor local (astro dev, eval:serve, wrangler dev) não grava fora do loopback: quem encaminha
   é o processo, então a recusa mora aqui. No site publicado o host nunca é loopback. */
export const ehLoopback = (host) => /^(?:localhost|.+\.localhost|127(?:\.\d{1,3}){3}|\[::1\])$/.test(host);

export const servidorLocal = (request, dev) => Boolean(dev) || ehLoopback(new URL(request.url).hostname);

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
