/* CF1–CF8 — aquisição/funil com consentimento tardio, escolhas e exclusão de automação.
 * Caso: até 13/10/2026 `_sendAcquisition()` e `_funnel('land')` rodavam uma vez na carga e
 * voltavam cedo sem consentimento; nada escutava `cs-privacy-change`. Quem aceitava depois
 * não registrava origem nem 'land', e a etapa 'menu' era consumida no clique que consentia.
 * Roda o código REAL de host-medicao.js (as duas regiões entre os marcadores) num vm com rede falsa.
 * Mutantes: --mutante=sem-listener | envia-antes | acq-antes | land-consumido | menu-consumido |
 * url-tardia | grava-antes | anon-antes | treta-sem-handoff | conta-automacao | sem-tipo-no-funil |
 * pick-automacao | lote-automacao | aquisicao-automacao | pick-teste | lote-teste |
 * pick-consentimento | lote-consentimento | pick-sem-partida | lote-sem-partida
 * (cada um tem de ficar VERMELHO; `--fonte=arquivo` mede outra versão de host-medicao.js). */
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import vm from 'node:vm';
import { provaMutantes } from './lib/prova-mutantes.mjs';

provaMutantes(import.meta.url, {
  'sem-listener': /^  ✗ CF2 aceitar depois da carga não envia \/api\/acquisition/,
  'envia-antes': /^  ✗ CF1 privacidade: 1 envio\(s\) ANTES do consentimento \(\/api\/funnel\)/,
  'acq-antes': /^  ✗ CF1 privacidade: 1 envio\(s\) ANTES do consentimento \(\/api\/acquisition\)/,
  'land-consumido': /^  ✗ CF2 'land' tardio:/,
  'menu-consumido': /^  ✗ CF3 'menu' após consentir:/,
  'url-tardia': /^  ✗ CF2 aquisição tardia saiu com a origem completa errada/,
  'grava-antes': /^  ✗ CF1 privacidade: gravou cs_landing/,
  'anon-antes': /^  ✗ CF1 privacidade: gravou cs_anon/,
  'treta-sem-handoff': /^  ✗ CF5 convite \?treta= não chegou/,
  'conta-automacao': /^  ✗ CF7 _funnel não barra navegador de automação/,
  'sem-tipo-no-funil': /^  ✗ CF7 passo de partida sem tipo:/,
  'pick-automacao': /^  ✗ CF8 webdriver: \/api\/pick enviou 1 evento\(s\)/,
  'lote-automacao': /^  ✗ CF8 webdriver: \/api\/pick enviou 1 evento\(s\)/,
  'aquisicao-automacao': /^  ✗ CF8 webdriver: \/api\/acquisition enviou 1 evento\(s\)/,
  'pick-teste': /^  ✗ CF8 testMode: \/api\/pick enviou 1 evento\(s\)/,
  'lote-teste': /^  ✗ CF8 testMode: \/api\/pick enviou 1 evento\(s\)/,
  'pick-consentimento': /^  ✗ CF8 sem consentimento: \/api\/pick enviou 1 evento\(s\)/,
  'lote-consentimento': /^  ✗ CF8 sem consentimento: \/api\/pick enviou 1 evento\(s\)/,
  'pick-sem-partida': /^  ✗ CF8 pré-partida: 1 envios, esperado escolha única e lote/,
  'lote-sem-partida': /^  ✗ CF8 pré-partida: 1 envios, esperado escolha única e lote/,
});

const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=');
const mut = arg('mutante');
const fonte = arg('fonte') || new URL('../../public/js/host-medicao.js', import.meta.url);
let main = readFileSync(fonte, 'utf8');

