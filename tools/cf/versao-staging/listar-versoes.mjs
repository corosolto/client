#!/usr/bin/env node
// Lê TODAS as versões do csb-staging, página a página, e imprime as que levam a tag:
//   node listar-versoes.mjs --tag=<12 hex>  ->  {"versoes": N, "comTag": ["<id>", ...]}
// Roda dentro do proxy-api.mjs (usa CLOUDFLARE_API_BASE_URL e a chave dele). Contrato documentado
// e prova de lista completa: README.md, seção listar-versoes.mjs.
import { pathToFileURL } from 'node:url';

import { WORKER } from './proxy-api.mjs';

const CAMPOS_INFO = ['page', 'per_page', 'count', 'total_count', 'total_pages'];

function confereInfo(info, { pagina, porPagina, itens, declarado }) {
  if (info === undefined || info === null) info = {};
  else if (typeof info !== 'object' || Array.isArray(info)) throw new Error(`página ${pagina} com result_info fora do formato`);
  for (const k of CAMPOS_INFO) {
    if (info[k] !== undefined && (!Number.isInteger(info[k]) || info[k] < 0)) throw new Error(`página ${pagina} com result_info.${k} inválido`);
  }
  if (info.page !== undefined && info.page !== pagina) throw new Error(`pedida a página ${pagina}, a API respondeu a ${info.page}; paginação não confiável`);
  if (info.per_page !== undefined && info.per_page !== porPagina) throw new Error(`pedidas ${porPagina} por página, a API usou ${info.per_page}`);
  if (info.count !== undefined && info.count !== itens) throw new Error(`página ${pagina} declara ${info.count} versões e trouxe ${itens}`);
  const totais = JSON.stringify(['total_count', 'total_pages'].map((k) => info[k] ?? null));
  if (declarado.totais === undefined) declarado.totais = totais;
  if (totais !== declarado.totais) throw new Error(`totais declarados mudaram na página ${pagina} (${declarado.totais} -> ${totais})`);
  const { total_count: total, total_pages: paginas } = info;
  if (total !== undefined && paginas !== undefined) {
    const coerentes = total === 0 ? [0, 1] : [Math.ceil(total / porPagina)];
    if (!coerentes.includes(paginas)) throw new Error(`a API declara ${total} versões em ${paginas} páginas de ${porPagina}; paginação incoerente`);
  }
  return { total, paginas };
}

function tagDe(v, pagina) {
  const { annotations } = v;
  if (annotations === undefined) return undefined;
  if (annotations === null || typeof annotations !== 'object' || Array.isArray(annotations)) throw new Error(`página ${pagina}: versão ${v.id} com annotations fora do formato`);
  const valor = annotations['workers/tag'];
  if (valor !== undefined && typeof valor !== 'string') throw new Error(`página ${pagina}: versão ${v.id} com workers/tag fora do formato`);
  return valor;
}

export async function listarVersoes({ base, chave, conta, tag, porPagina = 100, maxPaginas = 400, buscar = fetch }) {
  if (!/^[0-9a-f]{12}$/.test(tag || '')) throw new Error('--tag precisa ter 12 hex');
  if (!Number.isInteger(porPagina) || porPagina < 1 || porPagina > 100) throw new Error('per_page documentado vai de 1 a 100');
  const vistos = new Set();
  const comTag = [];
  const declarado = {};
  let curta = 0;
  for (let pagina = 1; ; pagina += 1) {
    if (pagina > maxPaginas) throw new Error(`mais de ${maxPaginas} páginas de versões; lista incompleta`);
    const url = `${base}/accounts/${conta}/workers/workers/${WORKER}/versions?page=${pagina}&per_page=${porPagina}`;
    const res = await buscar(url, { headers: { authorization: `Bearer ${chave}` } });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.success !== true || !Array.isArray(json.result)) {
      throw new Error(`página ${pagina} da lista de versões fora do formato (HTTP ${res.status})`);
    }
    const items = json.result;
    const { total, paginas } = confereInfo(json.result_info, { pagina, porPagina, itens: items.length, declarado });
    if (items.length > porPagina) throw new Error(`página ${pagina} trouxe ${items.length} versões, acima de ${porPagina}`);
    if (curta) {
      if (items.length) throw new Error(`página ${pagina} trouxe ${items.length} versões depois da página curta ${curta}; paginação não confiável`);
      break;
    }
    for (const v of items) {
      if (typeof v?.id !== 'string' || !v.id) throw new Error(`página ${pagina} tem versão sem id`);
      if (vistos.has(v.id)) throw new Error(`página ${pagina} repetiu a versão ${v.id}; paginação não confiável`);
      vistos.add(v.id);
      if (tagDe(v, pagina) === tag) comTag.push(v.id);
    }
    if (total !== undefined && vistos.size > total) throw new Error(`${vistos.size} versões lidas, acima das ${total} declaradas`);
    if (paginas !== undefined && items.length && pagina > Math.max(paginas, 1)) throw new Error(`página ${pagina} trouxe versões além das ${paginas} páginas declaradas`);
    if (items.length === porPagina) continue;
    if (total !== undefined && vistos.size !== total) {
      throw new Error(`página ${pagina} ${items.length ? 'curta' : 'vazia'} com ${vistos.size} de ${total} versões declaradas`);
    }
    const ultima = items.length ? pagina : pagina - 1;
    if (paginas !== undefined && ultima !== paginas && !(ultima === 0 && paginas === 1)) {
      throw new Error(`a lista terminou na página ${ultima}, mas a API declara ${paginas} páginas`);
    }
    if (!items.length) break;
    curta = pagina;
  }
  return { versoes: vistos.size, comTag };
}

async function main() {
  const tag = process.argv.slice(2).find((a) => a.startsWith('--tag='))?.slice(6);
  const r = await listarVersoes({
    base: process.env.CLOUDFLARE_API_BASE_URL,
    chave: process.env.CLOUDFLARE_API_TOKEN,
    conta: process.env.CLOUDFLARE_ACCOUNT_ID,
    tag,
  });
  process.stderr.write(`versões do ${WORKER}: ${r.versoes}; com a tag ${tag}: ${r.comTag.length}\n`);
  process.stdout.write(`${JSON.stringify(r)}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((error) => { process.stderr.write(`::error::listar-versoes: ${error.message}\n`); process.exit(1); });
}
