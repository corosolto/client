import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { listarVersoes } from '../listar-versoes.mjs';

const CONTA = '0123456789abcdef0123456789abcdef';
const TAG = 'abcdef012345';
const AGORA = Date.parse('2026-12-12T00:00:00Z');
const DIA = 24 * 3600 * 1000;
const RAIZ = `/client/v4/accounts/${CONTA}/workers/workers/csb-staging/versions`;
const DEPLOYMENTS = `/client/v4/accounts/${CONTA}/workers/scripts/csb-staging/deployments`;

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
// number n, criada `idade(n)` dias antes de AGORA; a mais nova primeiro, como a lista legada documenta.
function historico(n, { tags = [], idade = (k) => (n - k) / 10, sem = [] } = {}) {
  const lista = [];
  for (let k = n; k >= 1; k -= 1) {
    if (sem.includes(k)) continue;
    lista.push({ id: id(k), number: k, created_on: new Date(AGORA - idade(k) * DIA).toISOString(), urls: [], annotations: { 'workers/tag': tags.includes(k) ? TAG : 'outra' } });
  }
  return lista;
}

// Workers API: latest, páginas e deployments. info 'documentado' omite result_info (opcional no
// contrato); 'completo' traz page, per_page, count e total_count. paginas(p, itens) troca uma página.
function api(versoes, {
  info = 'completo', ignoraPagina = false, quebraNa = 0, totalDeclarado, paginasDeclaradas, ate = Infinity, limite = Infinity,
  ultima = versoes[0], ultimaDepois, implantadas = versoes[0] ? [versoes[0].id] : [], paginas, deployments,
} = {}) {
  const pedidos = [];
  let latests = 0;
  const buscar = async (url, init) => {
    const u = new URL(url);
    pedidos.push({ caminho: u.pathname, auth: init.headers.authorization, page: u.searchParams.get('page') });
    if (u.pathname === `${RAIZ}/latest`) {
      latests += 1;
      const v = latests > 1 && ultimaDepois ? ultimaDepois : ultima;
      return v ? Response.json({ success: true, errors: [], messages: [], result: v }) : Response.json({ success: false, errors: [{ code: 10007 }], messages: [], result: null }, { status: 404 });
    }
    if (u.pathname === DEPLOYMENTS) {
      return Response.json({ success: true, errors: [], messages: [], result: deployments ?? { deployments: [{ id: 'd', source: 'api', strategy: 'percentage', created_on: '2026-12-01T00:00:00Z', versions: implantadas.map((v) => ({ version_id: v, percentage: 100 / implantadas.length })) }] } });
    }
    assert.equal(u.pathname, RAIZ);
    const page = ignoraPagina ? 1 : Number(u.searchParams.get('page'));
    const per = Math.min(Number(u.searchParams.get('per_page')), limite);
    if (quebraNa && page === quebraNa) return new Response('<html>erro</html>', { status: 502 });
    let items = versoes.slice(0, ate).slice((page - 1) * per, page * per);
    if (paginas) items = paginas(page, items) ?? items;
    const corpo = { errors: [], messages: [], success: true, result: items };
    if (info === 'completo') corpo.result_info = { page, per_page: per, count: items.length, total_count: totalDeclarado ?? Math.min(versoes.length, ate) };
    if (paginasDeclaradas !== undefined) corpo.result_info = { ...corpo.result_info, total_pages: paginasDeclaradas };
    return Response.json(corpo);
  };
  return { buscar, pedidos, listas: () => pedidos.filter((p) => p.caminho === RAIZ).map((p) => p.page) };
}

const doze = (tags = []) => historico(12, { tags });
const lista = (a, extra = {}) => listarVersoes({ base: 'http://127.0.0.1:1/client/v4', chave: 'k', conta: CONTA, tag: TAG, desde: 0, porPagina: 5, agora: AGORA, buscar: a.buscar, ...extra });
const so = (r) => ({ versoes: r.versoes, comTag: r.comTag });

