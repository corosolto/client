/* O host do site rodando em Node: o host-site.js e tudo que ele importa, REAIS; rede, DOM e relógio falsos.
   `fontes` troca o texto de um módulo: é por onde entra o mutante. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'acorn';

const FALSOS = {
  'privacy-preferences.js': 'export const analyticsAllowed = () => globalThis.__hostEmNode.consentido, privacyChoice = analyticsAllowed; export const setPrivacyChoice = () => {}, mountPrivacyChoice = () => null;',
  'apibase.js': 'export const apiUrl = (p) => p; export const fetchComRetry = (p) => globalThis.__hostEmNode.fetch(p); export const versaoComOrigem = (v) => v;',
  'client-id.js': "export const clientUuid = () => globalThis.__hostEmNode.id(); export const getAnonId = () => 'navegador';",
  'version.js': "export const VERSION = 'teste';",
  'player-unique.js': 'export const jogadoresUnicos = { evento() {} };',
  /* Os dois puxam o Three.js, e nenhum método do host passa por ele. */
  'characters.js': 'export const byId = () => null;',
  'eyewear.js': 'export const eyewearFitCount = () => 0, eyewearProfile = () => null, loadEyewearFitData = async () => ({ manifest: { eyewear: {} } });',
};
const doJogo = (nome) => readFileSync(new URL(`../../../public/js/${nome}`, import.meta.url), 'utf8');

/* Elemento que aceita qualquer uso: guarda o que recebe, e o que ninguém pôs vira outro elemento. */
function elemento() {
  const posto = new Map([['hidden', false], ['open', false], ['disabled', false], ['textContent', ''], ['id', '']]);
  return new Proxy(() => {}, {
    get(_, nome) {
      if (nome === Symbol.toPrimitive) return () => '';
      if (nome === Symbol.iterator) return [][Symbol.iterator].bind([]);
      if (nome === 'then') return undefined;
      if (!posto.has(nome)) posto.set(nome, elemento());
      return posto.get(nome);
    },
    set(_, nome, valor) { posto.set(nome, valor); return true; },
    apply: () => elemento(),
  });
}

/* `pagina`: os elementos da página existem. `cofre`: o que o navegador já guardava. `responde(rota, corpo)`: o corpo da resposta do servidor. */
export async function hostEmNode({ consentido = true, fontes = {}, pagina = false, cofre: salvo = {}, responde = () => ({}) } = {}) {
  const chamadas = [], relogio = [], guardado = new Map(Object.entries(salvo));
  const cofre = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k) };
  const nada = () => {};
  const acha = () => (pagina ? elemento() : null);
  let ids = 0;
  const janela = { origin: 'http://localhost', hostname: 'localhost', href: 'http://localhost/', search: '', pathname: '/' };
  const mundo = {
    consentido, id: () => `id-${++ids}`, window: {}, location: janela,
    document: Object.assign(new EventTarget(), {
      hidden: false, visibilityState: 'visible', referrer: '', body: elemento(), documentElement: elemento(),
      querySelector: acha, getElementById: acha, querySelectorAll: () => [], createElement: elemento, createTextNode: elemento,
    }),
    navigator: { webdriver: false, userAgent: '', platform: '', maxTouchPoints: 0 }, screen: { width: 1200, height: 800 },
    innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1, localStorage: cofre, sessionStorage: cofre, performance: { now: () => 1000 },
    addEventListener: nada, removeEventListener: nada, setTimeout: () => 0, clearTimeout: nada, requestAnimationFrame: nada,
    setInterval: (fn) => relogio.push(fn), MutationObserver: class { observe() {} disconnect() {} },
    fetch(caminho, op) {
      const rota = caminho.replace('/api/', ''), corpo = op?.body ? JSON.parse(op.body) : null;
      chamadas.push({ rota, corpo });
      return Promise.resolve({ ok: true, json: async () => responde(rota, corpo) });
    },
  };
  globalThis.__hostEmNode = mundo;
  const globais = `const { ${Object.keys(mundo).filter((k) => !['consentido', 'id'].includes(k)).join(', ')} } = globalThis.__hostEmNode;\n`;
  const pasta = mkdtempSync(join(tmpdir(), 'host-em-node-'));
  try {
    writeFileSync(join(pasta, 'package.json'), '{"type":"module"}');
    const fecho = new Set(['host-site.js']);
    for (const nome of fecho) {
      const texto = FALSOS[nome] ?? fontes[nome] ?? doJogo(nome);
      for (const { source } of parse(texto, { ecmaVersion: 'latest', sourceType: 'module' }).body) if (source) fecho.add(posix.join(posix.dirname(nome), source.value));
      mkdirSync(join(pasta, posix.dirname(nome)), { recursive: true });
      writeFileSync(join(pasta, nome), FALSOS[nome] ? texto : globais + texto);
    }
    const abre = (nome) => import(pathToFileURL(join(pasta, nome)).href);
    await abre('host-site.js');
    const { host, HOST_VAZIO } = await abre('host.js');
    return { host, HOST_VAZIO, chamadas, relogio, guardado, documento: mundo.document };
  } finally { rmSync(pasta, { recursive: true, force: true }); }
}
