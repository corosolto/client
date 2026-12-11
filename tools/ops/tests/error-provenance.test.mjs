/* REDE CAÍDA NÃO É DEFEITO DE CÓDIGO (BUG-170, #592).
   ═══════════════════════════════════════════════════════════════════════════════════
   O coletor chamava de `codigo` — e portanto abria issue automática de crash — toda
   rejeição de fetch que caísse na janela de carga da partida. Três issues idênticas
   nasceram disso: #125 ("network error", Firefox), #201 ("Load failed", WebKit) e
   #592, que é a #125 de volta DEPOIS de fechada.

   Por que o corte antigo não pegava, nos dois degraus:

   • `isOpaqueNoise` desiste logo no começo quando há `source` OU `stack`. O launch
     watchdog SEMPRE preenche os dois (`source='promise'`, `stack='TypeError: network
     error'`), então o ramo `^network error$` de `OPAQUE_RE` nunca rodava para esses
     payloads — era letra morta justamente no caso que ele dizia cobrir.
   • E mesmo que rodasse: o watchdog embrulha a mensagem em "Falha ao abrir <etapa>: …",
     e a âncora `^…$` já não casava.

   Esta régua tranca o contrato dos dois lados: a classificação no servidor e a redação
   ESPELHADA no cliente (`src/pages/index.astro`), que é o que impede a queda de rede de
   derrubar o painel de launch. Se os dois textos divergirem, a rede volta a abrir issue
   de um lado ou a acusar falha falsa do outro.

   uso: npm run ops:test
   ═══════════════════════════════════════════════════════════════════════════════════ */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { classifyCrash, crashFamily, crashFamilyKey, crashFingerprint } from '../../../src/lib/error-provenance.mjs';

const ORIGEM = 'https://www.csbrasil.online';
const raiz = (p) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));

/* Os payloads abaixo são as linhas REAIS das issues, campo por campo — "Origem" do corpo
   da issue é o `source`, e é ele (junto do stack) que desarmava o isOpaqueNoise. */

test('#592: a forma embrulhada pelo watchdog não é crash de código', () => {
  assert.equal(classifyCrash({
    message: 'Falha ao abrir partida: network error',
    source: 'promise',
    stack: 'TypeError: network error',
  }, ORIGEM), 'recuperavel');
});

test('#125: a forma crua também não — e ela CARREGA stack, que é o que matava o OPAQUE_RE', () => {
  assert.equal(classifyCrash({
    message: 'network error',
    source: '',
    stack: 'TypeError: network error',
  }, ORIGEM), 'recuperavel');
});

test('#201: "Load failed" é a mesma queda escrita pelo WebKit, com stack same-origin do three', () => {
  assert.equal(classifyCrash({
    message: 'Falha ao abrir partida: Load failed',
    source: 'promise',
    stack: '@https://www.csbrasil.online/vendor/three.module.js:43521:60',
  }, ORIGEM), 'recuperavel');
});

test('Chromium escreve "Failed to fetch" para a mesma falha', () => {
  assert.equal(classifyCrash({ message: 'Failed to fetch', source: '', stack: '' }, ORIGEM), 'recuperavel');
});

/* ── O QUE O CORTE NÃO PODE ENGOLIR ─────────────────────────────────────────────── */

test('cache-split ganha de rede: "Failed to fetch dynamically imported module" é BUG-39', () => {
  assert.equal(classifyCrash({
    message: 'Failed to fetch dynamically imported module: https://www.csbrasil.online/js/main.js',
    source: 'https://www.csbrasil.online/js/main.js',
    stack: '',
  }, ORIGEM), 'cache-split');
});

test('defeito de verdade com a palavra "fetch" na mensagem segue sendo codigo', () => {
  assert.equal(classifyCrash({
    message: "Cannot read properties of null (reading 'fetch')",
    source: 'https://www.csbrasil.online/js/main.js:1200:4',
    stack: 'TypeError: Cannot read properties of null\n    at https://www.csbrasil.online/js/main.js:1200:4',
  }, ORIGEM), 'codigo');
});

