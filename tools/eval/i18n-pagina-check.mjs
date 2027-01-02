/* i18n-pagina-check.mjs — TEXTO DO JOGO SEM INGLÊS
   Quem abre em inglês via 211 textos em português: 185 na página do jogo e 26 em `tr('…')`.
   A régua lê o HTML e o código como o jogo lê (nó de texto exato, espaço normalizado, atributos
   placeholder/title/aria-label) e cobra entrada no DICT de i18n.js.
   IP-ORDEM: os módulos rodam na ordem do documento. Entrada de página (`<script src>` no index.astro ou
   num componente usado nele) cujo grafo de imports contém i18n.js só pode vir DEPOIS da primeira entrada
   que monta o idioma (chama montarIdioma no topo). Antes disso quem lê tr() no boot (community.js) fica
   PT em quem joga em inglês. Entrada `async` com i18n no grafo é ordem indeterminada.
   Uso: node tools/eval/i18n-pagina-check.mjs [--self-test | --mutante=<nome>] */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';
import { paginaDoJogo } from './lib/pagina-do-jogo.mjs';

const RAIZ = new URL('../../', import.meta.url);
const le = (p) => readFileSync(new URL(p, RAIZ), 'utf8');
const norm = (s) => s.replace(/\s+/g, ' ').trim();

/* Fica igual nos dois idiomas: marca, tecla, termo do jogo. Frase não entra aqui. */
const IGUAIS = new Set(['LOBBY', 'ENTER', 'ONLINE', 'Online', 'offline', 'SINGLEPLAYER', 'MULTIPLAYER', 'BETA', 'BUG', 'DISCORD', 'GITHUB ISSUES', 'TELEGRAM', 'WHATSAPP', 'GitHub', 'DOCS ↗', 'ESC', 'ESC ✕',
  'MOUSE', 'MOUSE 2', 'SHIFT', 'SHIFT + N', 'ALT + MOUSE', 'TAB', 'BR-XXXX', 'Normal', 'MeApoia / Pix', 'VS BOTS', 'Solo', 'BOT', 'Party', 'AWP "DELIBERADOR"', 'CORO SOLTO', 'SESSÃO DA TRETA', 'seu@email.com',
  'FEEDBACK', 'Feedback', 'SINGLE PLAYER', 'SOLO', 'Docs', 'Issues', 'Changelog', 'ROUNDS', 'ARENA', 'SCROLL · ZOOM', 'Magenta', 'CHAT', 'CAPTURE THE FLAG', 'CREEPYPASTA', 'online', 'Lobby']);