const troca = (velho, novo) => {
  const n = main.replace(velho, novo);
  if (n === main) { console.error(`MUTANTE ${mut} NAO APLICOU`); process.exit(2); }
  main = n;
};
if (mut === 'sem-listener') troca("addEventListener('cs-privacy-change', _funnelLand);", '');
const semGateLand = () => troca('if (_landFuneled || !analyticsAllowed()) return;', 'if (_landFuneled) return;');
if (mut === 'envia-antes') { semGateLand(); troca('function _funnel(step, gameType = null) {\n  if (!analyticsAllowed()) return;', 'function _funnel(step, gameType = null) {'); }
// 083: automação fora do funil, e passo de partida leva o tipo.
if (mut === 'conta-automacao') troca("function _funnel(step, gameType = null) {\n  if (!analyticsAllowed()) return;\n  if (jogo.testMode || _automacao()) return;", "function _funnel(step, gameType = null) {\n  if (!analyticsAllowed()) return;\n  if (jogo.testMode) return;");
if (mut === 'sem-tipo-no-funil') troca("_funnel('match_start', _tipoDaPartida());", "_funnel('match_start');");
if (mut === 'acq-antes') { semGateLand(); troca('async function _sendAcquisition() {\n  if (!analyticsAllowed()) return;', 'async function _sendAcquisition() {'); }
if (mut === 'land-consumido') semGateLand();
if (mut === 'menu-consumido') troca('if (_menuFuneled || !_landFuneled || !analyticsAllowed()) return;', 'if (_menuFuneled) return;');
if (mut === 'url-tardia') troca('const payload = { anonId: getAnonId(), ..._landingOrigem };', "const payload = { anonId: getAnonId(), ..._landingOrigem, utmCampaign: new URLSearchParams(location.search).get('utm_campaign') };");
if (mut === 'anon-antes') troca('const _landingOrigem = (() => {', 'getAnonId();\nconst _landingOrigem = (() => {');
if (mut === 'grava-antes') troca('const _landingOrigem = (() => {', "try { localStorage.setItem('cs_landing', location.search); } catch {}\nconst _landingOrigem = (() => {");
if (mut === 'treta-sem-handoff') troca("u.get('ref') || u.get('treta')", "u.get('ref')");

const guardasDeEscolha = {
  'pick-automacao': ['function _pick(kind, key)', 'if (_automacao()) return;', ''],
  'lote-automacao': ['function _picks(lote)', 'if (_automacao()) return;', ''],
  'aquisicao-automacao': ['async function _sendAcquisition()', 'if (_automacao()) return;', ''],
  'pick-teste': ['function _pick(kind, key)', 'if (jogo.testMode) return;', ''],
  'lote-teste': ['function _picks(lote)', 'if (jogo.testMode) return;', ''],
  'pick-consentimento': ['function _pick(kind, key)', 'if (!analyticsAllowed()) return;', ''],
  'lote-consentimento': ['function _picks(lote)', 'if (!analyticsAllowed()) return;', ''],
  'pick-sem-partida': ['function _pick(kind, key)', 'try {', 'if (!telemetryGameContext.gameType) return;\n  try {'],
  'lote-sem-partida': ['function _picks(lote)', 'try {', 'if (!telemetryGameContext.gameType) return;\n  try {'],
};
if (mut in guardasDeEscolha) {
  const [inicio, de, para] = guardasDeEscolha[mut];
  const a = main.indexOf(inicio), b = main.indexOf('\n}', a) + 2;
  if (a < 0 || b <= a) throw new Error(`mutante ${mut}: função ausente`);
  const trecho = main.slice(a, b);
  troca(trecho, trecho.replace(de, para));
}

const regiao = (ini, fim) => {
  const a = main.indexOf(ini), b = main.indexOf(fim, a);
  if (a < 0 || b < 0) { console.error(`consent funnel: marcador sumiu de host-medicao.js (${ini.slice(0, 30)}…) — a régua não sabe medir`); process.exit(1); }
  return main.slice(a, b);
};
const codigo = regiao('function _pick(kind, key)', '/* ---------------- presença') + regiao('function _clientSessionContext()', '// PERF (018)') + regiao('/* Aquisição e \'land\'', '\nexport const medicao');

