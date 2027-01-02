/* O código da página está em main.js e nos módulos que saíram dele. A régua procura o trecho aqui, não
   num arquivo: mover código entre eles não pode deixar régua nem mutante cegos. */
import { readFileSync } from 'node:fs';
import { parse } from 'acorn';

const RAIZ = new URL('../../../', import.meta.url);
export const MODULOS = ['public/js/main.js', 'public/js/lobby-online.js', 'public/js/host-api.js', 'public/js/host-medicao.js',
  'public/js/host-ranking.js', 'public/js/host-ranking-tela.js', 'public/js/estatisticas.js', 'public/js/cartao-jogador.js',
  'public/js/host-conta.js', 'public/js/host-loja.js', 'public/js/host-site.js', 'public/js/mapas-menu.js',
  'public/js/previa-personagem.js', 'public/js/ajustes.js', 'public/js/papeis-de-parede.js', 'public/js/escolha-personagem.js'];
const doDisco = (rel) => readFileSync(new URL(rel, RAIZ), 'utf8');
const arvore = (texto) => parse(texto, { ecmaVersion: 'latest', sourceType: 'module' });
function anda(no, visita, pai = null, campo = '') {
  if (!no || typeof no !== 'object') return;
  if (Array.isArray(no)) { for (const filho of no) anda(filho, visita, pai, campo); return; }
  if (no.type) visita(no, pai, campo);
  for (const [nome, filho] of Object.entries(no)) if (filho && typeof filho === 'object') anda(filho, visita, no.type ? no : pai, nome);
}
/* Os acessores que o main.js entrega em `app` a quem liga o módulo: { nome: { le, grava } }. */
function acessores(main, liga) {
  const donos = {};
  anda(main, (no) => {
    if (no.type !== 'CallExpression' || (no.callee.property || no.callee).name !== liga) return;
    const app = no.arguments[0]?.properties?.find((p) => p.key?.name === 'app')?.value;
    for (const { key, kind, value } of app?.properties || []) {
      const dono = donos[key.name] ||= {}, passo = value.body?.body?.[0];
      if (kind === 'get') dono.le = passo?.argument?.name === key.name;
      else if (kind === 'set') dono.grava = passo?.expression?.left?.name === key.name;
      else dono.le = value.name === key.name;
    }
  });
  return donos;
}
/* Tirar o `app.` só é fiel se o módulo nunca usa o nome solto e se o main.js entrega o acessor do mesmo nome. */
export function confereAcessores(rel, texto, main) {
  const erros = [], usos = new Map(), modulo = arvore(texto);
  const liga = texto.match(/^export function (liga\w+)\(pagina\)/m)?.[1];
  const donos = acessores(arvore(main), liga);
  let recebe = false;
  anda(modulo, (no) => { if ((no.right || no.init)?.name === 'pagina' && (no.left || no.id).properties?.some((p) => p.value?.name === 'app')) recebe = true; });
  anda(modulo, (no, pai) => {
    if (no.type !== 'MemberExpression' || no.object.name !== 'app') return;
    const grava = (pai.type === 'AssignmentExpression' && pai.left === no) || pai.type === 'UpdateExpression', uso = usos.get(no.property.name) || {};
    if (grava) uso.grava = true;
    if (!grava || pai.operator !== '=') uso.le = true;
    usos.set(no.property.name, uso);
  });
  for (const [nome, uso] of usos) for (const modo of Object.keys(uso)) if (!donos[nome]?.[modo]) erros.push(`${rel} ${modo === 'le' ? 'lê' : 'grava'} app.${nome} e o main.js não entrega esse acessor em ${liga}`);
  if (usos.size && !recebe) erros.push(`${rel} usa app e ${liga} não o recebe da página`);
  const nomes = new Set([...usos.keys(), ...Object.keys(donos)]);
  anda(modulo, (no, pai, campo) => {
    if (no.type !== 'Identifier' || !nomes.has(no.name)) return;
    const campoDeObjeto = !pai.computed && ((pai.type === 'MemberExpression' && campo === 'property') || (pai.type === 'Property' && campo === 'key' && !pai.shorthand));
    if (!campoDeObjeto) erros.push(`${rel}:${texto.slice(0, no.start).split('\n').length} usa ${no.name} sem app.: no jogo o nome não existe`);
  });
  return erros;
}
/* O módulo que recebe o estado por `app` e liga a tela numa função volta à forma solta que as réguas recortam e executam. */
const solto = (texto) => texto.replace(/\bapp\.(\w+)/g, '$1')
  .replace(/^export (?=const |let |function (?!liga))/gm, '')
  .replace(/^(export function liga\w+\(pagina\) \{\n)([\s\S]*?)(?=^\}\n)/gm, (_, cabeca, corpo) => cabeca + corpo.replace(/^ {2}/gm, ''));
const SOLTOS = new Set(['public/js/mapas-menu.js', 'public/js/previa-personagem.js', 'public/js/ajustes.js', 'public/js/papeis-de-parede.js', 'public/js/escolha-personagem.js']);
/* `ler` troca a leitura de um arquivo: é por onde entra o mutante de quem muta por arquivo. */
export function codigoDaPagina(ler = doDisco) {
  const main = ler('public/js/main.js');
  return MODULOS.map((rel) => {
    const texto = rel === 'public/js/main.js' ? main : ler(rel);
    if (!SOLTOS.has(rel)) return texto;
    const erros = confereAcessores(rel, texto, main);
    if (erros.length) throw new Error(`codigo-da-pagina: a forma solta não vale o código real\n  ${erros.join('\n  ')}`);
    return solto(texto);
  }).join('\n');
}
