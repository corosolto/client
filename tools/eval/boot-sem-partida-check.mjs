#!/usr/bin/env node
/* ============================================================================
   boot-sem-partida-check.mjs — QUEM SÓ ABRE O MENU BAIXA A PARTIDA?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O main.js importava o Game no topo. Cada módulo novo do jogo virava um pedido a mais
   antes da splash, e o teto do eval:bootorcamento passou a cobrar da arquitetura o que
   era da carga. A partida desce por `import()`, depois da splash. Basta um caminho para
   ela voltar inteira ao boot, sem erro nenhum.

   COMO MEDE: lê a página, os componentes dela e os módulos com o acorn. Segue o que baixa
   sozinho: import estático, `import()` fora de função, módulo embutido e link de preload.
   O endereço é resolvido como no navegador ('./x.js', '/js/x.js?v=1').

   Cláusulas:
     BP1 nenhum módulo da partida está nesse caminho. A falha mostra quem trouxe quem.
     BP2 o main.js pede cada um deles por `import()` dentro de baixaPartida; sem isso a BP1
         passaria de graça.
     BP3 a busca só sai de dois lugares: do gatilho que espera a splash e os papéis de parede,
         e do lançamento. A ordem executada é de tests/partida-sob-demanda.test.mjs.

   Mutantes, pela ordem da lista em MUTANTES: import volta ao topo; netgame.js estático traz o
   game.js; um módulo do menu pega um nome dele; endereço pela raiz; `import()` solto no topo;
   módulo embutido na página e num componente; link de preload; pedido removido; pedido só em
   comentário; busca antes da splash, direta e por outra promessa; gatilho removido.

   LIMITE: o número de módulos sai escrito e não é teto; pedido e byte são do bootorcamento.

   Uso: node tools/eval/boot-sem-partida-check.mjs [--mutantes]
   ============================================================================ */
import { readFileSync } from 'node:fs';
import { parse } from 'acorn';

const RAIZ = new URL('../../', import.meta.url);
const PAGINA = 'src/pages/index.astro', INICIO = 'main.js';
const SOB_DEMANDA = ['partida-na-tela.js', 'hud-partida.js', 'netgame.js'], PARTIDA = ['game.js', ...SOB_DEMANDA];
const antes = (alvo, novo) => (t) => t.replace(alvo, () => novo + alvo);
const SPLASH = 'if (MOBILE_AUTO) _splashSetReady();\n', GATILHO = '.then(adiantaPartida);';
const MUTANTES = {
  'import-no-main': ['BP1', INICIO, (t) => `import './partida-na-tela.js';\n${t}`],
  'rede-no-main': ['BP1', INICIO, (t) => `import './netgame.js';\n${t}`],
  'import-no-menu': ['BP1', 'lobby-online.js', (t) => `import { sanitizeRounds } from './game.js';\n${t}`],
  'import-pela-raiz': ['BP1', INICIO, (t) => `import '/js/game.js?v=1';\n${t}`],
  'import-solto': ['BP1', INICIO, antes(SPLASH, "void import('./game.js');\n")],
  'embutido-na-pagina': ['BP1', PAGINA, antes('<script type="importmap"', "<script type=\"module\" is:inline>import './js/game.js';</script>\n")],
  'embutido-no-componente': ['BP1', 'src/components/Community.astro', (t) => `${t}\n<script type="module" is:inline>import '/js/hud-partida.js';</script>\n`],
  'preload-na-pagina': ['BP1', PAGINA, antes('<script type="importmap"', '<link rel="modulepreload" href={`/js/game.js?v=${V}-${JS_REV}`} />\n')],
  'preload-aspas-simples': ['BP1', PAGINA, antes('<script type="importmap"', "<link rel='modulepreload' href='/js/game.js' />\n")],
  'sem-pedido': ['BP2', INICIO, (t) => t.replace("import('./partida-na-tela.js')", 'null')],
  'pedido-em-comentario': ['BP2', INICIO, (t) => t.replace("import('./netgame.js')", "null /* import('./netgame.js') */")],
  'antes-da-splash': ['BP3', INICIO, antes(SPLASH, 'adiantaPartida();\n')],
  'outra-promessa': ['BP3', INICIO, antes(SPLASH, 'void Promise.resolve().then(() => adiantaPartida());\n')],
  'sem-gatilho': ['BP3', INICIO, (t) => t.replace(GATILHO, ';')],
};

