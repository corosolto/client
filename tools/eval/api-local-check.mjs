#!/usr/bin/env node
/* ============================================================================
   api-local-check.mjs — O SITE LOCAL NÃO GRAVA NA API DE PRODUÇÃO
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   29/12/2026: um teste local pôs PUBLIC_API_BASE em 127.0.0.1 e mesmo assim cadastrou um
   jogador no banco real. O adaptador Cloudflare escreve o [vars] do wrangler.toml por cima
   do ambiente, e o proxy /api do servidor local encaminhava para lá.

   Sobe o `astro dev` de verdade com o fio trocado: tudo o que sairia para o destino do
   wrangler.toml chega a um registrador em 127.0.0.1, inclusive nos mutantes. Nada sai da máquina.

   AL1 sem variável: quem responde é o backend de mentira, e o registrador não recebe nada.
   AL2 PUBLIC_API_BASE do ambiente vence o wrangler.toml, em leitura e em gravação.
   AL3 com a produção pedida: a leitura chega sem cookie, e toda gravação é recusada antes de sair.
   AL4 em src/, quem usa backendUrl() só sai por saidaDoBackend().
   AL5 no navegador, host local chama a própria origem; nos outros hosts o destino não muda.
   AL6 no site publicado, saidaPara() devolve o fetch recebido, sem embrulho.

   Uso: node tools/eval/api-local-check.mjs [--mutante=nome | --mutantes]
   ============================================================================ */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { registerHooks } from 'node:module';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { provaMutantes } from './lib/prova-mutantes.mjs';

/* arquivo, trecho, troca, cláusula que tem de reprovar */
const MUTANTES = {
  'destino-producao': ['src/lib/env-runtime.ts', "typeof __API_DEV__ === 'string' ? __API_DEV__ : ''", "''", 'AL1'],
  'variavel-ignorada': ['scripts/api-local.mjs', 'antes = { ...process.env };', 'antes = { ...process.env }; delete antes.PUBLIC_API_BASE;', 'AL2'],
  'recusa-retirada': ['src/lib/saida-local.mjs', "metodo !== 'GET' && metodo !== 'HEAD'", 'false', 'AL3'],
  'cookie-na-leitura': ['src/lib/saida-local.mjs', "headers.delete('cookie');", '', 'AL3'],
  'saida-crua': ['src/lib/public-profile.ts', 'clientAddress,saidaDoBackend(request),', 'clientAddress,fetch,', 'AL4'],
  'saida-global': ['src/lib/public-profile.ts', 'clientAddress,saidaDoBackend(request),', 'clientAddress,saidaDoBackend(request) && globalThis.fetch,', 'AL4'],
  'navegador-direto': ['public/js/apibase.js', "if (HOST_LOCAL.test(location.hostname || '')) return '';", '', 'AL5'],
  'rede-privada-fora': ['src/lib/saida-local.mjs', "|192\\.168(?:\\.\\d{1,3}){2}", '', 'AL6'],
  'destino-na-rede': ['src/lib/saida-local.mjs', 'if (ehLoopback(hostname))', 'if (ehHostLocal(hostname))', 'AL6'],
  'publicado-embrulhado': ['src/lib/saida-local.mjs', 'if (!servidorLocal(request, dev)) return buscar;', '', 'AL6'],
};
provaMutantes(import.meta.url, {
  'destino-producao': /^✗ AL1 /,
  'variavel-ignorada': /^✗ AL2 /,
  'recusa-retirada': /^✗ AL3 /,
  'cookie-na-leitura': /^✗ AL3 /,
  'saida-crua': /^✗ AL4 /,
  'saida-global': /^✗ AL4 /,
  'navegador-direto': /^✗ AL5 /,
  'rede-privada-fora': /^✗ AL6 /,
  'destino-na-rede': /^✗ AL6 /,
  'publicado-embrulhado': /^✗ AL6 /,
});

const mutante = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
if (mutante && !MUTANTES[mutante]) { console.error(`mutante desconhecido: ${mutante}`); process.exit(2); }
const alvo = mutante ? MUTANTES[mutante] : null;
const mede = (clausula) => !alvo || alvo[3] === clausula;

let aplicado = false;
function comMutante(arquivo, texto) {
  if (alvo?.[0] !== arquivo) return texto;
  if (texto.split(alvo[1]).length !== 2) throw new Error(`mutante ${mutante} não casou em ${arquivo}`);
  aplicado = true;
  return texto.replace(alvo[1], () => alvo[2]);
}
const le = (arquivo) => comMutante(arquivo, readFileSync(arquivo, 'utf8'));
// O astro.config importa o script pelo Node, fora do alcance do plugin do Vite.
registerHooks({ load(url, contexto, proximo) {
  const r = proximo(url, contexto);
  return url.endsWith('/scripts/api-local.mjs') ? { ...r, source: comMutante('scripts/api-local.mjs', String(r.source)) } : r;
} });