test('a âncora é a mensagem INTEIRA: rede citada no meio de um defeito não corta', () => {
  assert.equal(classifyCrash({
    message: 'falha ao montar o roster depois de network error',
    source: 'https://www.csbrasil.online/js/main.js:3455:9',
    stack: 'Error\n    at https://www.csbrasil.online/js/main.js:3455:9',
  }, ORIGEM), 'codigo');
});

/* ── ESPELHO CLIENTE ↔ SERVIDOR ─────────────────────────────────────────────────── */

test('a REDE_RE do servidor e a erroDeRede do cliente têm a MESMA redação', () => {
  const servidor = readFileSync(raiz('src/lib/error-provenance.mjs'), 'utf8');
  const cliente = readFileSync(raiz('src/pages/index.astro'), 'utf8');
  const literal = /\/\^\(\?:falha ao abrir \[\^:\]\{1,40\}: \)\?\(\?:network error\|load failed\|failed to fetch\|networkerror when attempting to fetch resource\\\.\?\)\$\/i/;
  assert.match(servidor, literal, 'REDE_RE sumiu ou mudou em src/lib/error-provenance.mjs');
  assert.match(cliente, literal, 'erroDeRede sumiu ou divergiu em src/pages/index.astro');
});

test('o watchdog do cliente consulta erroDeRede antes de derrubar o launch', () => {
  const cliente = readFileSync(raiz('src/pages/index.astro'), 'utf8');
  assert.match(
    cliente,
    /if \(lancamento\.ativo && interna && !erroIgnoravel\(r\) && !erroDeRede\(.+\)\) lancamento\.fail\(/,
    'a guarda de rede saiu do unhandledrejection — a queda de rede volta a virar "Falha ao abrir partida"',
  );
});

/* ── #798: EvalError DE CSP VINDO DE SCRIPT blob: INJETADO ───────────────────────────
   O jogo não roda script blob: nem eval (script-src sem blob: e sem 'unsafe-eval'). O
   source `blob:https://…` não casava /^https?:/ e a URL de dentro do blob dava origem
   própria: virava `codigo`. Mutantes que esta régua pega: apagar a guarda; mover a guarda
   para depois do bloco sourceOrigin; exigir só a mensagem (3); exigir só o blob: (4);
   divergir a redação de um lado (7). */

const EVAL_CSP_798 = "Uncaught EvalError: Evaluating a string as JavaScript violates the following Content Security Policy directive because 'unsafe-eval' is not an allowed source of script: script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com\".";
const BLOB_798 = 'blob:https://www.csbrasil.online/a5428b51-d0be-4e18-a6da-fd19c6f8ad38:2:1320381';

const fnvBruto = (texto) => {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = (h * 16777619) >>> 0; }
  return `0000000${h.toString(16)}`.slice(-8);
};

test('#798 (1): o payload do teste é o da issue (fingerprint 1cda8537)', () => {
  // A chave publicada usava o texto bruto, antes da normalização de object URLs (#1151).
  assert.equal(fnvBruto(`error|${EVAL_CSP_798}|${BLOB_798}`), '1cda8537');
});

test('#798 (2): EvalError de CSP com source blob: é externo', () => {
  assert.equal(classifyCrash({ message: EVAL_CSP_798, source: BLOB_798 }, ORIGEM), 'externo');
});

test('#798 (3): o mesmo EvalError vindo de /js/*.js é eval nosso e segue codigo', () => {
  assert.equal(classifyCrash({ message: EVAL_CSP_798, source: 'https://www.csbrasil.online/js/main.js:10:5' }, ORIGEM), 'codigo');
});

test('#798 (4): outro erro com source blob: segue codigo', () => {
  assert.equal(classifyCrash({ message: 'TypeError: x is not a function', source: BLOB_798 }, ORIGEM), 'codigo');
});

