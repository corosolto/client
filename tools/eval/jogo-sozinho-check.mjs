/* JS1–JS4: public/jogo/index.html abre o jogo sem o site. A parte sem navegador; a partida é a jogo-sozinho-browser.mjs.
     JS1 toda tela que a página pede existe, e toda tela de public/jogo/telas entra uma vez
     JS2 a página liga as folhas de public/css/tp na mesma ordem do site, e as que o site liga à mão
     JS3 nenhum id repete, e todo elemento de #do-site ainda é usado pelo main.js ou por módulo que ele carrega (a lista só encolhe)
     JS4 a página não carrega nada de fora do pacote nem por caminho da raiz do site
     JS5 tela com 404, queda de rede ou main.js que não carrega mostram o aviso com "tentar de novo"
     JS6 tela() troca um trecho só, fora de comentário, e recusa o que falta ou se repete
   --mutantes roda todos; --mutante=<nome> roda um. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { parseHTML } from 'linkedom';
import { host } from '../../public/js/host.js';
import { CHAVES_DE_TELA } from '../../public/js/rotas.js';

const RAIZ = new URL('../../', import.meta.url);
const le = (rel) => readFileSync(new URL(rel, RAIZ), 'utf8');
const EMOTES_DENTRO_DE_PERSONAGEM = 'emotes'; // entra na tela do personagem quando EMOTES_ENABLED ligar

/* O código que a página sem site roda: o main.js e o que ele importa, sem os módulos que só o host-site.js traz. */
function codigoSemSite() {
  const textos = new Map(), fila = ['public/js/main.js'];
  for (const rel of fila) {
    if (textos.has(rel) || !existsSync(new URL(rel, RAIZ))) continue;
    textos.set(rel, le(rel));
    for (const [, alvo] of textos.get(rel).matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"`](\.{1,2}\/[^'"`$?]+)/g)) fila.push(new URL(alvo, `file:///${rel}`).pathname.slice(1));
  }
  return [...textos.values()].join('\n');
}

function troca(texto, de, para) {
  const novo = texto.replace(de, para);
  if (novo === texto) throw new Error(`mutante não aplicou: ${de}`);
  return novo;
}
const MUTANTES = {
  'tela-comentada': ['JS1', (p) => troca(p, '<template data-tela="hud"></template>', '<!-- <template data-tela="hud"></template> -->')],
  'tela-orfa': ['JS1', (p) => troca(p, '<template data-tela="pausa"></template>\n', '')],
  'folha-a-menos': ['JS2', (p) => troca(p, '<link rel="stylesheet" href="css/tp/hud.css">\n', '')],
  'sobra-do-site': ['JS3', (p) => troca(p, '<section id="hub-shop"></section>', '<section id="hub-shop"></section><section id="hub-carteira"></section>')],
  'so-o-site-usa': ['JS3', (p) => troca(p, '<section id="hub-shop"></section>', '<section id="hub-shop"></section><p id="treta-balance"></p>')],
  'caminho-da-raiz': ['JS4', (p) => troca(p, 'src="logo.png"', 'src="/logo.png"')],
  'sem-aviso-na-pagina': ['JS5', (p) => troca(p, 'id="nao-abriu"', 'id="aviso"')],
  '404-passa': ['JS5', null, (a) => troca(a, '!resposta.ok', 'false')],
  'rede-calada': ['JS5', null, (a) => troca(a, '.html`);', ".html`).catch(() => ({ ok: true, text: () => '' }));")],
  'main-calado': ['JS5', null, (a) => troca(a, ".then(() => import('../js/main.js')).catch(avisa)", ".catch(avisa).then(() => import('../js/main.js'))")],
  'aviso-na-tela-de-erro': ['JS5', null, (a) => troca(a, "getElementById('nao-abriu').hidden = false", "getElementById('launch-error').classList.remove('hidden')")],
  'troca-no-comentario': ['JS6', null, null, (t) => troca(t, 'pronta = foraDeComentario(pronta, (parte)', 'pronta = ((html, muda) => muda(html))(pronta, (parte)')],
  'troca-repetida': ['JS6', null, null, (t) => troca(t, 'vezes !== 1', 'vezes < 1')],
};

/* Roda o abre.js numa página de verdade (linkedom), com a rede e o main.js trocados. */
async function abre(pagina, abreJs, { tela = '', rede = false, main = true } = {}) {
  const { document } = parseHTML(pagina);
  let importou = 0;
  const fetchFalso = async (caminho) => {
    if (caminho.endsWith(`/${tela}.html`)) { if (rede) throw new Error('sem rede'); return { ok: false, status: 404, text: async () => 'não achei' }; }
    return { ok: true, status: 200, text: async () => le(`public/${caminho}`) };
  };
  const importa = async () => { importou++; if (!main) throw new Error('main.js não veio'); };
  const corpo = abreJs.replace(/^import .*;\n/gm, '').replace("import('../js/main.js')", 'importa()').replace(/^Promise\.all/m, 'return Promise.all');
  await Function('document', 'fetch', 'importa', 'host', 'CHAVES_DE_TELA', 'location', 'history', corpo)(document, fetchFalso, importa, host, CHAVES_DE_TELA, { href: 'https://jogo.test/jogo/' }, { replaceState() {} }).catch(() => {});
  const aviso = document.getElementById('nao-abriu');
  return { importou, sobrou: document.querySelectorAll('template[data-tela]').length, avisou: Boolean(aviso && !aviso.hasAttribute('hidden') && aviso.querySelector('a[href="jogo/index.html"]')) };
}
async function medeAbertura(pagina, abreJs, cobra) {
  const bem = await abre(pagina, abreJs);
  cobra('JS5', bem.importou === 1 && bem.sobrou === 0 && !bem.avisou, `abertura normal: ${JSON.stringify(bem)}`);
  for (const [nome, caso] of Object.entries({
    'tela com 404': { tela: 'hud' }, 'tela sem rede': { tela: 'hud', rede: true },
    'tela de erro com 404': { tela: 'erro' }, 'tela de erro sem rede': { tela: 'erro', rede: true }, 'main.js que não carrega': { main: false },
  })) {
    const r = await abre(pagina, abreJs, caso);
    cobra('JS5', r.avisou && r.importou === (caso.tela ? 0 : 1), `${nome}: ${JSON.stringify(r)}`);
  }
}
/* tela() sai do próprio arquivo do site; só o import.meta.glob do Vite é trocado. */
function medeTrocas(fonte, cobra) {
  const js = stripTypeScriptTypes(fonte).replace(/^import .*$/m, '').replace(/import\.meta\.glob\s*\(.*\);/, 'telas;').replace('export function', 'function');
  const tela = (html) => Function('telas', 'urlDoBrasao', `${js}; return tela;`)({ '../../public/jogo/telas/x.html': html }, (l) => l)('x', [['aria-label="Jogar"', 'aria-label="Jogar" hidden']]);
  const recusa = (html) => { try { tela(html); return false; } catch { return true; } };
  const certo = '<!-- aria-label="Jogar" --><p aria-label="Jogar">a</p>';
  cobra('JS6', !recusa(certo) && tela(certo) === '<!-- aria-label="Jogar" --><p aria-label="Jogar" hidden>a</p>', 'a troca caiu no comentário');
  cobra('JS6', recusa('<p aria-label="Jogar">a</p><p aria-label="Jogar">b</p>'), 'trecho repetido passou');
  cobra('JS6', recusa('<!-- aria-label="Jogar" --><p>a</p>'), 'trecho só em comentário passou');
}

async function mede(comComentario, abreJs, montador) {
  const pagina = comComentario.replace(/<!--[\s\S]*?-->/g, '');
  const falhas = [];
  const cobra = (id, ok, msg) => { if (!ok) falhas.push(`${id} ${msg}`); };
  const pedidas = [...pagina.matchAll(/data-tela="([\w-]+)"/g)].map((m) => m[1]);
  const telas = readdirSync(new URL('public/jogo/telas/', RAIZ)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
  for (const t of pedidas) cobra('JS1', telas.includes(t), `a página pede a tela ${t}, que não existe`);
  for (const t of telas) if (t !== EMOTES_DENTRO_DE_PERSONAGEM) cobra('JS1', pedidas.filter((p) => p === t).length === 1, `a tela ${t} entra ${pedidas.filter((p) => p === t).length} vez(es)`);

  const folhas = [...pagina.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
  const tp = readdirSync(new URL('public/css/tp/', RAIZ)).filter((f) => f.endsWith('.css')).sort().map((f) => `css/tp/${f}`);
  const doSite = [...le('src/pages/index.astro').matchAll(/<link rel="stylesheet" href=\{`\/([\w./-]+\.css)/g)].map((m) => m[1]);
  cobra('JS2', JSON.stringify(folhas.filter((f) => f.startsWith('css/tp/'))) === JSON.stringify(tp), 'as folhas de css/tp não são as da pasta, em ordem');
  cobra('JS2', JSON.stringify(folhas.filter((f) => !f.startsWith('css/tp/'))) === JSON.stringify(doSite), `folhas da página: ${folhas.filter((f) => !f.startsWith('css/tp/'))}; do site: ${doSite}`);

  const codigo = codigoSemSite();
  const montada = pagina.replace(/<template data-tela="([\w-]+)"><\/template>/g, (tudo, t) => (telas.includes(t) ? le(`public/jogo/telas/${t}.html`) : tudo));
  const semComentario = montada.replace(/<!--[\s\S]*?-->/g, '');
  const ids = [...semComentario.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  for (const id of new Set(ids.filter((v, i) => ids.indexOf(v) !== i))) cobra('JS3', false, `id repetido: ${id}`);
  const sobra = pagina.slice(pagina.indexOf('id="do-site"') + 12);
  const emprestados = [...sobra.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  cobra('JS3', emprestados.length > 0, 'não achei os elementos de #do-site');
  for (const id of emprestados) cobra('JS3', codigo.includes(`'${id}'`) || codigo.includes(`"${id}"`), `#${id} não é mais usado sem o site: tire de #do-site`);

  for (const [, valor] of pagina.matchAll(/\s(?:src|href)="([^"]*)"/g)) {
    if (/^(?:https?:)?\/\//.test(valor)) cobra('JS4', false, `endereço de fora: ${valor}`);
    else if (valor.startsWith('/')) cobra('JS4', false, `caminho da raiz do site: ${valor}`);
    else if (valor !== '../') cobra('JS4', existsSync(new URL(`public/${valor}`, RAIZ)), `arquivo que não existe: ${valor}`);
  }
  await medeAbertura(comComentario, abreJs, cobra);
  medeTrocas(montador, cobra);
  return { falhas, telas: pedidas.length, emprestados: emprestados.length };
}

const originais = [le('public/jogo/index.html'), le('public/jogo/abre.js'), le('src/lib/telas-do-jogo.ts')];
const comMutante = (mudas) => mede(...originais.map((texto, i) => (mudas[i] ? mudas[i](texto) : texto)));
const so = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice(10);
if (so && !MUTANTES[so]) { console.error(`mutante desconhecido: ${so}`); process.exit(2); }
if (so) {
  const { falhas } = await comMutante(MUTANTES[so].slice(1));
  console.log(falhas.join('\n') || 'nenhuma falha');
  process.exit(falhas.length ? 1 : 0);
}
const r = await mede(...originais);
for (const f of r.falhas) console.error(`  FALHA ${f}`);
let cegos = 0;
if (process.argv.includes('--mutantes')) for (const [nome, [id, ...mudas]] of Object.entries(MUTANTES)) {
  const pegou = (await comMutante(mudas)).falhas.some((f) => f.startsWith(id));
  if (!pegou) cegos++;
  console.log(`  ${pegou ? 'ok   ' : 'CEGA '} mutante ${nome} ${pegou ? 'derruba' : 'passa por'} ${id}`);
}
console.log(r.falhas.length || cegos ? 'REPROVADO' : `APROVADO: ${r.telas} telas, ${r.emprestados} elementos do site ainda usados sem ele`);
process.exit(r.falhas.length || cegos ? 1 : 0);