const lidos = new Map(), arvores = new Map();
const le = (nome) => { if (!lidos.has(nome)) lidos.set(nome, readFileSync(new URL(nome.startsWith('src/') ? nome : `public/js/${nome}`, RAIZ), 'utf8')); return lidos.get(nome); };
const analisa = (fonte, sourceType = 'module') => {
  if (!arvores.has(fonte)) arvores.set(fonte, parse(fonte, { ecmaVersion: 'latest', sourceType, allowReturnOutsideFunction: true }));
  return arvores.get(fonte);
};
/* Visita cada nó com os pais. Função chamada na hora conta como código solto. */
function anda(no, visita, pais = []) {
  if (!no || typeof no.type !== 'string') return;
  visita(no, pais);
  for (const filho of Object.values(no)) for (const n of Array.isArray(filho) ? filho : [filho]) anda(n, visita, [...pais, no]);
}
const ehFuncao = (no) => /Function/.test(no.type);
const emFuncao = (pais) => pais.some((p, i) => ehFuncao(p) && !(pais[i - 1]?.type === 'CallExpression' && pais[i - 1].callee === p));
const endereco = (pedido, base) => {
  if (typeof pedido !== 'string' || !/^[./]/.test(pedido)) return null;
  const { pathname } = new URL(pedido, `http://jogo${base}`);
  return pathname.startsWith('/js/') ? pathname.slice(4) : `..${pathname}`;
};
const descem = new Map();
function baixaSozinho(fonte, base, sourceType) {
  const chave = `${base}\n${fonte}`;
  if (!descem.has(chave)) {
    const estaticos = [], soltos = [];
    anda(analisa(fonte, sourceType), (no, pais) => {
      if (/^(Import|ExportNamed|ExportAll)Declaration$/.test(no.type) && no.source) estaticos.push(endereco(no.source.value, base));
      if (no.type === 'ImportExpression' && !emFuncao(pais)) soltos.push(endereco(no.source.value, base));
    });
    descem.set(chave, { estaticos: estaticos.filter(Boolean), soltos: soltos.filter(Boolean) });
  }
  return descem.get(chave);
}

