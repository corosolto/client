// API Cloudflare falsa em loopback e um wrangler falso que faz as chamadas do `versions upload`
// pelo proxy, para rodar os passos reais do workflow sem rede nem credencial.
import http from 'node:http';

export const CONTA = '0123456789abcdef0123456789abcdef';
export const TOKEN_FALSO = 'token-falso-so-local';
export const ID = 'aabbccdd-0000-4000-8000-0123456789ab';
export const ID2 = 'c0ffee00-0000-4000-8000-0123456789ab';
export const BASE = [{ id: '0b000000-0000-4000-8000-000000000001', annotations: { 'workers/message': 'staging' } }];

// modo: normal | sem-preview-e-lista | resposta-perdida | lista-atrasada
// info: campos extras de result_info na lista de versões, antes do POST. documentado: a lista
// responde no formato publicado da Cloudflare, sem result_info.
// sufixo: o que o wrangler falso põe depois dos 8 hex do ID na URL de preview. pagina(p, itens)
// troca a página p da lista. versoes: [{ id, annotations }] da mais antiga para a mais nova; cada
// uma ganha number em sequência e created_on de um dia atrás.
// semAnnotations: as leituras omitem annotations, opcional no contrato. urls(id): o campo `urls`
// de cada versão; por padrão, a URL de versão no subdomínio falso.
export async function apiFalsa({
  modo = 'normal', versoes = BASE, info = {}, documentado = false, sufixo = '-csb-staging.falso.workers.dev', pagina, semAnnotations = false,
  urls = (id) => [`https://${id.slice(0, 8)}-csb-staging.falso.workers.dev`],
} = {}) {
  const criada = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const estado = { modo, versoes: versoes.map((v, i) => ({ number: i + 1, ...v })), posts: 0, trafego: [], depoisDoPost: false, implantada: versoes.at(-1)?.id };
  const visiveis = () => (['resposta-perdida', 'lista-atrasada'].includes(estado.modo) ? estado.versoes.filter((v) => !v.atrasada) : estado.versoes);
  const publica = ({ id, number, annotations }) => ({ id, number, created_on: criada, ...(urls(id) === undefined ? {} : { urls: urls(id) }), source: 'wrangler', ...(semAnnotations ? {} : { annotations }) });
  const base = `/client/v4/accounts/${CONTA}`;
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const fim = url.pathname.slice(base.length);
    estado.trafego.push(`${req.method} ${fim}${url.search}`);
    const partes = [];
    for await (const c of req) partes.push(c);
    const envia = (result, status = 200, extra = {}) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ success: status < 300, result: status < 300 ? result : null, errors: status < 300 ? [] : [{ code: 10000, message: 'falso' }], messages: [], ...extra }));
    };
    if (!url.pathname.startsWith(`${base}/`) || req.headers.authorization !== `Bearer ${TOKEN_FALSO}`) { envia(null, 401); return; }
    if (req.method === 'GET' && fim === '/workers/services/csb-staging') { envia({ default_environment: { script: { tag: 'abc', tags: [] } } }); return; }
    if (req.method === 'GET' && fim === '/workers/workers/csb-staging/versions/latest') {
      if (estado.modo === 'sem-preview-e-lista' && estado.posts > 0) { envia(null, 503); return; }
      const v = visiveis().at(-1);
      if (!v) { envia(null, 404); return; }
      envia(publica(v));
      return;
    }
    if (req.method === 'GET' && fim === '/workers/workers/csb-staging/versions') {
      if (estado.modo === 'sem-preview-e-lista' && estado.posts > 0) { envia(null, 503); return; }
      const todas = [...visiveis()].reverse();
      const page = Number(url.searchParams.get('page'));
      const per = Number(url.searchParams.get('per_page'));
      let items = todas.slice((page - 1) * per, page * per);
      if (pagina) items = pagina(page, items, todas) ?? items;
      envia(items.map(publica), 200, documentado ? {} : { result_info: { page, per_page: per, total_count: todas.length, ...(estado.posts ? {} : info) } });
      return;
    }
    if (req.method === 'GET' && fim === '/workers/scripts/csb-staging/deployments') {
      envia({ deployments: [{ id: 'd0000000-0000-4000-8000-000000000001', source: 'wrangler', strategy: 'percentage', created_on: criada, versions: [{ version_id: estado.implantada, percentage: 100 }] }] });
      return;
    }
    if (req.method === 'POST' && fim === '/workers/scripts/csb-staging/versions') {
      estado.posts += 1;
      const tag = JSON.parse(Buffer.concat(partes).toString()).annotations['workers/tag'];
      const id = estado.posts === 1 ? ID : ID2;
      estado.versoes.push({ id, number: estado.versoes.length + 1, annotations: { 'workers/tag': tag }, atrasada: true });
      if (estado.modo === 'resposta-perdida') { req.socket.destroy(); return; }
      envia({ id, startup_time_ms: 1 });
      return;
    }
    if (req.method === 'GET' && fim.startsWith('/r2/buckets/corosolto-private/objects/')) {
      res.writeHead(200, { 'content-type': 'application/octet-stream' });
      res.end(`objeto ${fim.split('/objects/')[1]}`);
      return;
    }
    if (req.method === 'GET' && fim === '/workers/workers/csb-staging') {
      if (estado.modo === 'sem-preview-e-lista') { envia(null, 403); return; }
      envia({ subdomain: { enabled: true, previews_enabled: true, preview_url_suffix: sufixo } });
      return;
    }
    envia(null, 404);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return {
    estado,
    url: `http://127.0.0.1:${server.address().port}/client/v4`,
    fecha: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }),
  };
}

