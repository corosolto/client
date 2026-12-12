#!/usr/bin/env node
// Lê TODAS as versões do csb-staging, página a página, e imprime as que levam a tag:
//   node listar-versoes.mjs --tag=<12 hex> --desde=<VERSAO_BASE>  ->  {"versoes": N, "comTag": ["<id>", ...]}
// Roda dentro do proxy-api.mjs (usa CLOUDFLARE_API_BASE_URL e a chave dele). Contrato documentado
// e prova de lista completa: README.md, seção listar-versoes.mjs.
import { pathToFileURL } from 'node:url';

import { WORKER } from './proxy-api.mjs';

const CAMPOS_INFO = ['page', 'per_page', 'count', 'total_count', 'total_pages'];
const RETIDAS = 100;
const RETENCAO_MS = 31 * 24 * 3600 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA_HORA = /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(\.\d+)?([Zz]|[+-]\d{2}:\d{2})$/;

// `created_on` é `date-time` no contrato (RFC 3339): o que o Date.parse aceita além disso reprova.
function dataHora(texto) {
  const m = typeof texto === 'string' ? DATA_HORA.exec(texto) : null;
  if (!m) return NaN;
  const [ano, mes, dia, hora, minuto, segundo] = m.slice(1, 7).map(Number);
  const civil = new Date(Date.UTC(ano, mes - 1, dia, hora, minuto, segundo));
  if (civil.getUTCFullYear() !== ano || civil.getUTCMonth() !== mes - 1 || civil.getUTCDate() !== dia) return NaN;
  return Date.parse(texto);
}

function versaoDocumentada(v, onde) {
  if (!v || typeof v !== 'object' || typeof v.id !== 'string' || !UUID.test(v.id)) throw new Error(`${onde}: versão sem id UUID`);
  if (!Number.isSafeInteger(v.number) || v.number < 1) throw new Error(`${onde}: versão ${v.id} sem number inteiro a partir de 1`);
  const criada = dataHora(v.created_on);
  if (!Number.isFinite(criada)) throw new Error(`${onde}: versão ${v.id} sem created_on em RFC 3339`);
  if (!Array.isArray(v.urls) || !v.urls.every((u) => typeof u === 'string')) throw new Error(`${onde}: versão ${v.id} sem urls (lista de strings)`);
  if (v.urls.some((u) => /\p{Cc}/u.test(u))) throw new Error(`${onde}: versão ${v.id} com caractere de controle em urls`);
  return { id: v.id, number: v.number, criada, urls: v.urls };
}

// A lista só é completa se cobre todo number que a retenção documentada mantém: as 100 mais
// recentes e toda versão mais nova que uma listada com mais de 30 dias (+1 de folga).
function confereCobertura({ porNumero, ultima, agora }) {
  const ordem = [...porNumero.values()].sort((a, b) => a.number - b.number);
  for (let i = 1; i < ordem.length; i += 1) {
    if (ordem[i].criada < ordem[i - 1].criada) throw new Error(`a versão ${ordem[i].number} é mais antiga que a ${ordem[i - 1].number}; number não segue a criação`);
  }
  const antiga = ordem.filter((v) => v.criada <= agora - RETENCAO_MS).reduce((m, v) => Math.max(m, v.number), 0);
  const primeira = Math.max(1, Math.min(ultima.number - RETIDAS, antiga - 1) + 1);
  const faltam = [];
  for (let n = primeira; n <= ultima.number && faltam.length < 5; n += 1) if (!porNumero.has(n)) faltam.push(n);
  if (faltam.length) {
    throw new Error(`a lista não prova estar completa: faltam as versões ${faltam.join(', ')}${faltam.length === 5 ? '...' : ''} entre ${primeira} e ${ultima.number}, que a retenção documentada mantém`);
  }
}

function confereInfo(info, { pagina, porPagina, itens, declarado, ultima }) {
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
  // A retenção mantém as 100 mais recentes, e nenhuma versão passa do number da mais recente.
  const retidas = Math.min(ultima.number, RETIDAS);
  if (total !== undefined && (total > ultima.number || total < retidas)) {
    throw new Error(`a API declara ${total} versões, fora de ${retidas} a ${ultima.number} (retenção e number da mais recente); paginação incoerente`);
  }
  if (paginas !== undefined && (paginas > Math.ceil(ultima.number / porPagina) || paginas < Math.ceil(retidas / porPagina))) {
    throw new Error(`a API declara ${paginas} páginas de ${porPagina}, incompatível com ${retidas} a ${ultima.number} versões; paginação incoerente`);
  }
  if (total !== undefined && paginas !== undefined) {
    const coerentes = total === 0 ? [0, 1] : [Math.ceil(total / porPagina)];
    if (!coerentes.includes(paginas)) throw new Error(`a API declara ${total} versões em ${paginas} páginas de ${porPagina}; paginação incoerente`);
  }
  return { total, paginas };
}

