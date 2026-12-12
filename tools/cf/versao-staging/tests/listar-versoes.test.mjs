import { test } from 'node:test';
import assert from 'node:assert/strict';

import { listarVersoes } from '../listar-versoes.mjs';

const CONTA = '0123456789abcdef0123456789abcdef';
const TAG = 'abcdef012345';

// Workers API (GET /workers/workers/{worker}/versions): result é a lista de versões. info: 'documentado'
// omite result_info (opcional no contrato); 'completo' traz page, per_page, count e total_count.
// limite: per_page que a API aplica.
function api(versoes, { info = 'completo', ignoraPagina = false, quebraNa = 0, totalDeclarado, paginasDeclaradas, ate = Infinity, limite = Infinity } = {}) {
  const pedidos = [];
  const buscar = async (url, init) => {
    const u = new URL(url);
    pedidos.push({ caminho: u.pathname, auth: init.headers.authorization, page: u.searchParams.get('page') });
    const page = ignoraPagina ? 1 : Number(u.searchParams.get('page'));
    const per = Math.min(Number(u.searchParams.get('per_page')), limite);
    if (quebraNa && page === quebraNa) return new Response('<html>erro</html>', { status: 502 });
    const items = versoes.slice(0, ate).slice((page - 1) * per, page * per);
    const corpo = { errors: [], messages: [], success: true, result: items };
    if (info === 'completo') corpo.result_info = { page, per_page: per, count: items.length, total_count: totalDeclarado ?? versoes.length };
    if (paginasDeclaradas !== undefined) corpo.result_info = { ...corpo.result_info, total_pages: paginasDeclaradas };
    return Response.json(corpo);
  };
  return { buscar, pedidos };
}

const versao = (i, tag) => ({ id: `v${i}`, number: 100 - i, metadata: { source: 'wrangler', hasPreview: true }, annotations: { 'workers/tag': tag } });
const doze = (posTag) => Array.from({ length: 12 }, (_, i) => versao(i, i === posTag ? TAG : 'outra'));
const lista = (a, extra = {}) => listarVersoes({ base: 'http://127.0.0.1:1/client/v4', chave: 'k', conta: CONTA, tag: TAG, porPagina: 5, buscar: a.buscar, ...extra });
const resposta = (corpo) => ({ buscar: async () => Response.json({ success: true, ...corpo }) });

test('formato documentado, sem result_info: lê até a página curta e confirma o fim com a seguinte vazia', async () => {
  const a = api(doze(7), { info: 'documentado' });
  assert.deepEqual(await lista(a), { versoes: 12, comTag: ['v7'] });
  assert.deepEqual(a.pedidos.map((p) => p.page), ['1', '2', '3', '4']);
  assert.ok(a.pedidos.every((p) => p.auth === 'Bearer k' && p.caminho === `/client/v4/accounts/${CONTA}/workers/workers/csb-staging/versions`));
  const dez = api(doze(-1).slice(0, 10), { info: 'documentado' });
  assert.deepEqual(await lista(dez), { versoes: 10, comTag: [] });
  assert.equal(dez.pedidos.length, 3);
  const vazia = api([], { info: 'documentado' });
  assert.deepEqual(await lista(vazia), { versoes: 0, comTag: [] });
  assert.equal(vazia.pedidos.length, 1);
  assert.deepEqual(await lista(resposta({ result: [], result_info: null })), { versoes: 0, comTag: [] });
});

test('com result_info completo, acha a tag na segunda página e confere os totais', async () => {
  const a = api(doze(7));
  assert.deepEqual(await lista(a), { versoes: 12, comTag: ['v7'] });
  assert.equal(a.pedidos.length, 4);
  assert.deepEqual(await lista(api(doze(11), { paginasDeclaradas: 3 })), { versoes: 12, comTag: ['v11'] });
  assert.deepEqual(await lista(api(doze(11), { info: 'documentado', paginasDeclaradas: 3 })), { versoes: 12, comTag: ['v11'] });
});

test('API que corta per_page sem avisar, ou que ignora a página, reprova', async () => {
  await assert.rejects(lista(api(doze(-1), { info: 'documentado', limite: 3 })), /página 2 trouxe 3 versões depois da página curta 1/);
  await assert.rejects(lista(api(doze(-1), { limite: 3 })), /pedidas 5 por página, a API usou 3/);
  await assert.rejects(lista(api(doze(-1), { info: 'documentado', ignoraPagina: true })), /repetiu/);
  await assert.rejects(lista(api(doze(-1).slice(0, 2), { info: 'documentado', ignoraPagina: true })), /página 2 trouxe 2 versões depois da página curta 1/);
  await assert.rejects(lista(api(doze(-1), { ignoraPagina: true })), /pedida a página 2, a API respondeu a 1/);
});

test('página curta ou vazia antes do total declarado reprova', async () => {
  const vinteOito = Array.from({ length: 28 }, (_, i) => versao(i, 'outra'));
  await assert.rejects(listarVersoes({ base: 'http://127.0.0.1:1/client/v4', chave: 'k', conta: CONTA, tag: TAG, porPagina: 25, buscar: api(vinteOito, { ate: 25 }).buscar }), /página 2 vazia com 25 de 28/);
  await assert.rejects(lista(api(doze(-1), { totalDeclarado: 14 })), /página 3 curta com 12 de 14/);
  await assert.rejects(lista(api(doze(-1), { info: 'documentado', paginasDeclaradas: 4 })), /terminou na página 3, mas a API declara 4/);
});

