/* MEDIÇÃO DO SITE: funil, partida, desempenho, escolhas e presença, anônimos por navegador (UUID local, sem IP).
   O jogo só avisa fatos por `host.medicao`; consentimento, sessão de teste e envio são decididos aqui. */
import { analyticsAllowed } from './privacy-preferences.js';
import { contagem } from './contagem.js';   // contagem agregada sem id, independe do consentimento
import { clientUuid, getAnonId } from './client-id.js';
import { apiUrl, fetchComRetry, versaoComOrigem } from './apibase.js';
import { api, getSessionId, getToken, sendJsonKeepalive } from './host-api.js';
import { VERSION } from './version.js';

// Leitura do estado do jogo, entregue pelo main.js em `ligar`; até lá nada que dependa de partida sai.
let jogo = { testMode: true, game: null };
const SEM_PARTIDA = Object.freeze({ gameType: null, node: null, roomId: null, roomOfficial: null, createdRoom: null });
let telemetryGameContext = { ...SEM_PARTIDA };
let _matchEventId = null;

// Commit e coorte em toda telemetria; cohort só rotula, quem filtra é a consulta.
// O backend ignora campo desconhecido (perf.ts): mandar antes da coluna existir é seguro.
function sinaisDeBuild() {
  let cohort = 'organico';
  try {
    if (navigator.webdriver) cohort = 'automacao';
    else if (new URLSearchParams(location.search).has('qa') || localStorage.getItem('cs_qa') === '1') cohort = 'qa';
  } catch { /* storage bloqueado: fica orgânico */ }
  return { buildSha: String(window.__CS_BUILD?.sha || '') || null, cohort };
}

/* ---------------- marcos de abertura e tempo de lobby ---------------- */
/* Os marcos disparam antes de `ligar` e antes da checagem de privacidade: ficam guardados e só saem
   quando as duas existem. Régua: funil-lobby-check. */
const _marcos = new Set();
const _marcosEnviados = new Set();
let _funilPronto = false;
function marcoFunil(step) { _marcos.add(step); if (_funilPronto) _flushMarcos(); }
/* Conta só tempo de aba VISÍVEL: em segundo plano mediria "deixou a aba aberta", não "ficou no
   lobby". Saída por pagehide/visibilitychange, o único sinal que o celular garante. */
const LOBBY_MARCOS = [[30_000, 'lobby_30s'], [120_000, 'lobby_120s']];
// `_lobbyDesde` é null quando o relógio está parado: 0 é um instante válido de performance.now().
let _lobbyDesde = null, _lobbyMs = 0, _lobbyTimer = 0, _noLobby = false;
function _lobbyVisivelMs() { return _lobbyMs + (_lobbyDesde === null ? 0 : performance.now() - _lobbyDesde); }
function _lobbyAgenda() {
  clearTimeout(_lobbyTimer); _lobbyTimer = 0;
  if (!_noLobby || document.hidden) return;   // relógio parado; volta no visibilitychange
  const alvo = LOBBY_MARCOS.find(([ms]) => _lobbyVisivelMs() < ms);
  if (!alvo) return;
  _lobbyTimer = setTimeout(() => { marcoFunil(alvo[1]); _lobbyAgenda(); }, alvo[0] - _lobbyVisivelMs());
}
function _lobbyEntrou() {   // passou da splash: o lobby está de fato na tela
  if (_noLobby) return;
  _noLobby = true;
  if (!document.hidden) _lobbyDesde = performance.now();
  _lobbyAgenda();
}
function _lobbySaiuPraPartida() { _noLobby = false; _lobbyDesde = null; clearTimeout(_lobbyTimer); _lobbyTimer = 0; }
function _lobbyEscondeu() {
  if (_lobbyDesde !== null) { _lobbyMs += performance.now() - _lobbyDesde; _lobbyDesde = null; }
  clearTimeout(_lobbyTimer); _lobbyTimer = 0;
  if (_noLobby) marcoFunil('lobby_exit');   // `_marcos` é Set: uma saída por sessão, não por aba escondida
}
addEventListener('pagehide', _lobbyEscondeu);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { _lobbyEscondeu(); return; }
  if (_noLobby && _lobbyDesde === null) { _lobbyDesde = performance.now(); _lobbyAgenda(); }
});