test('formato documentado, sem result_info: lê latest, as páginas até a curta, confirma o fim e confere de novo', async () => {
  const a = api(doze([7]), { info: 'documentado' });
  assert.deepEqual(await lista(a), { versoes: 12, comTag: [id(7)], maisRecente: 12, base: 0, urlsComTag: { [id(7)]: [] } });
  assert.deepEqual(a.pedidos.map((p) => (p.caminho === RAIZ ? `?${p.page}` : p.caminho.startsWith(RAIZ) ? p.caminho.slice(RAIZ.length) : p.caminho)),
    ['/latest', '?1', '?2', '?3', '?4', DEPLOYMENTS, '/latest']);
  assert.ok(a.pedidos.every((p) => p.auth === 'Bearer k'));
  const dez = api(historico(10), { info: 'documentado' });
  assert.deepEqual(so(await lista(dez)), { versoes: 10, comTag: [] });
  assert.deepEqual(dez.listas(), ['1', '2', '3']);
});

test('páginas de 25, 0 e 3 com a tag na terceira: sem total, a cobertura dos numbers reprova', async () => {
  const v = historico(28, { tags: [2] });
  const vazia = (page, items) => (page === 2 ? [] : page === 3 ? v.slice(25) : items);
  const a = api(v, { info: 'documentado', paginas: vazia });
  await assert.rejects(listarVersoes({ base: 'http://x/client/v4', chave: 'k', conta: CONTA, tag: TAG, desde: 0, porPagina: 25, agora: AGORA, buscar: a.buscar }),
    /não prova estar completa: faltam as versões 1, 2, 3 entre 1 e 28/);
  assert.deepEqual(a.listas(), ['1', '2']);
  const comTotal = api(v, { paginas: vazia });
  await assert.rejects(listarVersoes({ base: 'http://x/client/v4', chave: 'k', conta: CONTA, tag: TAG, desde: 0, porPagina: 25, agora: AGORA, buscar: comTotal.buscar }),
    /página 2 vazia com 25 de 28/);
});

test('sem total, lacuna só é aceita onde a retenção documentada permite apagar', async () => {
  // 250 versões, uma a cada 0,4 dia: as 100 mais recentes cobrem 40 dias, e as anteriores a 30 dias somem.
  const idade = (k) => (250 - k) * 0.4;
  const apagadas = Array.from({ length: 250 }, (_, i) => i + 1).filter((k) => k < 151 && idade(k) > 30);
  const v = historico(250, { idade, sem: apagadas, tags: [200] });
  assert.equal(v.length, 100);
  assert.deepEqual(so(await lista(api(v, { info: 'documentado' }), { porPagina: 100, desde: 250 })), { versoes: 100, comTag: [id(200)] });
  await assert.rejects(lista(api(v, { info: 'documentado' }), { porPagina: 100, desde: 149 }), /a versão 150, acima do VERSAO_BASE 149, não está na lista/);

  // Uma das 100 mais recentes some: reprova, mesmo velha.
  const semUma = historico(250, { idade, sem: [...apagadas, 160], tags: [200] });
  await assert.rejects(lista(api(semUma, { info: 'documentado' }), { porPagina: 100 }), /faltam as versões 160 entre 151 e 250/);

  // Mais de 100 versões em 30 dias: a mais antiga listada tem menos de 31 dias, e nada prova
  // que as ausentes têm mais de 30. Reprova.
  const rapida = (k) => (250 - k) * 0.1;
  const v2 = historico(250, { idade: rapida, sem: Array.from({ length: 20 }, (_, i) => i + 1) });
  await assert.rejects(lista(api(v2, { info: 'documentado' }), { porPagina: 100 }), /faltam as versões 1, 2, 3, 4, 5\.\.\. entre 1 e 250/);
  // total_count igual ao que veio não dispensa a retenção: 230 de 250 versões recentes reprova.
  await assert.rejects(lista(api(v2), { porPagina: 100 }), /faltam as versões 1, 2, 3, 4, 5\.\.\. entre 1 e 250/);
});

