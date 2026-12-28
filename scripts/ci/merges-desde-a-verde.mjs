#!/usr/bin/env node
/* merges-desde-a-verde.mjs — QUEM ENTROU NA BRANCH DESDE A ÚLTIMA RODADA VERDE DESTE WORKFLOW?
   Segue só o primeiro pai: merge do staging dentro de um PR não é suspeito, e squash é.
   uso: GH_TOKEN=… node scripts/ci/merges-desde-a-verde.mjs --workflow=<arquivo.yml> --branch=<branch> --head=<sha> */
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/* `commits`: os de compare/<verde>...<head>, em qualquer ordem. Devolve do mais novo para o mais velho. */
export function entradasDesde(head, commits) {
  const por = new Map(commits.map((c) => [c.sha, c])), saida = [];
  for (let c = por.get(head); c; c = por.get(c.parents[0]?.sha)) saida.push(c);
  return saida;
}

export function linha({ sha, commit }) {
  const [assunto, , titulo] = commit.message.split('\n'), pr = /^Merge pull request (#\d+)/.exec(assunto)?.[1];
  return `- ${sha.slice(0, 9)} ${pr ? `${pr}: ${titulo || '(sem título)'}` : assunto}`;
}

export function resumo({ head, verde, commits }) {
  if (!verde) return `### Junção vermelha em ${head.slice(0, 9)}\n\nNenhuma rodada verde anterior para comparar: não sei listar os suspeitos.\n`;
  const entradas = entradasDesde(head, commits), titulo = `### Merges desde a última rodada verde (${verde.slice(0, 9)})`;
  if (!entradas.length) return `${titulo}\n\nNenhum: esta mesma árvore já ficou verde. Suspeite de passo instável ou de serviço externo.\n`;
  return `${titulo}\n\n${entradas.map(linha).join('\n')}\n`;
}

/* `api(caminho)` devolve o JSON de uma página. A comparação vem em páginas de 100. */
export function consulta({ api, repo, workflow, branch, head }) {
  const verde = api(`repos/${repo}/actions/workflows/${workflow}/runs?branch=${branch}&status=success&per_page=1`).workflow_runs[0]?.head_sha;
  if (!verde) return { head, verde: null, commits: [] };
  const commits = [];
  for (let pagina = 1, total = 1; commits.length < total; pagina++) {
    const r = api(`repos/${repo}/compare/${verde}...${head}?per_page=100&page=${pagina}`);
    total = r.total_commits;
    if (!r.commits.length) { if (total) throw new Error(`a comparação parou em ${commits.length} de ${total} commits`); break; }
    commits.push(...r.commits);
  }
  return { head, verde, commits };
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const opcao = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
  const workflow = opcao('workflow'), branch = opcao('branch'), head = opcao('head'), repo = process.env.GITHUB_REPOSITORY;
  if (!workflow || !branch || !head || !repo) { console.error('uso: GITHUB_REPOSITORY=<dono/repo> node scripts/ci/merges-desde-a-verde.mjs --workflow=<arquivo.yml> --branch=<branch> --head=<sha>'); process.exit(2); }
  const api = (caminho) => JSON.parse(execFileSync('gh', ['api', caminho], { encoding: 'utf8', maxBuffer: 1 << 28 }));
  console.log(resumo(consulta({ api, repo, workflow, branch, head })));
}