test('versões além do fim declarado reprovam', async () => {
  await assert.rejects(lista(api(doze(-1), { totalDeclarado: 7 })), /10 versões lidas, acima das 7/);
  await assert.rejects(lista(api(doze(-1), { info: 'documentado', paginasDeclaradas: 2 })), /página 3 trouxe versões além das 2 páginas declaradas/);
  await assert.rejects(lista(api(doze(-1), { paginasDeclaradas: 2 })), /12 versões em 2 páginas de 5; paginação incoerente/);
  await assert.rejects(lista(api(doze(-1), { paginasDeclaradas: 4 })), /12 versões em 4 páginas de 5; paginação incoerente/);
});

test('result_info declarado é conferido campo a campo', async () => {
  const itens = (n) => Array.from({ length: n }, (_, i) => ({ id: `g${i}` }));
  await assert.rejects(lista(resposta({ result: itens(2), result_info: { count: 3 } })), /declara 3 versões e trouxe 2/);
  await assert.rejects(lista(resposta({ result: [], result_info: { total_count: -1 } })), /result_info\.total_count inválido/);
  await assert.rejects(lista(resposta({ result: [], result_info: { total_pages: '0' } })), /result_info\.total_pages inválido/);
  await assert.rejects(lista(resposta({ result: [], result_info: 'x' })), /result_info fora do formato/);
  await assert.rejects(lista(resposta({ result: [], result_info: [] })), /result_info fora do formato/);
  await assert.rejects(lista(resposta({ result: itens(6), result_info: { total_count: 6 } })), /6 versões, acima de 5/);
  const porPagina = (f) => ({ buscar: async (url) => { const page = Number(new URL(url).searchParams.get('page')); return Response.json({ success: true, result: itens(5).map((v) => ({ id: `${v.id}-${page}` })), result_info: f(page) }); } });
  await assert.rejects(lista(porPagina((page) => ({ total_count: 20 + page }))), /totais declarados mudaram na página 2/);
  await assert.rejects(lista(porPagina((page) => (page === 1 ? { total_count: 20 } : {}))), /totais declarados mudaram na página 2/);
  await assert.rejects(lista(porPagina((page) => (page === 1 ? {} : { total_count: 20 }))), /totais declarados mudaram na página 2/);
});

test('total zero com páginas declaradas para antes de qualquer conclusão', async () => {
  const a = api([], { paginasDeclaradas: 7 });
  await assert.rejects(lista(a), /0 versões em 7 páginas de 5; paginação incoerente/);
  assert.equal(a.pedidos.length, 1);
  for (const paginas of [0, 1]) assert.deepEqual(await lista(api([], { paginasDeclaradas: paginas })), { versoes: 0, comTag: [] });
  await assert.rejects(lista(api(doze(-1), { totalDeclarado: 0, paginasDeclaradas: 3 })), /paginação incoerente/);
  await assert.rejects(lista(api([], { info: 'documentado', paginasDeclaradas: 7 })), /terminou na página 0, mas a API declara 7/);
});

test('devolve todas as versões com a tag (duplicata)', async () => {
  const v = doze(2);
  v[9].annotations = { 'workers/tag': TAG };
  assert.deepEqual((await lista(api(v, { info: 'documentado' }))).comTag, ['v2', 'v9']);
});

test('nenhuma versão com a tag', async () => {
  assert.deepEqual(await lista(api(doze(-1))), { versoes: 12, comTag: [] });
  assert.deepEqual(await lista(api([])), { versoes: 0, comTag: [] });
});

test('resposta fora do formato, versão sem id e paginação sem fim reprovam', async () => {
  await assert.rejects(lista(api(doze(7), { quebraNa: 2 })), /fora do formato/);
  const infinita = { buscar: async (url) => { const p = new URL(url).searchParams.get('page'); return Response.json({ success: true, result: Array.from({ length: 5 }, (_, i) => ({ id: `x${p}-${i}` })) }); } };
  await assert.rejects(lista(infinita, { maxPaginas: 3 }), /mais de 3 páginas/);
  await assert.rejects(lista(resposta({ result: [{}] })), /sem id/);
  await assert.rejects(lista(resposta({ result: {} })), /fora do formato/);
  await assert.rejects(lista(resposta({ result: { items: [] } })), /fora do formato/);
  await assert.rejects(lista({ buscar: async () => Response.json({ success: false, errors: [] }) }), /fora do formato/);
  await assert.rejects(listarVersoes({ base: 'x', chave: 'k', conta: CONTA, tag: 'curta', buscar: async () => null }), /12 hex/);
});

test('workers/tag vem de annotations, documentado na lista da Workers API; fora do formato reprova', async () => {
  const sem = doze(-1).map(({ annotations, ...v }) => v);
  assert.deepEqual(await lista(api(sem, { info: 'documentado' })), { versoes: 12, comTag: [] });
  const semTag = doze(-1).map((v) => ({ ...v, annotations: { 'workers/message': 'm' } }));
  semTag[4].annotations['workers/tag'] = TAG;
  assert.deepEqual((await lista(api(semTag, { info: 'documentado' }))).comTag, ['v4']);
  for (const annotations of [null, 'x', [TAG]]) {
    await assert.rejects(lista(resposta({ result: [{ id: 'a', annotations }] })), /annotations fora do formato/);
  }
  await assert.rejects(lista(resposta({ result: [{ id: 'a', annotations: { 'workers/tag': 7 } }] })), /workers\/tag fora do formato/);
  for (const porPagina of [0, 101, 2.5]) await assert.rejects(lista(api([]), { porPagina }), /de 1 a 100/);
});