test('#798 (5): textura blob: do GLTFLoader segue recuperavel', () => {
  assert.equal(classifyCrash({
    message: "THREE.GLTFLoader: Couldn't load texture blob:https://www.csbrasil.online/0b6f6c3e-1d2a-4c55-9f0e-2a7d1c9b8e11",
    source: '',
    stack: '',
  }, ORIGEM), 'recuperavel');
});

test('#798 (6): o EvalError sem source nem stack segue codigo', () => {
  assert.equal(classifyCrash({ message: EVAL_CSP_798, source: '', stack: '' }, ORIGEM), 'codigo');
});

test('#798 (7): a EVAL_CSP_RE do servidor e a evalCsp do cliente têm a MESMA redação', () => {
  const servidor = readFileSync(raiz('src/lib/error-provenance.mjs'), 'utf8');
  const cliente = readFileSync(raiz('src/pages/index.astro'), 'utf8');
  const literal = /\/\\bEvalError\\b\.\*'unsafe-eval' is not an allowed source of script\//;
  const guarda = /\/\^blob:\/i\.test\(sourceText\) && evalCsp\.test\(String\(mensagem \|\| ''\)\)\) return false;/;
  assert.match(servidor, literal, 'EVAL_CSP_RE sumiu ou mudou em src/lib/error-provenance.mjs');
  assert.match(cliente, literal, 'evalCsp sumiu ou divergiu em src/pages/index.astro');
  assert.match(cliente, guarda, 'a guarda blob: do espelho sumiu em src/pages/index.astro');
});

/* ── FAMÍLIA: a mesma falha em cada língua do navegador é UMA issue ─────────────── */

/* Mensagens literais de `js_error` (alpha.156/157) e das issues #1425 #1435 #1436 #1439 #1445. */
const TRES_FORA_DO_MAPA = [
  'TypeError: The specifier “three” was a bare specifier, but was not remapped to anything. Relative module specifiers must start with “./”, “../” or “/”.',
  'Falha ao abrir a arena: O especificador “three” era um especificador simples, mas não foi remapeado para nada. Especificadores de módulo relativos devem começar com “./”, “../” ou “/”.',
  'Falha ao abrir a arena: Le spécificateur « three » était un spécificateur simple, mais n’a pas été remappé. Les spécificateurs relatifs de modules doivent commencer par « ./ », « ../ » ou « / ».',
  'Falha ao abrir a arena: “three” belirteci çıplak boş belirteçti ama hiçbir şeyle eşlenmedi. Göreli modül belirteçleri “./”, “../” veya “/” ile başlamalıdır.',
  'Falha ao abrir a arena: O indicador «three» estaba baleiro, pero non se volveu asociar a nada. Os indicadores de módulo relativos deben comezar con «./», «../», ou «/».',
  'TypeError: Спецификатор «three» являлся голым спецификатором, но не был переназначен на что-либо. Связанные спецификаторы модуля должны начинаться с «./», «../» или «/».',
  'TypeError: “three”是一个裸说明符，但未重新进行任何映射。相对模块说明符必须以“./”、 “../”或 “/”开头。',
  'Uncaught TypeError: Failed to resolve module specifier "three". Relative references must start with either "/", "./", or "../".',
  'Uncaught TypeError: Failed to resolve module specifier "three/addons/loaders/GLTFLoader.js". Import Map: "three/addons/loaders/GLTFLoader.js" matches with "three/addons/" but is blocked by a null value',
  "Falha ao abrir a arena: Module name, 'three' does not resolve to a valid URL.",
];

test('o `three` fora do import map é uma família só, em toda língua e engine', () => {
  for (const message of TRES_FORA_DO_MAPA) assert.equal(crashFamily(message), 'modulo-nao-mapeado:three', message);
  assert.equal(new Set(TRES_FORA_DO_MAPA.map(crashFamilyKey)).size, 1);
});