test('total declarado que contradiz a retenção ou o number da mais recente reprova antes de qualquer POST', async () => {
  // 103 versões de um dia, a API devolve 4 a 103 e declara total_count 100: a tag da 1 sumiria.
  const v = historico(103, { tags: [1], idade: () => 1 });
  const corte = api(v.slice(0, 100), { ultima: v[0], info: 'documentado' });
  await assert.rejects(lista(corte, { porPagina: 100 }), /faltam as versões 1, 2, 3 entre 1 e 103/);
  await assert.rejects(lista(api(v.slice(0, 100), { ultima: v[0], totalDeclarado: 100 }), { porPagina: 100 }), /faltam as versões 1, 2, 3 entre 1 e 103/);
  await assert.rejects(lista(api(v, { totalDeclarado: 104 }), { porPagina: 100 }), /declara 104 versões, fora de 100 a 103/);
  await assert.rejects(lista(api(v, { totalDeclarado: 99 }), { porPagina: 100 }), /declara 99 versões, fora de 100 a 103/);
  await assert.rejects(lista(api(v, { info: 'documentado', paginasDeclaradas: 3 }), { porPagina: 100 }), /declara 3 páginas de 100, incompatível com 100 a 103/);
  await assert.rejects(lista(api(v, { info: 'documentado', paginasDeclaradas: 2 }), { porPagina: 5 }), /declara 2 páginas de 5, incompatível com 100 a 103/);
  assert.deepEqual(so(await lista(api(v, { totalDeclarado: 103 }), { porPagina: 100 })), { versoes: 103, comTag: [id(1)] });
});

test('created_on fora de RFC 3339 reprova, mesmo que o Date.parse aceite', async () => {
  const v = historico(200, { idade: () => 1 });
  for (const data of ['0', '2026-12-01', '2026-12-01 00:00:00Z', '2026-02-30T00:00:00Z', '2026-12-01T24:00:00Z', '2026-12-01T10:60:00Z', '2026-12-01T10:00:61Z', 'Tue, 01 Dec 2026 00:00:00 GMT', 1764547200000]) {
    const ruim = v.map((x) => (x.number === 101 ? { ...x, created_on: data } : x));
    await assert.rejects(lista(api(ruim, { info: 'documentado' }), { porPagina: 100 }), /101 sem created_on em RFC 3339/, String(data));
  }
  for (const data of ['2026-12-01T00:00:00Z', '2026-12-01t00:00:00.123456z', '2026-12-01T02:00:00+02:00']) {
    const bom = v.map((x) => (x.number < 101 ? { ...x, created_on: '2026-11-30T00:00:00Z' } : x.number === 101 ? { ...x, created_on: data } : x));
    assert.equal((await lista(api(bom, { info: 'documentado' }), { porPagina: 100 })).versoes, 200, data);
  }
});

test('a versão mais recente precisa estar na lista e não pode mudar durante a leitura', async () => {
  const v = doze();
  await assert.rejects(lista(api(v, { ultimaDepois: { ...v[0], id: id(13), number: 13 } })), /mudou durante a leitura \(12 -> 13\)/);
  await assert.rejects(lista(api(v.slice(1), { ultima: v[0], info: 'documentado' })), /não traz a versão mais recente/);
  await assert.rejects(lista(api(v, { ultima: { ...v[0], id: id(99) } })), /não traz a versão mais recente/);
  await assert.rejects(lista(api(v, { ultima: { ...v[1] }, info: 'documentado' })), /number 12, acima da mais recente \(11\)/);
  await assert.rejects(lista(api(v, { ultima: null })), /versão mais recente fora do formato \(HTTP 404\)/);
  await assert.rejects(lista(api(v, { ultima: { id: id(12), created_on: v[0].created_on } })), /sem number/);
});

test('a versão implantada precisa estar na lista', async () => {
  const v = doze();
  assert.equal((await lista(api(v, { implantadas: [id(3), id(9)] }))).versoes, 12);
  await assert.rejects(lista(api(v, { implantadas: [id(40)] })), /versão implantada .*40 não está na lista/);
  await assert.rejects(lista(api(v, { implantadas: ['x'] })), /version_id fora do formato/);
  await assert.rejects(lista(api(v, { deployments: {} })), /lista de deployments fora do formato/);
  await assert.rejects(lista(api(v, { deployments: { deployments: [{ versions: 'x' }] } })), /sem deployment atual com versões/);
  for (const deployments of [{ deployments: [] }, { deployments: [{ versions: [] }] }, { deployments: [null] }]) {
    await assert.rejects(lista(api(v, { deployments })), /sem deployment atual com versões/, JSON.stringify(deployments));
  }
  const um = (versions) => ({ deployments: [{ id: 'd', versions }] });
  await assert.rejects(lista(api(v, { deployments: um([{ version_id: id(3), percentage: 50 }]) })), /soma 50%, não 100%/);
  await assert.rejects(lista(api(v, { deployments: um([{ version_id: id(3), percentage: 60 }, { version_id: id(4), percentage: 60 }]) })), /soma 120%/);
  await assert.rejects(lista(api(v, { deployments: um([{ version_id: id(3) }]) })), /percentage fora do formato/);
  await assert.rejects(lista(api(v, { deployments: um([{ version_id: id(3), percentage: '100' }]) })), /percentage fora do formato/);
  await assert.rejects(lista(api(v, { deployments: um([null]) })), /version_id fora do formato/);
  assert.equal((await lista(api(v, { deployments: um([{ version_id: id(3), percentage: 0 }, { version_id: id(4), percentage: 100 }]) }))).versoes, 12);
});

