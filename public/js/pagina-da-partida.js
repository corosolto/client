/* O que a partida pede à página: elementos do HUD, teclado, mouse, ponteiro preso, tela cheia e número de dano. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { tr } from './i18n.js';
import { WEAPONS } from './data/weapons.js';
import { SEM_HUD, FLASH_ON, NADE_ESTOQUE, VM_QA_CICLO } from './game.js';

const QS = new URLSearchParams(location.search);
// Rodinha (invnext/invprev do CS): clique (≥50 px ou em linhas) troca por evento; gesto fino
// de trackpad troca uma vez por gesto, que termina após 150 ms sem evento (scroll-arma-check).
const WHEEL_NOTCH_PX = 50, WHEEL_IDLE_MS = 150;

export class PaginaDaPartida {
  _dom(montaHud) {
    const $ = id => document.getElementById(id);
    this.el = {
      hud: $('hud'), crosshair: $('crosshair'), hitmarker: $('hitmarker'), dmgNums: $('dmg-numbers'),
      scope: $('scope-overlay'), vignette: $('damage-vignette'), dmgDir: $('dmg-dir'),
      hpFill: $('hp-fill'), hpNum: $('hp-num'), killCount: $('kill-count'), weaponName: $('weapon-name'),
      ammoMag: $('ammo-mag'), ammoRes: $('ammo-reserve'), reloadNote: $('reload-note'), smokeCount: $('smoke-count'),
      ammoWeaponArt: $('ammo-weapon-art'), ammoBars: $('ammo-bars'),
      roundTime: $('round-time'), roundsRow: $('rounds-row'),
      scoreP: $('score-e'), scoreB: $('score-b'), killfeed: $('killfeed'), ctfHud: $('ctf-hud'),
      /* Filhos cacheados: _updateHud roda por QUADRO. Antes ele montava a plaqueta
         inteira com innerHTML; agora só escreve o número, e o brasão (data-f) só
         muda quando a facção muda. Sem isto, pôr o brasão no HUD custaria um
         reparse de HTML e uma imagem por quadro. */
      scorePNum: $('score-e').querySelector('b'), scoreBNum: $('score-b').querySelector('b'),
      crestP: $('crest-e'), crestB: $('crest-b'),
      siglaP: $('sigla-e'), siglaB: $('sigla-b'),
      banner: $('round-banner'), bannerTitle: $('banner-title'), bannerSub: $('banner-sub'),
      respawn: $('respawn-overlay'), respawnCount: $('respawn-count'),
      prot: $('prot-badge'), protCount: $('prot-count'),
      scoreboard: $('scoreboard'), sbCols: $('sb-cols'),
      matchEnd: $('match-end'), matchTitle: $('match-title'), matchSub: $('match-sub'), matchStats: $('match-stats'),
      btnAgain: $('btn-again'), matchNext: $('match-next'),
      pause: $('pause-menu'), radar: $('radar'),
      // painel de botões do pause: a JANELA DE GUARDA (PAUSE_ARM_MS) desliga o ponteiro
      // NELE, não no overlay inteiro — o fundo continua clicável, e é ele que retoma
      pauseActions: document.querySelector('#pause-menu .pause-actions'),
      radioMenu: $('radio-menu'), radioLog: $('radio-log'), mkBanner: $('mk-banner'),
      emoteWheel: $('emote-wheel'),
      lockHint: $('lock-hint'), hudSpeech: $('hud-speech'), hudSettings: $('hud-settings'),
      pickupHint: $('pickup-hint'), weaponHud: $('weapon-hud'),
    };
    this.el.killStreak = $('kill-streak');
    this.el.killStreakCount = $('kill-streak-count');
    this.hud = montaHud?.({ el: this.el, sfx: this.sfx, movel: this.mobile }) ?? SEM_HUD;
  }

  _input() {
    this.keys = {};
    /* Chat de sala (#686): tecla e clique num campo de texto são do campo, não do jogo.
       Null-safe: o arnês e o nó headless entregam alvos sem closest. */
    const entradaPropria = (t) => !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable === true
      || !!(typeof t.closest === 'function' && t.closest('[data-entrada-propria]')));
    this._kd = e => {
      if (this._entradaTravada || entradaPropria(e.target)) return;
      if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) this._showScoreboard(true); }
      /* Em pointer lock, engole os atalhos do navegador que a página PODE cancelar
         (Ctrl+S/D/A/R…). Os que ela NÃO pode — Ctrl+W à frente de todos — não passam por
         aqui: são atalhos reservados e o `preventDefault` é ignorado. Este comentário já
         registrou a derrota ("use C pra agachar"); quem venceu foi `_travaAtalhos()`, com
         a Keyboard Lock API em tela cheia, mais a confirmação de saída do main.js. */
      if ((e.ctrlKey || e.metaKey) && document.pointerLockElement) e.preventDefault();
      // Firefox Quick Find: qualquer letra abre a barra de busca se não cancelar o evento.
      // Em pointer lock o jogo é dono do teclado — engole tudo.
      if (document.pointerLockElement) e.preventDefault();
      // Y/U abrem o chat antes do portão _acceptInput (o espectador não tem pointer lock), nunca pausado;
      // valem em roundEnd e matchEnd também: o §5 do contrato libera o fim de partida para todos
      if ((e.code === 'KeyY' || e.code === 'KeyU') && !this.paused && this.state !== 'boot') {
        e.preventDefault();
        // `abrir` devolve false quando não há chat (partida local, ou nó sem MP_CHAT: o welcome
        // vem sem `meta.chat`). Tecla morta e calada era o relato "o chat em jogo não abre".
        const abriu = this.onAbrirChat ? this.onAbrirChat(e.code === 'KeyY' ? 'sala' : 'time') !== false : false;
        if (!abriu) this._abilityNotice(this.online
          ? tr('O chat desta sala está desligado no servidor.')
          : tr('O chat é das salas online. Entre no multiplayer pra conversar.'));
        return;
      }
      this.keys[e.code] = true;
      if (this.radioOpen) {
        const n = { Digit1: 1, Digit2: 2, Digit3: 3 }[e.code];
        if (n) this._radioPick(n);
        this.radioOpen = null; this._radioUi();
        return;
      }
      if (!this._acceptInput()) return;
      if (e.code === 'KeyZ') { this._radioShow('z'); return; }
      if (e.code === 'KeyX') { this._radioShow('x'); return; }
      if (e.code === 'KeyV') { this._radioShow('c'); return; }
      if (this._compra?.tecla(e.code, e.repeat)) return;   // menu de compra aberto: 1-9 escolhem, 0 volta
      if (e.code === 'KeyB') { this._compra?.alternar(); return; }
      if (e.code === 'Comma' && !e.repeat) { this._compra?.comprarMunicao('primary'); return; }
      if (e.code === 'Period' && !e.repeat) { this._compra?.comprarMunicao('secondary'); return; }
      if (e.code === 'KeyN' && !e.repeat) {
        if (e.shiftKey) this._swapShoulder();
        else this._toggleCamView();
        return;
      }   // N: 1ª → 3ª → ombro · Shift+N: troca o ombro
      if (e.code === 'KeyT' && !e.repeat) { this._emoteToggle(); return; }   // roda de dança
      if (this.emoteOpen) {
        // 1-8: danças procedurais (anel de dentro) · Shift+1-8: emotes de captura (anel de fora)
        const n = /^Digit([1-8])$/.exec(e.code);
        if (n) { this._emotePick(this._emoteAnel(e.shiftKey)?.[+n[1] - 1]?.id); return; }
        if (e.code === 'Escape') { this._emoteClose(); return; }
      }
      // slot memory: 1 = last primary held, 2 = last sidearm held (not a hardcoded reset)
      if (e.code === 'Digit1') this._switchWeapon(this._slotPrimaria());
      if (e.code === 'Digit2') this._switchWeapon(this.player.secondary || 'pistol');
      if (e.code === 'Digit3') this._switchWeapon('knife');
      if (e.code === 'KeyQ' && this.player.lastInv && this.player.lastInv !== this.player.weapon)
        this._switchWeapon(this.player.lastInv);   // #261: lastinv - Q alterna as duas últimas
      if (e.code === 'KeyE') this._grabNearPickup();
      // o cenário é uma cena fixa: lado, ponto, arma e câmera não trocam pelo M
      if (e.code === 'KeyM' && !this.cenario) { if (this.onRequestSwitch) this.onRequestSwitch(); else this._switchTeam(); }
      if (e.code === 'KeyR') this._startReload();
      if (e.code === 'KeyI' && !e.repeat) this._inspectWeapon();
      if (VM_QA_CICLO && (e.code === 'BracketLeft' || e.code === 'BracketRight')) {
        this._qaCicloArma(e.code === 'BracketRight' ? 1 : -1);
        return;
      }
      // 4/5/G EQUIPAM a utilidade; o arremesso é o botão do mouse (esquerdo longe, direito curto).
      if (e.code === 'Digit4') this._equipNade('smoke');
      if (e.code === 'Digit5') this._equipNade('frag');
      // 6 = flash, seguindo a fileira 4/5 (o F do CS da comunidade é o ping do Treta Pop).
      if (e.code === 'Digit6' && FLASH_ON) this._equipNade('flash');
      if (e.code === 'KeyG') this._equipNade('smoke');
      if (e.code === 'Space') e.preventDefault();
    };
    this._ku = e => {
      if (this._entradaTravada || entradaPropria(e.target)) return;
      if (e.code === 'Tab') this._showScoreboard(false);
      this.keys[e.code] = false;
    };
    this._md = e => {
      if (e.sourceCapabilities?.firesTouchEvents || (this.mobile && e.target?.closest?.('#touch-ui'))) return;
      // com pointer lock o clique que fecha o compositor tem o canvas como alvo e chega já destravado
      if (this._entradaTravada || entradaPropria(e.target) || this._chatSeguraPausa()) return;
      if (this.radioOpen) { this.radioOpen = null; this._radioUi(); }
      if (!this._acceptInput()) {
        // pointer lock não engatou (ou caiu)? qualquer clique NO CANVAS retoma e tenta de novo.
        // Inclui o caso pausado-por-perda-de-lock (ex.: depois do M): antes, clicar
        // com o jogo pausado não fazia nada e travava até dar refresh.
        // G2-R2: o gate agora exige que o alvo seja o CANVAS — antes qualquer mousedown
        // no document (inclusive nos botões do pause) despausava e re-travava o ponteiro,
        // então o clique no "SAIR PRO MENU" nunca disparava (o dono clicava e nada).
        // MEDIDO DEPOIS (ver PAUSE_ARM_MS): com o menu de pausa no ar o canvas fica com
        // 0,00 % da tela exposta, então este gate NUNCA passa enquanto pausado — o
        // "clique pra voltar" virou código morto e todo clique do jogador só podia cair
        // nos botões do pause. O FUNDO do menu (95,59 % da tela) reassume esse papel:
        if (this.paused && this._pauseBackdrop(e.target)) {
          this.setPaused(false);
          this._requestLock();
          return;
        }
        if (!this.testMode && (this.state === 'live' || this.state === 'countdown') && !document.pointerLockElement
            && e.target === this.renderer.domElement) {
          if (this.paused) this.setPaused(false);
          this._adsAposLock = e.button === 2 && !this.player.nade && this.player.weapon !== 'knife';
          this._requestLock();
        }
        return;
      }
      if (e.button === 0) { this.mouseDown0 = true; this._tryShoot(); }
      if (e.button === 2) {
        // Granada equipada: o direito é o lançamento CURTO (o esquerdo joga longe).
        if (this.player.nade) { this._throwNade(this.player.nade, NADE_ESTOQUE[this.player.nade], 0.45); return; }
        if (this.player.weapon === 'knife') {
          this._tryKnifeAttack('heavy');
          return;
        }
        // Sniper (arma com luneta): botão direito ALTERNA e TRAVA a mira — não precisa segurar
        // (pedido de jogador). Demais armas: ADS enquanto segura (iron-sight).
        const w = this.player.weapon;
        if (WEAPONS[w] && WEAPONS[w].scope) this._scope(!this.player.scoped);
        else this._scope(true);
      }
    };
    this._mu = e => {
      if (e.button === 0) this.mouseDown0 = false;
      if (e.button === 2) {
        const w = this.player.weapon;
        if (!this.player.nade && w !== 'knife' && !(WEAPONS[w] && WEAPONS[w].scope)) {
          this._adsAposLock = false;   // clique rápido: soltar antes do lock não pode mirar depois
          this._scope(false);   // só solta o ADS das não-sniper
        }
      }
    };
    this._mm = e => {
      if (!this._acceptInput()) return;
      // SENSIBILIDADE MIRADA (G3-R1): era um degrau fixo de 0.45 pra qualquer arma — uma AWP
      // com zoom 22 (3,2×) girava igual a uma pistola com zoom 48 (1,5×). Agora escala com o
      // ZOOM REAL (fov atual / 70), com piso em 0.28 pra não travar. É o que faz a luneta
      // parecer luneta: você acompanha o alvo em vez de varrer o mapa com meio centímetro.
      const s = this.settings.sens * 0.0021 * this._escalaMira(0.28);
      const invertY = this.settings.invertY ? -1 : 1;
      if (this.camView !== 'first' && (e.altKey || this.keys.AltLeft || this.keys.AltRight)) {
        this._tpOrbitYaw -= e.movementX * s;
        this._tpOrbitPitch = Math.max(-0.8, Math.min(0.8, this._tpOrbitPitch - e.movementY * s * invertY));
        return;
      }
      this.player.yaw -= e.movementX * s;
      this.player.pitch -= e.movementY * s * invertY;
      this.player.pitch = Math.max(-1.45, Math.min(1.45, this.player.pitch));
      // viewmodel sway: saiu daqui (BUG-04). Quem produz o sway agora é o ViewModelRig, a
      // partir do Δyaw/Δpitch REAL do quadro — que já embute a sensibilidade e não depende
      // do DPI do mouse nem do framerate, como estes dois acumuladores dependiam.
    };
    this._wh = e => {
      if (!this._acceptInput() || this.radioOpen) return;
      if (document.pointerLockElement) e.preventDefault();
      if (!e.deltaY) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      if (e.timeStamp - (this._wheelLast ?? -Infinity) >= WHEEL_IDLE_MS) { this._wheelAcc = 0; this._wheelGesto = null; }
      this._wheelLast = e.timeStamp;
      if (e.deltaMode || (Math.abs(e.deltaY) >= WHEEL_NOTCH_PX && this._wheelGesto !== 'fino' && this._wheelGesto !== 'feito')) {
        this._wheelGesto = 'clique'; this._cycleWeapon(dir); return;
      }
      if (this._wheelGesto === 'feito') return;
      this._wheelGesto = 'fino';
      if (Math.sign(this._wheelAcc) !== dir) this._wheelAcc = 0;
      this._wheelAcc += e.deltaY;
      if (Math.abs(this._wheelAcc) < WHEEL_NOTCH_PX) return;
      this._wheelGesto = 'feito'; this._wheelAcc = 0; this._cycleWeapon(dir);
    };
    this._cc = e => e.preventDefault();
    this._blur = () => this._releaseInput();
    this._hiddenInput = () => { if (document.hidden) this._releaseInput(); };
    this._plc = () => {
      if (this._chatSeguraPausa()) return;
      if (document.pointerLockElement && this._adsAposLock) {
        this._adsAposLock = false;
        if (this.state === 'live' || this.state === 'countdown') this._scope(true);
      }
      if (!document.pointerLockElement && !this.testMode && (this.state === 'live' || this.state === 'countdown') && !this.paused)
        this.setPaused(true);
    };
    document.addEventListener('keydown', this._kd);
    document.addEventListener('keyup', this._ku);
    document.addEventListener('mousedown', this._md);
    document.addEventListener('mouseup', this._mu);
    document.addEventListener('mousemove', this._mm);
    document.addEventListener('wheel', this._wh, { passive: false });
    document.addEventListener('contextmenu', this._cc);
    document.addEventListener('pointerlockchange', this._plc);
    window.addEventListener('blur', this._blur);
    document.addEventListener('visibilitychange', this._hiddenInput);
    if (this.mobile) { this.hud.toque.monta(this._comandosDoToque(), { comFlash: FLASH_ON }); this._syncTouchWeps(); }
  }
  _soltaPagina() {
    document.removeEventListener('keydown', this._kd);
    document.removeEventListener('keyup', this._ku);
    document.removeEventListener('mousedown', this._md);
    document.removeEventListener('mouseup', this._mu);
    document.removeEventListener('mousemove', this._mm);
    document.removeEventListener('wheel', this._wh);
    document.removeEventListener('contextmenu', this._cc);
    document.removeEventListener('pointerlockchange', this._plc);
    window.removeEventListener('blur', this._blur);
    document.removeEventListener('visibilitychange', this._hiddenInput);
  }

  _requestLock() {
    if (this.mobile) return;   // sem pointer lock no toque
    /* ESPECTADOR NÃO PRENDE O MOUSE. Ele não mira nada, e a barra de espectador (trocar de
       alvo, entrar no time) só é clicável com cursor livre. */
    if (this.espectando()) return;
    try { this.renderer.domElement.requestPointerLock()?.catch?.(() => {}); } catch {}
    this._travaAtalhos();
  }

  /* CTRL+W FECHAVA A ABA NO MEIO DO TIROTEIO (Windows/Linux) — relato do Daniel Diniz:
     *"quando fica muito tempo com a tecla Control pressionada a página fecha"*. Não era o
     Control sozinho: agachar é ControlLeft/Right (`_updatePlayer`, `wantCrouch`) e andar
     pra frente é W. **Agachar andando pra frente É Ctrl+W**, que no Windows/Linux fecha a
     aba. No Mac o atalho é Cmd+W, e por isso não reproduzia aqui. Mesma família: Ctrl+1/2/3
     troca de aba, e 1/2/3 é a troca de arma.
     O `preventDefault` do `_kd` NÃO resolve — Ctrl+W é atalho reservado do navegador e a
     página não consegue cancelar (o comentário lá em cima já registrava a derrota). Quem
     resolve é a Keyboard Lock API, e ela **só funciona em tela cheia** — por isso a tela
     cheia entra junto, pedida cedo no `startGame` (main.js), enquanto o clique ainda vale
     como gesto do usuário.
     Escape fica DE FORA da lista de propósito: travado, ele passaria a exigir toque longo
     pra sair da tela cheia, e Escape é como se abre o menu de pausa.
     Chromium só. Firefox e Safari caem na segunda camada — a confirmação de saída do
     `beforeunload` no main.js. Régua: `tools/eval/ctrlw-check.mjs`. */
  _travaAtalhos() {
    if (this.testMode || this._disposed || this.paused
        || (this.state !== 'live' && this.state !== 'countdown')) return;
    // Cada pedido pertence à sessão que o iniciou. Pausa e dispose a invalidam.
    const gen = (this._atalhosGen = (this._atalhosGen || 0) + 1);
    const trava = () => {
      if (gen !== this._atalhosGen || this.testMode || this._disposed || this.paused
          || (this.state !== 'live' && this.state !== 'countdown')
          || !document.fullscreenElement) return;   // sem tela cheia não há Keyboard Lock
      this._tevemosTelaCheia = true;
      try { navigator.keyboard?.lock?.(['KeyW', 'KeyT', 'KeyN', 'KeyB', 'KeyR', 'KeyI', 'Comma', 'Period', 'Digit1', 'Digit2', 'Digit3'])?.catch?.(() => {}); } catch {}
    };
    if (document.fullscreenElement) { trava(); return; }
    // Recupera somente a tela cheia que já tivemos (CW5 em ctrlw-check.mjs).
    if (!this._tevemosTelaCheia) return;
    try { document.documentElement.requestFullscreen?.()?.then?.(trava, () => {}); } catch {}
  }
  _soltaAtalhos() {
    this._atalhosGen = (this._atalhosGen || 0) + 1;
    try { navigator.keyboard?.unlock?.(); } catch {}
  }
  _ponteiroPreso() { return !!document.pointerLockElement; }
  _soltaPonteiro() { if (document.pointerLockElement) document.exitPointerLock(); }
  _uiV3() { return typeof document !== 'undefined' && document.documentElement?.dataset?.ui === 'v3'; }
  // Procura de novo quando o elemento ainda não existia na abertura (#1352).
  _naPagina(nome, id) { return this.el[nome] || (this.el[nome] = document.getElementById(id)); }
  _contaVisita(name, data) { window.va?.('event', { name, data }); }

  /* O clique caiu no FUNDO do menu de pausa (e não num botão dele)? Durante a janela de
     guarda o painel está com `pointer-events:none`, então até o clique MIRADO num botão
     chega aqui como fundo — que é o ponto: o tiro que já estava saindo volta pro jogo em
     vez de virar REINICIAR/SAIR. */
  _pauseBackdrop(t) {
    if (!t || !this.el.pause || this.el.pause.classList.contains('hidden')) return false;
    if (t !== this.el.pause && !(t.closest && t.closest('#pause-menu'))) return false;   // clique fora do overlay não conta
    return !(t.closest && t.closest('.pause-actions'));
  }

  // Número de dano flutuante estilo CoD: projeta o ponto do hit 3D na tela,
  // sobe e esmaece (~0.6s, CSS). Headshot = âmbar, kill = vermelho.
  _dmgNumber(pos, dmg, head, kill) {
    const wrap = this.el.dmgNums;
    if (!wrap || !pos) return;
    const w = new THREE.Vector3(pos.x, (pos.y || 0) + 1.15, pos.z);
    const dist = this.camera.position.distanceTo(w);
    const v = w.project(this.camera);
    if (v.z > 1) return;   // atrás da câmera
    const d = document.createElement('div');
    d.className = 'dmg-num' + (kill ? ' kill' : head ? ' head' : '');
    d.textContent = Math.round(dmg);
    // tamanho escala com a distância (perto = maior), nunca abaixo de 24px efetivos
    // (crítico R7.5: 18px sumia em cena clara) — contorno escuro já está no CSS.
    let px = 23 * (7 / Math.max(2.5, dist));
    if (kill) px *= 1.3; else if (head) px *= 1.15;
    d.style.fontSize = Math.max(24, Math.min(36, px)).toFixed(0) + 'px';
    d.style.left = ((v.x * 0.5 + 0.5) * innerWidth + (Math.random() * 32 - 16)).toFixed(0) + 'px';
    d.style.top = ((-v.y * 0.5 + 0.5) * innerHeight + (Math.random() * 8 - 4)).toFixed(0) + 'px';
    wrap.appendChild(d);
    setTimeout(() => d.remove(), 900);
  }

  _teamMarkTex(kind) {
    this._tmTex = this._tmTex || {};
    if (this._tmTex[kind]) return this._tmTex[kind];
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    g.lineCap = 'round';
    if (kind === 'haloAlly' || kind === 'haloEnemy') {
      g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 17;
      if (kind === 'haloEnemy') g.setLineDash([16, 13]);
      g.beginPath(); g.arc(S / 2, S / 2, 48, 0, Math.PI * 2); g.stroke();   // contorno escuro: lê em piso claro
      g.strokeStyle = '#fff'; g.lineWidth = 10;
      g.beginPath(); g.arc(S / 2, S / 2, 48, 0, Math.PI * 2); g.stroke();
    } else {
      // chevron apontando PRA BAIXO (aponta o dono do marcador), com contorno escuro
      const tri = (sc) => { g.beginPath(); g.moveTo(64 - 40 * sc, 30); g.lineTo(64 + 40 * sc, 30); g.lineTo(64, 96); g.closePath(); };
      g.strokeStyle = 'rgba(0,0,0,0.75)'; g.lineWidth = 13; g.lineJoin = 'round'; tri(1); g.stroke();
      if (kind === 'chevAlly') { g.fillStyle = '#fff'; tri(1); g.fill(); }
      else { g.strokeStyle = '#fff'; g.lineWidth = 11; tri(1); g.stroke(); }   // inimigo = vazado
    }
    const t = this._texLocal(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    return (this._tmTex[kind] = t);
  }

  /* -------- dollynho dançando na tela de round vencido (pedido do usuário) -------- */
  // Canvas próprio dentro do placar de fim de round; toca o clipe de dança embutido
  // (models/dollynho_dance.glb, Mixamo) num renderer separado e transparente.
  _ensureDolly() {
    /* game.js:2360 — DEFEITO DO PRINT: "o placar mostra o Dollynho com braços quebrados
       no meio do painel". Duas coisas, e só uma é consertável nesta árvore:
       (1) O LUGAR. As 9 telas de referência foram medidas (tools/eval/ref-ui.py): a tela
           08 (PLACAR) é uma tabela de dois times e NENHUM mascote; quem tem personagem
           grande é a 09 (RESULTADO DA PARTIDA), e lá ele é ARTE DE FUNDO, não um bloco
           no miolo do painel. Além de destoar da referência, o canvas de 240×190 é o que
           empurra o painel pra ~570 px de altura e faz o banner de round cruzar com ele
           (ver `_showScoreboard`). Então ele sai do placar por padrão.
       (2) OS BRAÇOS. É defeito de rig/retarget do clipe, e `public/models/dollynho_dance.glb`
           NÃO EXISTE nesta árvore (só `characters/dollynho.glb`) — o loader falha calado
           aqui e o defeito só aparece na máquina do dono. Sem o arquivo não dá pra medir
           nem consertar, e mexer em rig de personagem é de outro agente nesta rodada.
       Kill-switch: ?dolly=1 devolve o mascote ao placar sem recompilar nada. */
    if (this.dedicated || QS.get('dolly') !== '1') return null;
    if (this._dolly) return this._dolly;
    const canvas = document.createElement('canvas');
    canvas.id = 'dollynho-dance';
    this.el.scoreboard.appendChild(canvas);
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setSize(240, 190, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.1));
    const dir = new THREE.DirectionalLight(0xffffff, 1.4); dir.position.set(2, 4, 3); scene.add(dir);
    const camera = new THREE.PerspectiveCamera(38, 240 / 190, 0.1, 50);
    camera.position.set(0, 1.35, 5.2); camera.lookAt(0, 0.95, 0);
    const dolly = this._dolly = { canvas, renderer, scene, camera, mixer: null, mesh: null, sphere: new THREE.Sphere(), cx: 0, cy: 0.9, cz: 0, dist: 5.2 };
    new GLTFLoader().load('models/dollynho_dance.glb', g => {
      const box = new THREE.Box3().setFromObject(g.scene);
      const s = 1.85 / (box.max.y - box.min.y);
      g.scene.scale.setScalar(s);
      g.scene.position.set(-(box.min.x + box.max.x) / 2 * s, -box.min.y * s, -(box.min.z + box.max.z) / 2 * s);
      scene.add(g.scene);
      // guarda a malha skinned p/ enquadrar pela bounding sphere animada a cada frame
      g.scene.traverse(o => { if (!dolly.mesh && o.isSkinnedMesh) dolly.mesh = o; });
      dolly.mixer = new THREE.AnimationMixer(g.scene);
      dolly.mixer.clipAction(g.animations[0]).play();   // mixamo.com (7s) em loop
    }, undefined, () => {});
    return dolly;
  }
  _tickDolly(dt) {
    if (!this._dolly) return;
    const on = this.state === 'roundEnd' && !this.el.scoreboard.classList.contains('hidden');
    this._dolly.canvas.style.display = on ? '' : 'none';
    if (!on) return;
    const d = this._dolly;
    if (d.mixer) d.mixer.update(dt);
    // enquadra pela bounding sphere da malha SKINNED (r160 já considera a pose animada):
    // acompanha centro+raio suavizados — o Dollynho fica sempre INTEIRO no quadro
    if (d.mesh) {
      d.mesh.computeBoundingSphere();
      d.sphere.copy(d.mesh.boundingSphere).applyMatrix4(d.mesh.matrixWorld);
      const k = Math.min(1, dt * 5);
      d.cx += (d.sphere.center.x - d.cx) * k;
      d.cy += (d.sphere.center.y - d.cy) * k;
      d.cz += (d.sphere.center.z - d.cz) * k;
      d.dist += (d.sphere.radius * 3.0 - d.dist) * k;
      d.camera.position.set(d.cx, d.cy + d.dist * 0.18, d.cz + d.dist);
      d.camera.lookAt(d.cx, d.cy, d.cz);
    }
    d.renderer.render(d.scene, d.camera);
  }
  _dollyDescartado() {
    if (this._dolly) { this._dolly.renderer.dispose(); this._dolly.canvas.remove(); this._dolly = null; }
  }
}