const ENTRADA = { pathname: '/', search: '?utm_source=teste&utm_medium=post&utm_campaign=lancamento-out&utm_content=criativo-video&ref=AMIGO1' };

function mundo({ consentido = false, testMode = false, webdriver = false, entrada = ENTRADA } = {}) {
  const enviados = [], gravados = [], ouvintes = {};
  let ok = consentido;
  const store = new Map();
  const ctx = {
    testMode,
    location: { ...entrada },
    document: { referrer: 'https://www.reddit.com/r/brasil/comments/abc?token=segredo' },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { gravados.push(k); store.set(k, v); }, removeItem: (k) => store.delete(k) },
    analyticsAllowed: () => ok,
    getAnonId: () => { if (!ok) gravados.push('cs_anon'); return '00000000-0000-4000-8000-000000000001'; },
    getSessionId: () => { if (!ok) gravados.push('cs_session'); return 'sessao-1'; },
    clientUuid: randomUUID,
    apiUrl: (p) => `https://api.mock${p}`,
    sendJsonKeepalive: (rota, corpo) => enviados.push({ rota, corpo }),
    fetch: async (url, opts) => { enviados.push({ rota: url.replace('https://api.mock', ''), corpo: JSON.parse(opts.body) }); return { ok: true, json: async () => ({ ok: true, stored: true }) }; },
    _sendPerf: () => {}, _iniciaPresencaOnline: () => {}, _pingPresenca: () => {}, _refreshOnline: () => {},
    contagem: { desligar: () => {} }, performance: { now: () => 0 }, setInterval: () => 0, jogo: null, _perfLoadMs: 0,
    // Fila de marcos de boot/lobby (083): mora acima da região medida, aqui entra como mundo.
    _marcos: new Set(), _marcosEnviados: new Set(), _funilPronto: false,
    URL, URLSearchParams, Object, JSON,
    navigator: { webdriver, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile', platform: 'Linux armv8l', maxTouchPoints: 5 },
    TOUCH: true, screen: { width: 390, height: 844 }, innerWidth: 844, innerHeight: 390, devicePixelRatio: 3,
    renderer: { getPixelRatio: () => 0.7 }, VERSION: 'test', versaoComOrigem: (v) => v,
    sinaisDeBuild: () => ({}), telemetryGameContext: {}, window: {},
    addEventListener: (t, fn) => { (ouvintes[t] ||= new Set()).add(fn); },
    removeEventListener: (t, fn) => ouvintes[t]?.delete(fn),
  };
  vm.createContext(ctx);
  vm.runInContext(codigo, ctx);
  ctx.ligar(ctx);   // o jogo do mundo falso é o próprio contexto
  const emite = (t) => [...(ouvintes[t] || [])].forEach((fn) => fn({ type: t }));
  return {
    enviados, gravados, ctx,
    consente(v) { ok = v; emite('cs-privacy-change'); },
    interage() { emite('pointerdown'); },
    navega(search) { ctx.location.search = search; },
  };
}
const passo = () => new Promise((r) => setImmediate(r));
const conta = (m, rota, step) => m.enviados.filter((e) => e.rota === rota && (!step || e.corpo.step === step)).length;

const falhas = [];
const cobra = (ok, msg) => { if (!ok) falhas.push(msg); };

