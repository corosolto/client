#!/usr/bin/env node
// Lê TODAS as versões do csb-staging, página a página, e imprime as que levam a tag:
//   node listar-versoes.mjs --tag=<12 hex>  ->  {"versoes": N, "comTag": ["<id>", ...]}
// Roda dentro do proxy-api.mjs (usa CLOUDFLARE_API_BASE_URL e a chave dele). Resposta fora
// do formato, página repetida, total declarado ausente ou não alcançado reprovam: sem lista
// completa, sem envio.
import { pathToFileURL } from 'node:url';

import { WORKER } from './proxy-api.mjs';

export async function listarVersoes({ base, chave, conta, tag, porPagina = 25, maxPaginas = 400, buscar = fetch }) {
  if (!/^[0-9a-f]{12}$/.test(tag || '')) throw new Error('--tag precisa ter 12 hex');
  const vistos = new Set();
  const comTag = [];
  let total;
  let paginas;
  for (let pagina = 1; ; pagina += 1) {
    if (pagina > maxPaginas) throw new Error(`mais de ${maxPaginas} páginas de versões; lista incompleta`);
    const url = `${base}/accounts/${conta}/workers/scripts/${WORKER}/versions?page=${pagina}&per_page=${porPagina}`;
    const res = await buscar(url, { headers: { authorization: `Bearer ${chave}` } });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.success !== true || !Array.isArray(json.result?.items)) {
      throw new Error(`página ${pagina} da lista de versões fora do formato (HTTP ${res.status})`);
    }
    const info = json.result_info;
    if (!Number.isInteger(info?.total_count) || info.total_count < 0) {
      throw new Error(`página ${pagina} sem result_info.total_count; lista sem total declarado`);
    }
    if (total === undefined) total = info.total_count;
    if (info.total_count !== total) throw new Error(`total declarado mudou de ${total} para ${info.total_count} na página ${pagina}`);
    if (info.total_pages !== undefined) {
      if (!Number.isInteger(info.total_pages) || info.total_pages < 0) throw new Error(`página ${pagina} com result_info.total_pages inválido`);
      if (paginas === undefined) paginas = info.total_pages;
      if (info.total_pages !== paginas) throw new Error(`total de páginas mudou de ${paginas} para ${info.total_pages} na página ${pagina}`);
      const coerentes = total === 0 ? [0, 1] : [Math.ceil(total / porPagina)];
      if (!coerentes.includes(paginas)) throw new Error(`a API declara ${total} versões em ${paginas} páginas de ${porPagina}; paginação incoerente`);
    }
    const { items } = json.result;
    if (items.length > porPagina) throw new Error(`página ${pagina} trouxe ${items.length} versões, acima de ${porPagina}`);
    if (items.length === 0) {
      if (vistos.size !== total) throw new Error(`página ${pagina} vazia com ${vistos.size} de ${total} versões declaradas`);
      break;
    }
    for (const v of items) {
      if (typeof v?.id !== 'string' || !v.id) throw new Error(`página ${pagina} tem versão sem id`);
      if (vistos.has(v.id)) throw new Error(`página ${pagina} repetiu a versão ${v.id}; paginação não confiável`);
      vistos.add(v.id);
      if (v.annotations?.['workers/tag'] === tag) comTag.push(v.id);
    }
    if (vistos.size > total) throw new Error(`${vistos.size} versões lidas, acima das ${total} declaradas`);
    if (vistos.size === total) {
      if (paginas !== undefined && pagina !== paginas) throw new Error(`total de ${total} alcançado na página ${pagina}, mas a API declara ${paginas} páginas`);
      break;
    }
    if (paginas !== undefined && pagina >= paginas) throw new Error(`fim das ${paginas} páginas com ${vistos.size} de ${total} versões declaradas`);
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