/* ---------------- partida ---------------- */
function modoTelemetria(g) {
  if (g?.arena) return 'arena';
  return g?.ctf ? 'ctf' : 'rounds';
}
let telemetrySent = true;
function sendTelemetry() {
  if (!analyticsAllowed()) return;
  const { game, testMode, currentMap, registeredNick } = jogo;
  if (telemetrySent || testMode || !game) return;
  telemetrySent = true;   // uma partida = uma linha, mesmo com quit + beforeunload juntos
  const g = game;
  const payload = {
    anonId: getAnonId(),
    map: g._mapId || currentMap,
    mode: modoTelemetria(g),
    seconds: Math.round(g.time || 0),
    rounds: (g.roundsWon?.E || 0) + (g.roundsWon?.B || 0),
    nick: registeredNick || null,
    event: 'match_end', gameType: telemetryGameContext.gameType, matchEventId: _matchEventId,
  };
  sendJsonKeepalive('/api/telemetry', payload);
}
/* Início no NOSSO banco: DAU conta quem começou e fechou a aba. */
function sendGameStarted() {
  if (!analyticsAllowed()) return;
  const { game, testMode, currentMap, registeredNick } = jogo;
  if (testMode || !game) return;
  sendJsonKeepalive('/api/telemetry', {
    anonId: getAnonId(), map: game._mapId || currentMap, mode: modoTelemetria(game),
    nick: registeredNick || null,
    event: 'game_started', gameType: telemetryGameContext.gameType, matchEventId: _matchEventId,
  });
}
// MATCH EVENT (016): evento rico por partida; `_wperf` vem do game.js (abates por arma).
let _matchEventSent = false;
function sendMatchEvent(result) {
  if (!analyticsAllowed()) return;
  const { game, testMode, currentMap, currentChar, currentFaction, settings, registeredNick } = jogo;
  if (_matchEventSent || testMode || !game) return;
  _matchEventSent = true;
  game._flushTraining?.();   // BOTBRAIN: envia o resto dos frames ao sair/abandonar (idempotente)
  const g = game, p = g.player, wk = g._wperf || {};
  const top = Object.entries(wk).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const payload = {
    anonId: getAnonId(),
    sessionId: getSessionId(), eventId: _matchEventId, version: versaoComOrigem(VERSION),
    ...telemetryGameContext, ...sinaisDeBuild(),
    map: currentMap, mode: modoTelemetria(g), weaponMode: settings.wpnMode || 'all',
    /* O corpo que jogou, não o do lobby (currentChar muda no lobby e no MP); a skin vai à parte para o perfil mostrar o retrato dela. */
    character: g.playerDef?.id || g.playerCharId || currentChar, skin: g.playerDef?.skinId || null,
    team: g.arena ? g.player.team : g.playerTeam,
    faction: g.playerFaction || currentFaction,
    result: result || 'quit',
    kills: p.kills || 0, deaths: p.deaths || 0, headshots: p.headshots || 0,
    bestStreak: g.mk?.best || 0,
    rounds: (g.roundsWon?.E || 0) + (g.roundsWon?.B || 0),
    seconds: Math.round(g.time || 0),
    topWeapon: top, weaponKills: wk, botCount: g.bots?.length || 0,
    nick: registeredNick || null,
  };
  sendJsonKeepalive('/api/match', payload);
}
function sendTrainingFrames(blob) {
  if (!analyticsAllowed()) return;
  const { testMode, registeredNick } = jogo;
  if (testMode || !blob || !registeredNick || !jogo.trainingEnabled()) return;
  try {
    api('/api/train-frames', {
      uid: getAnonId(), token: getToken(), ...blob,
    });
  } catch { /* coleta nunca interrompe a partida */ }
}