test('number repetido, fora de ordem de criação ou sem created_on reprova', async () => {
  const v = doze();
  await assert.rejects(lista(api(v.map((x, i) => (i === 3 ? { ...x, number: v[2].number } : x)))), /repetiu o number 10/);
  const fora = v.map((x) => (x.number === 5 ? { ...x, created_on: '2026-12-11T23:00:00Z' } : x));
  await assert.rejects(lista(api(fora, { info: 'documentado' })), /a versão 6 é mais antiga que a 5/);
  await assert.rejects(lista(api(v.map((x, i) => (i === 4 ? { ...x, created_on: 'ontem' } : x)))), /sem created_on em RFC 3339/);
  await assert.rejects(lista(api(v.map((x, i) => (i === 4 ? { ...x, id: 'v4' } : x)))), /sem id UUID/);
  for (const urls of [undefined, 'https://a', [1], null]) {
    await assert.rejects(lista(api(v.map((x, i) => (i === 4 ? { ...x, urls } : x)))), /sem urls \(lista de strings\)/, JSON.stringify(urls));
  }
  const comUrls = v.map((x) => (x.number === 9 ? { ...x, urls: ['https://u'], annotations: { 'workers/tag': TAG } } : x));
  assert.deepEqual((await lista(api(comUrls))).urlsComTag, { [id(9)]: ['https://u'] });
});

test('com result_info completo, acha a tag na segunda página e confere os totais', async () => {
  const a = api(doze([5]));
  assert.deepEqual(so(await lista(a)), { versoes: 12, comTag: [id(5)] });
  assert.equal(a.listas().length, 4);
  assert.deepEqual(so(await lista(api(doze([1]), { paginasDeclaradas: 3 }))), { versoes: 12, comTag: [id(1)] });
  assert.deepEqual(so(await lista(api(doze([1]), { info: 'documentado', paginasDeclaradas: 3 }))), { versoes: 12, comTag: [id(1)] });
});

test('API que corta per_page sem avisar, ou que ignora a página, reprova', async () => {
  await assert.rejects(lista(api(doze(), { info: 'documentado', limite: 3 })), /página 2 trouxe 3 versões depois da página curta 1/);
  await assert.rejects(lista(api(doze(), { limite: 3 })), /pedidas 5 por página, a API usou 3/);
  await assert.rejects(lista(api(doze(), { info: 'documentado', ignoraPagina: true })), /repetiu/);
  await assert.rejects(lista(api(doze().slice(0, 2), { info: 'documentado', ignoraPagina: true })), /página 2 trouxe 2 versões depois da página curta 1/);
  await assert.rejects(lista(api(doze(), { ignoraPagina: true })), /pedida a página 2, a API respondeu a 1/);
});

test('página curta ou vazia antes do total declarado reprova', async () => {
  const v = historico(28);
  await assert.rejects(lista(api(v, { ate: 25, totalDeclarado: 28 }), { porPagina: 25 }), /página 2 vazia com 25 de 28/);
  const q = historico(14);
  await assert.rejects(lista(api(q, { ate: 12, totalDeclarado: 14 })), /página 3 curta com 12 de 14/);
  const c50 = historico(150);
  await assert.rejects(lista(api(c50, { ate: 140, info: 'documentado', paginasDeclaradas: 29 })), /página 29 trouxe versões além das 29|terminou na página 28, mas a API declara 29/);
});

