/* AJUSTES DO JOGADOR: o que fica salvo neste navegador, as migrações de save antigo e o painel de configurações. */
import './cenario-link.js';
import { cenarioDaUrl } from './cenarios.js';
import { DEFAULT_MAP } from './maps.js';
import { ajustarAnisotropia } from './textures.js';

const SETTINGS_KEY = 'awpbr_settings';
export const cenario = cenarioDaUrl(location.search);
export const POINTER_COARSE = matchMedia('(pointer: coarse)').matches;
const savedSettings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
export const AUTO_QUALITY_KEY = 'cs_quality_auto';
const QUALITY_MARKER = localStorage.getItem(AUTO_QUALITY_KEY);
const QUALITY_WAS_AUTOMATIC = QUALITY_MARKER === '1';
/* Versões anteriores gravavam `low` ao detectar celular e depois o confundiam com escolha
   manual. No coarse, esse legado volta a ser automático; uma nova escolha grava `manual`. */
export const QUALITY_WAS_MANUAL = QUALITY_MARKER === 'manual'
  || (savedSettings.quality !== undefined && !QUALITY_WAS_AUTOMATIC
    && !(POINTER_COARSE && savedSettings.quality === 'low'));
const marcarQualidadeManual = () => { if (cenario) return; try { localStorage.setItem(AUTO_QUALITY_KEY, 'manual'); } catch { /* storage bloqueado */ } };
if (savedSettings.invertY == null && savedSettings.invY != null) savedSettings.invertY = savedSettings.invY;
// `bots` (N×N) virou `allyBots` (do seu lado, sem contar você) + `enemyBots`; save antigo começa no N×N equivalente.
if (savedSettings.allyBots == null && savedSettings.enemyBots == null) {
  const n = Math.max(1, Math.min(8, Math.round(+savedSettings.bots) || 4));
  savedSettings.allyBots = n - 1; savedSettings.enemyBots = n;
}
export const settings = Object.assign({ sens: 1, sensToque: 1, invertY: false, vol: 0.7, menuMusic: true, quality: 'med', speech: true, map: DEFAULT_MAP, wpnMode: 'all', bots: 4, allyBots: 3, enemyBots: 4, pinnedChars: [], rounds: 5, ctfRounds: 3, difficulty: 'normal', fxFlash: 'normal', camView: 'first' }, savedSettings);
if (!['first', 'third', 'shoulder'].includes(settings.camView)) settings.camView = 'first';
/* Clamps defensivos: save antigo/corrompido não pode quebrar a composição da partida.
   allyBots 0 = SOLO (você sozinho); enemyBots 1 = 1 adversário. */
settings.allyBots = Math.max(0, Math.min(7, settings.allyBots | 0));
settings.enemyBots = Math.max(1, Math.min(8, settings.enemyBots | 0));
settings.pinnedChars = Array.isArray(settings.pinnedChars) ? settings.pinnedChars.filter((id) => typeof id === 'string') : [];
/* Formato escolhido, UMA fonte para todos os rótulos (cartaz, resumo, chips). */
export const formatoPartida = () => `${1 + settings.allyBots} vs ${settings.enemyBots}`;
let preferredQuality = null;
// Aparelho que só aguenta `low` joga nele sem perder a escolha salva.
export function forcaQualidadeBaixa() { preferredQuality = settings.quality; settings.quality = 'low'; }
export const saveSettings = () => localStorage.setItem(SETTINGS_KEY, JSON.stringify(cenario
  ? { ...settings, map: savedSettings.map, mapPinned: savedSettings.mapPinned, rounds: savedSettings.rounds, quality: savedSettings.quality }
  : { ...settings, quality: preferredQuality ?? settings.quality }));
