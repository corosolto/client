// Roda, com relógio falso, os trechos reais do jogo e da régua: do portão até desligar a rede, mais a conta e o ORC3.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { awaitBodies } from '../tools/eval/boot-network-body.mjs';
import { chaveDeCarga, pedidosDeRede, somaCargas } from '../tools/eval/boot-overlay.mjs';

const le = (arquivo) => readFileSync(new URL('../' + arquivo, import.meta.url), 'utf8');
const MAIN = le('public/js/main.js'), REGUA = le('tools/eval/boot-orcamento-check.mjs'), JANELA = le('tools/eval/boot-network-window.mjs');
const PORTAO = 4000, EPOCA = 1_700_000_000_000, BASE = 'http://boot.local';
const troca = (texto, de, para) => { assert.equal(texto.split(de).length, 2, `âncora ausente ou repetida: ${de}`); return texto.replace(de, () => para); };
const corta = (texto, de, ate, fim = '') => { const i = texto.indexOf(de), f = texto.indexOf(ate, i); assert.ok(i >= 0 && f > i, `trecho sumiu: ${de}`); return texto.slice(i, f) + fim; };
const respira = async () => { for (let i = 0; i < 6; i++) await new Promise((ok) => setImmediate(ok)); };
const ESPERA = "  await Promise.race([awaitFauna(()=>reqs.values()),infraP]);\n";
const PEDE_FAUNA = 'preloadMapAmbientLife(mapa).then(rebuildCurrent).catch(() => {});';

async function mede({ conferencia = 0, main = MAIN, regua = REGUA } = {}) {
  let agora = 0, rede = true, numero = 0, fechou = null;
  const fila = [], reqs = new Map(), registros = new Map(), corpos = new Map();
  const depois = (fn, ms = 0) => { fila.push({ t: agora + ms, n: ++numero, fn }); };
  const pede = (caminho, dura) => {
    if (!rede) return;
    const id = String(++numero), url = BASE + caminho, registro = { id, payloadBytes: 1000 };
    reqs.set(id, { requestId: id, serverID: id, url, type: 'XHR', method: 'GET', inicio: EPOCA + agora, fim: EPOCA + agora + dura, erro: null, bytes: 1000, canceladaUi: false });
    registros.set(id, registro); corpos.set({}, { id, url, state: 'checked', record: registro });
  };
  let soltaProps; const props = new Promise((ok) => { soltaProps = ok; });
  vm.runInNewContext(`let _splashReady = false, _splashPorFailsafe = false, _menuLoadSeq = 0;
${corta(main, 'function _splashSetReady() {', '\n}\n', '\n}')}
${corta(main, 'async function loadMenuBackdrop() {', '\n}\n', '\n}')}
loadMenuBackdrop().then(_splashSetReady);`, {
    setTimeout: depois, currentMap: 'praca_poderes', comMapaCarregado: async (id, monta) => monta({ id }), rebuildMenuBackdrop() {}, menuProps: () => [], preloadMapProps: () => props,
    textures: { liberarPosterImgs() {} }, preloadMapAmbientLife: async () => pede('/models/ambient/gato.glb', 5),
    host: { medicao: { marco() {} } }, marcoFunil() {}, _bootPhase: { set() {} }, _lstat: {}, tr: (x) => x, document: { getElementById: () => null },
  });
  await respira(); agora = PORTAO - 100; pede('/models/props/banco.glb', 99); agora = PORTAO; soltaProps(); await respira();
  const contexto = vm.createContext({
    Date: { now: () => EPOCA + agora }, setTimeout: depois, URL, reqs, infraP: new Promise(() => {}), awaitBodies, chaveDeCarga, pedidosDeRede, somaCargas, lazyPosterSubset: () => true,
    readyExact: { time: PORTAO, timeOrigin: EPOCA, cause: 'assets', hidden: false }, frozenCutoff: null, terminalCapture: null, localProof: null, context: { close: async () => {} },
    page: { evaluate: async (f, a) => (a ? a.expected.map((id) => ({ id, state: 'checked' })) : /__csSplashCause/.test(f) ? { cause: 'assets', timeOrigin: EPOCA, now: agora, hidden: false } : { trace: [], current: {} }),
      waitForFunction: async (_, epoca) => { while (EPOCA + agora < epoca) await new Promise((ok) => depois(ok, 10)); } },
    cdp: { send: async (comando) => { if (comando === 'Network.disable') { rede = false; fechou = agora - PORTAO; } } },
    collectPosterProof: () => ({}), awaitLocalModuleProof: async () => ({}), origin: { url: BASE, byId: registros }, isentas: new Set(), TETO_BYTES: 1e9, TETO_REQS: 1e9,
    bodyRecords: corpos, bodyChecks: new Map([[[...registros.keys()][0], new Promise((ok) => depois(ok, 50 + conferencia))]]), corposEsperados: new Map(), verificacoes: new Map(), verificados: new Set(), serverIds: new Set(), servedPayloads: new Map(),
    InfraError: Error, marcaInfra: (m) => { throw new Error(m); }, guest: { seal: async ({ closeObservation }) => { await closeObservation(); return { ok: true }; } },
  });
  const campo = (nome) => regua.match(new RegExp(`^    ${nome}: .*,$`, 'm'))[0];
  const rodada = vm.runInContext(`${JANELA.replace(/^export /gm, '')}
(async () => {
${corta(regua, '  const currentReady=await page.evaluate', '  if(!guestResult.ok)')}
${corta(regua, '  const ate=', '  const resultado = {')}
  const cand = { causa,
${['bytes', 'reqs', 'ultimoProp', 'primeiraFauna'].map(campo).join('\n')}
  };
${corta(regua, 'const veredito=', '\nconst relatar')}
  return { ...cand, ORC3: veredito(cand, cand).ORC3 };
})()`, contexto);
  let saida, falha; rodada.then((r) => { saida = r; }, (e) => { falha = e; });
  while (!saida && !falha) {
    await respira(); if (saida || falha) break;
    fila.sort((a, b) => a.t - b.t || a.n - b.n); const proximo = fila.shift(); assert.ok(proximo, 'a régua parou de esperar sem terminar');
    agora = Math.max(agora, proximo.t); proximo.fn();
  }
  if (falha) throw falha;
  return { ORC3: saida.ORC3, reqs: saida.reqs, bytes: saida.bytes, fauna: saida.primeiraFauna - PORTAO, fechou };
}

