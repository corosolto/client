// #1149: js_error de localhost, LAN e preview não pode chegar ao backend de produção.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const FONTE = readFileSync(new URL('../src/lib/api-proxy.mjs', import.meta.url), 'utf8');
const carrega = (fonte) => import(`data:text/javascript;base64,${Buffer.from(fonte).toString('base64')}`);

const ORIGENS = [
  ['http://localhost:4321', false],
  ['http://127.0.0.1:4321', false],
  ['http://192.168.1.12:4321', false],
  ['https://csb-prod.example.workers.dev', false],
  ['https://staging.corosolto.com.br', false],
  ['http://staging.corosolto.com.br', false],
  ['https://staging.corosolto.com.br.', false],
  ['https://www.corosolto.com.br:8443', false],
  ['https://www.csbrasil.online', true],
  ['https://www.corosolto.com.br', true],
  ['https://www.corosolto.com.br:443', true],
  ['https://csbrasil.online', true],
  ['https://corosolto.com.br', true],
];
const CAMINHOS = ['/api/jserror', '/api/jserror/', '/api/%6aserror', '/api/js%65rror'];
const MENSAGENS = ['%cAstro audit failed', 'Vite HMR failed', 'viewmodel local missing', 'TypeError: game failed'];

// Mesmo alvo que src/pages/api/[rota].ts monta: a rota chega decodificada pelo roteador.
const alvoDaRota = (caminho) => `https://backend.invalid/api/${decodeURIComponent(caminho.slice('/api/'.length)).replace(/\/+$/, '')}`;

async function chamadas(proxyApiRequest, origem, caminho, mensagem, alvo = alvoDaRota(caminho)) {
  let n = 0;
  const request = new Request(`${origem}${caminho}`, { method: 'POST', body: JSON.stringify({ message: mensagem }) });
  const resposta = await proxyApiRequest(request, alvo, '', async () => { n++; return new Response('{}'); });
  assert.equal(resposta.status, 200);
  return n;
}

async function divergencias(proxyApiRequest) {
  const erros = [];
  for (const [origem, grava] of ORIGENS) for (const caminho of CAMINHOS) for (const mensagem of MENSAGENS) {
    const n = await chamadas(proxyApiRequest, origem, caminho, mensagem);
    if (n !== Number(grava)) erros.push(`${origem}${caminho} "${mensagem}": ${n} chamada(s)`);
  }
  return erros;
}

test('js_error só sobe para o backend a partir dos hosts de produção, em qualquer grafia da rota', async () => {
  const { proxyApiRequest } = await carrega(FONTE);
  assert.deepEqual(await divergencias(proxyApiRequest), []);
});

test('outras rotas continuam subindo de qualquer host', async () => {
  const { proxyApiRequest } = await carrega(FONTE);
  assert.equal(await chamadas(proxyApiRequest, 'http://localhost:4321', '/api/telemetry', '', 'https://backend.invalid/api/telemetry'), 1);
});

const GUARDA = /\n\s*if \(eJsError\(target\)[^\n]*\n/;
for (const [nome, troca] of [
  ['sem-guarda', (f) => f.replace(GUARDA, '\n')],
  ['caminho-cru', (f) => f.replace('eJsError(target)', "new URL(request.url).pathname.replace(/\\/+$/, '') === '/api/jserror'")],
  ['aceita-subdominio', (f) => f.replace('ORIGENS_PRODUCAO.includes(new URL(request.url).origin)', '/(^|\\.)(corosolto\\.com\\.br|csbrasil\\.online)\\.?$/.test(new URL(request.url).hostname)')],
  ['sem-apex', (f) => f.replace(", 'https://csbrasil.online'", '')],
  ['aceita-localhost', (f) => f.replace("'https://www.corosolto.com.br',", "'https://www.corosolto.com.br', 'http://localhost:4321',")],
]) {
  test(`mutante ${nome} reprova`, async () => {
    const mutante = troca(FONTE);
    assert.notEqual(mutante, FONTE, `mutante ${nome} não aplicou`);
    const { proxyApiRequest } = await carrega(mutante);
    assert.ok((await divergencias(proxyApiRequest)).length > 0, `mutante ${nome} passou`);
  });
}
