#!/usr/bin/env node
// Lê TODAS as versões do csb-staging, página a página, e imprime as que levam a tag:
//   node listar-versoes.mjs --tag=<12 hex>  ->  {"versoes": N, "comTag": ["<id>", ...]}
// Roda dentro do proxy-api.mjs (usa CLOUDFLARE_API_BASE_URL e a chave dele). Resposta fora
// do formato, página repetida ou paginação sem fim reprovam: sem lista completa, sem envio.
import { pathToFileURL } from 'node:url';

import { WORKER } from './proxy-api.mjs';

export async function listarVersoes({ base, chave, conta, tag, porPagina = 25, maxPaginas = 400, buscar = fetch }) {
  if (!/^[0-9a-f]{12}$/.test(tag || '')) throw new Error('--tag precisa ter 12 hex');
  const vistos = new Set();
  const comTag = [];
  for (let pagina = 1; ; pagina += 1) {
    if (pagina > maxPaginas) throw new Error(`mais de ${maxPaginas} páginas de versões; lista incompleta`);
    const url = `${base}/accounts/${conta}/workers/scripts/${WORKER}/versions?page=${pagina}&per_page=${porPagina}`;
    const res = await buscar(url, { headers: { authorization: `Bearer ${chave}` } });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.success !== true || !Array.isArray(json.result?.items)) {
      throw new Error(`página ${pagina} da lista de versões fora do formato (HTTP ${res.status})`);
    }
    const { items } = json.result;
    if (items.length === 0) break;
    for (const v of items) {
      if (typeof v?.id !== 'string' || !v.id) throw new Error(`página ${pagina} tem versão sem id`);
      if (vistos.has(v.id)) throw new Error(`página ${pagina} repetiu a versão ${v.id}; paginação não confiável`);
      vistos.add(v.id);
      if (v.annotations?.['workers/tag'] === tag) comTag.push(v.id);
    }
    const total = json.result_info?.total_count;
    if (Number.isInteger(total) && vistos.size >= total) break;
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