const canonico = (x) => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v));

// Um id, um valor por campo: campo presente nas duas leituras e diferente torna a fotografia contraditória.
function confereMesmaVersao(a, b, ondeA, ondeB) {
  for (const k of Object.keys(a)) {
    if (Object.hasOwn(b, k) && canonico(a[k]) !== canonico(b[k])) {
      throw new Error(`a versão ${a.id} traz ${k} diferente ${ondeA} e ${ondeB}; leitura contraditória`);
    }
  }
}

// undefined quando a leitura não traz a tag: `annotations` e `workers/tag` são opcionais no contrato.
function tagDe(v, onde) {
  const { annotations } = v;
  if (annotations === undefined) return undefined;
  if (annotations === null || typeof annotations !== 'object' || Array.isArray(annotations)) throw new Error(`${onde}: versão ${v.id} com annotations fora do formato`);
  const valor = annotations['workers/tag'];
  if (valor !== undefined && typeof valor !== 'string') throw new Error(`${onde}: versão ${v.id} com workers/tag fora do formato`);
  return valor;
}

export async function listarVersoes({ base, chave, conta, tag, desde, porPagina = 100, maxPaginas = 400, agora = Date.now(), buscar = fetch }) {
  if (!/^[0-9a-f]{12}$/.test(tag || '')) throw new Error('--tag precisa ter 12 hex');
  if (!Number.isSafeInteger(desde) || desde < 0) throw new Error('--desde precisa ser o VERSAO_BASE gravado, inteiro a partir de 0');
  if (!Number.isInteger(porPagina) || porPagina < 1 || porPagina > 100) throw new Error('per_page documentado vai de 1 a 100');
  const raiz = `${base}/accounts/${conta}/workers/workers/${WORKER}/versions`;
  const pede = async (url, rotulo, valido) => {
    const res = await buscar(url, { headers: { authorization: `Bearer ${chave}` } });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.success !== true || !valido(json.result)) throw new Error(`${rotulo} fora do formato (HTTP ${res.status})`);
    return json;
  };
  const objeto = (r) => r !== null && typeof r === 'object' && !Array.isArray(r);
  const maisRecente = async () => {
    const { result } = await pede(`${raiz}/latest`, 'versão mais recente', objeto);
    return { ...versaoDocumentada(result, 'versão mais recente'), tag: tagDe(result, 'versão mais recente'), bruta: result };
  };
  const ultima = await maisRecente();
  const vistos = new Set();
  const porNumero = new Map();
  const declarado = {};
  let curta = 0;
  let total;
  for (let pagina = 1; ; pagina += 1) {
    if (pagina > maxPaginas) throw new Error(`mais de ${maxPaginas} páginas de versões; lista incompleta`);
    const json = await pede(`${raiz}?page=${pagina}&per_page=${porPagina}`, `página ${pagina} da lista de versões`, Array.isArray);
    const items = json.result;
    const info = confereInfo(json.result_info, { pagina, porPagina, itens: items.length, declarado, ultima });
    total = info.total;
    const { paginas } = info;
    if (items.length > porPagina) throw new Error(`página ${pagina} trouxe ${items.length} versões, acima de ${porPagina}`);
    if (curta) {
      if (items.length) throw new Error(`página ${pagina} trouxe ${items.length} versões depois da página curta ${curta}; paginação não confiável`);
      break;
    }
    for (const v of items) {
      const doc = versaoDocumentada(v, `página ${pagina}`);
      if (vistos.has(v.id)) throw new Error(`página ${pagina} repetiu a versão ${v.id}; paginação não confiável`);
      if (porNumero.has(doc.number)) throw new Error(`página ${pagina} repetiu o number ${doc.number}; paginação não confiável`);
      if (doc.number > ultima.number) throw new Error(`versão ${v.id} com number ${doc.number}, acima da mais recente (${ultima.number})`);
      vistos.add(v.id);
      porNumero.set(doc.number, { ...doc, tag: tagDe(v, `página ${pagina}`), bruta: v });
    }
    if (total !== undefined && vistos.size > total) throw new Error(`${vistos.size} versões lidas, acima das ${total} declaradas`);
    if (paginas !== undefined && items.length && pagina > Math.max(paginas, 1)) throw new Error(`página ${pagina} trouxe versões além das ${paginas} páginas declaradas`);
    if (items.length === porPagina) continue;
    if (total !== undefined && vistos.size !== total) {
      throw new Error(`página ${pagina} ${items.length ? 'curta' : 'vazia'} com ${vistos.size} de ${total} versões declaradas`);
    }
    const ultimaPagina = items.length ? pagina : pagina - 1;
    if (paginas !== undefined && ultimaPagina !== paginas && !(ultimaPagina === 0 && paginas === 1)) {
      throw new Error(`a lista terminou na página ${ultimaPagina}, mas a API declara ${paginas} páginas`);
    }
    if (!items.length) break;
    curta = pagina;
  }
  const deployments = (await pede(`${base}/accounts/${conta}/workers/scripts/${WORKER}/deployments`, 'lista de deployments',
    (r) => objeto(r) && Array.isArray(r.deployments))).result.deployments;
  const atual = deployments[0];
  if (!objeto(atual) || !Array.isArray(atual.versions) || !atual.versions.length) throw new Error('sem deployment atual com versões; o csb-staging está implantado');
  let soma = 0;
  const implantadas = new Set();
  for (const item of atual.versions) {
    const { version_id: id, percentage } = objeto(item) ? item : {};
    if (typeof id !== 'string' || !UUID.test(id)) throw new Error('deployment atual com version_id fora do formato');
    if (implantadas.has(id)) throw new Error(`deployment atual repete a versão ${id}; leitura contraditória`);
    implantadas.add(id);
    if (typeof percentage !== 'number' || !(percentage >= 0 && percentage <= 100)) throw new Error(`deployment atual com percentage fora do formato em ${id}`);
    soma += percentage;
    if (!vistos.has(id)) throw new Error(`a versão implantada ${id} não está na lista`);
  }
  if (Math.abs(soma - 100) > 1e-6) throw new Error(`deployment atual soma ${soma}%, não 100%`);
  const depois = await maisRecente();
  if (depois.id !== ultima.id || depois.number !== ultima.number) {
    throw new Error(`a versão mais recente mudou durante a leitura (${ultima.number} -> ${depois.number}); dispare de novo`);
  }
  if (canonico(depois.bruta) !== canonico(ultima.bruta)) throw new Error(`a versão mais recente ${ultima.id} mudou entre as duas leituras de latest; dispare de novo`);
  const listada = porNumero.get(ultima.number);
  if (listada?.id !== ultima.id) throw new Error(`a lista não traz a versão mais recente ${ultima.id} (number ${ultima.number})`);
  confereMesmaVersao(ultima.bruta, listada.bruta, 'no latest', 'na lista');
  for (const t of [ultima.tag, depois.tag]) {
    if (t === undefined) continue;
    if (listada.tag !== undefined && listada.tag !== t) throw new Error(`a versão mais recente traz a tag ${t} e a lista traz ${listada.tag}; leitura contraditória`);
    listada.tag = t;
  }
  confereCobertura({ porNumero, ultima, agora });
  // Acima de VERSAO_BASE só passa versão com a tag legível: sem ela, nada prova que não é deste commit.
  if (ultima.number < desde) throw new Error(`a versão mais recente é a ${ultima.number}, abaixo do VERSAO_BASE ${desde}; leitura velha ou base errada`);
  for (let n = desde + 1; n <= ultima.number; n += 1) {
    const v = porNumero.get(n);
    if (!v) throw new Error(`a versão ${n}, acima do VERSAO_BASE ${desde}, não está na lista`);
    if (v.tag === undefined) {
      throw new Error(`a versão ${n} (${v.id}), acima do VERSAO_BASE ${desde}, não traz annotations["workers/tag"]; sem a tag legível, nada prova que ela não é deste commit`);
    }
  }
  const marcadas = [...porNumero.values()].sort((a, b) => b.number - a.number).filter((v) => v.tag === tag);
  return {
    versoes: vistos.size, comTag: marcadas.map((v) => v.id), maisRecente: ultima.number, base: desde,
    urlsComTag: Object.fromEntries(marcadas.map((v) => [v.id, v.urls])),
  };
}

async function main() {
  const arg = (nome) => process.argv.slice(2).find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
  const tag = arg('tag');
  const desde = arg('desde');
  const r = await listarVersoes({
    desde: /^(0|[1-9][0-9]{0,8})$/.test(desde ?? '') ? Number(desde) : NaN,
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
