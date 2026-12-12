#!/usr/bin/env node
// Uma tentativa de envio por commit aprovado, provada pelo histórico de runs deste workflow no GitHub:
//   node tentativas.mjs --sha=<40 hex>
// Usa GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_RUN_NUMBER e GH_TOKEN (só leitura).
// Contrato documentado e lacunas: README.md, seção tentativas.mjs.
import { pathToFileURL } from 'node:url';

export const ARQUIVO = 'cf-staging-version.yml';
export const titulo = (sha) => `cf-staging-version ${sha}`;
const MAX_RUNS = 1000;
const INTEIRO = /^[1-9][0-9]{0,15}$/;

export async function conferirTentativas({ api, repo, token, sha, runId, runNumber, porPagina = 100, buscar = fetch }) {
  if (!/^[0-9a-f]{40}$/.test(sha || '')) throw new Error('--sha precisa ter 40 hex minúsculos');
  if (!/^https:\/\/|^http:\/\/127\.0\.0\.1:/.test(api || '')) throw new Error('GITHUB_API_URL fora do formato');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo || '')) throw new Error('GITHUB_REPOSITORY fora do formato');
  if (!INTEIRO.test(runId || '') || !INTEIRO.test(runNumber || '')) throw new Error('GITHUB_RUN_ID e GITHUB_RUN_NUMBER precisam ser inteiros');
  if (!token) throw new Error('sem GH_TOKEN para ler os runs');
  const meuId = Number(runId);
  const meuNumero = Number(runNumber);
  const porId = new Map();
  const porNumero = new Map();
  let total;
  for (let pagina = 1; ; pagina += 1) {
    if ((pagina - 1) * porPagina > MAX_RUNS) throw new Error(`mais de ${MAX_RUNS} runs; histórico incompleto`);
    const res = await buscar(`${api}/repos/${repo}/actions/workflows/${ARQUIVO}/runs?per_page=${porPagina}&page=${pagina}`, {
      headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'x-github-api-version': '2022-11-28' },
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || !Number.isSafeInteger(json.total_count) || json.total_count < 0 || !Array.isArray(json.workflow_runs)) {
      throw new Error(`página ${pagina} dos runs de ${ARQUIVO} fora do formato (HTTP ${res.status})`);
    }
    if (total === undefined) total = json.total_count;
    if (json.total_count !== total) throw new Error(`total_count dos runs mudou durante a leitura (${total} -> ${json.total_count}); leitura não confiável`);
    if (total > MAX_RUNS) throw new Error(`${total} runs, acima de ${MAX_RUNS}; histórico incompleto`);
    if (json.workflow_runs.length > porPagina) throw new Error(`página ${pagina} trouxe ${json.workflow_runs.length} runs, acima de ${porPagina}`);
    for (const r of json.workflow_runs) {
      if (!r || !Number.isSafeInteger(r.id) || r.id < 1 || !Number.isSafeInteger(r.run_number) || r.run_number < 1 || typeof r.display_title !== 'string'
        || !Number.isSafeInteger(r.workflow_id) || r.workflow_id < 1) {
        throw new Error(`página ${pagina} com run fora do formato (id, run_number, workflow_id e display_title são obrigatórios)`);
      }
      if (porId.has(r.id) || porNumero.has(r.run_number)) throw new Error(`página ${pagina} repetiu o run ${r.id} (#${r.run_number}); leitura não confiável`);
      porId.set(r.id, r);
      porNumero.set(r.run_number, r);
    }
    if (json.workflow_runs.length < porPagina) break;
  }
  if (porId.size !== total) throw new Error(`${porId.size} runs lidos, ${total} declarados; histórico incompleto`);
  const proprio = porId.get(meuId);
  if (!proprio || proprio.run_number !== meuNumero) throw new Error(`a lista não traz este run (${meuId}, #${meuNumero}); histórico incompleto`);
  // Só runs deste workflow contam: um run de outro workflow com o mesmo número taparia uma lacuna.
  const alheio = [...porId.values()].find((r) => r.workflow_id !== proprio.workflow_id);
  if (alheio) throw new Error(`a lista trouxe o run #${alheio.run_number} de outro workflow (${alheio.workflow_id}, este é ${proprio.workflow_id}); leitura não confiável`);
  if (proprio.display_title !== titulo(sha)) {
    throw new Error(`este run aparece como ${JSON.stringify(proprio.display_title)}, não ${JSON.stringify(titulo(sha))}; o run-name não identifica o commit`);
  }
  // run_number começa em 1 e cresce a cada run: um número que falta é um run apagado, que pode ter enviado.
  const faltam = [];
  for (let n = 1; n < meuNumero && faltam.length < 5; n += 1) if (!porNumero.has(n)) faltam.push(n);
  if (faltam.length) {
    throw new Error(`faltam os runs #${faltam.join(', #')}${faltam.length === 5 ? '...' : ''} antes deste (#${meuNumero}); um run apagado pode ter enviado o commit`);
  }
  const anteriores = [...porNumero.values()]
    // Título exato: uma entrada que não é o sha em 40 hex minúsculos para no primeiro passo, antes de qualquer token.
    .filter((r) => r.run_number < meuNumero && r.display_title === titulo(sha))
    .sort((a, b) => a.run_number - b.run_number);
  if (anteriores.length) {
    const lista = anteriores.map((r) => `#${r.run_number} (${r.status ?? '?'}, ${r.conclusion ?? 'sem conclusão'})`).join(', ');
    throw new Error(`o commit ${sha} já teve o run ${lista}; uma tentativa por commit aprovado, e um novo envio precisa de um novo commit revisado`);
  }
  return { runs: porId.size, numero: meuNumero };
}

async function main() {
  const sha = process.argv.slice(2).find((a) => a.startsWith('--sha='))?.slice(6);
  const e = process.env;
  const r = await conferirTentativas({
    api: e.GITHUB_API_URL, repo: e.GITHUB_REPOSITORY, token: e.GH_TOKEN, sha, runId: e.GITHUB_RUN_ID, runNumber: e.GITHUB_RUN_NUMBER,
  });
  process.stdout.write(`runs de ${ARQUIVO}: ${r.runs}, sem lacuna até o #${r.numero}; nenhum anterior para ${sha}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((error) => { process.stderr.write(`::error::tentativas: ${error.message}\n`); process.exit(1); });
}