{ // CF1–CF3: consentimento tardio, com a URL já reescrita pelo menu
  const m = mundo();
  m.navega('?home=jogar');
  m.interage();
  await passo();
  cobra(m.enviados.length === 0, `CF1 privacidade: ${m.enviados.length} envio(s) ANTES do consentimento (${m.enviados.map((e) => e.rota).join(', ')})`);
  cobra(m.gravados.length === 0, `CF1 privacidade: gravou ${m.gravados.join(', ')} no storage antes do consentimento`);
  m.consente(true);
  await passo();
  const acq = m.enviados.find((e) => e.rota === '/api/acquisition');
  cobra(!!acq, 'CF2 aceitar depois da carga não envia /api/acquisition — falta ouvir cs-privacy-change; a visita vira "direto" no first-touch');
  if (acq) {
    const c = acq.corpo;
    cobra(c.utmSource === 'teste' && c.utmMedium === 'post' && c.utmCampaign === 'lancamento-out' && c.utmContent === 'criativo-video' && c.ref === 'AMIGO1' && c.landing === '/',
      `CF2 aquisição tardia saiu com a origem completa errada (${JSON.stringify(c)}) — tem de ser a URL de ENTRADA, incluindo o criativo, capturada em memória na carga`);
    cobra(c.referrer === 'www.reddit.com', `CF2 referrer tem de sair só como host, saiu ${JSON.stringify(c.referrer)}`);
  }
  cobra(conta(m, '/api/funnel', 'land') === 1, `CF2 'land' tardio: ${conta(m, '/api/funnel', 'land')} envio(s), esperado 1`);
  const land = m.enviados.find((e) => e.rota === '/api/funnel' && e.corpo.step === 'land');
  cobra(land?.corpo.mobile === true && land?.corpo.deviceClass === 'phone' && land?.corpo.orientation === 'landscape',
    `CF2 sessão mobile perdeu device/orientação (${JSON.stringify(land?.corpo)})`);
  cobra(conta(m, '/api/funnel', 'menu') === 0, "CF3 o clique de antes do consentimento não pode virar 'menu'");
  m.interage(); m.interage();
  m.consente(true);
  await passo();
  cobra(conta(m, '/api/funnel', 'menu') === 1, `CF3 'menu' após consentir: ${conta(m, '/api/funnel', 'menu')} envio(s), esperado 1 — a etapa foi consumida antes do consentimento`);
  cobra(conta(m, '/api/funnel', 'land') <= 1 && conta(m, '/api/acquisition') <= 1, 'CF3 consentir de novo duplicou land/aquisição');
}
{ // CF4: negado nunca envia
  const m = mundo();
  m.interage(); m.consente(false); m.interage();
  await passo();
  cobra(m.enviados.length === 0 && m.gravados.length === 0, `CF4 consentimento NEGADO enviou ${m.enviados.length} / gravou ${m.gravados.length}`);
}
{ // CF4b: retirada antes de interagir segura o 'menu' até novo consentimento
  const m = mundo({ consentido: true });
  m.consente(false); m.interage();
  await passo();
  cobra(conta(m, '/api/funnel', 'menu') === 0, "CF4 'menu' saiu depois da retirada do consentimento");
  m.consente(true); m.interage();
  await passo();
  cobra(conta(m, '/api/funnel', 'menu') === 1 && conta(m, '/api/funnel', 'land') === 1, 'CF4 reconsentir: menu/land fora de 1x');
}
{ // CF5: visitante que já consentiu — comportamento de antes
  const m = mundo({ consentido: true });
  await passo();
  cobra(conta(m, '/api/acquisition') === 1 && conta(m, '/api/funnel', 'land') === 1, 'CF5 consentimento prévio: aquisição/land não saíram na carga');
  m.interage(); m.interage();
  cobra(conta(m, '/api/funnel', 'menu') === 1, `CF5 consentimento prévio: 'menu' ${conta(m, '/api/funnel', 'menu')}x, esperado 1`);
}
{ // CF5b: o código ?treta= do convite também alimenta a atribuição de primeira origem
  const code = '00000000-0000-4000-8000-000000000001';
  const m = mundo({ consentido: true, entrada: { pathname: '/', search: `?treta=${code}` } });
  await passo();
  const acq = m.enviados.find((e) => e.rota === '/api/acquisition');
  cobra(acq?.corpo.ref === code, `CF5 convite ?treta= não chegou ao ref_code da aquisição (${JSON.stringify(acq?.corpo)})`);
}
{ // CF6: testMode não envia nem depois de consentir
  const m = mundo({ testMode: true });
  m.consente(true); m.interage();
  await passo();
  cobra(m.enviados.length === 0, `CF6 testMode enviou ${m.enviados.length} evento(s) após consentimento`);
}