test('bare specifier sem import map é codigo: purga não resolve (alpha.157, 27/11)', () => {
  for (const message of TRES_FORA_DO_MAPA) {
    assert.equal(classifyCrash({ message, source: 'https://www.csbrasil.online/js/main.js', stack: '' }, ORIGEM), 'codigo', message);
  }
});

test('o prefixo do launch watchdog não separa a família do erro cru', () => {
  const cru = "Uncaught TypeError: Cannot read properties of null (reading 'update')";
  const embrulhado = "Falha ao abrir partida: Cannot read properties of null (reading 'update')";
  assert.equal(crashFamily(cru), crashFamily(embrulhado));
  assert.notEqual(crashFamily(cru), crashFamily("Falha ao abrir partida: Cannot read properties of null (reading 'net')"));
});

test('`Error:` simples do onerror e o embrulho do watchdog caem na mesma família', () => {
  const embrulhado = 'Falha ao abrir partida: arena sem spawn';
  for (const cru of ['Uncaught Error: arena sem spawn', 'Error: arena sem spawn', 'Falha ao abrir partida: Error: arena sem spawn']) {
    assert.equal(crashFamily(cru), crashFamily(embrulhado), cru);
  }
  // Só o nome genérico no começo sai: outro nome de erro e `error:` no meio continuam.
  assert.notEqual(crashFamily('AbortError: arena sem spawn'), crashFamily(embrulhado));
  assert.equal(crashFamily('falhou com error: x'), 'falhou com error: x');
});

test('caminho relativo citado num erro comum não vira módulo fora do mapa', () => {
  assert.notEqual(crashFamily('Error: "./js/main.js" failed, see ../docs'), 'modulo-nao-mapeado:.');
  assert.doesNotMatch(crashFamily("Cannot read properties of undefined (reading './x')"), /^modulo-nao-mapeado/);
});

test('a chave da família é estável e cabe na busca da issue', () => {
  assert.equal(crashFamilyKey(TRES_FORA_DO_MAPA[0]), `familia-${crashFingerprint('familia', 'modulo-nao-mapeado:three', '')}`);
  assert.match(crashFamilyKey('qualquer coisa'), /^familia-[0-9a-f]{8}$/);
});

const UUID_A = '689c89d8-2851-4666-9d3f-f7a651f69583';
const UUID_B = '12282842-f62c-48d1-978d-448b82325a94';
const texturaBlob = (uuid, origem = ORIGEM) => `THREE.GLTFLoader: Couldn't load texture blob:${origem}/${uuid}`;

function coletorInline() {
  const pagina = readFileSync(raiz('src/pages/index.astro'), 'utf8');
  const trecho = (nome, obrigatorio = true) => {
    const ini = pagina.indexOf(`function ${nome}(`);
    if (!obrigatorio && ini < 0) return '';
    assert.ok(ini > 0, `${nome} sumiu do index.astro`);
    return pagina.slice(ini, pagina.indexOf('\n  }', ini) + 4);
  };
  const ctx = vm.createContext({
    window: { __csPrivacy: { allowed: () => true } },
    navigator: { sendBeacon: () => true }, Blob: class {},
    contexto: () => ({}), erroIgnoravel: () => false,
    reportando: false, enviados: {}, corpos: {},
    nExternos: 0, nMidia: 0, nConsole: 0, nEnviados: 0,
    TETO_EXTERNO: 3, TETO_MIDIA: 2, TETO_CONSOLE: 3, TETO_SESSAO: 10,
  });
  vm.runInContext(['digital', 'corta', 'reporta'].map((nome) => trecho(nome)).join('\n')
    + '\n' + trecho('normalizaFingerprint', false), ctx);
  return (kind, message, source) => {
    const resultado = ctx.reporta(kind, message, source, 'pilha do jogo', false);
    assert.ok(resultado?.corpo, 'o coletor real precisa produzir um payload');
    return JSON.parse(resultado.corpo);
  };
}

