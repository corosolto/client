import { BlockList, isIP } from 'node:net';

/* Salto da Cloudflare (faixas de cloudflare.com/ips) ou `request.cf`: x-vercel-ip-* descreve o
   PoP e vale a geo da Vercel. Fora desses sinais os cf-* são forjáveis. */
const CLOUDFLARE_V4 = [
  '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18',
  '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17',
  '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
];
const CLOUDFLARE_V6 = [
  '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32',
  '2a06:98c0::/29', '2c0f:f248::/32',
];
const cloudflare = new BlockList();
for (const faixa of CLOUDFLARE_V4) { const [ip, bits] = faixa.split('/'); cloudflare.addSubnet(ip, Number(bits), 'ipv4'); }
for (const faixa of CLOUDFLARE_V6) { const [ip, bits] = faixa.split('/'); cloudflare.addSubnet(ip, Number(bits), 'ipv6'); }

// Cold start do Cloud Run (~1 s) cabe; backend pendurado não segura a função da Vercel.
const TEMPO_MAXIMO_MS = 10_000;
const GEO_VERCEL = ['x-vercel-ip-country', 'x-vercel-ip-city', 'x-vercel-ip-latitude', 'x-vercel-ip-longitude'];
const GEO_CLOUDFLARE = ['cf-ipcountry', 'cf-ipcity', 'cf-iplatitude', 'cf-iplongitude'];

export function saltoDaCloudflare(ip) {
  const tipo = isIP(String(ip || ''));
  return tipo ? cloudflare.check(ip, tipo === 4 ? 'ipv4' : 'ipv6') : false;
}

// A Cloudflare manda a cidade em UTF-8 cru, que o runtime lê como latin1; já codificada, passa.
const cidadeCodificada = (bruto) => {
  if (/%[0-9A-Fa-f]{2}/.test(bruto)) { try { decodeURIComponent(bruto); return bruto; } catch { /* segue */ } }
  const utf8 = Buffer.from(bruto, 'latin1').toString('utf8');
  return encodeURIComponent(utf8.includes('�') ? bruto : utf8);
};

/* Uma fonte só por requisição: país da Cloudflare com cidade do PoP da Vercel é pior que
   cidade ausente. No Worker a geo vem de `request.cf`, sem depender do Managed Transform. */
const CAMPO_CF = { 'cf-ipcountry': 'country', 'cf-ipcity': 'city', 'cf-iplatitude': 'latitude', 'cf-iplongitude': 'longitude' };
export function origemDoJogador(request, clientAddress) {
  const h = request.headers;
  // O adaptador Cloudflare expõe `request.cf`; no Vercel a decisão continua
  // baseada no salto verificado, preservando a barreira contra cf-* forjado.
  if (request.cf || saltoDaCloudflare(clientAddress)) {
    const real = h.get('cf-connecting-ip') || '';
    const geo = {};
    for (const nome of GEO_CLOUDFLARE) {
      const doCf = request.cf?.[CAMPO_CF[nome]];
      if (doCf != null && doCf !== '') { geo[nome] = nome === 'cf-ipcity' ? encodeURIComponent(String(doCf)) : String(doCf); continue; }
      const valor = h.get(nome);
      if (valor) geo[nome] = nome === 'cf-ipcity' ? cidadeCodificada(valor) : valor;
    }
    return { ip: isIP(real) ? real : clientAddress || '', geo, borda: 'cloudflare' };
  }
  const geo = {};
  for (const nome of GEO_VERCEL) {
    const valor = h.get(nome);
    if (valor) geo[nome] = valor;
  }
  return { ip: clientAddress || '', geo, borda: 'vercel' };
}

// js_error de dev, LAN e preview fica fora da série de produção (#1149). O alvo já traz a rota
// decodificada pelo roteador; o caminho cru deixaria passar /api/%6aserror.
const ORIGENS_PRODUCAO = ['https://www.corosolto.com.br', 'https://corosolto.com.br', 'https://www.csbrasil.online', 'https://csbrasil.online'];
const eJsError = (target) => new URL(target).pathname.replace(/\/+$/, '').endsWith('/api/jserror');

export async function proxyApiRequest(request, target, clientAddress, fetchFn = fetch, { segredo = '', session = false, userAgent = false } = {}) {
  if (eJsError(target) && !ORIGENS_PRODUCAO.includes(new URL(request.url).origin)) return Response.json({ ok: true, stored: false, environment: 'non-production' });
  const upstreamHeaders = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) upstreamHeaders.set('content-type', contentType);
  if (userAgent) {
    const value = request.headers.get('user-agent');
    if (value) upstreamHeaders.set('user-agent', value.slice(0, 400));
  }
  if (session) for (const name of ['cookie','origin']) {
    const value=request.headers.get(name); if(value) upstreamHeaders.set(name,value);
  }
  // Geo e IP do jogador: o backend só confia neles com o segredo (api/_lib/borda.mjs, backend#22).
  // Só estes; cookie/authorization e o resto do navegador continuam de fora.
  const origem = origemDoJogador(request, clientAddress);
  if (origem.ip) {
    upstreamHeaders.set('x-forwarded-for', origem.ip);
    upstreamHeaders.set('x-csb-client-ip', origem.ip);
  }
  for (const [nome, valor] of Object.entries(origem.geo)) upstreamHeaders.set(nome, valor);
  if (segredo) upstreamHeaders.set('x-csb-proxy-auth', segredo);

  const temCorpo = request.method !== 'GET' && request.method !== 'HEAD';
  let upstream;
  try {upstream = await fetchFn(target, {
    method: request.method,
    headers: upstreamHeaders,
    body: temCorpo ? await request.arrayBuffer() : undefined,
    redirect: 'manual',
    signal: AbortSignal.timeout(TEMPO_MAXIMO_MS),
  });} catch {return new Response(JSON.stringify({error:'upstream_unavailable'}),{status:503,headers:{'content-type':'application/json','cache-control':'no-store'}});}

  const responseHeaders = new Headers();
  for (const nome of ['content-type', 'cache-control', 'etag', 'last-modified']) {
    const valor = upstream.headers.get(nome);
    if (valor) responseHeaders.set(nome, valor);
  }
  if (session) {
    for (const value of upstream.headers.getSetCookie()) responseHeaders.append('set-cookie',value);
    const redirect=upstream.headers.get('location');
    if(redirect && redirect.startsWith('/') && !redirect.startsWith('//')) responseHeaders.set('location',redirect);
  }
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}