const MUTANTES = {
  'sem-entrada': (e) => ({ ...e, i18n: troca(e.i18n, "'Ver perfil':", "'Ver perfil (apagado)':") }),
  'pagina-nova': (e) => ({ ...e, pagina: troca(e.pagina, '</body>', '<p>Texto novo que ninguém traduziu</p></body>') }),
  'atributo-novo': (e) => ({ ...e, pagina: troca(e.pagina, '</body>', '<button title="Dica sem tradução">x</button></body>') }),
  'codigo-novo': (e) => ({ ...e, codigo: [...e.codigo, ['mutante.js', "aviso(tr('Aviso novo sem tradução'));"]] }),
  'emote-sem-ingles': (e) => ({ ...e, i18n: troca(e.i18n, "'DANÇAR':", "'DANÇAR (apagado)':") }),
  'copia-o-portugues': (e) => ({ ...e, i18n: troca(e.i18n, "'Ver perfil': 'View profile'", "'Ver perfil': 'Ver perfil'") }),
  'copia-sem-acento': (e) => ({ ...e, i18n: troca(e.i18n, /'JOGAR': '[^']+'/, "'JOGAR': 'JOGAR'") }),
  // IP-ORDEM: a página que monta o idioma depois de quem lê
  'site-links-depois-da-comunidade': (e) => ({ ...e, pagina: troca(troca(e.pagina, `${TAG_SITE_LINKS}\n`, ''), TAG_OPS, `${TAG_OPS}\n${TAG_SITE_LINKS}`) }),
  'sem-site-links': (e) => ({ ...e, pagina: troca(e.pagina, `${TAG_SITE_LINKS}\n`, '') }),
  'entrada-async-com-idioma': (e) => ({ ...e, codigo: e.codigo.map(([f, t]) => (f === 'public/js/contagem.js' ? [f, `import { tr } from './i18n.js';\n${t}`] : [f, t])) }),
};
const TAG_SITE_LINKS = '<script type="module" src={`/js/site-links.js?v=${V}-${JS_REV}`} is:inline></script>';
const TAG_OPS = '<script type="module" src={`/js/ops.js?v=${V}-${JS_REV}`} is:inline></script>';
function troca(texto, de, para) { const novo = texto.replace(de, para); if (novo === texto) throw new Error(`mutante não aplicou: ${de}`); return novo; }

const arquivos = (dir) => readdirSync(new URL(dir, RAIZ), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? arquivos(`${dir}${f.name}/`) : f.name.endsWith('.js') ? [`${dir}${f.name}`] : []));
/* Componentes do Astro usados na página que trazem `<script src>`: [nome importado, arquivo, fonte]. */
const componentesComScript = (pagina) => [...pagina.matchAll(/^import (\w+) from '\.\.\/(components\/[\w./-]+\.astro)';/gm)]
  .map(([, nome, arquivo]) => [nome, arquivo, le(`src/${arquivo}`)]).filter(([, , texto]) => /<script\b[^>]*\bsrc=/.test(texto));
const entrada = () => ({ i18n: le('public/js/i18n.js'), pagina: paginaDoJogo(), componentes: componentesComScript(paginaDoJogo()), codigo: arquivos('public/js/').map((f) => [f, le(f)]) });

/* IP-ORDEM. O grafo é o dos imports estáticos; "monta" é chamar montarIdioma (vindo de i18n.js) fora de função. */
function ordemDoIdioma(pagina, componentes, fontes) {
  const entradas = [];
  for (const m of pagina.matchAll(/<script\b[^>]*>/g)) {
    const src = m[0].match(/\bsrc=\{[`"']\/js\/([\w./-]+\.js)/);
    if (src) entradas.push({ pos: m.index, modulo: src[1], async: /\basync\b/.test(m[0]), de: 'src/pages/index.astro' });
  }
  for (const [nome, arquivo, texto] of componentes) {
    const uso = pagina.match(new RegExp(`<${nome}[\\s/>]`));
    if (!uso) continue;
    for (const m of texto.matchAll(/<script\b[^>]*>/g)) {
      const direto = m[0].match(/\bsrc=\{[`"']\/js\/([\w./-]+\.js)/);
      const ident = m[0].match(/\bsrc=\{(\w+)\}/);
      const pelaConst = ident && texto.match(new RegExp(`\\bconst ${ident[1]}=.{1}/js/([\\w./-]+\\.js)`));
      if (direto || pelaConst) entradas.push({ pos: uso.index, modulo: direto ? direto[1] : pelaConst[1], async: /\basync\b/.test(m[0]), de: `src/${arquivo}` });
    }
  }
  const grafo = new Map(), monta = new Set();
  const visita = (modulo) => {
    if (grafo.has(modulo)) return;
    grafo.set(modulo, []);
    const fonte = fontes.get(modulo);
    if (!fonte) return;
    let arvore;
    try { arvore = parse(fonte, { ecmaVersion: 'latest', sourceType: 'module' }); } catch { return; }
    const montagens = new Set();
    const resolve = (alvo) => path.posix.normalize(path.posix.join(path.posix.dirname(modulo), alvo));
    for (const no of arvore.body) {
      if (no.type === 'ImportDeclaration') {
        grafo.get(modulo).push(resolve(no.source.value));
        if (resolve(no.source.value) === 'i18n.js') for (const s of no.specifiers) if (s.imported?.name === 'montarIdioma') montagens.add(s.local.name);
      } else if (/^Export(?:Named|All)Declaration$/.test(no.type) && no.source) grafo.get(modulo).push(resolve(no.source.value));
      else if (no.type === 'ExpressionStatement' && no.expression.type === 'CallExpression' && no.expression.callee.type === 'Identifier' && montagens.has(no.expression.callee.name)) monta.add(modulo);
    }
    grafo.get(modulo).forEach(visita);
  };
  entradas.forEach((e) => visita(e.modulo));
  const reverso = new Map();
  for (const [de, importados] of grafo) for (const i of importados) (reverso.get(i) ?? reverso.set(i, []).get(i)).push(de);
  const quemChega = (alvo) => { const vistos = new Set([alvo]); for (const m of vistos) for (const de of reverso.get(m) || []) vistos.add(de); return vistos; };
  const comI18n = quemChega('i18n.js');
  const grafosQueMontam = new Set(); for (const m of monta) for (const x of quemChega(m)) grafosQueMontam.add(x);
  const ordenadas = entradas.sort((a, b) => a.pos - b.pos);
  const primeiraMontagem = ordenadas.find((e) => grafosQueMontam.has(e.modulo));
  const falhas = [];
  for (const e of ordenadas) {
    if (!comI18n.has(e.modulo) || e === primeiraMontagem) continue;
    if (e.async) falhas.push(`IP-ORDEM entrada async (${e.de}) carrega ${e.modulo}, cujo grafo tem i18n.js: a ordem em que roda é indeterminada`);
    else if (!primeiraMontagem || e.pos < primeiraMontagem.pos) falhas.push(`IP-ORDEM ${e.de} carrega ${e.modulo} (grafo com i18n.js) antes de ${primeiraMontagem?.modulo || 'nenhum montador do idioma'}: quem lê tr() no boot fica PT em quem joga em inglês (ADR 0009)`);
  }
  if (!primeiraMontagem) falhas.push('IP-ORDEM nenhuma entrada da página monta o idioma (montarIdioma): a página fica PT');
  return falhas;
}

async function dicionario(fonte) {
  const de = fonte.indexOf('const DICT = {'), ate = fonte.indexOf('export const tr =');
  if (de < 0 || ate < de) throw new Error('bloco DICT não encontrado em i18n.js');
  const bloco = fonte.slice(de, fonte.indexOf('\n};', de) + 3);
  return (await import(`data:text/javascript,${encodeURIComponent(`export ${bloco}`)}`)).DICT;
}

async function mede(e) {
  const dict = new Map(Object.entries(await dicionario(e.i18n)).map(([k, v]) => [norm(k), v])), falhas = [], temLetra = (s) => /[A-Za-zÀ-ú]{3}/.test(s);
  const cobra = (texto, onde) => {
    const s = norm(texto); if (!temLetra(s) || IGUAIS.has(s)) return;
    if (!dict.has(s)) falhas.push(`${onde}: "${s.slice(0, 90)}" sem inglês`);
    else if (dict.get(s) === s) falhas.push(`${onde}: "${s.slice(0, 90)}" tem o português copiado no lugar do inglês`);
  };
  const corpo = e.pagina.slice(e.pagina.indexOf('<body')).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '');
  let pagina = 0, codigo = 0;
  for (const m of corpo.matchAll(/>([^<>{}]+)</g)) { if (temLetra(m[1])) pagina++; cobra(m[1], 'página'); }
  for (const m of corpo.matchAll(/\s(placeholder|title|aria-label)="([^"]+)"/g)) { pagina++; cobra(m[2], `página, ${m[1]}`); }
  for (const [arquivo, texto] of e.codigo) for (const m of texto.matchAll(/\btr\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`([^`$]*)`)\s*\)/g)) { codigo++; cobra((m[1] ?? m[2] ?? m[3]).replace(/\\(['"])/g, '$1'), arquivo.replace('public/js/', '')); }
  falhas.push(...ordemDoIdioma(e.pagina, e.componentes, new Map(e.codigo.map(([f, t]) => [f.replace(/^public\/js\//, ''), t]))));
  if (pagina < 300 || codigo < 300) falhas.push(`a régua leu pouco (${pagina} textos na página, ${codigo} no código): o formato mudou`);
  return { falhas: [...new Set(falhas)], pagina, codigo };
}

const pedido = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10);
if (process.argv.includes('--self-test')) {
  let ruim = (await mede(entrada())).falhas.length;
  for (const [nome, muta] of Object.entries(MUTANTES)) { const { falhas } = await mede(muta(entrada())); console.log(`${falhas.length ? 'vermelho' : 'VERDE (ruim)'}  ${nome}: ${falhas[0] || 'passou'}`); if (!falhas.length) ruim++; }
  process.exit(ruim ? 1 : 0);
}
if (pedido && !MUTANTES[pedido]) throw new Error(`mutante desconhecido: ${pedido}`);
const r = await mede(pedido ? MUTANTES[pedido](entrada()) : entrada());
for (const f of r.falhas) console.log(`FALHA  ${f}`);
console.log(`i18n-pagina: ${r.pagina} textos na página e ${r.codigo} no código; ${r.falhas.length} falha(s)${r.falhas.length ? ' (conserto: entrada no DICT de public/js/i18n.js, ou a ordem dos scripts da página)' : ' · OK'}`);
process.exit(r.falhas.length ? 1 : 0);
