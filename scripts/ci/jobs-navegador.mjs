/* Quais jobs de navegador o diff de um PR não alcança.

   A saída diz quem PULA (`fora`), nunca quem roda: vazia, ausente ou com erro, todos rodam. O arquivo que
   nenhuma regra abaixo conhece também roda todos. Regras e limites: docs/docs/quality-gates.md. */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TODAS, INERTE, criaMapa } from '../../tools/eval/mapa-de-dependencia.mjs';
import { leitor, scriptMudou } from '../../tools/eval/mutantes-do-diff.mjs';
import { GATILHOS, casa, lerLista, pacoteRelevante } from './gatilho.mjs';

/* Rodam sempre que o gatilho acorda: provam que o jogo abre, com qualquer arquivo quebrado. */
export const SEMPRE = { portao: ['decide', 'portao', 'portao-core'], smoke: ['decide', 'smoke'] };

/* Só o preview publicado difere do servidor de desenvolvimento nestes arquivos. */
const SO_NO_PREVIEW = /^(?:src\/|tests\/smoke\/|tools\/cf\/|scripts\/|public\/sw\.js$|[^/]+$)/;

/* Arquivo do jogo -> jobs que abrem o jogo mas não medem o que ele faz. O job que cita o arquivo roda assim mesmo, e
   a regra só vale se quem importa o arquivo não percebe a mudança: ver `mesmaSuperficie`. */
export const NAO_MEDEM = [
  { nome: 'arma na mão, em primeira pessoa', jobs: ['portao-passe', 'sertao', 'chat-desktop'],
    arquivos: /^public\/js\/(?:(?:authoredvm|vm[\w-]*|fparms|meleevm|glove-skin-stage|mira-lente|recoil)\.js$|data\/(?:vm\w*|oticas|foregrips|punhos|fp-maos|glove-skin-definitions)\.js$)/ },
  { nome: 'corpo e arma em terceira pessoa', jobs: ['sertao', 'chat-desktop'],
    arquivos: /^public\/js\/(?:porte[\w-]*|troca3p|handik|data\/cabecas-hitbox)\.js$/ },
  { nome: 'luz e materiais', jobs: ['portao-passe', 'chat-desktop'],
    arquivos: /^public\/js\/(?:bloom|look|relevo|water|luz-[\w-]+)\.js$/ },
  { nome: 'telas do lobby e do placar', jobs: ['portao-praca', 'portao-render', 'sertao'],
    arquivos: /^public\/(?:js\/(?:tp\/[\w-]+|passe[\w-]*|placar|login-prompt)\.js|css\/tp\/[\w-]+\.css)$/ },
];

