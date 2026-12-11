import { test } from 'node:test';
import assert from 'node:assert/strict';

import { listarVersoes } from '../listar-versoes.mjs';

const CONTA = '0123456789abcdef0123456789abcdef';
const TAG = 'abcdef012345';

function api(versoes, { semTotal = false, ignoraPagina = false, quebraNa = 0 } = {}) {
  const pedidos = [];
  const buscar = async (url, init) => {
    const u = new URL(url);
    pedidos.push({ caminho: u.pathname, auth: init.headers.authorization });
    const page = ignoraPagina ? 1 : Number(u.searchParams.get('page'));
    const per = Number(u.searchParams.get('per_page'));
    if (quebraNa && page === quebraNa) return new Response('<html>erro</html>', { status: 502 });
    const items = versoes.slice((page - 1) * per, page * per);
    const corpo = { success: true, result: { items } };
    if (!semTotal) corpo.result_info = { page, per_page: per, count: items.length, total_count: versoes.length };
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

test('sem total_count, para na página vazia e ainda acha a tag', async () => {
  const a = api(doze(11), { semTotal: true });
  assert.deepEqual(await lista(a), { versoes: 12, comTag: ['v11'] });
  assert.equal(a.pedidos.length, 4);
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
  await assert.rejects(lista(api(doze(-1), { ignoraPagina: true, semTotal: true })), /repetiu/);
  await assert.rejects(lista(api(doze(7), { quebraNa: 2 })), /fora do formato/);
  const infinita = { buscar: async (url) => Response.json({ success: true, result: { items: [{ id: `x${new URL(url).searchParams.get('page')}` }] } }) };
  await assert.rejects(lista(infinita, { maxPaginas: 3 }), /mais de 3 páginas/);
  await assert.rejects(lista({ buscar: async () => Response.json({ success: true, result: { items: [{}] } }) }), /sem id/);
  await assert.rejects(lista({ buscar: async () => Response.json({ success: false, errors: [] }) }), /fora do formato/);
  await assert.rejects(listarVersoes({ base: 'x', chave: 'k', conta: CONTA, tag: 'curta', buscar: async () => null }), /12 hex/);
});
