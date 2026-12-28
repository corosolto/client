/* O host do site rodando em Node: host-site, host-medicao, host-api e contagem REAIS; rede, DOM, relógio e as partes que abrem tela falsos.
   `fontes` troca o texto de um módulo: é por onde entra o mutante. */
import { readFileSync } from 'node:fs';

const FALSOS = {
  'privacy-preferences.js': 'export const analyticsAllowed = () => globalThis.__hostEmNode.consentido;',
  'apibase.js': 'export const apiUrl = (p) => p; export const fetchComRetry = (p) => globalThis.__hostEmNode.fetch(p); export const versaoComOrigem = (v) => v;',
  'client-id.js': "export const clientUuid = () => globalThis.__hostEmNode.id(); export const getAnonId = () => 'navegador';",
  'version.js': "export const VERSION = 'teste';",
  'player-unique.js': 'export const jogadoresUnicos = { evento() {} };',
};
/* As partes que precisam da página entram com o contrato preenchido: aqui se mede se o host-site.js as entrega. */
const PARTES = { 'host-ranking.js': ['ranking'], 'host-conta.js': ['conta', 'social'], 'host-loja.js': ['loja', 'passe'] };
const REAIS = ['host.js', 'contagem.js', 'host-api.js', 'host-medicao.js', ...Object.keys(PARTES), 'host-site.js'];   // ordem de dependência
let mundos = 0;

export async function hostEmNode({ consentido = true, fontes = {} } = {}) {
  const chamadas = [], guardado = new Map();
  const cofre = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, String(v)) };
  const nada = () => {};
  let ids = 0;
  const mundo = {
    consentido, id: () => `id-${++ids}`, window: {}, location: { search: '', pathname: '/' },
    document: { hidden: false, visibilityState: 'visible', referrer: '', addEventListener: nada, querySelector: () => null, getElementById: () => null },
    navigator: { webdriver: false, userAgent: '', platform: '', maxTouchPoints: 0 }, screen: { width: 1200, height: 800 },
    innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1, localStorage: cofre, sessionStorage: cofre, performance: { now: () => 1000 },
    addEventListener: nada, removeEventListener: nada, setTimeout: () => 0, clearTimeout: nada, setInterval: () => 0, requestAnimationFrame: nada,
    fetch(caminho, op) { chamadas.push({ rota: caminho.replace('/api/', ''), corpo: op?.body ? JSON.parse(op.body) : null }); return Promise.resolve({ ok: true, json: async () => ({}) }); },
  };
  globalThis.__hostEmNode = mundo;
  const carimbo = `\n/* mundo ${++mundos} */`;
  const endereco = (texto) => `data:text/javascript;base64,${Buffer.from(texto + carimbo).toString('base64')}`;
  const enderecos = Object.fromEntries(Object.entries(FALSOS).map(([nome, texto]) => [nome, endereco(texto)]));
  const globais = `const { ${Object.keys(mundo).filter((k) => !['consentido', 'id'].includes(k)).join(', ')} } = globalThis.__hostEmNode;\n`;
  for (const nome of REAIS) {
    const texto = PARTES[nome]
      ? `import { HOST_VAZIO } from './host.js';\nconst cheia = (secao) => Object.fromEntries(Object.keys(HOST_VAZIO[secao]).map((metodo) => [metodo, () => {}]));\n${PARTES[nome].map((secao) => `export const ${secao} = cheia('${secao}');`).join('\n')}`
      : fontes[nome] ?? readFileSync(new URL(`../../../public/js/${nome}`, import.meta.url), 'utf8');
    enderecos[nome] = endereco(globais + texto.replace(/from '\.\/([\w-]+\.js)'/g, (_, de) => {
      if (!enderecos[de]) throw new Error(`host-em-node: ${nome} importa ${de}, que não tem módulo real nem falso`);
      return `from '${enderecos[de]}'`;
    }).replace(/^import '\.\/([\w-]+\.js)';/gm, (_, de) => `import '${enderecos[de] ?? 'data:text/javascript,'}';`));
  }
  await import(enderecos['host-site.js']);
  const { host, HOST_VAZIO } = await import(enderecos['host.js']);
  return { host, HOST_VAZIO, chamadas };
}