test('versões além do fim declarado reprovam', async () => {
  const c50 = historico(150);
  await assert.rejects(lista(api(c50, { totalDeclarado: 120 })), /125 versões lidas, acima das 120/);
  await assert.rejects(lista(api(c50, { info: 'documentado', paginasDeclaradas: 24 })), /página 25 trouxe versões além das 24 páginas declaradas/);
  await assert.rejects(lista(api(c50, { totalDeclarado: 150, paginasDeclaradas: 29 })), /150 versões em 29 páginas de 5; paginação incoerente/);
  await assert.rejects(lista(api(doze(), { paginasDeclaradas: 2 })), /declara 2 páginas de 5, incompatível com 12 a 12/);
  await assert.rejects(lista(api(doze(), { paginasDeclaradas: 4 })), /declara 4 páginas de 5, incompatível com 12 a 12/);
  await assert.rejects(lista(api(doze(), { totalDeclarado: 7 })), /declara 7 versões, fora de 12 a 12/);
});

test('result_info declarado é conferido campo a campo', async () => {
  const v = doze();
  const info = (ri) => {
    const a = api(v, { info: 'documentado' });
    const original = a.buscar;
    return { buscar: async (url, init) => {
      const r = await original(url, init);
      if (new URL(url).pathname !== RAIZ) return r;
      const corpo = await r.json();
      return Response.json({ ...corpo, result_info: ri(Number(new URL(url).searchParams.get('page')), corpo.result.length) });
    } };
  };
  await assert.rejects(lista(info((p, n) => ({ count: n + 1 }))), /declara 6 versões e trouxe 5/);
  await assert.rejects(lista(info(() => ({ total_count: -1 }))), /result_info\.total_count inválido/);
  await assert.rejects(lista(info(() => ({ total_pages: '0' }))), /result_info\.total_pages inválido/);
  await assert.rejects(lista(info(() => 'x')), /result_info fora do formato/);
  await assert.rejects(lista(info(() => [])), /result_info fora do formato/);
  await assert.rejects(lista(info((page) => ({ total_count: 11 + page }))), /totais declarados mudaram na página 2/);
  await assert.rejects(lista(info((page) => (page === 1 ? { total_count: 12 } : {}))), /totais declarados mudaram na página 2/);
  await assert.rejects(lista(info((page) => (page === 1 ? {} : { total_count: 12 }))), /totais declarados mudaram na página 2/);
  await assert.rejects(lista(api(v, { paginas: (page, items) => (page === 1 ? v.slice(0, 6) : items) })), /6 versões, acima de 5/);
  assert.equal((await lista(info(() => null))).versoes, 12);
});

test('lista vazia com sete páginas declaradas para na primeira página', async () => {
  const a = api(doze(), { ate: 0, paginasDeclaradas: 7 });
  await assert.rejects(lista(a), /declara 0 versões, fora de 12 a 12/);
  assert.deepEqual(a.listas(), ['1']);
  await assert.rejects(lista(api(doze(), { totalDeclarado: 0, paginasDeclaradas: 3 })), /paginação incoerente/);
  await assert.rejects(lista(api(doze(), { ate: 0, info: 'documentado', paginasDeclaradas: 7 })), /declara 7 páginas de 5, incompatível/);
  await assert.rejects(lista(api(doze(), { ate: 0, info: 'documentado', paginasDeclaradas: 3 })), /terminou na página 0, mas a API declara 3/);
  await assert.rejects(lista(api(doze(), { ate: 0, info: 'documentado' })), /implantada .*12 não está na lista/);
  await assert.rejects(lista(api(doze(), { ate: 0, info: 'documentado', implantadas: [] })), /sem deployment atual com versões/);
});

test('devolve todas as versões com a tag (duplicata) e nenhuma quando falta', async () => {
  assert.deepEqual((await lista(api(doze([10, 3]), { info: 'documentado' }))).comTag, [id(10), id(3)]);
  assert.deepEqual(so(await lista(api(doze()))), { versoes: 12, comTag: [] });
});

