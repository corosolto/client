/* O que cada passo alcança: import, citação, pasta varrida e mapa sob demanda. Usam: lotes-do-diff.mjs
   (passos do pr-fast) e scripts/ci/jobs-navegador.mjs (jobs de navegador). */
import path from 'node:path';
import { leitor } from './mutantes-do-diff.mjs';

/* Muda o ambiente ou a máquina de medir de todos os passos. */
export const TODAS = [/^package-lock\.json$/, /^\.github\/(?:actions|workflows)\//, /^tools\/eval\/(?:runner|lotes-do-diff|mapa-de-dependencia|fora-do-diff|mutantes-do-diff|ci-sem-dono|sonda-filho)\.mjs$/,
  /^tools\/eval\/lib\/(?:duration-shards|node-minimo)\.mjs$/, /^scripts\/ci\/dist-compartilhado\.mjs$/, /^\.(?:nvmrc|node-version|npmrc)$/];
/* Texto que nada executa. Se um passo o cita, o passo roda do mesmo jeito. */
export const INERTE = [/\.md$/, /^docs\//, /^progress\//, /^\.(?:claude|codex|agents|devcontainer|vscode)\//, /^\.github\/(?:ISSUE_TEMPLATE|PULL_REQUEST_TEMPLATE)/];

const CODIGO = /\.(?:mjs|js|cjs|ts|astro|py|sh)$/;
const JS = /\.(?:mjs|js|cjs|ts|astro)$/;
const IMPORTA = /(?:\bfrom\s*|\bimport\s*\(?\s*|\bnew URL\(\s*)['"`]((?:\.{1,2})?\/[^'"`$]+)['"`]/g;
const TEM_EXTENSAO = /\.[a-z0-9]{2,5}$/i;
const VARRE = /\breaddir|\bopendir|\bglob\w*\(|ls-files|git grep|os\.walk|\brglob\(|\.iterdir\(/;
/* Mede o repositório inteiro ou o próprio diff: vale para qualquer PR, e por isso não prova que conhece arquivo nenhum. */
const MEDE_TUDO = /['"]ls-files['"](?:\s*,\s*['"]-[\w-]+['"])*\s*[\],]\s*[,{)]|\bbase-ref\.mjs['"]|['"]diff['"]\s*,\s*['"]--name/;
/* `function anda(dir) { readdirSync(dir) }` chamada com a raiz do checkout também mede o repositório inteiro. */
const andaNaRaiz = (t) => [...t.matchAll(/^const (\w+) = process\.cwd\(\);/gm)].some(([, raiz]) => [...t.matchAll(new RegExp(`\\b(\\w+)\\(${raiz}\\)`, 'g'))]
  .some(([, f]) => new RegExp(`^function\\*? ${f}\\([^\\n]*\\n(?:(?!\\}).*\\n)*?.*\\breaddir`, 'm').test(t)));
/* Quem mede o site montado (dist ou `astro dev`) depende de tudo o que entra no build. */
const MEDE_SITE = /\bdist\/|['"]dist['"]|['"]astro['"]|astro dev|npm run dev/;
const ENTRA_NO_SITE = /^(?:src|public|scripts)\/|^(?:astro\.config\.mjs|borda\.json|tools\/viewmodels\/vm-assets\.manifest\.json|CHANGELOG\.md|tsconfig\.json|vercel\.json|middleware\.js|wrangler[\w.-]*\.toml)$/;
/* Mede o fecho dos outros jobs, que ela calcula: nenhum texto dela diz quais arquivos são. */
const FECHO_ALHEIO = 'tools/eval/portao-gatilho-check.mjs';
const REGISTRO_MAPAS = 'public/js/maps.js', CENAS = 'public/js/mapas/cenas.js';
const ARNES = new Set(['tools/eval/harness.mjs', 'tools/eval/three-node.mjs']);
const PERCORRE_MAPAS = /\bMAP_IDS\b|\bMAPS\b(?!\s*\[\s*['"`])/;

export const INVARIANTES = 'tools/eval/invariants.mjs';
const cita1 = (t, palavra) => new RegExp(`\\b${palavra}\\b`).test(t);
const semPrefixo = (p) => p.replace(/^(?:\.{1,2}\/)+/, '').replace(/^\//, '');
const semComentario = (t) => t.replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, '').replace(/^[ \t]*\/\/.*$/gm, '');

/* Diz, em ordem crescente de posição, se o colchete ou parêntese aberto mais perto é uma lista. */
const leitorDeListas = (t) => {
  const abertos = [];
  let i = 0;
  return (ate) => {
    for (; i < ate; i++) if (t[i] === '(' || t[i] === '[') abertos.push(t[i]); else if (t[i] === { '(': ')', '[': ']' }[abertos.at(-1)]) abertos.pop();
    return abertos.at(-1) === '[';
  };
};
/* Nomes e pastas que um texto cita. `join(RAIZ, 'public', 'js')` e `public\/js` valem como `public/js`;
   `['src', 'public/js']` e `git grep x -- src public/js` valem também como cada item sozinho. */
export function citacoes(texto) {
  const nomes = new Set(), pastas = new Set(), limpo = texto.replace(/\\\//g, '/'), emLista = leitorDeListas(limpo), itens = [];
  const junto = limpo.replace(/([\w@\].-]+)['"`]\s*[,/]\s*['"`](?=[\w@.[-]+['"`/])/g, (tudo, antes, em) => {
    if (TEM_EXTENSAO.test(antes)) return tudo;
    const depois = em + tudo.length;
    if (emLista(em)) itens.push(/[^'"`\n]*$/.exec(limpo.slice(Math.max(0, em - 200), em + antes.length))[0], /^[^'"`\n]*/.exec(limpo.slice(depois, depois + 200))[0]);
    return `${antes}/`;
  });
  for (const m of limpo.matchAll(/\bgit (?:grep|ls-files|ls-tree)\b[^\n]*? -- ([\w./ -]+)/g)) itens.push(...m[1].trim().split(/\s+/));
  const corpo = [junto, ...itens.map((i) => `'${i}'`)].join('\n');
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
export const doNpm = (scripts, nome) => [`pre${nome}`, nome, `post${nome}`].map((n) => scripts[n]).filter(Boolean).join(' ; ');
/* `npm run x` vira o comando de x, até o fim. */
export const expansor = (scripts) => {
  const expande = (comando, vistos = new Set()) => comando.replace(/npm (?:run(?:-script)?|test)\s+(?:--?[\w-]+\s+)*([\w:.-]+)/g, (tudo, nome) => {
    if (vistos.has(nome) || !doNpm(scripts, nome)) return tudo;
    return `${tudo} ; ${expande(doNpm(scripts, nome), new Set([...vistos, nome]))}`;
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
  const citaDe = (a) => { if (!cita.has(a)) { const t = texto(a) ?? ''; cita.set(a, { ...citacoes(t), varre: VARRE.test(t), tudo: MEDE_TUDO.test(t) || andaNaRaiz(t) || a === FECHO_ALHEIO, site: JS.test(a) && MEDE_SITE.test(t) }); } return cita.get(a); };

  /* id do mapa -> módulo que o registro carrega sob demanda */
  const mapas = new Map();
  for (const registro of [REGISTRO_MAPAS, CENAS]) for (const m of (texto(registro) ?? '').matchAll(/(\w+):\s*\(\)\s*=>[^;]*?import\(\s*['"`]\.\/([\w/-]+\.js)['"`]/g)) {
    const alvo = path.posix.join(path.posix.dirname(registro), m[2]);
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
      for (const v of vizinhos(a)) if (!(corta && (a === REGISTRO_MAPAS || a === CENAS) && preguicosos.has(v))) fila.push(v);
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
    // O bloco vai até o `});` dele: função declarada lá dentro não o termina.
    const blocos = [...t.matchAll(/^bloco\('([\w-]+)'[\s\S]*?^\}(?:, \{.*\})?\);$/gm)].filter((b) => b[1] === familia).map((b) => b[0]).join('\n');
    const executa = [...blocos.matchAll(/'(tools\/eval\/[\w./-]+\.mjs)'/g)].map((m) => m[1]).filter((a) => le(a) !== null);
    return { raizes: [...raizes, ...executa], ids: ids.length ? ids : null, blocos };
  };

  const memo = new Map();
  /* Tudo o que o passo alcança: arquivos do fecho, os que são ferramenta (texto conta) e o texto do próprio comando. */
  const fecho = (unidade) => {
    const { comando, familia } = unidade, chave = `${familia ?? ''}\0${comando}`;
    if (memo.has(chave)) return memo.get(chave);
    const f = familia ? daFamilia(familia) : null, chama = f ? expande(comando).replaceAll(INVARIANTES, '') : expande(comando), inteiro = f ? `${f.blocos}\n${chama}` : chama;
    const raizes = [...(f?.raizes ?? []), ...[...chama.matchAll(/[\w./@*-]+\.(?:mjs|js|cjs|py|sh)\b/g)].flatMap((m) => (m[0].includes('*') ? rastreados.filter((a) => path.matchesGlob(a, m[0])) : path.posix.normalize(m[0])))];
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
  // `new URL(`./fichas/${id}.json`, import.meta.url)`: a pasta é relativa ao arquivo que escreve isso.
  const pastasRelativas = new Map();
  const relativas = (a) => {
    if (!pastasRelativas.has(a)) pastasRelativas.set(a, [...texto(a).matchAll(/\bnew URL\(\s*`(\.{1,2}\/[^`$]*)\/[^`/$]*\$\{/g)].map((m) => path.posix.join(path.posix.dirname(a), m[1])).filter((p) => !/^\.{1,2}(?:\/|$)/.test(p)));
    return pastasRelativas.get(a);
  };
  const pelaFerramenta = lembra((a, arquivo) => {
    const c = citaDe(a), codigo = CODIGO.test(arquivo);
    if (citaArquivo(c, arquivo, a)) return `${a} cita ${path.posix.basename(arquivo)}`;
    for (const p of [...c.pastas, ...relativas(a)]) {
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
  return { fecho, motivo, pelaFerramenta, citadoPeloJogo, mapas, doMapa, texto, citaDe };
}