/* CF7 — automação não entra no funil, e partida leva o tipo (pedido do dono, 25/10). */
{
  const temGuarda = main.includes('  if (jogo.testMode || _automacao()) return;');
  cobra(temGuarda, 'CF7 _funnel não barra navegador de automação — headless infla `land` e achata a conversão');
  cobra(/const _automacao = \(\) => \{ try \{ return navigator\.webdriver === true; \}/.test(main), 'CF7 a marca de automação não é o navigator.webdriver');
  cobra(/\.\.\.\(gameType \? \{ gameType \} : \{\}\)/.test(main), 'CF7 o tipo da partida não sai no corpo do funil');
  for (const passo of ["_funnel('match_start', _tipoDaPartida())", "_funnel('match_end', _tipoDaPartida())", "_funnel('quit', _tipoDaPartida())"]) {
    cobra(main.includes(passo), `CF7 passo de partida sem tipo: falta ${passo}`);
  }
  cobra(/_tipoDaPartida = \(\) => \(telemetryGameContext\.gameType === 'multiplayer' \? 'multiplayer' : 'single_player'\)/.test(main), 'CF7 o tipo não sai do contexto real da partida');
  cobra(!/_funnel\('land', |_funnel\('menu', /.test(main), 'CF7 land/menu não podem carregar tipo de partida');
}

// CF8: escolhas e aquisição seguem a exclusão do funil; pré-partida consentida continua observável.
for (const caso of [
  { nome: 'webdriver', consentido: true, webdriver: true },
  { nome: 'testMode', consentido: true, testMode: true },
  { nome: 'sem consentimento' },
]) {
  const m = mundo(caso);
  vm.runInContext("_pick('musica', 'fixture'); _picks([{kind:'mapa', key:'fixture'}]);", m.ctx);
  await passo();
  for (const rota of ['/api/pick', '/api/acquisition', '/api/funnel']) {
    cobra(conta(m, rota) === 0, `CF8 ${caso.nome}: ${rota} enviou ${conta(m, rota)} evento(s)`);
  }
  cobra(m.gravados.length === 0, `CF8 ${caso.nome}: gravou estado de aquisição`);
}
{
  const m = mundo({ consentido: true });
  vm.runInContext("_pick('musica', 'fixture'); _picks(['mapa','modo','faccao','personagem','arma'].map(kind => ({kind,key:'fixture'})));", m.ctx);
  await passo();
  const picks = m.enviados.filter(e => e.rota === '/api/pick').map(e => e.corpo);
  cobra(picks.length === 2, `CF8 pré-partida: ${picks.length} envios, esperado escolha única e lote`);
  cobra(picks.every(p => p.anonId && p.sessionId === 'sessao-1' && p.matchEventId === null), 'CF8 pré-partida perdeu identidade ou exige partida');
  const ids = picks.flatMap(p => p.picks ? p.picks.map(x => x.eventId) : [p.eventId]);
  cobra(ids.length === 6 && ids.every(Boolean) && new Set(ids).size === ids.length, 'CF8 escolha única/lote perdeu IDs individuais');
  cobra(conta(m, '/api/acquisition') === 1 && conta(m, '/api/funnel', 'land') === 1, 'CF8 jogador consentido perdeu aquisição/land');
  m.consente(false);
  const antes = conta(m, '/api/pick');
  vm.runInContext("_pick('musica', 'fixture'); _picks([{kind:'mapa',key:'fixture'}]);", m.ctx);
  cobra(conta(m, '/api/pick') === antes, 'CF8 retirada de consentimento não interrompe escolhas');
}

if (falhas.length) {
  console.error(`consent funnel${mut ? ` [mutante ${mut}]` : ''}: ${falhas.length} FALHA(S)`);
  for (const f of falhas) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('consent funnel: CF1–CF8 verde (consentimento tardio; automação/teste fora de aquisição/escolhas; escolhas pré-partida preservadas)');