test('workers/tag vem de annotations, documentado na Workers API; fora do formato reprova', async () => {
  const sem = doze().map(({ annotations, ...v }) => v);
  assert.deepEqual(so(await lista(api(sem, { info: 'documentado' }), { desde: 12 })), { versoes: 12, comTag: [] });
  const semTag = doze().map((v) => ({ ...v, annotations: { 'workers/message': 'm' } }));
  semTag[4].annotations['workers/tag'] = TAG;
  assert.deepEqual((await lista(api(semTag, { info: 'documentado' }), { desde: 12 })).comTag, [id(8)]);
  for (const annotations of [null, 'x', [TAG]]) {
    await assert.rejects(lista(api(doze().map((v) => ({ ...v, annotations })))), /annotations fora do formato/);
  }
  await assert.rejects(lista(api(doze().map((v) => ({ ...v, annotations: { 'workers/tag': 7 } })))), /workers\/tag fora do formato/);
  for (const porPagina of [0, 101, 2.5]) await assert.rejects(lista(api([]), { porPagina }), /de 1 a 100/);
});

test('urls com caractere de controle em qualquer elemento reprova a leitura', async () => {
  for (const ruim of ['https://a.workers.dev\nhttps://b.workers.dev', 'https://a.workers.dev\r', 'https://a\u0000.workers.dev', 'https://a\u007f.workers.dev', 'https://a\u0085.workers.dev']) {
    const v = doze();
    v[3].urls = ['https://ok.workers.dev', ruim];
    await assert.rejects(lista(api(v, { info: 'documentado' })), new RegExp(`versão ${id(9)} com caractere de controle em urls`), JSON.stringify(ruim));
  }
  const ultima = doze();
  ultima[0] = { ...ultima[0], urls: ['https://a.workers.dev\n'] };
  await assert.rejects(lista(api(ultima)), /versão mais recente: versão .* com caractere de controle em urls/);
});

test('acima de VERSAO_BASE, versão sem a tag legível para antes do POST', async () => {
  // A API omite annotations (opcional no contrato) e a 12 pode ser a versão deste commit.
  const sem = doze().map((v) => (v.number > 10 ? (({ annotations, ...x }) => x)(v) : v));
  await assert.rejects(lista(api(sem)), /versão 11 \(.*11\), acima do VERSAO_BASE 0, não traz annotations\["workers\/tag"\]/);
  await assert.rejects(lista(api(sem), { desde: 10 }), /versão 11 .*acima do VERSAO_BASE 10/);
  assert.deepEqual(so(await lista(api(sem), { desde: 12 })), { versoes: 12, comTag: [] });
  // Envio normal do cf-staging-deploy: só workers/message, sem tag. Acima da base, reprova.
  const mensagem = doze().map((v) => (v.number === 12 ? { ...v, annotations: { 'workers/message': 'staging x', 'workers/triggered_by': 'upload' } } : v));
  await assert.rejects(lista(api(mensagem), { desde: 11 }), /versão 12 .*acima do VERSAO_BASE 11, não traz/);
  assert.equal((await lista(api(mensagem), { desde: 12 })).versoes, 12);
  // Outra tag legível acima da base passa; a tag deste commit acima da base vira duplicata.
  assert.deepEqual(so(await lista(api(doze([12])), { desde: 11 })), { versoes: 12, comTag: [id(12)] });
  assert.deepEqual(so(await lista(api(doze()), { desde: 11 })), { versoes: 12, comTag: [] });
  // Base acima da mais recente: leitura velha ou base errada.
  await assert.rejects(lista(api(doze()), { desde: 13 }), /mais recente é a 12, abaixo do VERSAO_BASE 13/);
  for (const desde of [undefined, -1, 1.5, '3']) await assert.rejects(lista(api(doze()), { desde }), /--desde precisa ser o VERSAO_BASE/);
});

test('a tag legível de latest conta mesmo quando a lista omite annotations', async () => {
  const v = doze().map(({ annotations, ...x }) => x);
  const ultima = { ...v[0], annotations: { 'workers/tag': TAG } };
  assert.deepEqual(so(await lista(api(v, { ultima }), { desde: 12 })), { versoes: 12, comTag: [id(12)] });
  assert.deepEqual(so(await lista(api(v, { ultima }), { desde: 11 })), { versoes: 12, comTag: [id(12)] });
  const outra = doze();
  await assert.rejects(lista(api(outra, { ultima: { ...outra[0], annotations: { 'workers/tag': TAG } } })), /latest|mais recente traz a tag abcdef012345 e a lista traz outra/);
  const depois = { ...v[0], annotations: { 'workers/tag': TAG } };
  await assert.rejects(lista(api(v, { ultimaDepois: depois }), { desde: 12 }), new RegExp(`versão mais recente ${id(12)} mudou entre as duas leituras de latest`));
});

