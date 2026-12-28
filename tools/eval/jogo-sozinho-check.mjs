/* JS1–JS4: public/jogo/index.html abre o jogo sem o site. A parte sem navegador; a partida é a jogo-sozinho-browser.mjs.
     JS1 toda tela que a página pede existe, e toda tela de public/jogo/telas entra uma vez
     JS2 a página liga as folhas de public/css/tp na mesma ordem do site, e as que o site liga à mão
     JS3 nenhum id repete, e todo elemento de #do-site ainda é exigido pelo main.js (a lista só encolhe)
     JS4 a página não carrega nada de fora do pacote nem por caminho da raiz do site
   --mutantes roda todos; --mutante=<nome> roda um. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const RAIZ = new URL('../../', import.meta.url);
const le = (rel) => readFileSync(new URL(rel, RAIZ), 'utf8');
const EMOTES_DENTRO_DE_PERSONAGEM = 'emotes'; // entra na tela do personagem quando EMOTES_ENABLED ligar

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
  'caminho-da-raiz': ['JS4', (p) => troca(p, 'src="logo.png"', 'src="/logo.png"')],
};

function mede(comComentario) {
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

  const main = le('public/js/main.js');
  const montada = pagina.replace(/<template data-tela="([\w-]+)"><\/template>/g, (tudo, t) => (telas.includes(t) ? le(`public/jogo/telas/${t}.html`) : tudo));
  const semComentario = montada.replace(/<!--[\s\S]*?-->/g, '');
  const ids = [...semComentario.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  for (const id of new Set(ids.filter((v, i) => ids.indexOf(v) !== i))) cobra('JS3', false, `id repetido: ${id}`);
  const sobra = pagina.slice(pagina.indexOf('id="do-site"') + 12);
  const emprestados = [...sobra.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  cobra('JS3', emprestados.length > 0, 'não achei os elementos de #do-site');
  for (const id of emprestados) cobra('JS3', main.includes(`'${id}'`) || main.includes(`"${id}"`), `#${id} não é mais usado pelo main.js: tire de #do-site`);

  for (const [, valor] of pagina.matchAll(/\s(?:src|href)="([^"]*)"/g)) {
    if (/^(?:https?:)?\/\//.test(valor)) cobra('JS4', false, `endereço de fora: ${valor}`);
    else if (valor.startsWith('/')) cobra('JS4', false, `caminho da raiz do site: ${valor}`);
    else if (valor !== '../') cobra('JS4', existsSync(new URL(`public/${valor}`, RAIZ)), `arquivo que não existe: ${valor}`);
  }
  return { falhas, telas: pedidas.length, emprestados: emprestados.length };
}

const original = le('public/jogo/index.html');
const so = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice(10);
if (so && !MUTANTES[so]) { console.error(`mutante desconhecido: ${so}`); process.exit(2); }
if (so) {
  const { falhas } = mede(MUTANTES[so][1](original));
  console.log(falhas.join('\n') || 'nenhuma falha');
  process.exit(falhas.length ? 1 : 0);
}
const r = mede(original);
for (const f of r.falhas) console.error(`  FALHA ${f}`);
let cegos = 0;
if (process.argv.includes('--mutantes')) for (const [nome, [id, muda]] of Object.entries(MUTANTES)) {
  const pegou = mede(muda(original)).falhas.some((f) => f.startsWith(id));
  if (!pegou) cegos++;
  console.log(`  ${pegou ? 'ok   ' : 'CEGA '} mutante ${nome} ${pegou ? 'derruba' : 'passa por'} ${id}`);
}
console.log(r.falhas.length || cegos ? 'REPROVADO' : `APROVADO: ${r.telas} telas, ${r.emprestados} elementos do site ainda exigidos pelo main.js`);
process.exit(r.falhas.length || cegos ? 1 : 0);