const prazo = () => Number(JANELA.match(/^export const FAUNA_ESPERA_MS=(\d+);/m)[1]);
const atrasoDoJogo = () => Number(corta(MAIN, 'async function loadMenuBackdrop() {', '\n}\n').match(/\}, (\d+)\);/)[1]);

test('a espera da régua é maior que o atraso da fauna no jogo', () => assert.ok(prazo() > atrasoDoJogo(), `${prazo()} ms contra ${atrasoDoJogo()} ms`));
for (const conferencia of [0, 100, 190, 210, 400]) test(`conferência de ${conferencia} ms: a fauna aparece e o ORC3 fica verde`, async () => {
  const m = await mede({ conferencia }); assert.equal(m.fauna, atrasoDoJogo()); assert.equal(m.ORC3, true);
});
test('a fauna de depois do portão não entra na conta de pedidos nem de bytes', async () => {
  const depois = await mede(), antes = await mede({ regua: troca(REGUA, ESPERA, '') });
  assert.ok(Number.isFinite(depois.fauna) && !Number.isFinite(antes.fauna));
  assert.deepEqual([depois.reqs, depois.bytes], [antes.reqs, antes.bytes]); assert.equal(depois.reqs, 1);
});
test('mutante: conta que não usa a janela congelada muda os dois números', async () => {
  const m = await mede({ regua: troca(REGUA, 'const ate=gateRequests,', 'const ate=[...reqs.values()],') });
  assert.equal(m.reqs, 2); assert.equal(m.bytes, 2000);
});
test('mutante: a fauna nunca é pedida', async () => {
  const m = await mede({ main: troca(MAIN, PEDE_FAUNA, '') });
  assert.equal(m.fauna, Infinity); assert.equal(m.ORC3, false); assert.equal(m.fechou, 50 + prazo());
});
test('mutante: a fauna é pedida antes do último objeto', async () => {
  const faunaCedo = vm.runInNewContext(`${corta(REGUA, 'const FAUNA_ADIADA =', 'const SPLASH_READY')}\nfaunaCedo`);
  const m = await mede({ main: faunaCedo(MAIN) }); assert.ok(m.fauna < 0); assert.equal(m.ORC3, false);
});
test('mutante: sem a espera, a conferência rápida volta a perder a fauna', async () => {
  const regua = troca(REGUA, ESPERA, '');
  for (const conferencia of [0, 100, 190]) { const m = await mede({ conferencia, regua }); assert.equal(m.fauna, Infinity); assert.equal(m.ORC3, false); }
});