export const WRANGLER_FALSO = `
const { appendFileSync, writeFileSync } = require('node:fs');
const e = process.env;
if (process.argv[2] === 'r2') {
  const arquivo = process.argv[process.argv.indexOf('--file') + 1];
  fetch(e.CLOUDFLARE_API_BASE_URL + '/accounts/' + e.CLOUDFLARE_ACCOUNT_ID + '/r2/buckets/' + process.argv[5].replace('/', '/objects/'), { headers: { authorization: 'Bearer ' + e.CLOUDFLARE_API_TOKEN } })
    .then(async (r) => { if (!r.ok) process.exit(1); writeFileSync(arquivo, Buffer.from(await r.arrayBuffer())); });
  return;
}
const tag = process.argv[process.argv.indexOf('--tag') + 1];
const h = { authorization: 'Bearer ' + e.CLOUDFLARE_API_TOKEN, 'content-type': 'application/json' };
const conta = e.CLOUDFLARE_API_BASE_URL + '/accounts/' + e.CLOUDFLARE_ACCOUNT_ID;
(async () => {
  await fetch(conta + '/workers/services/csb-staging', { headers: h });
  let id;
  for (let tentativa = 0; tentativa < 2 && !id; tentativa += 1) {
    try {
      const r = await fetch(conta + '/workers/scripts/csb-staging/versions?bindings_inherit=strict', { method: 'POST', headers: h, body: JSON.stringify({ annotations: { 'workers/tag': tag } }) });
      if (r.ok) id = (await r.json()).result.id;
      else if (r.status < 500) break;
    } catch {}
  }
  if (!id) { console.error('wrangler falso: POST falhou'); process.exit(1); }
  console.log('Worker Version ID: ' + id);
  const s = await fetch(conta + '/workers/workers/csb-staging', { headers: h });
  if (!s.ok) { console.error('wrangler falso: subdomínio falhou'); process.exit(1); }
  const sufixo = (await s.json()).result.subdomain.preview_url_suffix;
  appendFileSync(e.WRANGLER_OUTPUT_FILE_PATH, JSON.stringify({ type: 'version-upload', version_id: id, preview_url: 'https://' + id.slice(0, 8) + sufixo }) + '\\n');
})();
`;

export const REPO = 'corosolto/client';
export const GH_TOKEN_FALSO = 'gh-token-falso-so-local';
export const tituloRun = (sha) => `cf-staging-version ${sha}`;
export const WORKFLOW_ID = 4242;

// API de runs do GitHub falsa: GET /repos/<repo>/actions/workflows/cf-staging-version.yml/runs, do
// mais novo ao mais antigo. runs: [{ id, run_number, display_title, status, conclusion }].
// ajusta(json, page) troca a resposta de uma página.
export async function githubFalso({ runs = [], ajusta } = {}) {
  const estado = { runs, trafego: [] };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    estado.trafego.push(`${req.method} ${url.pathname}${url.search}`);
    const responde = (status, corpo) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(corpo)); };
    if (req.method !== 'GET' || url.pathname !== `/repos/${REPO}/actions/workflows/cf-staging-version.yml/runs`
      || req.headers.authorization !== `Bearer ${GH_TOKEN_FALSO}`) { responde(404, { message: 'Not Found' }); return; }
    const page = Number(url.searchParams.get('page'));
    const per = Number(url.searchParams.get('per_page'));
    const todos = [...estado.runs].sort((a, b) => b.run_number - a.run_number);
    const json = { total_count: todos.length, workflow_runs: todos.slice((page - 1) * per, page * per).map((r) => ({ path: '.github/workflows/cf-staging-version.yml', workflow_id: WORKFLOW_ID, event: 'workflow_dispatch', head_branch: 'main', ...r })) };
    responde(200, ajusta?.(json, page) ?? json);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return {
    estado,
    url: `http://127.0.0.1:${server.address().port}`,
    // Um run novo deste workflow: o próximo run_number, como o GitHub numera.
    dispara: (sha, extra = {}) => {
      const numero = estado.runs.reduce((m, r) => Math.max(m, r.run_number), 0) + 1;
      const run = { id: 9000 + numero, run_number: numero, display_title: tituloRun(sha), status: 'in_progress', conclusion: null, ...extra };
      estado.runs.push(run);
      return run;
    },
    fecha: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }),
  };
}