/* ---------------- escolhas ---------------- */
// O servidor conta por (kind, key) na picks_daily (013); keepalive nunca atrasa o jogo.
function _pick(kind, key) {
  if (!analyticsAllowed()) return;
  if (jogo.testMode) return;
  if (_automacao()) return;
  try {
    sendJsonKeepalive('/api/pick', {
      kind, key, eventId: clientUuid(), anonId: getAnonId(), sessionId: getSessionId(),
      matchEventId: telemetryGameContext.gameType ? _matchEventId : null,
      ...telemetryGameContext,
    });
  } catch { /* nunca quebra o menu */ }
}
function _picks(lote) {
  if (!analyticsAllowed()) return;
  if (jogo.testMode) return;
  if (_automacao()) return;
  try {
    sendJsonKeepalive('/api/pick', {
      anonId: getAnonId(), sessionId: getSessionId(),
      matchEventId: telemetryGameContext.gameType ? _matchEventId : null,
      ...telemetryGameContext,
      picks: lote.map((pick) => ({ ...pick, eventId: clientUuid() })),
    });
  } catch { /* fail-silent */ }
}

/* ---------------- presença anônima e contador "N online" ---------------- */
/* Só com a aba VISÍVEL: aba esquecida inflaria o contador. 45 s contra a janela de 2 min da view
   (014): perder um pacote não apaga ninguém da conta. */
async function _pingPresenca(aguardar = false) {
  if (!analyticsAllowed()) return;
  if (jogo.testMode) return false;
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return false;
  const payload = JSON.stringify({ anonId: getAnonId() });
  if (aguardar) {
    try {
      const response = await fetch(apiUrl('/api/presence'), {
        method: 'POST', keepalive: true, credentials: 'omit',
        headers: { 'content-type': 'application/json' }, body: payload,
      });
      if (response.ok) return true;
    } catch { /* o beacon abaixo ainda tenta entregar */ }
  }
  sendJsonKeepalive('/api/presence', JSON.parse(payload));
  return false;
}
// Fica `hidden` até ter resposta autoritativa e some em qualquer falha, sem manter número velho.
async function _refreshOnline() {
  const box = document.querySelector('.hub-online'), n = document.getElementById('hub-online-n');
  const hide = () => { if (box) box.hidden = true; if (n) { n.textContent = ''; delete n.dataset.online; } };
  try {
    const r = await fetchComRetry(apiUrl('/api/online'));
    const { online } = await r.json();
    if (!r.ok || !Number.isSafeInteger(online) || online < 0) { hide(); return; }
    if (n) { n.textContent = online.toLocaleString('pt-BR'); n.dataset.online = String(online); }
    if (box) box.hidden = false;
  } catch { hide(); }
}
async function _iniciaPresencaOnline() {
  await _pingPresenca(true);
  await _refreshOnline();
}

/* ---------------- funil, aquisição e desempenho ---------------- */
function _clientSessionContext() {
  const { TOUCH, renderer } = jogo;
  const ua = navigator.userAgent || '';
  const ipadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const mobile = TOUCH && (/Android|iPhone|iPad|iPod|Mobile/i.test(ua) || ipadOS);
  const deviceClass = mobile
    ? (ipadOS || /iPad|Tablet/i.test(ua) || Math.min(screen.width, screen.height) >= 600 ? 'tablet' : 'phone')
    : 'desktop';
  return {
    anonId: getAnonId(), sessionId: getSessionId(),
    version: versaoComOrigem(VERSION), ...sinaisDeBuild(),
    mobile, touch: TOUCH, deviceClass,
    orientation: innerWidth >= innerHeight ? 'landscape' : 'portrait',
    vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio || null,
    dprEfetivo: (() => { try { return renderer.getPixelRatio(); } catch { return null; } })(),
    qualityStep: window.__escada?.escada?.degrau ?? null,
  };
}
// FUNIL (017): land → menu → match_start → match_end → quit. Converte "chegou a jogar?".
// Automação não é jogador: headless enchia `land` e achatava a conversão (dono, 25/10).
const _automacao = () => { try { return navigator.webdriver === true; } catch { return false; } };
/* O tipo da partida (083) vai explícito: telemetryGameContext só marca 'multiplayer', e o
   funil precisa saber que o resto é solo para o painel separar as duas conversões. */
