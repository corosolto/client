#!/usr/bin/env node
/* ============================================================================
   selftest.mjs — A DIAGNOSE MORDE? (lei 3 da casa: régua sem mutação não existe)
   ----------------------------------------------------------------------------
   Sobe uma "produção" sintética num servidor local — HTML com import map,
   módulos com import/export de verdade, version.js, /api/*, /ranking e assets
   com cabeçalho glTF — a partir de uma árvore-fixture descartável, e injeta
   UMA falha por cenário: export arrancado, módulo 404, versão divergente,
   main.js servido como HTML, banco fora, 503 intermitente, GLB em 404, GLB que
   é HTML, flag de ranking incoerente, CSP ausente, raiz lenta… Para cada um,
   a diagnose tem de produzir o ACHADO com o id e a severidade esperados; para o
   cenário `saudavel`, tem de sair TECNICAMENTE VERDE sem nenhum achado ≥ médio.

   A partida sintética usa a árvore REAL (o Game não cabe em fixture) com um
   mapa só; `OPS_MUTANTE=partida-quebrada` prova que crash no update vira
   achado crítico com mapa e stack.

   Toda mutação tem de falhar se não aplicou (docs/LICOES.md §8): cada cenário
   confere que o sinal existe ANTES de conferir o achado. Se um mutante não
   acende, o processo sai 1 — portão cego é vermelho, nunca verde (MC1).

   Uso: node tools/ops/selftest.mjs [--so=<cenario>] [--verboso]
   ============================================================================ */
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sondaBootRemoto, sondaBootLocal } from './probes/boot.mjs';
import { sondaApi } from './probes/api.mjs';
import { sondaRanking } from './probes/ranking.mjs';
import { sondaAssetsRemoto, sondaAssetsLocal } from './probes/assets.mjs';
import { sondaPartidas } from './probes/match.mjs';
import { sondaNavegador, carregaPlaywright } from './probes/browser.mjs';
import { explicar } from './lib/explain.mjs';
import { veredito, codigoDeSaida, renderMarkdown } from './lib/report.mjs';
import { diagnosticar, parseArgs } from './diagnose.mjs';
import { RAIZ_PADRAO } from './lib/repo.mjs';
import { paralelo } from './lib/http.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SO = (process.argv.find((a) => a.startsWith('--so=')) || '').split('=')[1] || '';
const VERBOSO = process.argv.includes('--verboso');
const V = '9.9.9-teste.1';

