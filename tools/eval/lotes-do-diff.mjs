#!/usr/bin/env node
/* lotes-do-diff.mjs — QUAIS PASSOS DO PR-FAST ESTE PR PODE QUEBRAR?

   POR QUE EXISTE (28/12/2026): o pr-fast rodava os 15 lotes em todo PR, 133 a 176 min de máquina, e a
   fila chegou a 114 min por job. Um PR de mapa refazia arma, personagem e site.

   COMO DECIDE: um passo roda quando o diff toca
     1. o fecho de import dele, inclusive o que entra em public/ e src/;
     2. um arquivo que o texto dele cita, ou uma pasta que ele varre ou monta por nome;
     3. a definição dele no ci.yml, no package.json ou na suíte.
   O mapa carregado sob demanda conta só para quem cita o id dele ou percorre o registro: subir o jogo
   importa os 25 módulos, mas só constrói o que a régua pediu.

   NA DÚVIDA, RODA TUDO: arquivo que nenhum passo alcança e que não está em INERTE, mudança no que
   todos usam (TODAS), lista vazia e qualquer erro. Sem lista, ci.yml e runner rodam tudo.
   Fora do PR para o staging a lista nem é calculada: na main, tudo roda sempre.

   uso: node tools/eval/lotes-do-diff.mjs --base=<ref> [--saida=<json>] [--gha=<arquivo>] [--porque=<passo>] */
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { leitor } from './mutantes-do-diff.mjs';
import { LOTES, passosSemDono, quantosLotes } from './ci-sem-dono.mjs';

export const CI = '.github/workflows/ci.yml';
/* Muda o ambiente ou a máquina de medir de todos os passos. */
export const TODAS = [/^package-lock\.json$/, /^\.github\/actions\//, /^tools\/eval\/(?:runner|lotes-do-diff|fora-do-diff|mutantes-do-diff|ci-sem-dono|sonda-filho)\.mjs$/,
  /^tools\/eval\/lib\/(?:duration-shards|node-minimo)\.mjs$/, /^scripts\/ci\/dist-compartilhado\.mjs$/, /^\.(?:nvmrc|node-version|npmrc)$/];