// Ajustes da Treta Pop (tp/ajustes.js) gravam nas mesmas settings, senão o próximo save apagaria a escolha.
if (document.documentElement.dataset.ui === 'v3') document.addEventListener('tp-ajuste', (e) => { if (cenario && e.detail.chave === 'quality') return; settings[e.detail.chave] = e.detail.valor || undefined; if (e.detail.chave === 'quality') marcarQualidadeManual(); saveSettings(); });
// A coleta de jogadas exige consentimento explícito e persistente.
const TRAIN_CONSENT_KEY = 'csbr_training_consent';
export const trainingEnabled = () => { try { return localStorage.getItem(TRAIN_CONSENT_KEY) === '1'; } catch { return false; } };

/* ---------------- painel ---------------- */
let settingsReturn = 'main-menu', mostra = () => {};
export const ajustesVoltamAoMenu = () => settingsReturn === 'main-menu';
export function abreAjustes(voltaPara) { settingsReturn = voltaPara; mostra('settings-panel'); }

// Ciano é o único matiz que nenhum cenário ocupa; branco media 1,28:1 contra a parede clara. Só mora aqui.
const XHAIR_DEF = '#4fe8e0';
function applyXhair() {
  document.documentElement.style.setProperty('--xhair', settings.xhair || XHAIR_DEF);
}
export function ligaAjustes(pagina) {
  const { $, sfx, ui, show, markCurrent, hubNavigate, HUB_ENABLED, COMPAT_MODE, testMode, menuMusica, applySettingsLive, app } = pagina;
  mostra = show;
  $('btn-settings').onclick = () => { sfx.uiClick(); abreAjustes('main-menu'); };
  const closeSettings = () => {
    ui.back(); saveSettings();
    applySettingsLive();
    if (settingsReturn === 'main-menu') markCurrent(null);
    show(settingsReturn);
    if (HUB_ENABLED && settingsReturn === 'main-menu') hubNavigate({ janela: null });
  };
  $('settings-back').onclick = closeSettings;
  $('settings-close').onclick = closeSettings;
  $('settings-apply').onclick = () => { ui.click(); saveSettings(); applySettingsLive(); };
  $('settings-restore').onclick = () => {
    ui.click();
    settings.quality = 'med'; marcarQualidadeManual(); settings.sens = 1; settings.sensToque = 1; settings.invertY = false; settings.vol = 0.7; settings.menuMusic = true; settings.speech = true; settings.xhair = '#4fe8e0'; settings.camView = 'first';
    $('set-quality').value = settings.quality; $('set-sens').value = settings.sens; if ($('set-sens-toque')) $('set-sens-toque').value = settings.sensToque; $('set-vol').value = settings.vol;
    $('set-speech').checked = true; $('set-invert-y').checked = false; $('set-xhair').value = settings.xhair; $('set-camera').value = 'first';
    if (app.game) app.game.setCamView('first');
    sfx.speechEnabled = true; sfx.setVolume(settings.vol); applyXhair(); updLabels(); saveSettings(); menuMusica.sincronizaBotao();
    if (settingsReturn === 'main-menu') menuMusica.toca();
    applySettingsLive();
  };
  // Abas das configurações: troca o pane visível; os inputs nunca são re-criados,
  // então o wiring de persistência abaixo vale pra todos os panes.
  document.querySelectorAll('.set-tab').forEach(tab => {
    tab.onclick = () => {
      sfx.uiClick();
      $('settings-panel').dataset.activeTab = tab.dataset.tab;
      document.querySelectorAll('.set-tab').forEach(t => {
        const on = t === tab;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on);
      });
    };
  });
  const sensEl = $('set-sens'), invertEl = $('set-invert-y'), volEl = $('set-vol'), qualEl = $('set-quality');
  // Toque tem escala própria (o polegar não é o mouse); a linha só aparece em ponteiro grosso.
  const sensToqueEl = $('set-sens-toque');
  const cameraEl = $('set-camera');
  sensEl.value = settings.sens; volEl.value = settings.vol; qualEl.value = settings.quality;
  if (sensToqueEl) sensToqueEl.value = settings.sensToque;
  cameraEl.value = settings.camView;
  cameraEl.onchange = () => {
    if (app.game) app.game.setCamView(cameraEl.value);
    else { settings.camView = cameraEl.value; saveSettings(); }
    ui.click();
  };
  invertEl.checked = settings.invertY === true;
  if (COMPAT_MODE) { qualEl.disabled = true; qualEl.title = 'Modo compatibilidade usa qualidade baixa nesta sessão'; }
  if (cenario) qualEl.disabled = true;
  const updLabels = () => {
    $('set-sens-val').textContent = Number(settings.sens).toFixed(1);
    $('set-vol-val').textContent = Math.round(settings.vol * 100) + '%';
    sensEl.style.setProperty('--set-pct', `${Math.round((Number(settings.sens) - 0.2) / 2.8 * 100)}%`);
    volEl.style.setProperty('--set-pct', `${Math.round(Number(settings.vol) * 100)}%`);
    if (sensToqueEl) {
      $('set-sens-toque-val').textContent = Number(settings.sensToque).toFixed(1);
      sensToqueEl.style.setProperty('--set-pct', `${Math.round((Number(settings.sensToque) - 0.4) / 2.1 * 100)}%`);
    }
  };
  sensEl.oninput = () => { settings.sens = +sensEl.value; updLabels(); saveSettings(); };
  if (sensToqueEl) sensToqueEl.oninput = () => { settings.sensToque = +sensToqueEl.value; updLabels(); saveSettings(); };
  invertEl.onchange = () => { settings.invertY = invertEl.checked; saveSettings(); ui.click(); };
  volEl.oninput = () => { settings.vol = +volEl.value; sfx.setVolume(settings.vol); updLabels(); saveSettings(); };
  qualEl.onchange = () => { settings.quality = qualEl.value; try { localStorage.setItem('cs_quality_auto', 'manual'); } catch { /* storage bloqueado */ } saveSettings(); ajustarAnisotropia(app.menuScene, settings.quality); applySettingsLive(); };
  // Clarão dos tiros (BUG-174): mesma disciplina da qualidade - persiste e aplica AO VIVO,
  // porque quem reclama do clarão está COM A ARMA NA MÃO quando procura o ajuste.
  const fxFlashEl = $('set-fxflash');
  if (fxFlashEl) {
    fxFlashEl.value = settings.fxFlash || 'normal';
    if (!fxFlashEl.value) fxFlashEl.value = 'normal';
    fxFlashEl.onchange = () => { settings.fxFlash = fxFlashEl.value; saveSettings(); applySettingsLive(); ui.click(); };
  }
  const xhairEl = $('set-xhair');
  if (xhairEl) {
    xhairEl.value = settings.xhair || XHAIR_DEF;
    if (!xhairEl.value) xhairEl.value = XHAIR_DEF;   // valor salvo fora da lista (ex.: o ciano antigo #39d6e0) → volta pro padrão
    xhairEl.onchange = () => { settings.xhair = xhairEl.value; applyXhair(); saveSettings(); ui.click(); };
  }
  applyXhair();
  const speechEl = $('set-speech');
  speechEl.checked = settings.speech !== false;
  speechEl.onchange = () => {
    settings.speech = speechEl.checked;
    sfx.speechEnabled = settings.speech;
    saveSettings();
    if (app.game?.el?.hudSpeech) app.game.el.hudSpeech.textContent = settings.speech ? '🔊' : '🔇';
  };
  // Consentimento da coleta persiste separado das preferências visuais.
  const trainEl = $('set-training');
  if (trainEl) {
    trainEl.checked = trainingEnabled();
    trainEl.onchange = () => {
      try { localStorage.setItem(TRAIN_CONSENT_KEY, trainEl.checked ? '1' : '0'); } catch { /* paciência */ }
      if (app.game) app.game._recordEnabled = trainEl.checked && !testMode && !!app.game._recorder;
    };
  }
  updLabels();
}