/* O que a página e os componentes dela pedem: script com endereço, módulo embutido e link. */
function daPagina(fonte) {
  const pedidos = [];
  const componentes = [...fonte(PAGINA).matchAll(/^import \w+ from '\.\.\/(components\/[\w-]+\.astro)';/gm)].map((m) => `src/${m[1]}`);
  for (const arquivo of [PAGINA, ...componentes]) {
    const html = fonte(arquivo).replace(/<!--[\s\S]*?-->/g, '');
    for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/g)) {
      const alvo = /\b(?:src|href)=(?:\{`|"|')([^`"']+)/.exec(tag)?.[1];
      if (alvo && (tag.startsWith('<script') || /\brel=["'](?:modulepreload|preload|prefetch)["']/.test(tag))) pedidos.push([endereco(alvo, '/'), arquivo]);
    }
    for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      const tipo = /\btype=["']([^"']+)/.exec(m[1])?.[1];
      if (/\bsrc=|set:html=/.test(m[1]) || (tipo && tipo !== 'module')) continue;
      const { estaticos, soltos } = baixaSozinho(m[2], '/', tipo || !m[1].includes('is:inline') ? 'module' : 'script');
      for (const nome of [...estaticos, ...soltos]) pedidos.push([nome, `script embutido em ${arquivo}`]);
    }
  }
  return pedidos.filter(([nome]) => nome?.endsWith('.js'));
}

function mede([, alvo, muda] = []) {
  const fonte = (nome) => (nome === alvo ? muda(le(nome)) : le(nome));
  const segue = (sementes, soltos) => {
    const veioDe = new Map(sementes);
    for (const nome of veioDe.keys()) {
      const pede = baixaSozinho(fonte(nome), `/js/${nome}`);
      for (const filho of soltos ? [...pede.estaticos, ...pede.soltos] : pede.estaticos) if (!veioDe.has(filho)) veioDe.set(filho, nome);
    }
    return veioDe;
  };
  const pagina = daPagina(fonte), veioDe = segue(pagina, true);
  const caminho = (nome) => (veioDe.has(nome) ? [...caminho(veioDe.get(nome)), nome] : [nome]);
  const falhas = PARTIDA.filter((nome) => veioDe.has(nome)).map((nome) => `BP1 ${nome} desce antes da splash: ${caminho(nome).join(' > ')}`);
  if (!pagina.some(([nome]) => nome === INICIO) || !veioDe.has('splash-v3.js')) falhas.push('BP1 a página não leva ao main.js e à splash: a régua não sabe medir');

  const usos = { adiantaPartida: [], baixaPartida: [] }, pedidos = [];
  anda(analisa(fonte(INICIO)), (no, pais) => {
    const dono = pais.findLast((p) => (p.type === 'FunctionDeclaration' ? p.id : p.type === 'VariableDeclarator' && ehFuncao(p.init || p) ? p.id : null));
    const pai = pais.at(-1), onde = dono?.id.name || 'solto';
    if (no.type === 'ImportExpression') pedidos.push([endereco(no.source.value, '/js/'), onde]);
    if (no.type === 'Identifier' && Object.hasOwn(usos, no.name) && pai.id !== no && !(pai.shorthand && pai.key === no)) usos[no.name].push([onde, pai, no]);
  });
  for (const nome of SOB_DEMANDA) {
    const donos = pedidos.filter(([p]) => p === nome).map(([, d]) => d);
    if (donos.join() !== 'baixaPartida') falhas.push(`BP2 ${nome} é pedido por import() em [${donos.join(', ')}], e não só em baixaPartida`);
  }
  const gatilhos = usos.adiantaPartida.filter(([onde]) => onde !== '_startGame');
  const [, chamada] = gatilhos[0] || [];
  const espera = chamada?.type === 'CallExpression' && chamada.callee.property?.name === 'then' ? fonte(INICIO).slice(chamada.callee.object.start, chamada.callee.object.end) : '';
  if (gatilhos.length !== 1 || !/menuBackdropSettled/.test(espera) || !/papeisNaTela/.test(espera)) falhas.push(`BP3 a busca antecipada tem ${gatilhos.length} gatilho(s), e o esperado é um, depois da splash e dos papéis de parede`);
  if (usos.adiantaPartida.length - gatilhos.length !== 1) falhas.push('BP3 o lançamento não começa a baixar a partida junto com o preload');
  const quemBaixa = [...new Set(usos.baixaPartida.map(([onde]) => onde))].sort().join(', ');
  if (quemBaixa !== '_startGame, adiantaPartida, solto' || usos.baixaPartida.length !== 3) falhas.push(`BP3 baixaPartida é usada em [${quemBaixa}], ${usos.baixaPartida.length}x: o esperado é a busca, o lançamento e o lobby`);
  return { falhas, total: segue([[INICIO, null]], false).size };
}

const { falhas, total } = mede();
if (process.argv.includes('--mutantes')) {
  for (const [nome, mutante] of Object.entries(MUTANTES)) {
    if (mutante[2](le(mutante[1])) === le(mutante[1])) falhas.push(`o mutante "${nome}" não encaixa em ${mutante[1]}`);
    else if (mede(mutante).falhas.some((f) => f.startsWith(mutante[0]) && !falhas.includes(f))) console.log(`  mutante "${nome}": ${mutante[0]} acendeu`);
    else falhas.push(`mutante "${nome}" não acendeu ${mutante[0]}: régua cega`);
  }
}
for (const f of falhas) console.log(`  \x1b[31m✗\x1b[0m ${f}`);
console.log(`  ${total} módulos estáticos a partir do ${INICIO}`);
if (falhas.length) process.exit(1);
console.log('  \x1b[32m✓\x1b[0m a partida não desce com o menu');
