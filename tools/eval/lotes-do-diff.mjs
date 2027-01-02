#!/usr/bin/env node
/* lotes-do-diff.mjs — QUAIS PASSOS DO PR-FAST ESTE PR PODE QUEBRAR?

   POR QUE EXISTE (28/12/2026): o pr-fast rodava os 15 lotes em todo PR, 133 a 176 min de máquina, e a
   fila chegou a 114 min por job. Um PR de mapa refazia arma, personagem e site.

   COMO DECIDE: um passo roda quando o diff toca
     1. o fecho de import dele, inclusive o que entra em public/ e src/;
     2. um arquivo que o texto dele cita, ou uma pasta que ele varre ou monta por nome;
     3. o comando dele no package.json ou na suíte.
   O mapa carregado sob demanda conta só para quem cita o id dele ou percorre o registro: subir o jogo
   importa os 25 módulos, mas só constrói o que a régua pediu.

   NA DÚVIDA, RODA TUDO: qualquer workflow ou action, arquivo que nenhum passo alcança e que não está em
   INERTE, mudança no que todos usam (TODAS), lista vazia e qualquer erro. Sem lista, ci.yml e runner rodam tudo.
   Fora do PR para o staging a lista nem é calculada: na main, tudo roda sempre.

   uso: node tools/eval/lotes-do-diff.mjs --base=<ref> [--saida=<json>] [--gha=<arquivo>] [--porque=<passo>] */
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { leitor } from './mutantes-do-diff.mjs';
import { INERTE, INVARIANTES, TODAS, criaMapa, doNpm, expansor } from './mapa-de-dependencia.mjs';
import { LOTES, lerWorkflows, passosSemDono, quantosLotes } from './ci-sem-dono.mjs';

export const CI = '.github/workflows/ci.yml';
/* Fora do pr-fast por definição: outro workflow obrigatório para eles. */
export const SEM_DONO = 'sem-dono';
const FORA_DOS_LOTES = new Set(['setup', 'build', 'dco', 'release', 'autoria-na-main']);

/* Script que muda o que todos medem: o pre ou post de outro, e o que o `setup` roda no `npm ci` e no `npm run build`. */
const DO_SETUP = /^(?:pre|post)?(?:install|prepare|build)$|^prepublish$/;
export function scriptDeTodos(antes, depois) {
  const existe = new Set([...Object.keys(antes), ...Object.keys(depois)]), abre = [expansor(antes), expansor(depois)];
  return [...existe].find((n) => (antes[n] !== depois[n] && existe.has(/^(?:pre|post)(.+)$/.exec(n)?.[1])) || (DO_SETUP.test(n) && abre[0](`npm run ${n}`) !== abre[1](`npm run ${n}`)));
}

/* Os passos de cada lote do ci.yml. Um passo do runner vale por cada régua que ele chama. */
export function unidadesDoCi({ ci, scripts }) {
  const secao = ci.split(/^jobs:\n/m)[1] ?? '';
  const saida = [];
  for (const [, job, corpo] of secao.matchAll(/^  ([\w-]+):\n([\s\S]*?)(?=^  [\w-]+:\n|(?![\s\S]))/gm)) {
    if (FORA_DOS_LOTES.has(job) || !/^    needs: setup$/m.test(corpo)) continue;
    for (const bloco of corpo.split(/^      - /m).slice(1)) {
      const passo = /^(?:        )?name: (.*)$/m.exec(bloco)?.[1] ?? '';
      const run = /^(?:        )?run: \|\n((?:          .*\n|\s*\n)+)/m.exec(bloco)?.[1] ?? /^(?:        )?run: (.*)$/m.exec(bloco)?.[1];
      if (!run || /ci-sem-dono\.mjs --lote/.test(run)) continue;
      // Quem só publica a saída de uma família (`$SAIDA`) vale por ela.
      const pasta = /^ +SAIDA: \$\{\{ runner\.temp \}\}\/([\w-]+)\//m.exec(bloco)?.[1];
      const familia = /INVARIANTES_FAMILIA: ([\w-]+)/.exec(pasta ? corpo.split(/^      - /m).find((b) => b.includes(`INVARIANTES_SAIDAS: \${{ runner.temp }}/${pasta}\n`)) ?? '' : bloco)?.[1];
      const runner = /^node tools\/eval\/runner\.mjs ([^\n]*)$/.exec(run.trim());
      const base = { job, passo };
      if (runner && !runner[1].includes('--suite')) {
        for (const nome of runner[1].split(/\s+/).filter((p) => !p.startsWith('--'))) saida.push({ ...base, nome, regua: true, comando: doNpm(scripts, nome) });
      } else saida.push({ ...base, nome: passo, comando: run, ...(familia && { familia }) });
    }
  }
  return saida;
}