/* Texto que nada executa. Se um passo o cita, o passo roda do mesmo jeito. */
export const INERTE = [/\.md$/, /^docs\//, /^progress\//, /^\.(?:claude|codex|agents|devcontainer|vscode)\//, /^\.github\/(?:ISSUE_TEMPLATE|PULL_REQUEST_TEMPLATE)/];
/* Fora do pr-fast por definição: outro workflow obrigatório para eles. */
export const SEM_DONO = 'sem-dono';
const FORA_DOS_LOTES = new Set(['setup', 'build', 'dco', 'release', 'autoria-na-main']);

const CODIGO = /\.(?:mjs|js|cjs|ts|astro|py|sh)$/;
const JS = /\.(?:mjs|js|cjs|ts|astro)$/;
const IMPORTA = /(?:\bfrom\s*|\bimport\s*\(?\s*|\bnew URL\(\s*)['"`]((?:\.{1,2})?\/[^'"`$]+)['"`]/g;
const TEM_EXTENSAO = /\.[a-z0-9]{2,5}$/i;
const VARRE = /\breaddir|\bopendir|\bglob\w*\(|ls-files|os\.walk|\brglob\(|\.iterdir\(/;
/* Mede o repositório inteiro ou o próprio diff: vale para qualquer PR, e por isso não prova que conhece arquivo nenhum. */
const MEDE_TUDO = /['"]ls-files['"](?:\s*,\s*['"]-[\w-]+['"])*\s*[\],]\s*[,{)]|\bbase-ref\.mjs['"]|['"]diff['"]\s*,\s*['"]--name/;
/* Quem mede o site montado (dist ou `astro dev`) depende de tudo o que entra no build. */
const MEDE_SITE = /\bdist\/|['"]dist['"]|['"]astro['"]|astro dev|npm run dev/;
const ENTRA_NO_SITE = /^(?:src|public|scripts)\/|^(?:astro\.config\.mjs|borda\.json|tools\/viewmodels\/vm-assets\.manifest\.json|CHANGELOG\.md|tsconfig\.json|vercel\.json|middleware\.js|wrangler[\w.-]*\.toml)$/;
/* Mede o fecho dos outros jobs, que ela calcula: nenhum texto dela diz quais arquivos são. */
const FECHO_ALHEIO = 'tools/eval/portao-gatilho-check.mjs';
const REGISTRO_MAPAS = 'public/js/maps.js';
const ARNES = new Set(['tools/eval/harness.mjs', 'tools/eval/three-node.mjs']);
const PERCORRE_MAPAS = /\bMAP_IDS\b|\bMAPS\b(?!\s*\[\s*['"`])/;

const INVARIANTES = 'tools/eval/invariants.mjs';
const cita1 = (t, palavra) => new RegExp(`\\b${palavra}\\b`).test(t);
const semPrefixo = (p) => p.replace(/^(?:\.{1,2}\/)+/, '').replace(/^\//, '');
const semLinhaDeComentario = (t) => t.split('\n').filter((l) => !/^\s*(?:#|$)/.test(l)).join('\n');
const semComentario = (t) => t.replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, '').replace(/^[ \t]*\/\/.*$/gm, '');

/* Nomes e pastas que um texto cita. `join(RAIZ, 'public', 'js')` e `public\/js` valem como `public/js`. */
export function citacoes(texto) {
  const nomes = new Set(), pastas = new Set();
  const corpo = texto.replace(/\\\//g, '/').replace(/([\w@\].-]+)['"`]\s*[,/]\s*['"`](?=[\w@.[-]+['"`/])/g, (tudo, antes) => (TEM_EXTENSAO.test(antes) ? tudo : `${antes}/`));
  for (const m of corpo.matchAll(/[\p{L}\p{N}_@.+/[\]-]+/gu)) {
    const cru = m[0], fim = m.index + cru.length, seguinte = corpo.slice(fim, fim + 1);
    const t = semPrefixo(cru).replace(/^file:\/+/, '');
    if (!t || t === '/') continue;
    if (TEM_EXTENSAO.test(t) || /^[A-Z]{4,}$/.test(t)) nomes.add(t);
    // `public/img/moeda-${x}.webp`: o que o texto sabe é a pasta.
    if (t === 'public' || t.endsWith('/public')) pastas.add('public');
    const p = seguinte === '$' && !cru.endsWith('/') ? path.posix.dirname(t) : t.replace(/\/+$/, '');
    if (p === '.') continue;
    if (p.includes('/') || cru.endsWith('/') || seguinte === '$' || /^['"`]$/.test(seguinte)) {
      const partes = p.split('/');
      if (cru.endsWith('/') || !TEM_EXTENSAO.test(p)) pastas.add(p);
      else if (partes.length > 1) pastas.add(partes.slice(0, -1).join('/') + '/*');
    }
  }
  return { nomes, pastas };
}

/* O que `npm run x` executa: prex, x e postx. */
const doNpm = (scripts, nome) => [`pre${nome}`, nome, `post${nome}`].map((n) => scripts[n]).filter(Boolean).join(' ; ');
const NA_INSTALACAO = /^(?:pre|post)?(?:install|prepare)$|^prepublish$/;
/* `npm run x` vira o comando de x, até o fim; `npm ci`, os scripts que a instalação dispara. */
const expansor = (scripts) => {
  const expande = (comando, vistos = new Set()) => comando.replace(/npm (?:(?:run(?:-script)?|test)\s+(?:--?[\w-]+\s+)*([\w:.-]+)|ci\b)/g, (tudo, nome) => {
    const dentro = nome ? doNpm(scripts, nome) : Object.keys(scripts).filter((n) => NA_INSTALACAO.test(n)).map((n) => scripts[n]).join(' ; ');
    return !dentro || vistos.has(nome) ? tudo : `${tudo} ; ${expande(dentro, new Set([...vistos, nome]))}`;
  });
  return expande;
};

export function criaMapa({ le = leitor(), scripts, familias = {}, rastreados = [] }) {
  const porNome = new Map();
  for (const a of rastreados) if (CODIGO.test(a) || a.endsWith('.json')) porNome.set(path.posix.basename(a), [...(porNome.get(path.posix.basename(a)) ?? []), a]);
  // `${JS}/game.js` e `join(PASTA, 'game.js')`: a pasta é variável, então vale todo arquivo rastreado com esse fim.
  // Nome solto e repetido (`index.json`, `README.md`) só vale na pasta que o mesmo texto cita, na dele ou na raiz.
  const repetido = new Map();
  for (const a of rastreados) { const n = path.posix.basename(a); repetido.set(n, (repetido.get(n) ?? 0) + 1); }
  const citaArquivo = (c, arquivo, de = '') => {
    const nome = path.posix.basename(arquivo), pasta = path.posix.dirname(arquivo);
    if (c.porNome === undefined) { c.porNome = new Map(); for (const t of c.nomes) { const n = path.posix.basename(t); c.porNome.set(n, [...(c.porNome.get(n) ?? []), t]); } }
    return (c.porNome.get(nome) ?? []).some((t) => (t.includes('/') ? arquivo.endsWith(`/${t}`) || arquivo === t || t.endsWith(`/${arquivo}`)
      : (repetido.get(nome) ?? 0) < 2 || pasta === '.' || pasta === path.posix.dirname(de) || [...c.pastas].some((p) => { const q = p.replace(/\/\*$/, ''); return pasta === q || pasta.endsWith(`/${q}`); })));
  };
  const terminaEm = (fim) => (porNome.get(path.posix.basename(fim)) ?? []).filter((a) => a === fim || a.endsWith(`/${fim}`));
  const textos = new Map(), importa = new Map();
  const texto = (a) => { if (!textos.has(a)) { const t = le(a); textos.set(a, t === null ? null : JS.test(a) ? semComentario(t) : t); } return textos.get(a); };
  const cita = new Map();
  const citaDe = (a) => { if (!cita.has(a)) { const t = texto(a) ?? ''; cita.set(a, { ...citacoes(t), varre: VARRE.test(t), tudo: MEDE_TUDO.test(t) || a === FECHO_ALHEIO, site: JS.test(a) && MEDE_SITE.test(t) }); } return cita.get(a); };

  /* id do mapa -> módulo que o maps.js carrega sob demanda */
  const mapas = new Map();
  for (const m of (texto(REGISTRO_MAPAS) ?? '').matchAll(/(\w+):\s*\(\)\s*=>[^;]*?import\(\s*['"`]\.\/([\w-]+\.js)['"`]/g)) {
    const alvo = `public/js/${m[2]}`;
    mapas.set(m[1], [...(mapas.get(m[1]) ?? []), alvo]);
  }
  const preguicosos = new Set([...mapas.values()].flat());

  const vizinhosDeImport = (a) => {
    const t = texto(a), saida = new Set();
    if (t !== null && JS.test(a)) {
      for (const m of t.matchAll(/['"`]three(?:\/(addons\/[\w./-]+))?['"`]/g)) saida.add(`public/vendor/${m[1] ?? 'three.module.js'}`);
      for (const m of t.matchAll(IMPORTA)) {
        const alvo = m[1].split(/[?#]/)[0];
        const resolvido = alvo.startsWith('/') ? `public${alvo}` : path.posix.join(path.posix.dirname(a), alvo);
        let achou = false;
        for (const c of [resolvido, `${resolvido}.ts`, `${resolvido}.js`, `${resolvido}/index.ts`]) if (le(c) !== null) { achou = true; saida.add(c); break; }
        // Alvo apagado também conta: quem o importa quebrou.
        if (!achou) saida.add(resolvido);
      }
    }
    if (t !== null && a.endsWith('.py')) for (const m of t.matchAll(/^\s*(?:from|import) (\w+)/gm)) saida.add(path.posix.join(path.posix.dirname(a), `${m[1]}.py`));
    return saida;
  };
  const vizinhos = (a) => {
    if (importa.has(a)) return importa.get(a);
    const t = texto(a), saida = vizinhosDeImport(a);
    if (t !== null && CODIGO.test(a) && !a.startsWith('public/')) {
      for (const t of citaDe(a).nomes) {
        const n = path.posix.basename(t);
        if (!CODIGO.test(n)) continue;
        const vizinho = path.posix.join(path.posix.dirname(a), n);
        if (vizinho !== a && le(vizinho) !== null) saida.add(vizinho);
      }
      for (const m of t.matchAll(/(?:\$\{[^{}]+\}\/?|['"`])((?:[\w.-]+\/)*[\w.-]+\.(?:mjs|js|cjs|ts|py|sh))(?:\?[^'"`]*)?['"`]/g)) for (const alvo of terminaEm(semPrefixo(m[1]))) if (alvo !== a) saida.add(alvo);
      // `tests/${nome}.test.mjs`: o nome é um dos literais do mesmo texto.
      for (const m of t.matchAll(/((?:[\w.-]+\/)+)\$\{\w+\}((?:\.[\w-]+)*\.(?:mjs|js|cjs|ts|py|sh))\b/g)) for (const [, nome] of t.matchAll(/['"`]([\w-]+)['"`]/g)) for (const alvo of terminaEm(`${semPrefixo(m[1])}${nome}${m[2]}`)) if (alvo !== a) saida.add(alvo);
      for (const m of t.matchAll(/((?:public|tools|src|scripts|tests)\/[\w./-]+\.(?:mjs|js|cjs|ts|py|sh))\b/g)) if (le(m[1]) !== null) saida.add(path.posix.normalize(m[1]));
    }
    // Lista em JSON que a régua lê é texto dela: os caminhos que estão lá contam.
    if (t !== null && CODIGO.test(a) && !a.startsWith('public/')) for (const m of t.matchAll(/['"`/]([\w.-]+\.json)\b/g)) for (const alvo of terminaEm(m[1])) if (alvo.includes('/') && !alvo.startsWith('public/') && citaArquivo(citaDe(a), alvo, a)) saida.add(alvo);
    importa.set(a, saida);
    return saida;
  };
  const alcance = (raizes, corta) => {
    const vistos = new Set(), fila = [...raizes];
    while (fila.length) {
      const a = fila.pop();
      if (vistos.has(a)) continue;
      vistos.add(a);
      if (le(a) === null) continue;
      for (const v of vizinhos(a)) if (!(corta && a === REGISTRO_MAPAS && preguicosos.has(v))) fila.push(v);
    }
    return vistos;
  };
  const doMapa = new Map([...mapas].map(([id, alvos]) => [id, alcance(alvos, true)]));

  const expande = expansor(scripts);

  /* Cada família do invariants.mjs vale pelas simulações dela e pelo texto dos blocos dela, não pelo arquivo todo. */
  const daFamilia = (familia) => {
    const t = texto(INVARIANTES), { sims } = familias[familia] ?? {};
    if (!t || !sims) throw new Error(`família ${familia} não está no --plano-json do invariants.mjs`);
    const ids = sims.flatMap((s) => /^map-check\[(.*)\]$/.exec(s)?.[1].split(',') ?? []);
    const raizes = sims.map((s) => s.replace(/\[.*$/, '')).map((id) => {
      const arquivo = new RegExp(`'${id}': \\['([\\w.-]+)'`).exec(t)?.[1] ?? `${id}.mjs`;
      if (le(`tools/eval/${arquivo}`) === null) throw new Error(`simulação ${id} sem arquivo conhecido`);
      return `tools/eval/${arquivo}`;
    });
    const blocos = t.split(/^(?=bloco\(|function |const \w+ = |for \()/m).filter((b) => b.startsWith(`bloco('${familia}'`)).join('\n');
    return { raizes, ids: ids.length ? ids : null, blocos };
  };

  const memo = new Map();
  /* Tudo o que o passo alcança: arquivos do fecho, os que são ferramenta (texto conta) e o texto do próprio comando. */
  const fecho = (unidade) => {
    const { comando, familia } = unidade, chave = familia ? `inv:${familia}` : comando;
    if (memo.has(chave)) return memo.get(chave);
    const f = familia ? daFamilia(familia) : null, inteiro = f ? f.blocos : expande(comando);
    const raizes = f ? f.raizes : [...inteiro.matchAll(/[\w./@*-]+\.(?:mjs|js|cjs|py|sh)\b/g)].flatMap((m) => (m[0].includes('*') ? rastreados.filter((a) => path.matchesGlob(a, m[0])) : path.posix.normalize(m[0])));
    const arquivos = alcance(raizes, true);
    if (f) for (const a of [INVARIANTES, ...vizinhosDeImport(INVARIANTES)]) arquivos.add(a);
    const ferramentas = [...arquivos].filter((a) => le(a) !== null && !a.startsWith('public/') && !a.startsWith('src/') && !(f && a === INVARIANTES));
    const proprios = ferramentas.filter((a) => !ARNES.has(a));
    const percorre = !f?.ids && proprios.some((a) => PERCORRE_MAPAS.test(texto(a).replace(/^.*\bimport\b.*$/gm, '')));
    const ids = new Set(f?.ids ?? [...mapas.keys()].filter((id) => cita1(inteiro, id) || proprios.some((a) => cita1(texto(a), id))));
    if (arquivos.has(REGISTRO_MAPAS)) for (const id of mapas.keys()) if (percorre || ids.has(id)) for (const a of doMapa.get(id)) arquivos.add(a);
    const saida = { arquivos, ferramentas, tudo: ferramentas.some((a) => citaDe(a).tudo), site: proprios.find((a) => citaDe(a).site), cita: { ...citacoes(inteiro), varre: !!f && VARRE.test(inteiro) } };
    memo.set(chave, saida);
    return saida;
  };

  const sobPasta = (arquivo, pasta) => arquivo.startsWith(`${pasta}/`) || arquivo.startsWith(`public/${pasta}/`);
  const lembra = (calcula) => {
    const feito = new Map();
    return (a, arquivo) => {
      const chave = `${a}\0${arquivo}`;
      if (!feito.has(chave)) feito.set(chave, calcula(a, arquivo));
      return feito.get(chave);
    };
  };
  const pelaFerramenta = lembra((a, arquivo) => {
    const c = citaDe(a), codigo = CODIGO.test(arquivo);
    if (citaArquivo(c, arquivo, a)) return `${a} cita ${path.posix.basename(arquivo)}`;
    for (const p of c.pastas) {
      const pai = p.endsWith('/*'), pasta = pai ? p.slice(0, -2) : p;
      if (!sobPasta(arquivo, pasta)) continue;
      if (c.varre) return `${a} varre ${pasta}`;
      if (!pai && !codigo && pasta.includes('/')) return `${a} monta caminho em ${pasta}`;
    }
    return '';
  });
  const citadoPeloJogo = lembra((a, arquivo) => {
    if (!a.startsWith('public/') || le(a) === null) return false;
    const c = citaDe(a);
    return citaArquivo(c, arquivo, a) || [...c.pastas].some((p) => !p.endsWith('/*') && p.includes('/') && sobPasta(arquivo, p));
  });
  const proprios = (f) => f.ferramentas.filter((a) => !ARNES.has(a));
  const jsonPublicos = rastreados.filter((a) => a.startsWith('public/') && a.endsWith('.json')), jsonCitados = new Map();
  /* Manifesto de public/ que a régua cita pelo caminho: os arquivos que ele lista ela pode abrir. */
  const jsonDoJogo = (a) => {
    if (!jsonCitados.has(a)) jsonCitados.set(a, CODIGO.test(a) ? jsonPublicos.filter((j) => citaArquivo(citaDe(a), j, a)) : []);
    return jsonCitados.get(a);
  };
  /* Por que este passo depende deste arquivo; '' = não depende. */
  const motivo = (unidade, arquivo) => {
    const f = fecho(unidade);
    if (f.arquivos.has(arquivo)) return 'import';
    // Só a lista de scripts muda sem rodar tudo (selecionar): interessa a quem lê essa lista.
    if (arquivo === 'package.json') return f.ferramentas.find((a) => texto(a).includes('package.json') && /\bscripts\b/.test(texto(a))) ? 'lê os scripts do package.json' : '';
    if (citaArquivo(f.cita, arquivo)) return 'comando cita';
    if (f.cita.varre && [...f.cita.pastas].some((p) => sobPasta(arquivo, p.replace(/\/\*$/, '')))) return 'o bloco varre a pasta';
    for (const a of f.ferramentas) { const m = pelaFerramenta(a, arquivo); if (m) return m; }
    if (ENTRA_NO_SITE.test(arquivo) && f.site) return `${f.site} mede o site montado`;
    if (!CODIGO.test(arquivo) && arquivo.startsWith('public/')) for (const a of proprios(f)) for (const j of jsonDoJogo(a)) if (citaArquivo(citaDe(j), arquivo, j)) return `${a} lê o que ${j} cita`;
    // Quem monta `public/` + um caminho tira o caminho das tabelas do jogo que importa.
    if (CODIGO.test(arquivo) || !arquivo.startsWith('public/')) return '';
    const monta = f.ferramentas.find((a) => citaDe(a).pastas.has('public'));
    const tabela = monta && [...f.arquivos].find((a) => citadoPeloJogo(a, arquivo));
    return tabela ? `${monta} lê o que ${tabela} cita` : '';
  };
  return { fecho, motivo, mapas, doMapa, texto, citaDe };
}

const NOME = /^(?:        )?name: (.*)$/m;
const jobsDoCi = (ci) => [...(ci.split(/^jobs:\n/m)[1] ?? '').matchAll(/^  ([\w-]+):\n([\s\S]*?)(?=^  [\w-]+:\n|(?![\s\S]))/gm)].map(([, job, corpo]) => {
  const [cabeca, ...blocos] = corpo.split(/^      - /m), lote = !FORA_DOS_LOTES.has(job) && /^    needs: setup$/m.test(corpo);
  return { job, corpo, cabeca, passos: blocos.map((bloco) => {
    const run = /^(?:        )?run: \|\n((?:          .*\n|\s*\n)+)/m.exec(bloco)?.[1] ?? /^(?:        )?run: (.*)$/m.exec(bloco)?.[1];
    return { bloco, run, passo: NOME.exec(bloco)?.[1] ?? '', escolhivel: lote && !!run && !/ci-sem-dono\.mjs --lote/.test(run) };
  }) };
});

/* Os passos de cada lote do ci.yml. Um passo do runner vale por cada régua que ele chama. */
export function unidadesDoCi({ ci, scripts }) {
  const saida = [];
  for (const { job, corpo, passos } of jobsDoCi(ci)) {
    for (const { bloco, run, passo, escolhivel } of passos) {
      if (!escolhivel) continue;
      // Quem só publica a saída de uma família (`$SAIDA`) vale por ela.
      const pasta = /^ +SAIDA: \$\{\{ runner\.temp \}\}\/([\w-]+)\//m.exec(bloco)?.[1];
      const familia = /INVARIANTES_FAMILIA: ([\w-]+)/.exec(pasta ? corpo.split(/^      - /m).find((b) => b.includes(`INVARIANTES_SAIDAS: \${{ runner.temp }}/${pasta}\n`)) ?? '' : bloco)?.[1];
      const runner = /^node tools\/eval\/runner\.mjs ([^\n]*)$/.exec(run.trim());
      const base = { job, passo, chave: /passos_fora, '\[(.*?)\]'\)/.exec(bloco)?.[1] ?? passo, bloco: semLinhaDeComentario(bloco) };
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
  .map((nome) => ({ job: SEM_DONO, passo: 'Passos sem job próprio', nome, regua: true, comando: doNpm(scripts, nome), bloco: '' }));
export const unidades = (lado) => [...unidadesDoCi(lado), ...semDonoDe(lado)];
const chaveDe = (u) => `${u.job}|${u.passo}|${u.nome}`;
/* O que não é passo escolhível (gatilho, job, setup, `uses:`), com os comandos do npm abertos: mudou, roda tudo. */
const restoDoCi = ({ ci, scripts }) => expansor(scripts)(semLinhaDeComentario([ci.split(/^jobs:\n/m)[0],
  ...jobsDoCi(ci).flatMap(({ job, cabeca, passos }) => [job, cabeca, ...passos.filter((p) => !p.escolhivel).map((p) => p.bloco)])].join('\n')));
/* Lotes em que um passo saiu ou trocou de lugar: o seguinte pode depender do que ele deixava pronto. */
const lotesMexidos = (antes, depois) => jobsDoCi(depois).filter(({ job, passos }) => {
  const nomes = (lista = []) => lista.map((p) => p.passo || p.bloco.split('\n')[0]);
  const novos = nomes(passos), velhos = nomes(jobsDoCi(antes).find((j) => j.job === job)?.passos);
  return velhos.join('\n') !== novos.filter((n) => velhos.includes(n)).join('\n');
}).map(({ job }) => job);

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
  if (restoDoCi(antes) !== restoDoCi(depois)) return tudo(`${CI} mudou fora dos passos escolhíveis`);
  const porque = new Map(), marca = (u, motivo) => { if (!porque.has(chaveDe(u))) porque.set(chaveDe(u), motivo); };
  for (const campo of new Set([...Object.keys(antes.pacote), ...Object.keys(depois.pacote)])) {
    if (campo !== 'scripts' && JSON.stringify(antes.pacote[campo]) !== JSON.stringify(depois.pacote[campo])) return tudo(`package.json: o campo ${campo} mudou`);
  }
  const velhas = new Map(unidades(antes).map((u) => [chaveDe(u), u])), expandeAntes = expansor(antes.scripts), expandeDepois = expansor(depois.scripts), mexidos = lotesMexidos(antes.ci, depois.ci);
  for (const u of todas) {
    const velha = velhas.get(chaveDe(u));
    if (!velha || velha.bloco !== u.bloco || expandeAntes(velha.comando) !== expandeDepois(u.comando)) marca(u, 'passo novo ou com a definição mudada');
    else if (mexidos.includes(u.job)) marca(u, 'outro passo do lote saiu ou trocou de lugar');
    else if (mapa.fecho(u).tudo) marca(u, 'mede o repositório inteiro ou o próprio diff');
  }
  for (const arquivo of arquivos) {
    let conhecido = INERTE.some((re) => re.test(arquivo)) || arquivo === 'package.json' || arquivo === CI;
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
  // Passo que usa a chave de outro acende essa chave: apagada, o `if:` pularia os dois.
  const passosVivos = new Set(r.dentro.flatMap((u) => [`${u.job}|${u.passo}`, `${u.job}|${u.chave}`]));
  const n = r.completo ? LOTES : quantosLotes(r.dentro.filter((u) => u.job === SEM_DONO).map((u) => u.nome));
  return `sem_dono=${JSON.stringify(Array.from({ length: n }, (_, i) => i + 1))}\nlotes_fora=${cerca(r.pulados)}\npassos_fora=${cerca([...new Set(r.fora.filter((u) => !passosVivos.has(`${u.job}|${u.passo}`)).map((u) => u.passo))])}\n`;
}

/* Um lado do diff. As suítes da base entram por data:, porque o módulo da árvore já é o do PR. */
export async function lado(le, fluxos) {
  const pacote = JSON.parse(le('package.json')), suites = le('tools/eval/suites.mjs');
  const { SUITES } = await import(`data:text/javascript;base64,${Buffer.from(suites).toString('base64')}`);
  return { ci: le(CI), pacote, scripts: pacote.scripts, suites: SUITES, excecoes: JSON.parse(le('tools/eval/ci-sem-dono.json')),
    workflows: Object.fromEntries(fluxos.filter((nome) => nome.endsWith('.yml')).map((nome) => [nome, le(`.github/workflows/${nome}`)])) };
}

/* Cada árvore com os workflows dela: a régua que perdeu o dono neste PR só aparece como nova se a base for lida na base. */
export async function lados({ base, git, le }) {
  const fluxos = (ref) => git('ls-tree', '-z', '--name-only', `${ref}:.github/workflows`).split('\0').filter(Boolean);
  return { antes: await lado((a) => git('show', `${base}:${a}`), fluxos(base)), depois: await lado(le, fluxos('HEAD')) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const opcao = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
  const base = opcao('base'), saida = opcao('saida'), gha = opcao('gha'), porque = opcao('porque');
  if (!base) { console.error('uso: node tools/eval/lotes-do-diff.mjs --base=<ref> [--saida=<json>] [--gha=<arquivo>] [--porque=<passo>]'); process.exit(2); }
  const git = (...args) => execFileSync('git', ['-c', 'core.quotePath=false', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const lista = (texto) => texto.split('\0').filter(Boolean);
  const arquivos = lista(git('diff', '--no-renames', '--name-only', '-z', base, 'HEAD'));
  const plano = JSON.parse(execFileSync(process.execPath, [INVARIANTES, '--plano-json'], { encoding: 'utf8' }));
  const le = leitor(), { antes, depois } = await lados({ base, git, le });
  const mapa = criaMapa({ le, scripts: depois.scripts, familias: familiasDasInvariantes(plano), rastreados: lista(git('ls-files', '-z')) });
  const r = selecionar({ arquivos, antes, depois, mapa });
  console.log(relatorio(r));
  if (porque) for (const [chave, motivo] of r.porque) if (chave.endsWith(`|${porque}`)) console.log(`${porque}: ${motivo}`);
  if (saida) writeFileSync(saida, `${JSON.stringify(paraOsLotes(r), null, 2)}\n`);
  if (gha) appendFileSync(gha, saidasDoGitHub(r));
}