test('#1151: UUIDs blob diferentes colapsam na mensagem e no source', () => {
  assert.equal(crashFingerprint('warn', texturaBlob(UUID_A), null), crashFingerprint('warn', texturaBlob(UUID_B), null));
  assert.equal(crashFingerprint('error', EVAL_CSP_798, BLOB_798), crashFingerprint('error', EVAL_CSP_798, BLOB_798.replace(/a5428b51-d0be-4e18-a6da-fd19c6f8ad38/, UUID_B)));
});

test('#1151: só o UUID blob sai da chave; origem, sufixo e mensagem ficam', () => {
  const origem = `blob:${ORIGEM}/${UUID_A}`;
  const fp = crashFingerprint('error', 'falha', `${origem}:2:10`);
  assert.equal(fp, fnvBruto(`error|falha|blob:${ORIGEM}:2:10`));
  for (const source of [origem.replace('https:', 'http:'), origem.replace('.online', '.online:4321'), `${origem}:3:10`, `${origem}/outra-textura`])
    assert.notEqual(fp, crashFingerprint('error', 'falha', source), source);
  assert.notEqual(fp, crashFingerprint('error', 'outra falha', `${origem}:2:10`));
});

test('#1151: mensagens comuns, UUIDs fora de blob e tokens incompletos mantêm o hash bruto', () => {
  for (const [kind, message, source] of [
    ['error', 'Erro sem blob nenhum', `${ORIGEM}/js/main.js:10:5`],
    ['error', `UUID ${UUID_A}`, `${ORIGEM}/${UUID_A}`],
    ['warn', `blob:${ORIGEM}/nao-e-uuid`, null],
    ['warn', `blob:${ORIGEM}/689c89d8-2851-4666-9d3f-f7a651f6958`, null],
    ['warn', `blob:${ORIGEM}/689c89d8-2851-4666-9d3f-f7a651f69583suffix`, null],
    ['error', null, undefined],
  ]) assert.equal(crashFingerprint(kind, message, source), fnvBruto(`${kind}|${message ?? ''}|${source ?? ''}`));
});

test('#1151: reporta usa a mesma chave e preserva o texto bruto no payload', () => {
  const reporta = coletorInline();
  for (const [kind, message, source] of [
    ['warn', texturaBlob(UUID_A), null],
    ['error', EVAL_CSP_798, BLOB_798],
    ['error', 'Erro sem blob nenhum', `${ORIGEM}/js/main.js:10:5`],
    ['error', `  ${texturaBlob(UUID_B)}  `, `  blob:http://localhost:4321/${UUID_A}:1:2  `],
  ]) {
    const corpo = reporta(kind, message, source);
    assert.equal(corpo.message, message.trim().slice(0, 500).trim());
    assert.equal(corpo.source, source?.trim().slice(0, 300).trim() || null);
    assert.equal(corpo.fingerprint, crashFingerprint(corpo.kind, corpo.message, corpo.source));
  }
  assert.equal(reporta('warn', texturaBlob(UUID_B), null).fingerprint, crashFingerprint('warn', texturaBlob(UUID_A), null));
});

test('#1494/#1495: rejeição com Error de outro realm cai na mesma família do erro cru', () => {
  const pagina = readFileSync(fileURLToPath(new URL('../../../src/pages/index.astro', import.meta.url)), 'utf8');
  assert.match(pagina, /lancamento\.fail\(comoErro\(r\), 'promise'\)/, 'o watchdog embrulha a rejeição com comoErro');
  const ini = pagina.indexOf('function comoErro(');
  assert.ok(ini > 0, 'comoErro sumiu do index.astro');
  const ctx = vm.createContext({});
  vm.runInContext(pagina.slice(ini, pagina.indexOf('\n  }', ini) + 4), ctx);
  const outroRealm = vm.runInContext('(m) => new Error(m)', vm.createContext({}));
  const comoErro = vm.runInContext('comoErro', ctx);
  const erro = outroRealm('Na');
  assert.equal(erro instanceof Error, false, 'o caso só existe com Error de outro realm');
  const relatado = `Falha ao abrir partida: ${comoErro(erro).message}`;
  assert.equal(crashFamily(relatado), crashFamily('Na'));
  assert.equal(comoErro('texto solto').message, 'texto solto');
});