const NO_MAPA = 'public/js/maps.js', INDICE = 'public/js/data/assetver.js', SERVIDOR = 'node tools/eval/serve.mjs', JOGO = 'node public/js/main.js';
/* Lê a própria pasta de saída; os `js/…` que cita são imports, não varredura. */
const NAO_VARRE = new Set(['tools/eval/map-fauna-curated-collector.mjs']);
const PERCORRE = /\bMAP_IDS\b|\bObject\.\w+\(\s*MAPS\b|\bof MAPS\b/;

/* O que os outros módulos veem de um arquivo: os imports dele e os nomes que ele exporta. null = não sei ler. */
export function superficie(texto) {
  const limpo = texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1'), achados = [];
  const PADROES = [
    /^[ \t]*import\b(?!\s*[(.])[^;'"]*(?:'[^'\n]*'|"[^"\n]*")/gm,
    /^[ \t]*export\s*(?:\{[^}]*\}|\*(?:\s*as\s+[\w$]+)?)(?:\s*from\s*(?:'[^'\n]*'|"[^"\n]*"))?/gm,
    /^[ \t]*export\s+default\b/gm,
    /^[ \t]*export\s+(?:async\s+)?(?:function\s*\*?|class)\s*[\w$]+/gm,
    /\bimport\s*\([^)]*\)/g, /\bimport\.meta\b/g,
  ];
  for (const padrao of PADROES) for (const [trecho] of limpo.matchAll(padrao)) achados.push(trecho.replace(/\s+/g, ' ').trim());
  for (const m of limpo.matchAll(/^[ \t]*export\s+(?:const|let|var)\s/gm)) {
    const nomes = declarados(limpo.slice(m.index + m[0].length));
    if (!nomes) return null;
    achados.push(`export ${nomes.join(', ')}`);
  }
  /* Um export ou import que nenhum padrão leu, como o do meio da linha, deixa a superfície desconhecida. */
  const semTexto = limpo.replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, "''"), conta = (re, onde) => [...onde.matchAll(re)].length;
  const DE_LINHA = /^(?:export|import)\b/gm;
  if (conta(DE_LINHA, texto) !== conta(DE_LINHA, limpo) || conta(/(?<![\w$.])(?:export|import)\b(?!\s*:)/g, semTexto) !== achados.length) return null;
  return achados.sort().join('\n');
}

/* Nomes de `a = 1, b = 2;`, sem se perder no que está dentro de colchetes, texto ou parênteses. */
function declarados(resto) {
  const nomes = [];
  let fundo = 0, espera = true;
  for (let i = 0; i < resto.length; i++) {
    const c = resto[i];
    if (c === "'" || c === '"' || c === '`') {
      for (i += 1; i < resto.length && resto[i] !== c; i++) if (resto[i] === '\\') i += 1;
    } else if ('([{'.includes(c)) { if (espera) return null; fundo += 1; }
    else if (')]}'.includes(c)) fundo -= 1;
    else if (fundo === 0 && c === ',') espera = true;
    else if (fundo === 0 && c === ';') return nomes;
    else if (fundo === 0 && c === '\n' && !espera && /^\s*(?:export|import|const|let|var|function|class|async function|if|for)\b|^\s*$/.test(resto.slice(i + 1).split('\n').find((l) => l.trim()) ?? '')) return nomes;
    else if (espera && /[\w$]/.test(c)) { const [nome] = /^[\w$]+/.exec(resto.slice(i)); nomes.push(nome); i += nome.length - 1; espera = false; }
  }
  return fundo === 0 && !espera ? nomes : null;
}

/* `antes` e `depois` são o texto do arquivo em cada lado; null quando ele não existe ali. */
export function mesmaSuperficie(antes, depois) {
  if (antes === null || depois === null) return false;
  const s = superficie(depois);
  return s !== null && s === superficie(antes);
}

/* job -> comandos que ele roda, sem o servidor comum a todos. Quem chama o lote-navegador.mjs roda as réguas da lista dele. */
export function comandosDosJobs(workflow) {
  const jobs = new Map(), doLote = Object.keys(JSON.parse(readFileSync('tools/eval/ci-navegador.json', 'utf8')));
  for (const [, job, corpo] of workflow.split(/^jobs:\n/m)[1].matchAll(/^ {2}([\w-]+):\n([\s\S]*?)(?=^ {2}[\w-]+:\n|(?![\s\S]))/gm)) {
    const texto = corpo.replace(/^\s*#.*$/gm, '').replace(/node tools\/eval\/mutantes-do-diff\.mjs --base\S*.*$/gm, '').replace(/node tools\/eval\/mutantes-do-diff\.mjs --roda /g, 'npm run ')
      .replace(/node tools\/eval\/lote-navegador\.mjs/g, () => `${doLote.map((passo) => `npm run ${passo}`).join('\n')}\n`);
    jobs.set(job, [...texto.matchAll(/npm run [\w:.-]+|node tools\/[^\n|&;]+|npx playwright test[^\n]*/g)].map((m) => m[0]).filter((c) => !/npm run (?:eval:serve|dev)$/.test(c)));
  }
  return jobs;
}

/* Quem abre o jogo sem `?map=` cai no mapa padrão ou no seguinte da rotação. */
export function mapasSemEscolha(fonte) {
  const padrao = /DEFAULT_MAP = '(\w+)'/.exec(fonte)?.[1];
  const parados = [...(/MAPAS_PARADOS = new Set\(\[([\s\S]*?)\]\)/.exec(fonte)?.[1] ?? '').matchAll(/'(\w+)'/g)].map((m) => m[1]);
  const fila = [...fonte.matchAll(/^ {2}(\w+): \{ name:/gm)].map((m) => m[1]).filter((id) => !parados.includes(id));
  if (!padrao || !fila.includes(padrao)) throw new Error('maps.js sem mapa padrão legível');
  return [padrao, fila[(fila.indexOf(padrao) + 1) % fila.length]];
}

/* Página de arnês que a ferramenta abre no lugar do jogo: os módulos que o HTML dela importa, e os que a ferramenta
   importa por dentro dela. null = abre o jogo. */
function raizesDaPagina(texto, mapa) {
  const paginas = [...new Set([...texto.matchAll(/([\w-]+\.html)\b/g)].map((m) => `public/${m[1]}`))];
  if (!paginas.length || /goto\(\s*[`'"][^`'"]*?\/(?:\?|[`'"])/.test(texto) || paginas.some((p) => mapa.texto(p) === null)) return null;
  const importados = (t) => [...t.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"`]\.?\/(js\/[\w/.-]+\.js)/g)].map((m) => `public/${m[1]}`);
  return [...importados(texto), ...paginas.flatMap((p) => [p, ...importados(mapa.texto(p))])];
}

export function criaSelecao({ alvo, workflow, mapa, rastreados }) {
  const alcance = (comando) => mapa.fecho({ comando }).arquivos;
  const doServidor = alcance(SERVIDOR), estatico = alcance(JOGO), semEscolha = mapasSemEscolha(mapa.texto(NO_MAPA));
  const deMapa = new Set([...mapa.doMapa.values()].flatMap((s) => [...s]));
  const doJogo = [...new Set([...estatico, ...deMapa])].filter((a) => a.startsWith('public/js/') && a !== INDICE);
  const listas = rastreados.filter((a) => /^public\/.*\.json$/.test(a));
  /* Módulos por onde o arquivo entra: ele mesmo, quem o cita e quem lê a lista que o cita. null = não dá para saber. */
  const porOnde = (arquivo, fila = []) => {
    if (/\.(?:m?js|html|css)$/.test(arquivo)) return /^public\/js\//.test(arquivo) ? [arquivo] : null;
    const delas = listas.filter((a) => a !== arquivo && !fila.includes(a) && mapa.citadoPeloJogo(a, arquivo)).map((a) => porOnde(a, [...fila, arquivo]));
    const quem = [...doJogo.filter((a) => mapa.citadoPeloJogo(a, arquivo)), ...delas.flat()];
    return quem.length && !quem.includes(null) ? [...new Set(quem)] : null;
  };
  const jobs = new Map([...comandosDosJobs(workflow)].filter(([job]) => !SEMPRE[alvo].includes(job)).map(([job, comandos]) => {
    if (!comandos.length) throw new Error(`job ${job} sem comando conhecido`);
    const ferramentas = mapa.fecho({ comando: comandos.join(' ; ') }).ferramentas.filter((a) => !doServidor.has(a) && !a.startsWith('node_modules/'));
    const texto = ferramentas.map((a) => mapa.texto(a)).join('\n'), raizes = raizesDaPagina(texto, mapa);
    const mapas = new Set([...mapa.mapas.keys()].filter((id) => PERCORRE.test(texto) || new RegExp(`\\b${id}\\b`).test(texto)));
    if (!mapas.size || [...texto.matchAll(/\.goto\(.*/g)].some(([l]) => !/[?&]map=/.test(l)) && !raizes) for (const id of semEscolha) mapas.add(id);
    const modulos = new Set([...(raizes ? [...raizes, ...alcance(raizes.map((r) => `node ${r}`).join(' ; '))] : estatico), ...[...mapas].flatMap((id) => [...mapa.doMapa.get(id)])]);
    return [job, { ferramentas, mapas, modulos }];
  }));
  const todos = [...jobs.keys()];
  const cita = (job, arquivo) => { const f = jobs.get(job).ferramentas; return f.includes(arquivo) ? 'é dele' : f.map((a) => { const m = mapa.pelaFerramenta(a, arquivo); return NAO_VARRE.has(a) && / varre /.test(m) ? '' : m; }).find(Boolean) ?? ''; };

  /* Jobs que este arquivo não alcança, com o motivo. Sem regra que sirva, a lista é vazia. */
  const pulam = (arquivo, regraVale = () => false) => {
    if ([...TODAS, /^scripts\/ci\//].some((re) => re.test(arquivo)) || doServidor.has(arquivo)) return { motivo: 'muda a esteira ou o servidor', jobs: [] };
    if (/^(?:tools|tests)\//.test(arquivo)) {
      const semUso = todos.filter((j) => !cita(j, arquivo));
      return semUso.length < todos.length ? { motivo: 'ferramenta de outro job', jobs: semUso } : { motivo: 'ferramenta sem dono conhecido', jobs: [] };
    }
    const quem = (/^public\//.test(arquivo) && porOnde(arquivo)) || [];
    const escrita = NAO_MEDEM.find((r) => r.arquivos.test(arquivo)), regra = escrita && regraVale(arquivo) ? escrita : undefined;
    const conhecido = quem.length > 0 && quem.every((a) => estatico.has(a) || deMapa.has(a));
    const dispensa = todos.filter((j) => (conhecido && !quem.some((a) => jobs.get(j).modulos.has(a)) && !cita(j, arquivo))
      || (regra?.jobs.includes(j) && !/ cita |é dele/.test(cita(j, arquivo))));
    return { motivo: !conhecido && !regra ? 'sem regra' : regra?.nome ?? `${escrita ? 'mudou imports ou exports; ' : ''}` + `entra por ${quem.length > 3 ? `${quem.length} módulos` : quem.map((a) => a.slice(10)).join(', ')}`, jobs: dispensa };
  };
  const passos = new Map([...comandosDosJobs(workflow)].map(([job, comandos]) => [job, comandos.map((c) => /^npm run ([\w:.-]+)/.exec(c)?.[1]).filter(Boolean)]));
  return { jobs, cita, pulam, passos };
}

/* O índice gerado muda junto com cada asset: vale pelos assets das linhas trocadas. null = mudou mais que linhas. */
export function assetsDoIndice(antes, depois) {
  const linhas = (t) => new Set(t.split('\n')), a = linhas(antes), d = linhas(depois);
  const trocadas = [...[...a].filter((l) => !d.has(l)), ...[...d].filter((l) => !a.has(l))].map((l) => /^ {2}"([^"]+)": "[0-9a-f]+",$/.exec(l)?.[1]);
  return trocadas.length && trocadas.every(Boolean) ? [...new Set(trocadas)].map((c) => `public/${c}`) : null;
}

/* `relevantes` são os arquivos que acordam o gatilho; o resto do PR não chega ao navegador. */
export function selecionarJobs({ alvo, arquivos, selecao, pacoteMuda = () => true, indice = () => null, regraVale }) {
  const doIndice = arquivos.includes(INDICE) ? indice() : null;
  const relevantes = [...new Set(doIndice ? [...arquivos.filter((a) => a !== INDICE), ...doIndice] : arquivos)].filter((a) => (a === 'package.json' ? pacoteMuda() : casa(alvo, a) && !INERTE.some((re) => re.test(a))));
  if (!relevantes.length) return { fora: [], porArquivo: [] };
  const porArquivo = relevantes.map((a) => ({ arquivo: a, ...selecao.pulam(a, regraVale) }));
  const fora = [...selecao.jobs.keys()].filter((j) => porArquivo.every((r) => r.jobs.includes(j)));
  if (alvo === 'smoke' && selecao.jobs.has('smoke-cf') && !fora.includes('smoke-cf') && !relevantes.some((a) => SO_NO_PREVIEW.test(a))) fora.push('smoke-cf');
  return { fora, porArquivo };
}

/* Algum passo do job, com o pre, o post e os `npm run` aninhados, mudou no package.json? */
export const passoMudou = (job, selecao, antes, depois) => selecao.passos.get(job).some((passo) => scriptMudou(passo, antes, depois));

/* O mutante prova a régua: só muda de veredito com ela, com o comando dela ou com o arquivo que ele quebra. */
export function mutantesDe(job, { arquivos, selecao, comandoMuda = () => true }) {
  return (arquivos.includes('package.json') && comandoMuda()) || arquivos.some((a) => TODAS.some((re) => re.test(a)) || /^scripts\/ci\//.test(a) || selecao.cita(job, a));
}

export const comoSaida = (fora) => fora.map((j) => `[${j}]`).join('');

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
export function selecaoDaArvore(alvo) {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
  const rastreados = git('ls-files', '-z').split('\0').filter(Boolean), mapa = criaMapa({ le: leitor(), scripts, rastreados });
  return criaSelecao({ alvo, workflow: readFileSync(GATILHOS[alvo].workflow, 'utf8'), mapa, rastreados });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const alvo = process.argv[2], arquivos = lerLista(readFileSync(0, 'utf8'));
  const { BASE, HEAD } = process.env, base = git('merge-base', BASE, HEAD).trim(), nos = (caminho) => [base, HEAD].map((r) => git('show', `${r}:${caminho}`));
  const nosOuNada = (caminho) => [base, HEAD].map((r) => (git('ls-tree', '--name-only', r, '--', caminho).trim() ? git('show', `${r}:${caminho}`) : null));
  const selecao = selecaoDaArvore(alvo), comandoMuda = (job) => passoMudou(job, selecao, ...nos('package.json').map((t) => JSON.parse(t).scripts));
  const so = process.argv.find((a) => a.startsWith('--comando-igual='))?.split('=')[1];
  if (so) process.exit(!arquivos.includes('package.json') || !comandoMuda(so) ? 0 : 1);
  const r = selecionarJobs({ alvo, arquivos, selecao, pacoteMuda: () => !!pacoteRelevante(alvo, ...nos('package.json')), indice: () => assetsDoIndice(...nos(INDICE)), regraVale: (a) => mesmaSuperficie(...nosOuNada(a)) });
  for (const p of r.porArquivo) console.error(`${p.arquivo}: ${p.motivo}${p.jobs.length ? `; dispensa ${p.jobs.join(' ')}` : ''}`);
  console.error(`${alvo}: ${r.fora.length ? `pulam ${r.fora.join(' ')}` : 'rodam todos'}`);
  console.log(`fora=${comoSaida(r.fora)}`);
  if (alvo === 'portao' && !mutantesDe('portao-passe', { arquivos, selecao, comandoMuda: () => comandoMuda('portao-passe') })) console.log('lotes_passe=["medicao"]');
}
