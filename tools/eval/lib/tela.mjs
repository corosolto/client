/* O que o HUD mostra, lido do DOM de mentira do arnês: texto, classe, estilo, atributo e
   cada traço de canvas que está na página. Textura da cena não entra: ela não é HUD. */
import { createHash } from 'node:crypto';

const FORA = new Set(['tagName', 'parentNode', 'offsetWidth', 'offsetHeight', 'width', 'height']);
const tracos = new WeakMap();
const resumo = (texto) => createHash('sha256').update(texto).digest('hex').slice(0, 16);

function argumento(valor) {
  if (tracos.has(valor)) return `canvas:${resumo(tracos.get(valor).join('\n'))}`;
  if (typeof valor === 'object' && valor) return valor.cores ? `degrade(${valor.cores})` : valor.constructor?.name || 'objeto';
  return typeof valor === 'number' ? String(valor) : JSON.stringify(valor);
}

function pincel(canvas, original) {
  const lista = tracos.get(canvas);
  return new Proxy(original, {
    get(alvo, nome) {
      if (nome === 'canvas') return canvas;
      const valor = alvo[nome];
      if (typeof valor !== 'function') return valor;
      return (...args) => {
        const lido = args.map(argumento).join();
        lista.push(`${String(nome)}(${lido})`);
        if (!/Gradient$/.test(String(nome))) return valor(...args);
        const cores = [lido];
        return { cores, addColorStop: (onde, cor) => cores.push(`${onde} ${cor}`) };
      };
    },
    set(_alvo, nome, valor) { lista.push(`${String(nome)}=${argumento(valor)}`); return true; },
  });
}

function prepara(el) {
  if (!el || el.atributos) return el;
  el.atributos = {};
  el.setAttribute = (nome, valor) => { el.atributos[nome] = String(valor); };
  el.removeAttribute = (nome) => { delete el.atributos[nome]; };
  const original = el.getContext();
  let ctx = null;
  el.getContext = () => { if (!ctx) { tracos.set(el, []); ctx = pincel(el, original); } return ctx; };
  return el;
}

const simples = (objeto) => Object.fromEntries(Object.entries(objeto).filter(([, v]) => v !== '' && v != null && typeof v !== 'function' && typeof v !== 'object'));
function le(el) {
  const visto = simples(el);
  for (const nome of FORA) delete visto[nome];
  const classes = [...el.classList._s].sort().join(' ');
  const partes = { classes, estilo: simples(el.style), dados: simples(el.dataset), atributos: el.atributos || {} };
  for (const [nome, valor] of Object.entries(partes)) if (valor && (typeof valor === 'string' || Object.keys(valor).length)) visto[nome] = valor;
  if (el.children.length) visto.filhos = el.children.map(le);
  if (tracos.has(el)) visto.tracos = [...tracos.get(el)];
  return visto;
}

/* Página nova para a partida. `quadro()` diz o que está na tela e zera os traços: chame uma vez por update. */
export function ligaTela() {
  const pagina = globalThis.document;
  const antigos = { createElement: pagina.createElement, createElementNS: pagina.createElementNS, getElementById: pagina.getElementById, querySelector: pagina.querySelector };
  for (const id of Object.keys(globalThis.__els)) delete globalThis.__els[id];
  pagina.body.children.length = 0;
  for (const [nome, original] of Object.entries(antigos)) pagina[nome] = (...pedido) => prepara(original(...pedido));
  Object.assign(pagina.getElementById('radar'), { width: 150, height: 150 });   // o tamanho do index.astro
  const naPagina = () => [...Object.entries(globalThis.__els), ['body', pagina.body]];
  const zera = (el) => { if (tracos.has(el)) tracos.get(el).length = 0; el.children.forEach(zera); };
  return {
    quadro() {
      const vista = {};
      for (const [id, el] of naPagina()) { const visto = le(el); if (Object.keys(visto).length) vista[id] = visto; }
      for (const [, el] of naPagina()) zera(el);
      return JSON.stringify(vista);
    },
    desliga() { Object.assign(pagina, antigos); },
  };
}