/* ---------- fixture: a menor árvore que as sondas locais aceitam ---------- */
function fixture(cenario) {
  const raiz = mkdtempSync(join(tmpdir(), 'csbr-ops-'));
  const w = (rel, corpo) => { const abs = join(raiz, rel); mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, corpo); };
  const glb = (n) => Buffer.concat([Buffer.from('glTF'), Buffer.alloc(n - 4, 7)]);
  w('package.json', JSON.stringify({ name: 'fixture', version: V, type: 'module' }));
  w('public/js/version.js', `export const VERSION = '${cenario === 'versao-local-desincronizada' ? '9.9.9-teste.0' : V}';\n`);
  w('public/js/weapons.js', "export const WEAPON_IDS = ['ak', 'awp'];\n");
  w('public/js/glbchars.js', "export const GLB_CHARS = new Set([\n  'heroi', // comentário no meio, como no real\n]);\n");
  w('public/models/characters/heroi.glb', glb(120));
  w('public/js/apibase.js', "const NO_BACKEND = new Set(['health', 'online', 'map-plays', 'leaderboard']);\nconst BASE = (() => { return 'https://backend.invalido'; })();\n");
  w('public/js/main.js', cenario === 'boot-navegador-morto'
    ? "throw new ReferenceError(\"Cannot access 'testMode' before initialization\");\n"
    : "import { foo } from './dep.js';\nimport { VERSION } from './version.js';\nfoo(VERSION);\nwindow.__CS_MAIN_READY__ = true;\nconst b = document.getElementById('btn-jogar'); if (b) b.onclick = () => {};\ntry { fetch('/api/pick', { method: 'POST', body: '{}' }); navigator.sendBeacon('/api/jserror', 'x'); const c = new AbortController(); fetch('/js/dep.js?abortado=1', { signal: c.signal }).catch(() => {}); c.abort(); } catch {}\n");
  w('public/js/dep.js', cenario === 'grafo-local-incoerente' ? 'export const bar = 1;\n' : 'export function foo() {}\n');
  w('public/js/ops.js', readFileSync(join(RAIZ_PADRAO, 'public/js/ops.js')));
  w('public/js/privacy-preferences.js', readFileSync(join(RAIZ_PADRAO, 'public/js/privacy-preferences.js')));
  w('public/js/privacy-runtime.js', readFileSync(join(RAIZ_PADRAO, 'public/js/privacy-runtime.js')));
  w('src/lib/site.ts', cenario === 'ranking-flag-ilegivel' ? 'export const RANKING_ON = flag();\n' : `export const RANKING_ON = ${cenario === 'ranking-desligado-com-flag' ? 'true' : 'false'};\n`);
  w('src/pages/index.astro', cenario === 'index-astro-sem-boot' ? '<html></html>' : `<link rel="stylesheet" href="/style.css?v=${V}"><script type="importmap"></script><script src="/js/ops.js?v=${V}-x" type="module"></script><script src="/js/main.js?v=${V}-x" type="module"></script>navigator.sendBeacon('/api/jserror')`);
  if (cenario !== 'asset-local-faltando') w('public/models/weapons/awp.glb', glb(300));
  w('public/models/weapons/ak.glb', cenario === 'asset-local-corrompido' ? Buffer.from('version https://git-lfs.github.com/spec/v1\n') : glb(200));
  w('public/models/anims/index.json', '{"a":1}');
  w('public/models/anims/foot-offsets.json', '{}');
  w('public/vendor/three.module.js', 'export const REVISION = "160";\n');
  w('public/style.css', 'body{}');
  mkdirSync(join(raiz, 'scripts'), { recursive: true }); mkdirSync(join(raiz, 'tools/eval'), { recursive: true });
  copyFileSync(join(RAIZ_PADRAO, 'scripts/module-cache.mjs'), join(raiz, 'scripts/module-cache.mjs'));
  w('tools/eval/lib/node-minimo.mjs', readFileSync(join(RAIZ_PADRAO, 'tools/eval/lib/node-minimo.mjs')));
  if (cenario === 'coerencia-explode') w('tools/eval/prod-coherence.mjs', "throw new Error('fetch failed [mutante coerencia-explode]');\n");
  else copyFileSync(join(RAIZ_PADRAO, 'tools/eval/prod-coherence.mjs'), join(raiz, 'tools/eval/prod-coherence.mjs'));
  return raiz;
}