const PRODUCAO = readFileSync('wrangler.toml', 'utf8').match(/^PUBLIC_API_BASE\s*=\s*"(https:\/\/[^"]+)"/m)?.[1];
if (!PRODUCAO) { console.error('✗ AL0 wrangler.toml sem PUBLIC_API_BASE https: a régua não sabe qual é a produção'); process.exit(1); }

const falhas = [];
const cobra = async (clausula, texto, prova) => {
  if (!mede(clausula)) return;
  try { await prova(); console.log(`✓ ${clausula} ${texto}`); } catch (erro) {
    if (!(erro instanceof assert.AssertionError)) throw erro;
    falhas.push(clausula);
    console.log(`✗ ${clausula} ${texto}: ${erro.message.split('\n')[0]}`);
  }
};

async function registrador() {
  const recebidas = [];
  const servidor = createServer((req, res) => {
    req.resume().on('end', () => {
      recebidas.push({ linha: `${req.method} ${req.url}`, metodo: req.method, cookie: req.headers.cookie });
      res.writeHead(200, { 'content-type': 'application/json' }).end('{"registrador":true}');
    });
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  servidor.unref();
  return { url: `http://127.0.0.1:${servidor.address().port}`, recebidas };
}
const producao = await registrador(), doTeste = await registrador();

const FIO = 'buscar = fetch';
const plugin = { name: 'api-local-check', enforce: 'pre', transform(codigo, id) {
  const arquivo = ['src/lib/env-runtime.ts', 'src/lib/saida-local.mjs', 'src/lib/public-profile.ts'].find((f) => id.split('?')[0].endsWith(`/${f}`));
  if (!arquivo) return null;
  const texto = comMutante(arquivo, codigo);
  if (!arquivo.endsWith('saida-local.mjs')) return texto;
  if (texto.split(FIO).length !== 2) throw new Error('o fio de saida-local.mjs mudou: a régua não sabe segurar a requisição na máquina');
  return texto.replace(FIO, `buscar = (alvo, init) => fetch(String(alvo).replace(${JSON.stringify(PRODUCAO)}, ${JSON.stringify(producao.url)}), init)`);
} };

const LEITURAS = ['/api/health', '/api/leaderboard', '/api/social-auth', '/auth/callback?state=1&code=2'];
const GRAVACOES = ['/api/register', '/api/unique', '/api/presence', '/api/submit-match'];
const cacheDir = mkdtempSync(join(tmpdir(), 'api-local-'));
async function noSite(variavel, corpo) {
  if (variavel) process.env.PUBLIC_API_BASE = variavel; else delete process.env.PUBLIC_API_BASE;
  producao.recebidas.length = doTeste.recebidas.length = 0;
  const { dev } = await import('astro');
  const servidor = await dev({ logLevel: 'silent', server: { host: '127.0.0.1', port: 0 }, vite: { cacheDir, plugins: [plugin] } });
  const base = `http://127.0.0.1:${servidor.address.port}`;
  const pede = async (method, rota) => {
    const r = await fetch(base + rota, { method, redirect: 'manual', signal: AbortSignal.timeout(60_000),
      headers: { origin: base, cookie: 'cs_social=fixture', 'content-type': 'application/json' }, body: method === 'POST' ? '{"nick":"fixture"}' : undefined });
    return { status: r.status, corpo: await r.text() };
  };
  try { await corpo(pede); } finally { await servidor.stop(); }
}
const linhas = (r) => r.recebidas.map((x) => x.linha);

await cobra('AL1', 'sem variável, o destino é o backend de mentira em loopback', () => noSite('', async (pede) => {
  const saude = await pede('GET', '/api/health');
  assert.match(saude.corpo, /"service":"backend-local"/, `/api/health veio de outro lugar (${saude.status} ${saude.corpo.slice(0, 60)})`);
  for (const rota of [...LEITURAS]) await pede('GET', rota);
  assert.match((await pede('POST', '/api/register')).corpo, /"nick":"fixture"/, 'o cadastro não chegou ao backend de mentira');
  assert.deepEqual(linhas(producao), [], `chegou à produção: ${linhas(producao)}`);
}));

await cobra('AL2', 'a variável do teste vence o wrangler.toml', () => noSite(doTeste.url, async (pede) => {
  await pede('GET', '/api/leaderboard');
  await pede('POST', '/api/register');
  assert.deepEqual(linhas(doTeste), ['GET /api/leaderboard', 'POST /api/register'], `o servidor do teste recebeu [${linhas(doTeste)}]`);
  assert.deepEqual(linhas(producao), [], `chegou à produção: ${linhas(producao)}`);
}));

await cobra('AL3', 'produção pedida só recebe leitura, sem cookie', () => noSite(PRODUCAO, async (pede) => {
  for (const rota of LEITURAS) await pede('GET', rota);
  assert.equal(producao.recebidas.length, LEITURAS.length, `leituras que chegaram: [${linhas(producao)}]`);
  for (const rota of GRAVACOES) {
    const { status, corpo } = await pede('POST', rota);
    assert.deepEqual(linhas(producao).filter((l) => !l.startsWith('GET ')), [], `gravação saiu do servidor local: ${linhas(producao).at(-1)}`);
    assert.ok(status === 403 && /local_write_refused/.test(corpo), `${rota} respondeu ${status} ${corpo.slice(0, 60)} em vez da recusa`);
  }
  assert.deepEqual(producao.recebidas.filter((x) => x.cookie).map((x) => x.linha), [], 'cookie de sessão subiu na leitura');
}));

await cobra('AL4', 'toda chamada ao backend passa por saidaDoBackend()', () => {
  const usam = readdirSync('src', { recursive: true }).map((f) => `src/${f}`).filter((f) => /\.(ts|mjs|astro)$/.test(f) && f !== 'src/lib/env-runtime.ts')
    .map((f) => [f, le(f).replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, '')]).filter(([, texto]) => texto.includes('backendUrl('));
  assert.ok(usam.length >= 1, 'nenhum arquivo usa backendUrl(): a régua não mede nada');
  const cru = usam.filter(([, texto]) => /(?<!\w)fetch\b/.test(texto) || !texto.includes('saidaDoBackend(request)')).map(([f]) => f);
  assert.deepEqual(cru, [], `fetch sem a trava em ${cru}`);
});

// Os dois lados cobram a mesma lista: o navegador (AL5) e o servidor (AL6).
const HOSTS_LOCAIS = ['localhost', 'jogo.localhost', '127.0.0.1', '[::1]', '0.0.0.0', 'mac.local', '192.168.0.12', '10.0.0.4', '172.16.5.9'];

await cobra('AL5', 'o navegador em host local chama a própria origem', async () => {
  const fonte = le('public/js/apibase.js');
  const destino = async (hostname) => {
    globalThis.location = { search: '', hostname };
    const { apiUrl, ROTAS_NO_BACKEND } = await import(`data:text/javascript,${encodeURIComponent(`${fonte}\n//${hostname}`)}`);
    return [...ROTAS_NO_BACKEND].map((rota) => apiUrl(`/api/${rota}`)).filter((url) => !url.startsWith('/'));
  };
  for (const host of HOSTS_LOCAIS)
    assert.deepEqual(await destino(host), [], `em ${host} sai direto para fora`);
  for (const host of ['www.corosolto.com.br', 'csb-staging.exemplo.workers.dev', 'espelho.exemplo'])
    assert.ok((await destino(host)).every((url) => url.startsWith(PRODUCAO)) && (await destino(host)).length > 0, `em ${host} o destino mudou`);
});

await cobra('AL6', 'no site publicado o fetch sai sem embrulho', async () => {
  const { saidaPara } = await import(`data:text/javascript,${encodeURIComponent(le('src/lib/saida-local.mjs'))}`);
  const chamadas = [], buscar = async (url, init) => { chamadas.push([url, init]); return new Response('{}'); };
  for (const url of ['https://www.corosolto.com.br/api/register', 'https://pr-1.csb-preview.exemplo.workers.dev/api/online'])
    assert.equal(saidaPara(new Request(url), false, buscar), buscar, `${new URL(url).hostname} recebeu a trava do servidor local`);
  // `wrangler dev` roda o pacote publicado, sem a marca de desenvolvimento: o host local basta.
  const em = (host) => saidaPara(new Request(`http://${host}:8787/api/register`), false, buscar);
  for (const host of HOSTS_LOCAIS)
    assert.equal((await em(host)(`${PRODUCAO}/api/register`, { method: 'POST' })).status, 403, `wrangler dev aberto em ${host} gravou na produção`);
  const local = em('192.168.0.12');
  assert.equal((await local('http://192.168.0.20:8080/api/x', { method: 'POST' })).status, 403, 'gravou em outra máquina da rede');
  assert.equal(chamadas.length, 0, 'a gravação recusada saiu');
  await local('http://127.0.0.1:1/api/x', { method: 'POST' });
  assert.equal(chamadas[0][1].redirect, 'manual', 'um redirect do loopback levaria a gravação para fora');
});

rmSync(cacheDir, { recursive: true, force: true });
if (mutante && !aplicado) { console.error(`mutante ${mutante} não foi aplicado`); process.exit(2); }
console.log(falhas.length ? `REPROVADO: ${falhas.join(', ')}` : 'APROVADO: o site local fica na máquina');
process.exit(falhas.length ? 1 : 0);