/* As famílias e as simulações de cada uma, ditas pelo próprio invariants.mjs. */
export function familiasDasInvariantes(plano) {
  const saida = {};
  for (const { familia, sims } of plano.blocos) (saida[familia] ??= { sims: [] }).sims.push(...sims);
  return saida;
}

const semDonoDe = ({ ci, scripts, suites, workflows, excecoes }) => passosSemDono({ suites, scripts, workflows: { ...workflows, 'ci.yml': ci }, excecoes })
  .map((nome) => ({ job: SEM_DONO, passo: 'Passos sem job próprio', nome, regua: true, comando: doNpm(scripts, nome) }));
export const unidades = (lado) => [...unidadesDoCi(lado), ...semDonoDe(lado)];
const chaveDe = (u) => `${u.job}|${u.passo}|${u.nome}`;

/* `antes` e `depois`: { ci, scripts, pacote, suites, workflows, excecoes }. Devolve { completo, motivo, dentro, fora, lotes }. */
export function selecionar({ arquivos, antes, depois, mapa }) {
  const todas = unidades(depois), lotes = [...new Set([...todas.map((u) => u.job)])];
  const fecha = (completo, motivo, porque) => {
    const dentro = todas.filter((u) => completo || porque.has(chaveDe(u))), fora = todas.filter((u) => !dentro.includes(u));
    const vivos = new Set(dentro.map((u) => u.job));
    return { completo, motivo, dentro, fora, porque, lotes: lotes.filter((l) => vivos.has(l)), pulados: lotes.filter((l) => !vivos.has(l)) };
  };
  const tudo = (motivo) => fecha(true, motivo, new Map());
  if (!arquivos.length) return tudo('lista de arquivos vazia');
  const comum = arquivos.find((a) => TODAS.some((re) => re.test(a)));
  if (comum) return tudo(`${comum} muda o ambiente ou a máquina de medir de todos os passos`);
  const porque = new Map(), marca = (u, motivo) => { if (!porque.has(chaveDe(u))) porque.set(chaveDe(u), motivo); };
  for (const campo of new Set([...Object.keys(antes.pacote), ...Object.keys(depois.pacote)])) {
    if (campo !== 'scripts' && JSON.stringify(antes.pacote[campo]) !== JSON.stringify(depois.pacote[campo])) return tudo(`package.json: o campo ${campo} mudou`);
  }
  const deTodos = scriptDeTodos(antes.scripts, depois.scripts);
  if (deTodos) return tudo(`package.json: o script ${deTodos} vale para outros passos`);
  const velhas = new Map(unidades(antes).map((u) => [chaveDe(u), u])), expandeAntes = expansor(antes.scripts), expandeDepois = expansor(depois.scripts);
  for (const u of todas) {
    const velha = velhas.get(chaveDe(u));
    if (!velha || expandeAntes(velha.comando) !== expandeDepois(u.comando)) marca(u, 'passo novo ou com o comando mudado');
    else if (mapa.fecho(u).tudo) marca(u, 'mede o repositório inteiro ou o próprio diff');
  }
  for (const arquivo of arquivos) {
    let conhecido = INERTE.some((re) => re.test(arquivo)) || arquivo === 'package.json';
    for (const u of todas) {
      const motivo = mapa.motivo(u, arquivo);
      if (!motivo) continue;
      marca(u, `${arquivo}: ${motivo}`);
      conhecido ||= !mapa.fecho(u).tudo;
    }
    if (!conhecido) return tudo(`nenhum passo conhece ${arquivo}`);
  }
  return fecha(false, `${arquivos.length} arquivo(s)`, porque);
}