/* ---------- a "produção" sintética, com a falha do cenário ---------- */
function servidor(cenario, raiz) {
  const chamadas = {};
  const escritas = [];
  const html = `<!doctype html><html><head><link rel="stylesheet" href="/style.css?v=${V}"><script>const X_PIXEL_ID='teste';const u=document.createElement('script');u.src='https://static.ads-twitter.com/uwt.js';document.head.appendChild(u);</script><script type="importmap">${JSON.stringify({ imports: { './js/main.js': `./js/main.js?v=${V}-x`, './js/dep.js': `./js/dep.js?v=${V}-x`, './js/version.js': `./js/version.js?v=${V}-x`, './js/ops.js': `./js/ops.js?v=${V}-x` } })}</script></head><body><div id="btn-jogar"></div><script type="module" src="/js/ops.js?v=${V}-x"></script><script type="module" src="/js/main.js?v=${V}-x"></script></body></html>`;
  const saude = { ok: true, service: 'fixture', database: true, telemetrySchema: true, fresh: true, stale: [], never: [], operationalFresh: true, operationalStale: [], operationalNever: [] };
  if (cenario === 'banco-fora') saude.database = false;
  if (cenario === 'schema-telemetria') saude.telemetrySchema = false;
  if (cenario === 'mp-sem-heartbeat') { saude.operationalFresh = false; saude.operationalStale = ['eu']; }
  if (cenario === 'pipeline-nunca-gravou') saude.never = ['perf'];
  if (cenario === 'pipelines-parados') { saude.fresh = false; saude.stale = ['match']; }
  if (cenario === 'ingestao-city-parada') { saude.fresh = false; saude.stale = ['city']; }
  const srv = createServer((req, res) => {
    const caminho = req.url.split('?')[0];
    if (req.method !== 'GET' && req.method !== 'HEAD') escritas.push(`${req.method} ${caminho}`);
    chamadas[caminho] = (chamadas[caminho] || 0) + 1;
    const n = chamadas[caminho];
    const envia = (status, corpo, headers = {}) => { res.writeHead(status, headers); res.end(corpo); };
    const csp = cenario === 'sem-csp' ? {} : { 'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'" };
    if (caminho === '/') { const f = () => envia(200, cenario === 'html-sem-importmap' ? '<!doctype html><html><body>manutencao</body></html>' : html, { 'content-type': 'text/html', ...csp }); return cenario === 'html-lento' && n === 1 ? setTimeout(f, 2700) : cenario === 'html-nao-200' ? envia(500, 'erro') : f(); }
    if (caminho === '/js/main.js') return cenario === 'main-js-indisponivel' ? envia(404, '') : cenario === 'main-js-e-html' ? envia(200, '<!doctype html><html>404</html>', { 'content-type': 'text/html' }) : envia(200, readFileSync(join(raiz, 'public/js/main.js')), { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' });
    if (caminho === '/js/dep.js') return cenario === 'modulo-404' ? envia(404, '') : envia(200, cenario === 'export-sumido' ? 'export const bar = 1;\n' : readFileSync(join(raiz, 'public/js/dep.js')), { 'content-type': 'text/javascript' });
    if (caminho === '/js/version.js') return envia(200, `export const VERSION = '${cenario === 'versao-divergente' ? '9.9.9-teste.0' : V}';\n`, { 'content-type': 'text/javascript' });
    if (caminho === '/js/ops.js') return envia(200, readFileSync(join(raiz, 'public/js/ops.js')), { 'content-type': 'text/javascript' });
    if (caminho === '/js/privacy-preferences.js' || caminho === '/js/privacy-runtime.js') return envia(200, readFileSync(join(raiz, 'public', caminho)), { 'content-type': 'text/javascript' });
    // registro servido: a produção pode pedir arma que a árvore não conhece ('novo') ou servir HTML no lugar do módulo
    if (caminho === '/js/weapons.js') return cenario === 'registro-armas-ilegivel' ? envia(200, '<!doctype html><html>404</html>', { 'content-type': 'text/html' }) : envia(200, cenario === 'asset-404-registro-servido' ? "export const WEAPON_IDS = ['ak', 'awp', 'novo'];\n" : readFileSync(join(raiz, 'public/js/weapons.js')), { 'content-type': 'text/javascript' });
    if (caminho === '/js/glbchars.js') return cenario === 'registro-elenco-ilegivel' ? envia(404, '') : envia(200, cenario === 'asset-404-elenco-servido' ? "export const GLB_CHARS = new Set(['heroi', 'novato']);\n" : readFileSync(join(raiz, 'public/js/glbchars.js')), { 'content-type': 'text/javascript' });
    if (caminho === '/api/usage-script.js' && req.method === 'GET') return envia(200, '', { 'content-type': 'application/javascript' });
    if (caminho === '/api/health') return cenario === 'health-indisponivel' ? envia(503, 'down') : envia(200, JSON.stringify(saude), { 'content-type': 'application/json' });
    if (caminho === '/api/online') {
      if (cenario === 'rota-intermitente' && n % 2 === 1) return envia(503, 'cold');
      if (cenario === 'rota-fora') return envia(503, 'down');
      const f = () => envia(200, JSON.stringify({ online: cenario === 'pipelines-parados' ? 4 : 1, presence: 1, inGame: 0, nodesAvailable: 3, nodesTotal: 3 }), { 'content-type': 'application/json' });
      // p95 de 4 amostras é o máximo (lib/http percentil): UMA chamada lenta acende a régua
      return cenario === 'latencia-api' && n === 1 ? setTimeout(f, 2100) : f();
    }
    if (caminho === '/api/map-plays') return cenario === 'rota-404' ? envia(404, '{"error":"not_found"}', { 'content-type': 'application/json' }) : envia(200, '{"plays":{}}', { 'content-type': 'application/json' });
    if (caminho === '/api/leaderboard') return envia(200, cenario === 'ranking-ligado-sem-flag' ? JSON.stringify({ players: [{ nick: 'a' }] }) : '{"disabled":true}', { 'content-type': 'application/json' });
    if (caminho.startsWith('/api/')) return envia(cenario === 'rede-seguranca-rota-desconhecida' ? 200 : 404, JSON.stringify({ error: 'not_found', path: caminho }), { 'content-type': 'application/json' });
    if (caminho === '/ranking') return cenario === 'pagina-ranking-quebrada' ? envia(500, 'erro') : cenario === 'pagina-ranking-vazia' ? envia(200, '') : envia(200, '<html><head><meta name="robots" content="noindex"></head><body>ranking</body></html>', { 'content-type': 'text/html' });
    if (caminho === '/models/weapons/ak.glb' && cenario === 'asset-404') return envia(404, '');
    if (caminho === '/models/weapons/ak.glb' && cenario === 'asset-conteudo-errado') return envia(200, '<!doctype html><html>nope</html>', { 'content-type': 'text/html' });
    const abs = join(raiz, 'public', caminho);
    let corpo; try { corpo = readFileSync(abs); } catch { return envia(404, ''); }
    if (caminho === '/models/weapons/ak.glb' && cenario === 'asset-tamanho-diverge') corpo = Buffer.concat([corpo, Buffer.alloc(50, 1)]);
    if (caminho === '/models/weapons/ak.glb' && cenario === 'asset-erro-http') return envia(503, 'edge');
    const range = /bytes=(\d+)-(\d+)/.exec(req.headers.range || '');
    if (range) { const a = Number(range[1]); const b = Math.min(Number(range[2]), corpo.length - 1); return envia(206, corpo.subarray(a, b + 1), { 'content-range': `bytes ${a}-${b}/${corpo.length}`, 'content-type': 'application/octet-stream' }); }
    return envia(200, corpo, { 'content-type': 'application/octet-stream' });
  });
  return new Promise((f) => srv.listen(0, '127.0.0.1', () => f({ base: `http://127.0.0.1:${srv.address().port}`, fechar: () => new Promise((g) => srv.close(g)), chamadas, escritas })));
}

/* ---------- cenários: id do achado esperado + severidade ---------- */
const CENARIOS = {
  saudavel: null,
  'export-sumido': ['grafo-incoerente', 'critico'],
  'modulo-404': ['grafo-incoerente', 'critico'],
  'versao-divergente': ['versao-divergente', 'alto'],
  'main-js-indisponivel': ['main-js-indisponivel', 'critico'],
  'main-js-e-html': ['main-js-e-html', 'critico'],
  'html-sem-importmap': ['html-sem-importmap', 'critico'],
  'html-nao-200': ['html-nao-200', 'critico'],
  'html-lento': ['html-lento', 'aviso'],
  'sem-csp': ['sem-csp', 'aviso'],
  'health-indisponivel': ['health-indisponivel', 'critico'],
  'banco-fora': ['banco-fora', 'critico'],
  'schema-telemetria': ['schema-telemetria', 'alto'],
  'mp-sem-heartbeat': ['mp-sem-heartbeat', 'alto'],
  'pipeline-nunca-gravou': ['pipeline-nunca-gravou', 'alto'],
  'pipelines-parados': ['pipelines-parados', 'aviso'],
  'ingestao-city-parada': ['ingestao-parada:city', 'medio'],
  'rota-intermitente': ['rota-intermitente:online', 'medio'],
  'rota-fora': ['rota-fora:online', 'alto'],
  'rota-404': ['rota-4xx:map-plays', 'alto'],
  'latencia-api': ['latencia-api:online', 'aviso'],
  'rede-seguranca-rota-desconhecida': ['rede-seguranca-rota-desconhecida', 'medio'],
  'ranking-ligado-sem-flag': ['ranking-ligado-sem-flag', 'medio'],
  'ranking-desligado-com-flag': ['ranking-desligado-com-flag', 'alto'],
  'ranking-flag-ilegivel': ['ranking-flag-nao-lida', 'alto'],
  'pagina-ranking-quebrada': ['pagina-ranking-quebrada', 'alto'],
  'pagina-ranking-vazia': ['pagina-ranking-vazia', 'alto'],
  'asset-404': ['asset-404', 'alto'],
  'asset-404-registro-servido': ['asset-404', 'alto'],
  'registro-armas-ilegivel': ['registro-nao-lido:armas', 'aviso'],
  'asset-404-elenco-servido': ['asset-404', 'alto'],
  'registro-elenco-ilegivel': ['registro-nao-lido:personagens', 'aviso'],
  'asset-conteudo-errado': ['asset-conteudo-errado', 'alto'],
  'asset-tamanho-diverge': ['asset-tamanho-diverge', 'medio'],
  'asset-erro-http': ['asset-erro-http', 'medio'],
  'versao-local-desincronizada': ['versao-local-desincronizada', 'alto'],
  'index-astro-sem-boot': ['index-astro-sem-boot', 'critico'],
  'grafo-local-incoerente': ['grafo-local-incoerente', 'critico'],
  'coerencia-explode': ['coerencia-nao-medida', 'inconclusivo'],
  'asset-local-faltando': ['asset-local-faltando', 'critico'],
  'asset-local-corrompido': ['asset-local-corrompido', 'alto'],
};

async function rodaCenario(cenario) {
  const raiz = fixture(cenario);
  const s = await servidor(cenario, raiz);
  try {
    const [boot, api, ranking] = await Promise.all([
      sondaBootRemoto(s.base, { raiz, timeoutMs: 8000 }),
      sondaApi(s.base, { backend: s.base, repeticoes: 4, pausaMs: 0, timeoutMs: 8000 }),
      sondaRanking(s.base, { backend: s.base, raiz, timeoutMs: 8000 }),
    ]);
    const assets = boot.html?.status === 200 ? await sondaAssetsRemoto(s.base, { raiz, versao: V, compararTamanho: true, timeoutMs: 8000 }) : null;
    const bootLocal = await sondaBootLocal({ raiz });
    const assetsLocal = sondaAssetsLocal({ raiz });
    const sondas = { contexto: { versaoLocal: V }, boot, api, ranking, assets, bootLocal, assetsLocal };
    return { sondas, achados: explicar(sondas) };
  } finally {
    await s.fechar();
    rmSync(raiz, { recursive: true, force: true });
  }
}

const falhas = [];
const ok = (msg) => console.log(`  ✓ ${msg}`);
const ruim = (msg) => { falhas.push(msg); console.error(`  ✗ ${msg}`); };
const t0 = Date.now();

const selecionados = Object.entries(CENARIOS).filter(([cenario]) => !SO || SO === cenario);
const rodados = await paralelo(selecionados, async ([cenario, esperado]) => ({ cenario, esperado, ...(await rodaCenario(cenario)) }), 4);
for (const { cenario, esperado, sondas, achados } of rodados) {
  const graves = achados.filter((a) => ['critico', 'alto', 'medio', 'inconclusivo'].includes(a.severidade));
  if (VERBOSO) console.log(`  · ${cenario}: ${achados.map((a) => `${a.id}[${a.severidade}]`).join(' ') || 'nenhum achado'}`);
  if (!esperado) {
    const v = veredito(achados, sondas);
    // nem AVISO: senão a fixture pode perder o CSP (ou o fresh) e `saudavel` E o mutante seguem verdes (LICOES §8)
    const foraDeInfo = achados.filter((a) => a.severidade !== 'info');
    if (!v.tecnicamenteVerde || foraDeInfo.length) ruim(`'saudavel' devia sair tecnicamente verde sem NENHUM achado além de info; saiu: ${foraDeInfo.map((a) => `${a.id}[${a.severidade}]`).join(' ') || v.motivos.join('; ')}`);
    else ok(`'saudavel' → tecnicamente verde (${achados.length} achado(s), só info: ${achados.map((a) => a.id).join(', ') || 'nenhum'})`);
    continue;
  }
  const [id, sev] = esperado;
  const a = achados.find((x) => x.id === id);
  if (!a) ruim(`MUTAÇÃO '${cenario}' não acendeu '${id}' — portão cego. Achados: ${achados.map((x) => x.id).join(', ') || 'nenhum'}`);
  else if (a.severidade !== sev) ruim(`'${cenario}' acendeu '${id}' como ${a.severidade}, esperado ${sev}`);
  else if (sev === 'inconclusivo' && codigoDeSaida(veredito(achados, sondas)) !== 78) ruim(`'${cenario}' inconclusivo deve sair 78 (não mediu), não régua cega`);
  else if (!a.causa || !a.evidencia || !a.impacto || !a.proximo) ruim(`'${cenario}' acendeu '${id}' sem causa/evidência/impacto/próximo passo completos`);
  else ok(`'${cenario}' → ${id} [${sev}]${sev === 'inconclusivo' ? ' · exit 78' : ''}`);
}

/* diagnose.mjs de ponta a ponta (flags → sondas → veredito → relatório → código de saída) contra a
   produção sintética sadia: é o caminho que `npm run ops:diag` percorre e que as sondas soltas não cobrem. */
if (!SO || SO === 'diagnose') {
  const raiz = fixture('saudavel');
  const s = await servidor('saudavel', raiz);
  try {
    const diag = await diagnosticar(parseArgs(['--remoto', `--base=${s.base}`, `--backend=${s.base}`, `--raiz=${raiz}`, '--sem-arquivo', '--repeticoes=2', '--timeout=8000']));
    const fora = diag.achados.filter((a) => a.severidade !== 'info');
    const md = renderMarkdown(diag);
    if (codigoDeSaida(diag.veredito) !== 0 || fora.length) ruim(`diagnosticar() 'saudavel' devia sair 0 sem achado além de info: ${fora.map((a) => a.id).join(', ') || diag.veredito.motivos.join('; ')}`);
    else if (!diag.sondas.assets?.total || !diag.sondas.assets.itens.every((i) => i.tamanhoBate === true)) ruim(`diagnosticar() na MESMA versão devia comparar o tamanho de todos os assets: ${JSON.stringify(diag.sondas.assets?.itens?.map((i) => i.tamanhoBate))}`);
    else if (!/Tecnicamente verde:\*\* SIM/.test(md) || !/## Comandos executados/.test(md) || diag.comandos.length < 3) ruim('diagnosticar() não rendeu relatório com veredito e comandos executados');
    else if (s.escritas.length) ruim(`diagnosticar() ESCREVEU na produção sintética: ${s.escritas.join(', ')}`);
    else ok(`diagnosticar() 'saudavel' → exit 0, ${diag.sondas.assets.total} assets com tamanho conferido, ${diag.comandos.length} comandos registrados, 0 escritas`);
  } finally { await s.fechar(); rmSync(raiz, { recursive: true, force: true }); }
}

/* navegador: só quando há Playwright + Chromium; sem eles, PULADO com aviso (ambiente, não repo) */
if (!SO || SO === 'navegador') {
  const pw = await carregaPlaywright();
  if (!pw.chromium) console.log(`  · navegador pulado: ${(pw.tentativas || []).slice(0, 2).join(' · ') || 'sem Playwright'}`);
  else {
    for (const [cenario, esperado] of [['saudavel', null], ['boot-navegador-morto', ['boot-navegador-morto', 'critico']]]) {
      const raiz = fixture(cenario);
      const s = await servidor(cenario, raiz);
      try {
        const nav = await sondaNavegador(s.base, { timeoutMs: esperado ? 6000 : 20_000, partida: false });
        if (nav.indisponivel) { console.log(`  · navegador pulado: ${nav.motivo}`); break; }
        const achados = explicar({ navegador: nav });
        if (!esperado) {
          const graves = achados.filter((a) => ['critico', 'alto'].includes(a.severidade));
          if (!nav.mainReady || !nav.btnJogar || nav.ops?.marcos?.main_ready == null || graves.length) ruim(`navegador 'saudavel' devia provar o boot e ler o ops.js: ready=${nav.mainReady} btn=${nav.btnJogar} ops=${JSON.stringify(nav.ops?.marcos)} graves=${graves.map((a) => a.id).join(',')}`);
          else ok(`navegador 'saudavel' → boot provado em ${nav.readyMs} ms, ops.js com marco main_ready=${nav.ops.marcos.main_ready} ms`);
          // "só lê": a fixture TENTA um POST e um beacon (LICOES §8: a mutação tem de ter aplicado) e nada pode chegar ao servidor
          const tentou = nav.escritasBloqueadas.some((e) => /^POST \/api\/pick/.test(e)) && nav.escritasBloqueadas.some((e) => /^BEACON \/api\/jserror/.test(e));
          if (!tentou) ruim(`MUTAÇÃO de escrita não aplicou: a página não tentou POST /api/pick + beacon /api/jserror (viu: ${nav.escritasBloqueadas.join(', ') || 'nada'})`);
          else if (s.escritas.length) ruim(`navegador 'saudavel' ESCREVEU no servidor: ${s.escritas.join(', ')} — o contrato "só lê" está furado`);
          else ok(`navegador 'saudavel' → ${nav.escritasBloqueadas.length} escrita(s) barradas antes da rede (${nav.escritasBloqueadas.join(', ')}), 0 chegaram`);
          // a fixture também aborta um fetch de propósito: cancelamento pela página não é recurso falho
          if (nav.ruidoTerceirosRemovido !== 1) ruim(`MUTAÇÃO de terceiro não aplicou: pixel removido=${nav.ruidoTerceirosRemovido}, esperado 1`);
          else if (nav.consoleErros.length) ruim(`navegador 'saudavel' mediu o pixel bloqueado pela CSP como erro do jogo: ${nav.consoleErros.join(' · ')}`);
          else ok("navegador 'saudavel' → pixel de anúncio removido antes da avaliação, sem erro de CSP no relatório");
          if (nav.requestsFalhas.length) ruim(`navegador 'saudavel' acusou recurso falho por pedido cancelado/barrado: ${nav.requestsFalhas.join(' · ')}`);
          else ok("navegador 'saudavel' → fetch abortado pela página e escritas barradas não contam como recurso falho");
        } else {
          const a = achados.find((x) => x.id === esperado[0]);
          if (!nav.pageErrors.some((e) => /testMode/.test(e))) ruim("MUTAÇÃO 'boot-navegador-morto' não aplicou: sem pageerror de TDZ");
          else if (!a || a.severidade !== esperado[1]) ruim(`MUTAÇÃO 'boot-navegador-morto' não virou ${esperado[0]} [${esperado[1]}]; achados: ${achados.map((x) => x.id).join(', ')}`);
          else ok(`navegador 'boot-navegador-morto' → ${a.id} [${a.severidade}] (${nav.pageErrors[0]})`);
        }
      } finally { await s.fechar(); rmSync(raiz, { recursive: true, force: true }); }
    }
  }
}

/* partida sintética: árvore real, um mapa, e o mutante de crash em memória */
if (!SO || SO === 'partida') {
  const sadia = await sondaPartidas({ raiz: RAIZ_PADRAO, mapas: '1', modos: 'rounds', updates: 300, timeoutMs: 120_000 });
  const achadosSadia = explicar({ partidas: sadia });
  if (sadia.fatal || achadosSadia.some((a) => a.severidade === 'critico' || a.severidade === 'alto')) ruim(`partida sintética sadia acusou: ${sadia.fatal || achadosSadia.map((a) => a.id).join(', ')}`);
  else ok(`partida sintética sadia: ${sadia.partidas.length} partida(s), ${sadia.partidas[0]?.updates} updates, live=${sadia.partidas[0]?.chegouLive}`);
  const quebrada = await sondaPartidas({ raiz: RAIZ_PADRAO, mapas: '1', modos: 'rounds', updates: 60, timeoutMs: 120_000, mutante: 'partida-quebrada' });
  const crash = explicar({ partidas: quebrada }).find((a) => a.id.startsWith('partida-crash:'));
  if (!quebrada.partidas.some((p) => p.erros.length)) ruim("MUTAÇÃO 'partida-quebrada' não aplicou: nenhuma exceção registrada");
  else if (!crash || crash.severidade !== 'critico' || !/partida-quebrada/.test(crash.evidencia)) ruim(`MUTAÇÃO 'partida-quebrada' não virou achado crítico com a evidência do stack`);
  else ok(`'partida-quebrada' → ${crash.id} [critico]`);
}

console.log(`\n  ${falhas.length ? `${falhas.length} falha(s)` : 'todos os mutantes morderam'} em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(falhas.length ? 1 : 0);