test('`Error:` simples do onerror e o embrulho do watchdog caem na mesma família', () => {
  const embrulhado = 'Falha ao abrir partida: arena sem spawn';
  for (const cru of ['Uncaught Error: arena sem spawn', 'Error: arena sem spawn', 'Falha ao abrir partida: Error: arena sem spawn']) {
    assert.equal(crashFamily(cru), crashFamily(embrulhado), cru);
  }
  // Só o nome genérico no começo sai: outro nome de erro e `error:` no meio continuam.
  assert.notEqual(crashFamily('AbortError: arena sem spawn'), crashFamily(embrulhado));
  assert.equal(crashFamily('falhou com error: x'), 'falhou com error: x');
});


test('injected bridge signatures stay external in the helper and real inline classifier', () => {
  const page = readFileSync(raiz('src/pages/index.astro'), 'utf8');
  const start = page.indexOf('  function origemDoJogo(');
  const end = page.indexOf('\n  function ligaFalha(', start);
  assert.ok(start > 0 && end > start);
  const context = vm.createContext({ URL, location: { origin: ORIGEM, href: `${ORIGEM}/` } });
  vm.runInContext(page.slice(start, end), context);
  const own = `${ORIGEM}/js/main.js:10:5`;
  for (const signature of ['__XL_CALLBACK_xlReportStatistics_a4c', '__XL_CALLBACK_xlGetAppMetaData_abc1', 'addEL_hook']) {
    const message = `ReferenceError: ${signature} is not defined`;
    assert.equal(classifyCrash({ message, source: own }, ORIGEM), 'externo');
    assert.equal(context.origemDoJogo(own, '', message), false);
  }
  for (const message of ['ReferenceError: addEL_hooked is not defined', 'ReferenceError: my_addEL_hook is not defined', 'ReferenceError: __XL_CALLBACK_xlReportStatistics_Abc is not defined', 'TypeError: player.update is not a function']) {
    assert.equal(classifyCrash({ message, source: own }, ORIGEM), 'codigo');
    assert.equal(context.origemDoJogo(own, '', message), true);
  }
});

test('real rejection listener preserves the cross-realm message and original error object', () => {
  const page = readFileSync(raiz('src/pages/index.astro'), 'utf8');
  const start = page.indexOf("  window.addEventListener('unhandledrejection', function(e){");
  const end = page.indexOf('\n  });', start) + 6;
  const helperStart = page.indexOf('  function comoErro(');
  const helperEnd = page.indexOf('\n  }', helperStart) + 4;
  assert.ok(start > 0 && end > start && helperStart > 0 && helperEnd > helperStart);
  let listener;
  const failures = [];
  const reports = [];
  const context = vm.createContext({
    window: { addEventListener: (type, callback) => { assert.equal(type, 'unhandledrejection'); listener = callback; } },
    origemDoJogo: () => true, consoleErroNativo: null, showDebug: () => {},
    reporta: (...args) => reports.push(args), erroIgnoravel: () => false, erroDeRede: () => false,
    lancamento: { ativo: true, fail: (error, source) => failures.push({ error, source }) },
  });
  vm.runInContext(page.slice(helperStart, helperEnd) + '\n' + page.slice(start, end), context);
  const error = vm.runInNewContext('new Error("Na")');
  assert.equal(error instanceof Error, false);
  listener({ reason: error });
  assert.equal(reports[0][1], 'Na');
  assert.equal(failures[0].error, error);
  assert.equal(failures[0].error.message, 'Na');
  assert.equal(failures[0].source, 'promise');
});
