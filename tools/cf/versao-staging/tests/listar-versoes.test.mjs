import { test } from 'node:test';
import assert from 'node:assert/strict';

import { listarVersoes } from '../listar-versoes.mjs';

const CONTA = '0123456789abcdef0123456789abcdef';
const TAG = 'abcdef012345';

function api(versoes, { semTotal = false, ignoraPagina = false, quebraNa = 0, totalDeclarado, paginasDeclaradas, ate = Infinity } = {}) {
  const pedidos = [];
  const buscar = async (url, init) => {
    const u = new URL(url);
    pedidos.push({ caminho: u.pathname, auth: init.headers.authorization });
    const page = ignoraPagina ? 1 : Number(u.searchParams.get('page'));
    const per = Number(u.searchParams.get('per_page'));
    if (quebraNa && page === quebraNa) return new Response('<html>erro</html>', { status: 502 });
    const items = versoes.slice(0, ate).slice((page - 1) * per, page * per);
    const corpo = { success: true, result: { items } };
    if (!semTotal) corpo.result_info = { page, per_page: per, count: items.length, total_count: totalDeclarado ?? versoes.length };
    if (paginasDeclaradas !== undefined) corpo.result_info.total_pages = paginasDeclaradas;
    return Response.json(corpo);
  };
  return { buscar, pedidos };
}

const doze = (posTag) => Array.from({ length: 12 }, (_, i) => ({ id: `v${i}`, annotations: i === posTag ? { 'workers/tag': TAG } : { 'workers/tag': 'outra' } }));
const lista = (a, extra = {}) => listarVersoes({ base: 'http://127.0.0.1:1/client/v4', chave: 'k', conta: CONTA, tag: TAG, porPagina: 5, buscar: a.buscar, ...extra });

test('acha a tag na segunda página de 12 versões', async () => {
  const a = api(doze(7));
  assert.deepEqual(await lista(a), { versoes: 12, comTag: ['v7'] });
  assert.equal(a.pedidos.length, 3);
  assert.ok(a.pedidos.every((p) => p.auth === 'Bearer k' && p.caminho === `/client/v4/accounts/${CONTA}/workers/scripts/csb-staging/versions`));
});

test('confere total_pages quando a API o declara', async () => {
  assert.deepEqual(await lista(api(doze(11), { paginasDeclaradas: 3 })), { versoes: 12, comTag: ['v11'] });
  await assert.rejects(lista(api(doze(11), { paginasDeclaradas: 2 })), /12 versões em 2 páginas de 5; paginação incoerente/);
  await assert.rejects(lista(api(doze(11), { paginasDeclaradas: 4 })), /12 versões em 4 páginas de 5; paginação incoerente/);
  await assert.rejects(lista(api(doze(11), { paginasDeclaradas: '3' })), /total_pages inválido/);
});

test('reprova lista sem o total declarado ou que não o alcança', async () => {
  await assert.rejects(lista(api(doze(11), { semTotal: true })), /sem result_info\.total_count/);
  // 25 versões e uma página vazia com 28 declaradas: a lista está incompleta.
  const vinteOito = Array.from({ length: 28 }, (_, i) => ({ id: `v${i}`, annotations: {} }));
  await assert.rejects(listarVersoes({ base: 'http://127.0.0.1:1/client/v4', chave: 'k', conta: CONTA, tag: TAG, buscar: api(vinteOito, { ate: 25 }).buscar }), /página 2 vazia com 25 de 28/);
  await assert.rejects(lista(api(doze(-1), { totalDeclarado: 7 })), /10 versões lidas, acima das 7/);
  let n = 0;
  const muda = { buscar: async (url) => { n += 1; const page = Number(new URL(url).searchParams.get('page')); return Response.json({ success: true, result: { items: [{ id: `m${page}` }] }, result_info: { total_count: 5 + n } }); } };
  await assert.rejects(lista(muda), /total declarado mudou de 6 para 7/);
  await assert.rejects(lista({ buscar: async () => Response.json({ success: true, result: { items: [] }, result_info: { total_count: -1 } }) }), /sem result_info/);
  await assert.rejects(lista({ buscar: async () => Response.json({ success: true, result: { items: Array.from({ length: 6 }, (_, i) => ({ id: `g${i}` })) }, result_info: { total_count: 6 } }) }), /6 versões, acima de 5/);
});

test('devolve todas as versões com a tag (duplicata)', async () => {
  const v = doze(2);
  v[9].annotations = { 'workers/tag': TAG };
  assert.deepEqual((await lista(api(v))).comTag, ['v2', 'v9']);
});

test('nenhuma versão com a tag', async () => {
  assert.deepEqual(await lista(api(doze(-1))), { versoes: 12, comTag: [] });
  assert.deepEqual(await lista(api([])), { versoes: 0, comTag: [] });
});

test('reprova API que ignora a página, resposta fora do formato e paginação sem fim', async () => {
  await assert.rejects(lista(api(doze(-1), { ignoraPagina: true })), /repetiu/);
  await assert.rejects(lista(api(doze(7), { quebraNa: 2 })), /fora do formato/);
  const infinita = { buscar: async (url) => Response.json({ success: true, result: { items: [{ id: `x${new URL(url).searchParams.get('page')}` }] }, result_info: { total_count: 1000 } }) };
  await assert.rejects(lista(infinita, { maxPaginas: 3 }), /mais de 3 páginas/);
  await assert.rejects(lista({ buscar: async () => Response.json({ success: true, result: { items: [{}] }, result_info: { total_count: 1 } }) }), /sem id/);
  await assert.rejects(lista({ buscar: async () => Response.json({ success: false, errors: [] }) }), /fora do formato/);
  await assert.rejects(listarVersoes({ base: 'x', chave: 'k', conta: CONTA, tag: 'curta', buscar: async () => null }), /12 hex/);
});

test('total zero com páginas declaradas para antes de qualquer conclusão', async () => {
  const a = api([], { paginasDeclaradas: 7 });
  await assert.rejects(lista(a), /0 versões em 7 páginas de 5; paginação incoerente/);
  assert.equal(a.pedidos.length, 1);
  for (const paginas of [0, 1]) assert.deepEqual(await lista(api([], { paginasDeclaradas: paginas })), { versoes: 0, comTag: [] });
  await assert.rejects(lista(api(doze(-1), { totalDeclarado: 0, paginasDeclaradas: 3 })), /paginação incoerente/);
});