function _funnel(step, gameType = null) {
  if (!analyticsAllowed()) return;
  if (jogo.testMode || _automacao()) return;
  sendJsonKeepalive('/api/funnel', {
    step,
    ..._clientSessionContext(),
    ...telemetryGameContext,
    ...(gameType ? { gameType } : {}),
    ...(step === 'match_start' || step === 'match_end' ? { matchEventId: _matchEventId } : {}),
  });
}
const _tipoDaPartida = () => (telemetryGameContext.gameType === 'multiplayer' ? 'multiplayer' : 'single_player');
// AQUISIÇÃO (019): 1x por navegador. referrer vira host (URL inteira pode carregar query sensível).
// A origem fica só em memória até a checagem de privacidade: o menu reescreve a URL antes dela.
const _landingOrigem = (() => {
  const u = new URLSearchParams(location.search);
  let referrer = null;
  try { referrer = document.referrer ? new URL(document.referrer).host || null : null; } catch {}
  return Object.freeze({
    referrer,
    utmSource: u.get('utm_source'), utmMedium: u.get('utm_medium'), utmCampaign: u.get('utm_campaign'),
    utmContent: u.get('utm_content'), ref: u.get('ref') || u.get('treta'), landing: location.pathname,
  });
})();
let _acqSent = false;
async function _sendAcquisition() {
  if (!analyticsAllowed()) return;
  if (jogo.testMode || _acqSent) return;
  if (_automacao()) return;
  try { if (localStorage.getItem('cs_acq')) { _acqSent = true; return; } } catch {}
  const payload = { anonId: getAnonId(), ..._landingOrigem };
  try {
    // A RESPOSTA importa: marcar cs_acq sem saber se gravou aposentaria a 1ª origem num 503 (#92).
    const resp = await fetch(apiUrl('/api/acquisition'), {
      method: 'POST', keepalive: true, credentials: 'omit',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const dados = await resp.json().catch(() => null);
    if (!analyticsAllowed() || !resp.ok || !dados || dados.stored !== true) return; // próxima visita retenta
    try { localStorage.setItem('cs_acq', '1'); } catch {}
    _acqSent = true;
  } catch { /* fail-silent */ }
}
// PERF (018): 1x por sessão, EM PARTIDA. fps = quadros em 1 s de rAF, ~4 s após o `live` (fora da
// compilação de shader); bootMs = tempo até JOGÁVEL; loadMs = carga do módulo.
let _perfSent = false;
let _perfLoadMs = 0;
function _sendPerf() {
  if (!analyticsAllowed()) return;
  if (jogo.testMode || _perfSent) return;
  _perfSent = true;
  const aguardaLive = () => {
    const g = jogo.game;
    if (!g || g.state !== 'live') {
      if (performance.now() - _perfLoadMs < 120000) setTimeout(aguardaLive, 250);
      return;
    }
    const bootMs = Math.round(performance.now());
    setTimeout(() => _perfMedeFps(bootMs), 4000);
  };
  aguardaLive();
}
function _perfMedeFps(bootMs) {
  if (!analyticsAllowed()) return;
  let frames = 0; const t0 = performance.now();
  const tick = () => { if (!analyticsAllowed()) return; frames++; if (performance.now() - t0 < 1000) requestAnimationFrame(tick); else _perfFinish(bootMs, frames); };
  requestAnimationFrame(tick);
}
function _perfFinish(bootMs, frames) {
  if (!analyticsAllowed()) return;
  let rendererStr = null;
  try {
    const gl = jogo.renderer.getContext();
    const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
    rendererStr = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null;
  } catch { /* GPU info é melhor-esforço */ }
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const payload = {
    ..._clientSessionContext(), ...telemetryGameContext,
    fps: frames, bootMs, loadMs: _perfLoadMs,
    cores: navigator.hardwareConcurrency || null,
    memoryGb: navigator.deviceMemory || null,
    renderer: rendererStr,
    software: window.__csWebgl?.softwareEstado || 'desconhecido',
    glTier: window.__csWebgl?.tier || null,
    vw: window.innerWidth, vh: window.innerHeight,
    connection: conn?.effectiveType || null,
    quality: jogo.settings.quality || null,
    // sinais do ops.js (boot, FPS p50/p5, falhas de carga, sessão anterior); o backend descarta o que não conhece
    ops: (() => { try { return window.__csbOps?.resumoBeacon?.() || null; } catch { return null; } })(),
  };
  sendJsonKeepalive('/api/perf', payload);
}

/* Aquisição e 'land' saem na carga (medição ligada por padrão) ou quando quem recusou volta a permitir;
   régua: consent-funnel-check. */
let _landFuneled = false;
function _funnelLand() {
  if (_landFuneled || !analyticsAllowed()) return;
  _landFuneled = true;
  _sendAcquisition();   // aquisição 1x por navegador (019)
  _funnel('land');      // funil: chegou (017)
  _flushMarcos();       // marcos de boot já atingidos saem junto com o land (083)
}
function _flushMarcos() {
  if (!_funilPronto || !analyticsAllowed()) return;
  for (const step of _marcos) {
    if (_marcosEnviados.has(step)) continue;
    _marcosEnviados.add(step);
    _funnel(step);
  }
}
// Convite de login (login-prompt.js) no mesmo pipeline do funil; o consentimento é conferido lá.
function conviteDeLogin(step, data) {
  if (!analyticsAllowed()) return;
  if (jogo.testMode) return;
  sendJsonKeepalive('/api/funnel', { step, ..._clientSessionContext(), ...data });
}
const _iniciaAnaliticas = () => {
  _funnelLand();
  _funilPronto = true;
  _flushMarcos();
  _sendPerf();
};
// funil 'menu': 1ª interação real com medição liberada — o clique que religa a medição não conta como uso.
let _menuFuneled = false;
const _menuOnce = () => { if (_menuFuneled || !_landFuneled || !analyticsAllowed()) return; _menuFuneled = true; _funnel('menu'); removeEventListener('pointerdown', _menuOnce); removeEventListener('keydown', _menuOnce); };

/* O main.js chama uma vez, com o estado pronto e `__CS_LANG_READY__` criado: a ordem dos ouvintes é a do envio. */
function ligar(quem) {
  jogo = quem;
  _perfLoadMs = Math.round(performance.now());
  if (jogo.testMode) contagem.desligar();
  const prontoParaMedir = window.__CS_LANG_READY__;
  if (prontoParaMedir) void prontoParaMedir.then(_iniciaPresencaOnline);
  else void _iniciaPresencaOnline();
  setInterval(_pingPresenca, 45_000);
  setInterval(_refreshOnline, 60_000);
  addEventListener('cs-privacy-change', _funnelLand);
  if (prontoParaMedir) void prontoParaMedir.then(_iniciaAnaliticas);
  else _iniciaAnaliticas();
  addEventListener('pointerdown', _menuOnce);
  addEventListener('keydown', _menuOnce);
}

export const medicao = {
  ligar,
  marco: marcoFunil,
  contou: (evento) => contagem.evento(evento),
  entrouNoLobby: _lobbyEntrou,
  escolheu: _pick,
  escolhasDaPartida: _picks,
  partidaAbrindo({ continua, contexto }) {
    if (!continua) sendTelemetry();   // revanche/reinício e mapa girando no MP fecham a anterior
    telemetryGameContext = { ...contexto };
    _matchEventId = clientUuid();   // antes das escolhas: elas se ligam ao resultado desta partida
  },
  partidaComecou({ continua, mapa, modo, online }) {
    telemetrySent = false;   // partida nova = uma linha nova de telemetria
    _matchEventSent = false;   // partida nova = um evento rico novo (feat/telemetria)
    _funnel('match_start', _tipoDaPartida());
    _lobbySaiuPraPartida();
    if (!continua) sendGameStarted();
    if (!continua) contagem.partidaIniciada({ map: mapa, mode: modo, game: online ? 'mp' : 'sp' });
  },
  partidaTerminou({ venceu, mapa, modo, online }) {
    sendTelemetry();
    sendMatchEvent(venceu ? 'won' : 'lost');
    _funnel('match_end', _tipoDaPartida());
    contagem.partidaTerminada({ map: mapa, mode: modo, game: online ? 'mp' : 'sp' });
  },
  partidaFechada: sendTelemetry,
  partidaAbandonada({ contaNoFunil = true } = {}) {
    sendMatchEvent('quit');
    if (contaNoFunil) _funnel('quit', _tipoDaPartida());
  },
  semPartida() {
    telemetryGameContext = { ...SEM_PARTIDA };
    _matchEventId = null;
  },
  entrouNaSala: (sala) => contagem.entrouNoMp(sala),
  quadrosDeTreino: sendTrainingFrames,
};
export { conviteDeLogin };