test('o mesmo id com campos diferentes em latest, na lista ou no deployment reprova antes da cobertura', async () => {
  // A lista dá 32 dias à mais recente e às listadas, e latest dá 1: a idade da lista não pode reduzir o piso.
  const velha = historico(200, { idade: () => 32, tags: [50] }).filter((v) => v.number >= 101);
  const ultima = { ...velha[0], created_on: new Date(AGORA - DIA).toISOString() };
  await assert.rejects(lista(api(velha, { ultima }), { porPagina: 100 }), new RegExp(`versão ${id(200)} traz created_on diferente no latest e na lista`));
  const v = doze();
  for (const [campo, valor] of [['urls', ['https://x.workers.dev']], ['annotations', { 'workers/tag': 'outra', 'workers/message': 'm' }], ['source', 'api']]) {
    const listada = { ...v[0], source: 'wrangler' };
    const lido = { ...v[0], source: 'wrangler', [campo]: valor };
    await assert.rejects(lista(api([listada, ...v.slice(1)], { ultima: lido })), new RegExp(`traz ${campo} diferente no latest e na lista`), campo);
  }
  const mudou = { ...v[0], created_on: new Date(AGORA - 2 * DIA).toISOString() };
  await assert.rejects(lista(api(v, { ultimaDepois: mudou })), /mudou entre as duas leituras de latest/);
  const outraUrl = { ...v[0], urls: ['https://y.workers.dev'] };
  await assert.rejects(lista(api(v, { ultimaDepois: outraUrl })), /mudou entre as duas leituras de latest/);
  const repetida = { deployments: [{ id: 'd', versions: [{ version_id: id(12), percentage: 50 }, { version_id: id(12), percentage: 50 }] }] };
  await assert.rejects(lista(api(v, { deployments: repetida })), new RegExp(`deployment atual repete a versão ${id(12)}`));
  const reordenada = { ...v[0], annotations: { ...v[0].annotations }, urls: [...v[0].urls] };
  assert.deepEqual(so(await lista(api(v, { ultima: Object.fromEntries(Object.entries(reordenada).reverse()) }))), { versoes: 12, comTag: [] });
});

test('resposta fora do formato e paginação sem fim reprovam', async () => {
  await assert.rejects(lista(api(doze(), { quebraNa: 2 })), /página 2 da lista de versões fora do formato \(HTTP 502\)/);
  const v = historico(400);
  const infinita = api(v, { info: 'documentado', paginas: (page) => v.slice(((page - 1) % 3) * 5, ((page - 1) % 3) * 5 + 5).map((x) => ({ ...x, id: id(1000 * page + x.number), number: 1000 * page + x.number })), ultima: { ...v[0], id: id(99999), number: 99999 } });
  await assert.rejects(lista(infinita, { maxPaginas: 3 }), /mais de 3 páginas/);
  await assert.rejects(lista(api(doze(), { paginas: () => ({ items: [] }) })), /fora do formato/);
  await assert.rejects(lista(api(doze(), { paginas: () => [{}] })), /sem id UUID/);
  await assert.rejects(lista({ buscar: async () => Response.json({ success: false, errors: [] }) }), /fora do formato/);
  await assert.rejects(listarVersoes({ base: 'x', chave: 'k', conta: CONTA, tag: 'curta', buscar: async () => null }), /12 hex/);
});

test('na linha de comando, --desde só aceita o number decimal do VERSAO_BASE', () => {
  const script = fileURLToPath(new URL('../listar-versoes.mjs', import.meta.url));
  for (const desde of ['', '1e2', '0x10', '01', ' 1', '-1']) {
    const r = spawnSync(process.execPath, [script, `--tag=${TAG}`, `--desde=${desde}`], { encoding: 'utf8', env: { PATH: process.env.PATH } });
    assert.equal(r.status, 1, desde);
    assert.match(r.stderr, /--desde precisa ser o VERSAO_BASE gravado/, desde);
  }
});
