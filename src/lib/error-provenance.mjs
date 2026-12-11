const EXTENSION_RE = /(?:chrome|moz|safari-web|safari)-extension:\/\//i;
// Bundles injetados pela Vercel (Web Analytics, Speed Insights) moram em /_vercel/: são
// servidos do próprio domínio, mas o código é de terceiro. Crash deles não é bug do jogo
// e não tem conserto no nosso fonte.
const VENDOR_RE = /\/_vercel\//i;
/* Uma redação por engine (e por língua: a #362 chegou em pt-BR) do MESMO split do BUG-39.
   Substrings literais de propósito — cache-split purga o edge, largo purga por engano (BUG-75). */
// Bare specifier saiu em 27/11: na alpha.157 somou 58 ocorrências com o edge coerente.
// Purga não resolve isso, e como cache-split o crash-fix encerrava sem abrir issue.
const CACHE_SPLIT_RE = /does not provide an export|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Importing binding name|prod-coherence/i;
// Aviso RECUPERÁVEL do carregador do three: uma textura embutida (webp) do GLB não
// decodifica em navegador minoritário (createImageBitmap), o three loga com console.error
// mas o modelo CARREGA sem aquele mapa — o jogo não trava. É ambiental (não é defeito de
// código) e não tem conserto no repo, então fica na telemetria bruta mas NÃO abre issue.
// A 2ª redação é o TypeError do `texImage2D` que o PRÓPRIO three engole no try/catch dele
// (`vendor/three.module.js:23761`): o quadro termina e o jogo segue — KNOWN-BUGS.md, BUG-81.
const RECOVERABLE_RE = /THREE\.[^:]*: Couldn't load texture|THREE\.WebGLState: Type error/i;
// Abort de mídia: o jogo corta `play()` pendente de propósito (audio.js:97/:119/:159) e a
// rejeição chega sem stack. ESTREITO de propósito — KNOWN-BUGS.md, BUG-73.
const MEDIA_ABORT_RE = /The play\(\) request was interrupted|(?:fetching process for the )?media resource was aborted|^AbortError: The operation was aborted|The play method is not allowed by the user agent or the platform in the current context|play\(\) failed because the user didn't interact with the document first/i;
// Capacidade que o navegador não tem: o `lock()` de main.js:1037 rejeita e o jogo segue sem
// a trava (o overlay "gire o celular" é a rede). ESTREITA — KNOWN-BUGS.md, BUG-80.
const CAPACIDADE_RE = /screen\.orientation\.lock\(\) is not available on this device/i;
// Perda de contexto WebGL no MEIO do frame (WebKit, #419/#420): createShader() devolve null
// antes de o evento webglcontextlost chegar. ESTREITO de propósito — KNOWN-BUGS.md, BUG-82.
const CONTEXT_LOSS_RE = /to WebGL2?RenderingContext\.\w+ must be an instance of WebGLShader\b/i;
// Queda de rede do jogador, uma redação por engine (#125/#592 Firefox, #201 WebKit, Chromium).
// Prefixo opcional = o do launch watchdog. ESTREITA, casa a mensagem INTEIRA — BUG-170.
const REDE_RE = /^(?:falha ao abrir [^:]{1,40}: )?(?:network error|load failed|failed to fetch|networkerror when attempting to fetch resource\.?)$/i;
// Catálogo privado ausente do deploy: o catch do authoredvm.js loga e o jogo cai no legado.
// Exige o prefixo do catch, o caminho privado e o 404. ESTREITA — KNOWN-BUGS.md (../progress), BUG-190.
const VM_PRIVADO_AUSENTE_RE = /^\[paid-viewmodel\] [\w#-]+ fetch for "https?:\/\/[^"\s]+\/private-assets\/viewmodels\/[^"\s]+" responded with 404:(?: Not Found)?$/;
// Arnês de automação: o predicado do `waitForFunction` roda DENTRO da página e a exceção dele
// chega como se fosse do jogo. O nome do injetor é a proveniência (KNOWN-BUGS.md, BUG-151).
const AUTOMACAO_RE = /\bUtilityScript\b|\b__puppeteer_evaluation_script__\b|\bpptr:[/][/]/;
// EvalError de CSP lançado por script blob: injetado: o jogo não roda script blob: nem eval
// (script-src sem blob: e sem 'unsafe-eval'). ESTREITA, exige source blob: — #798.
const EVAL_CSP_RE = /\bEvalError\b.*'unsafe-eval' is not an allowed source of script/;
const HTTP_URL_RE = /https?:\/\/[^\s)'"<>]+/gi;
// Espelha o backend: só o UUID da object URL sai da chave; origem e sufixo ficam (#1151).
const BLOB_UUID_RE = /\bblob:(https?:\/\/[^/\s]+)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
export function normalizeFingerprintValue(value) {
  return String(value ?? '').replace(BLOB_UUID_RE, 'blob:$1');
}
/* Assinaturas opacas de terceiro/extensão/resposta corrompida: mensagens sem
   pilha e sem nome de arquivo do próprio jogo que o navegador entrega já
   anonimizadas (CORS mascara "Script error.", Firefox emite "uncaught
   exception: undefined", byte injetado vira "illegal character U+xxxx", rede
   caída vira "network error"). Cobre issues #109, #125, #126, #136. Crash real
   do jogo SEMPRE carrega filename ou stack same-origin — por isso o corte só
   vale quando não há nenhum dos dois (ver isOpaqueNoise). */
const OPAQUE_RE = /uncaught exception: undefined|illegal character\s+U\+[0-9a-f]{2,6}|^script error\.?$|^network error$/i;
/* sem_webgl: o jogo DETECTOU que o browser não tem WebGL (driver desligado/bloqueado)
   e já exibiu o painel amigável (BUG-44). É ambiente do jogador, não defeito de código —
   não abre issue (#277/#276/#274: 3 issues automáticas pela mesma causa num dia). */
const AMBIENTE_RE = /^sem_webgl:/i;
// Carteira cripto injeta script inline no documento e o filename vira a própria página:
// same-origin não inocenta. Estreito, exige o nome do global (KNOWN-BUGS.md, BUG-78).
const CARTEIRA_RE = /\b(?:window|globalThis|self)\.(?:ethereum|solana|tronWeb|tronLink|phantom|keplr|BinanceChain|coinbaseWalletExtension|web3)\b|\bCannot redefine property:\s*(?:ethereum|solana|web3)\b|\bFailed to connect to MetaMask\b/i;
// Ponte de navegador/WebView/extensão injetada no documento: o filename vira a própria
// página, e same-origin não inocenta. Nome de terceiro, com a caixa dele (BUG-76).
const PONTE_INJETADA_RE = /\b(?:__gCrWeb[A-Za-z0-9_$]*|__firefox__|DarkReader|__REACT_DEVTOOLS_GLOBAL_HOOK__|__VUE_DEVTOOLS_GLOBAL_HOOK__|__XL_CALLBACK_xl(?:ReportStatistics|GetAppMetaData)_[0-9a-f]+|addEL_hook|webkit\.messageHandlers)\b/;

const normalizedOrigin = (value, base) => {
  if (!value) return null;
  try { return new URL(value, base).origin; } catch { return null; }
};

export function isExternalCrash({ message = '', source = '', stack = '' } = {}, own = '') {
  const ownOrigin = normalizedOrigin(own, own);
  const evidence = [message, source, stack].filter(Boolean).join("\n");
  const sourceText = String(source || '');
  if (EXTENSION_RE.test(sourceText)) return true;
  // Vale antes do atalho same-origin: /_vercel/ é próprio domínio, mas terceiro.
  if (VENDOR_RE.test(sourceText) || VENDOR_RE.test(String(stack || ''))) return true;
  // Mesmo motivo e mesmo lugar da VENDOR_RE: próprio domínio, código de terceiro.
  // Vale em qualquer campo — o nome do global É a proveniência (BUG-78).
  if (CARTEIRA_RE.test(evidence)) return true;
  // Mesmo motivo e mesmo lugar da VENDOR_RE: própria origem, código de terceiro. Vale em
  // qualquer campo — o NOME do global É a proveniência (BUG-76).
  if (PONTE_INJETADA_RE.test(evidence)) return true;
  // Mesmo motivo e mesmo lugar da PONTE_INJETADA_RE: própria origem, código de terceiro. Só na
  // STACK - na mensagem o nome é carga nossa, e o corte por evidência mordia texto do jogo.
  if (AUTOMACAO_RE.test(String(stack || ''))) return true;
  if (/^blob:/i.test(sourceText) && EVAL_CSP_RE.test(String(message || ''))) return true;

  const sourceOrigin = /^https?:\/\//i.test(sourceText)
    ? normalizedOrigin(sourceText, ownOrigin)
    : null;
  if (sourceOrigin && sourceOrigin !== ownOrigin) return true;
  if (sourceOrigin === ownOrigin) return false;

  // URL http só prova origem em source/stack: na mensagem ela costuma ser carga do
  // próprio jogo. Esquema de extensão vale em qualquer campo (KNOWN-BUGS.md, BUG-51).
  const provenance = [source, stack].filter(Boolean).join("\n");
  const origins = [...provenance.matchAll(HTTP_URL_RE)]
    .map((match) => normalizedOrigin(match[0], ownOrigin))
    .filter(Boolean);
  if (origins.includes(ownOrigin)) return false;
  if (EXTENSION_RE.test(evidence)) return true;
  return origins.some((origin) => origin !== ownOrigin);
}

/* Ruído opaco: sem pilha E sem source (nenhum nome de arquivo do jogo), a
   mensagem sozinha bate uma assinatura conhecida de terceiro. A guarda de
   source/stack é o que impede mascarar crash real do jogo — throw undefined do
   próprio código chega com e.filename same-origin, syntax error real é pego no
   build, e nenhum dos dois cai aqui. */
export function isOpaqueNoise({ message = '', source = '', stack = '' } = {}) {
  if (source || stack) return false;
  return OPAQUE_RE.test(String(message).trim());
}

export function classifyCrash(payload = {}, ownOrigin = '') {
  const evidence = [payload.message, payload.source, payload.stack].filter(Boolean).join(' ');
  if (isExternalCrash(payload, ownOrigin)) return 'externo';
  if (isOpaqueNoise(payload)) return 'externo';
  if (AMBIENTE_RE.test(String(payload.message || ''))) return 'externo';
  if (CACHE_SPLIT_RE.test(evidence)) return 'cache-split';
  if (RECOVERABLE_RE.test(evidence)) return 'recuperavel';
  if (MEDIA_ABORT_RE.test(evidence)) return 'recuperavel';
  if (CAPACIDADE_RE.test(evidence)) return 'recuperavel';
  if (CONTEXT_LOSS_RE.test(evidence)) return 'recuperavel';
  // DEPOIS de CACHE_SPLIT_RE (dele é o "dynamically imported module") e contra a MENSAGEM:
  // a stack de um fetch caído é só "TypeError: network error". BUG-170.
  if (REDE_RE.test(String(payload.message || '').trim())) return 'recuperavel';
  if (VM_PRIVADO_AUSENTE_RE.test(String(payload.message || '').trim())) return 'recuperavel';
  return 'codigo';
}

/* console.error com string é linha de log, não exceção: quando o console sinaliza exceção de
   verdade o hook do cliente acha a pilha entre os argumentos e ela vem junto (BUG-72). */
export function isConsoleLog({ kind, stack } = {}) {
  return kind === 'console' && !stack;
}

// 'externo' e 'recuperavel' ficam gravados no banco, mas não consomem dispatch nem
// abrem bug do jogo: um não pertence ao jogo, o outro o jogo já contornou sozinho.
export const shouldDispatchCrash = (classification) => classification !== 'externo'
  && classification !== 'recuperavel' && classification !== 'log';

/* Família agrupa a issue: a mesma falha chega traduzida (#1425 GL, #1439 TR, #1445 FR) e com o
   prefixo do launch watchdog. O fingerprint segue por mensagem, igual ao `index.astro`.
   `Error:` simples também sai: o window.onerror manda "Uncaught Error: x" e o watchdog manda
   "Falha ao abrir partida: x" para o MESMO throw, e eram duas famílias. */
const PREFIXO_CRASH_RE = /^(?:falha ao abrir (?:a |o )?[^:]{1,40}:\s*|uncaught\s+|(?:type|reference|syntax|range)?error:\s*)+/i;
const ESPECIFICADOR_RE = /[“"'«‘]\s*([^”"'»’\s]+?)\s*[”"'»’]/;
const NAO_MAPEADO_RE = /Failed to resolve module specifier|does not resolve to a valid URL|Module specifier, .*? does not start with/i;
export function crashFamily(message = '') {
  const texto = String(message ?? '').trim().replace(PREFIXO_CRASH_RE, '');
  const especificador = ESPECIFICADOR_RE.exec(texto)?.[1];
  // O Firefox localizado sempre termina citando "./" e "../", em qualquer língua.
  const naoMapeado = NAO_MAPEADO_RE.test(texto) || (texto.includes('./') && texto.includes('../'));
  if (especificador && naoMapeado && !/^[./]/.test(especificador))
    return `modulo-nao-mapeado:${especificador.split('/')[0]}`;
  return texto.toLowerCase().replace(/https?:\/\/\S+/g, '<url>').replace(/\d+/g, '<n>')
    .replace(/\s+/g, ' ').slice(0, 160);
}

/* Marcador curto e buscável da família no corpo da issue (`gh issue list --search`). */
export const crashFamilyKey = (message) => `familia-${crashFingerprint('familia', crashFamily(message), '')}`;

/* Mesma receita do `digital()` de `index.astro`. A multiplicação é em ponto FLUTUANTE de
   propósito: passa de 2^53 e perde precisão — `Math.imul` daria outro número (BUG-71). */
export function crashFingerprint(kind, message, source) {
  const texto = `${kind}|${normalizeFingerprintValue(message)}|${normalizeFingerprintValue(source)}`;
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = (h * 16777619) >>> 0; }
  return `0000000${h.toString(16)}`.slice(-8);
}

/* Fingerprint na palavra do cliente funde erros distintos num grupo só e cala todos menos
   o primeiro: vale quando é o hash do conteúdo que veio junto (BUG-71). */
export function fingerprintConfere(claimed, { kind, message, source } = {}) {
  if (typeof claimed !== 'string' || !claimed) return false;
  return claimed === crashFingerprint(kind, message, source);
}
