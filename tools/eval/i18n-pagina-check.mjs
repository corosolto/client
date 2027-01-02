/* i18n-pagina-check.mjs — TEXTO DO JOGO SEM INGLÊS
   Quem abre em inglês via 211 textos em português: 185 na página do jogo e 26 em `tr('…')`.
   A régua lê o HTML e o código como o jogo lê (nó de texto exato, espaço normalizado, atributos
   placeholder/title/aria-label) e cobra entrada no DICT de i18n.js.
   IP-TOP: o idioma só existe depois de `montarIdioma` (ADR 0009). `tr()`/`frase()` chamados ou `LANG`
   lida no topo de um módulo rodam antes da porta em /jogo/ (sem site-links.js) e no arnês — e ficam
   PT em silêncio. Vale só o que está fora de qualquer função, e só depois do `montarIdioma` do módulo.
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
  // IP-TOP: o idioma lido durante o import, antes da porta
  'topo-tr': noTopoDe('public/js/placar.js', "const X = tr('JOGAR');\n"),
  'topo-lang': noTopoDe('public/js/tp/loja.js', "const X = LANG === 'en';\n"),
  'topo-namespace': noTopoDe('public/js/placar.js', "import * as I from './i18n.js';\nconst X = I.tr('JOGAR');\n"),
  'topo-antes-do-monte': (e) => ({ ...e, codigo: e.codigo.map(([f, t]) => (f === 'public/js/main.js' ? [f, troca(t, '// O i18n não lê a página (ADR 0009)', "tr('JOGAR');\n// O i18n não lê a página (ADR 0009)")] : [f, t])) }),
};
function noTopoDe(arquivo, linha) { return (e) => ({ ...e, codigo: e.codigo.map(([f, t]) => (f === arquivo ? [f, linha + t] : [f, t])) }); }
function troca(texto, de, para) { const novo = texto.replace(de, para); if (novo === texto) throw new Error(`mutante não aplicou: ${de}`); return novo; }

const arquivos = (dir) => readdirSync(new URL(dir, RAIZ), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? arquivos(`${dir}${f.name}/`) : f.name.endsWith('.js') ? [`${dir}${f.name}`] : []));
const entrada = () => ({ i18n: le('public/js/i18n.js'), pagina: paginaDoJogo(), codigo: arquivos('public/js/').map((f) => [f, le(f)]) });

const ESCOPO_DE_FUNCAO = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'PropertyDefinition', 'MethodDefinition']);
/* IP-TOP: o que um módulo lê do i18n durante o próprio import — `tr()`/`frase()` chamados ou `LANG`
   lida fora de qualquer função — só vale depois do `montarIdioma` do próprio módulo. */
function leituraNoTopo(arquivo, texto) {
  const modulo = arquivo.replace(/^public\/js\//, '');
  let arvore;
  try { arvore = parse(texto, { ecmaVersion: 'latest', sourceType: 'module' }); } catch { return []; }
  const funcoes = new Set(), valores = new Set(), espacos = new Set(), montagens = new Set();
  for (const no of arvore.body) {
    if (no.type !== 'ImportDeclaration' || path.posix.join(path.posix.dirname(modulo), no.source.value) !== 'i18n.js') continue;
    for (const s of no.specifiers) {
      if (s.type === 'ImportNamespaceSpecifier') espacos.add(s.local.name);
      else if (s.imported.name === 'tr' || s.imported.name === 'frase') funcoes.add(s.local.name);
      else if (s.imported.name === 'LANG') valores.add(s.local.name);
      else if (s.imported.name === 'montarIdioma') montagens.add(s.local.name);
    }
  }
  if (!funcoes.size && !valores.size && !espacos.size) return [];
  const leituras = [];
  let montadoEm = Infinity;
  const anda = (no, dentro, pai, campo) => {
    if (!no || typeof no !== 'object') return;
    if (Array.isArray(no)) { for (const x of no) anda(x, dentro, pai, campo); return; }
    dentro ||= ESCOPO_DE_FUNCAO.has(no.type);
    const membro = pai?.type === 'MemberExpression' && campo === 'property' && !pai.computed;
    const chave = pai && ['Property', 'MethodDefinition', 'PropertyDefinition'].includes(pai.type) && campo === 'key' && !pai.computed && !pai.shorthand;
    const nome = (pai?.type === 'VariableDeclarator' && campo === 'id') || campo === 'params' || campo === 'label' || pai?.type === 'ImportSpecifier' || pai?.type === 'ExportSpecifier';
    if (dentro || membro || chave || nome) { /* só declaração ou nome de campo: não é leitura */ }
    else if (no.type === 'ExpressionStatement' && no.expression.type === 'CallExpression' && no.expression.callee.type === 'Identifier' && montagens.has(no.expression.callee.name)) montadoEm = Math.min(montadoEm, no.start);
    else if (no.type === 'CallExpression' && no.callee.type === 'Identifier' && funcoes.has(no.callee.name)) leituras.push({ start: no.start, oQue: `${no.callee.name}()` });
    else if (no.type === 'Identifier' && valores.has(no.name)) leituras.push({ start: no.start, oQue: no.name });
    else if (no.type === 'MemberExpression' && !no.computed && no.object.type === 'Identifier' && espacos.has(no.object.name) && ['tr', 'frase', 'LANG'].includes(no.property.name)) leituras.push({ start: no.start, oQue: `${no.object.name}.${no.property.name}` });
    for (const [k, v] of Object.entries(no)) if (v && typeof v === 'object') anda(v, dentro, no, k);
  };
  anda(arvore, false, null, '');
  return leituras.filter((l) => l.start < montadoEm).map((l) => `${modulo}: ${l.oQue} lido no topo do módulo, antes de montarIdioma (ADR 0009) — lê o idioma antes da porta e fica PT`);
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
  for (const [arquivo, texto] of e.codigo) falhas.push(...leituraNoTopo(arquivo, texto));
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
console.log(`i18n-pagina: ${r.pagina} textos na página e ${r.codigo} no código; ${r.falhas.length} sem inglês${r.falhas.length ? '. Conserto: entrada no DICT de public/js/i18n.js' : ' · OK'}`);
process.exit(r.falhas.length ? 1 : 0);