export function relatorio(r) {
  const cabeca = r.completo ? `lotes-do-diff: roda tudo (${r.motivo})` : `lotes-do-diff: ${r.motivo}; ${r.dentro.length} de ${r.dentro.length + r.fora.length} passos rodam`;
  const linhas = [...new Set([...r.lotes, ...r.pulados])].map((l) => `  ${r.lotes.includes(l) ? 'roda ' : 'pula '} ${l}: ${r.dentro.filter((u) => u.job === l).length} de ${[...r.dentro, ...r.fora].filter((u) => u.job === l).length}`);
  return [cabeca, ...linhas].join('\n');
}

/* O que os lotes leem: régua fora do diff (runner e ci-sem-dono) e, no `if:` do ci.yml, passo e lote pulados. */
export const paraOsLotes = (r) => ({ completo: r.completo, motivo: r.motivo, fora: [...new Set(r.fora.filter((u) => u.regua).map((u) => u.nome))].filter((n) => !r.dentro.some((u) => u.regua && u.nome === n)) });

export function saidasDoGitHub(r) {
  const cerca = (nomes) => nomes.map((n) => `[${n}]`).join('');
  const passosVivos = new Set(r.dentro.map((u) => `${u.job}|${u.passo}`));
  const n = r.completo ? LOTES : quantosLotes(r.dentro.filter((u) => u.job === SEM_DONO).map((u) => u.nome));
  return `sem_dono=${JSON.stringify(Array.from({ length: n }, (_, i) => i + 1))}\nlotes_fora=${cerca(r.pulados)}\npassos_fora=${cerca([...new Set(r.fora.filter((u) => !passosVivos.has(`${u.job}|${u.passo}`)).map((u) => u.passo))])}\n`;
}

/* Um lado do diff. As suítes da base entram por data:, porque o módulo da árvore já é o do PR. */
export async function lado(le) {
  const pacote = JSON.parse(le('package.json')), suites = le('tools/eval/suites.mjs');
  const { SUITES } = await import(`data:text/javascript;base64,${Buffer.from(suites).toString('base64')}`);
  return { ci: le(CI), pacote, scripts: pacote.scripts, suites: SUITES, excecoes: JSON.parse(le('tools/eval/ci-sem-dono.json')) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const opcao = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
  const base = opcao('base'), saida = opcao('saida'), gha = opcao('gha'), porque = opcao('porque');
  if (!base) { console.error('uso: node tools/eval/lotes-do-diff.mjs --base=<ref> [--saida=<json>] [--gha=<arquivo>] [--porque=<passo>]'); process.exit(2); }
  const git = (...args) => execFileSync('git', ['-c', 'core.quotePath=false', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const lista = (texto) => texto.split('\0').filter(Boolean);
  const arquivos = lista(git('diff', '--no-renames', '--name-only', '-z', base, 'HEAD'));
  const plano = JSON.parse(execFileSync(process.execPath, [INVARIANTES, '--plano-json'], { encoding: 'utf8' }));
  const le = leitor(), workflows = lerWorkflows(), daBase = (a) => git('show', `${base}:${a}`);
  const depois = { ...await lado(le), workflows }, antes = { ...await lado(daBase), workflows };
  const mapa = criaMapa({ le, scripts: depois.scripts, familias: familiasDasInvariantes(plano), rastreados: lista(git('ls-files', '-z')) });
  const r = selecionar({ arquivos, antes, depois, mapa });
  console.log(relatorio(r));
  if (porque) for (const [chave, motivo] of r.porque) if (chave.endsWith(`|${porque}`)) console.log(`${porque}: ${motivo}`);
  if (saida) writeFileSync(saida, `${JSON.stringify(paraOsLotes(r), null, 2)}\n`);
  if (gha) appendFileSync(gha, saidasDoGitHub(r));
}
