/* A arma em 1ª pessoa de quem joga: o que aparece, a pose de cada quadro, a boca do cano e a cruz. */
import * as THREE from 'three';
import { WEAPONS } from './data/weapons.js';
import { GUNFEEL, STATIC_CLASS, aberturaCone } from './game.js';
import { AUTHORED_VM_ENABLED, AUTHORED_VM_MODELS, vmFonteDe } from './authoredvm.js';
import { poseToWeapon } from './fparms.js';
import { vmFovForAspect } from './montagem-da-arma.js';
import { REC_DEG } from './recoil.js';
import { VM_RUNTIME } from './vmlaunch.js';
import { vmlabPose, VMLAB_SCOPED, VMLAB_NO_ALIGN } from './vmlab.js';
import { viewmodelVisibility } from './vmvisibility.js';
import { PISTOLS, WEAPON_IDS, weaponModel } from './weapons.js';

const QS = new URLSearchParams(location.search);
// ?vmlab=1 usa o viewmodel afinado; sem a flag mantém o calibrado.
const VMLAB = QS.get('vmlab') === '1';
/* PITCH/YAW DO VIEWMODEL SOB ADS (RODADA DO GRIP + PITCH) — ver VM_FRAME.cls em vmattach.js.
   A arma ganhou inclinação própria para o look CS 1.6 (a boca sobe sem o grip subir), e
   inclinação própria DESALINHA a alça de mira. Esta função é a rampa que devolve a arma ao
   eixo enquanto o ADS entra: adsF=0 -> ângulo cheio, adsF=1 -> zero.
   POR QUE É UMA FUNÇÃO NOMEADA E NÃO `ang * (1 - a)` inline: a VM17 (invariants.mjs) avalia
   ESTA declaração e também exige que o `rotation.set` do viewmodel a CHAME — é a mesma
   trava que a AUD1 pôs no vmOffY depois que uma mutação apagou a chamada e o portão ficou
   verde. Declarar sem chamar tem que ser vermelho. */
const vmAdsRot = (ang, adsF) => ang * (1 - adsF);

/* Teto de tamanho da arma em tela (dono, 30/09: "em monitores grandes a arma cresce
   muito"). Acima de VM_TETO_PX de largura CSS a arma para de crescer em pixels. */
const VM_TETO_PX = (() => { const v = +new URLSearchParams(location.search).get('vmteto'); return v > 0 ? v : 1920; })();
// Offset base do viewmodel em VIEW SPACE (x=direita, y=cima, z=frente) — empurra a arma pro
// CANTO inferior-direito. Tunável ao vivo com ?vmoff=x,y,z.
/* y −0,0818 (RODADA DA REFERÊNCIA MEDIDA; era −0,23).
   O −0,23 vinha do "a boca fica a ~0,66H", número que veio de um vídeo assistido e nunca de
   um pixel. A medição (tools/eval/ref-measure.py sobre references/viewmodel/) diz que no CS
   a boca fica em y 0,513-0,598, LOGO abaixo da mira — não em 0,667-0,816, que é onde o
   −0,23 punha a nossa. Ou seja: o offset estava afundando a arma meia tela.
   O VALOR NÃO FOI ESCOLHIDO, FOI RESOLVIDO: a VM9 fixa o offset assim que Zg e a lente
   estão fixos — gripY = 0,5 + 0,5·c/Zg + k·tanH·tanBarrel com c = −offY·(16/9)/H.
   y −0,0818 -> −0,1000 (RODADA DO GRIP + PITCH). Não é tuning: a VM9 foi MEDIDA nesta
   rodada e a banda dela mudou de 0,84-0,92 (asserida) para 0,90-1,08 (grip 0,915 na M4A1
   do CS 1.6; FORA do quadro na AK e na Vandal — tools/eval/ref-measure.py, bloco GRIP).
   Com V0=42 (H=0,6824) e os minz por classe, −0,0818 punha o grip em 0,853-0,914 (15/26
   armas abaixo do piso novo) e −0,1000 põe em 0,959-1,063, dentro da banda com folga nas
   duas pontas. A janela inteira que a VM9 admite é offY ∈ [−0,139 ; −0,091] para o rifle.
   Ver tools/eval/vm-solve.mjs (janelaVM9) e --prova-vazio. */
const VM_OFF = (() => { const s = (new URLSearchParams(location.search).get('vmoff') || '').split(',').map(Number); return s.length === 3 && s.every((n) => !isNaN(n)) ? s : [0.03, -0.1000, 0]; })();
/* OFFSET VERTICAL EM FRAÇÃO DE ALTURA DE TELA, NÃO EM METROS FIXOS (rodada do vm-solve).
   VM_OFF[1] passou a ser o valor NA REFERÊNCIA 16:9, e o offset REAL acompanha a
   meia-tangente VERTICAL do aspecto corrente: offY(a) = VM_OFF[1] · V(a)/V(16:9).
   Como vmFovForAspect trava a meia-tangente HORIZONTAL (V(a) = H/a), isso é (16/9)/a.
   PORQUÊ (a conta está em tools/eval/vm-solve.mjs, bloco 3, e é uma IMPOSSIBILIDADE, não
   um tuning): com o offset constante em metros, um ponto fixo do view space projeta a
   (gripY − 0,5) proporcional ao aspecto, e a razão 16:9 / 3:2 é (16/9)/(3/2) = 1,1852
   SEMPRE — independe de V0, de tanH, de Zg, de tudo. Logo, se a VM9 exige o grip a
   ≥ 0,84 da altura nos DOIS aspectos, o Δ da VM10 é no MÍNIMO 0,1852·0,34 = 0,0630,
   contra um teto de 0,03. VM9 e VM10 eram matematicamente incompatíveis; nenhum valor de
   recuoZ/tanH/minz/zMul/vmScale/V0 fecharia as duas.
   Escalando o offset por V, a contribuição dele na tela vira 0,5·c/z — a MESMA fração de
   altura nos dois aspectos —, e o Δ que sobra é só o do cano: 0,0931·tanH·tanBarrel ≈ 0,017.
   O deslocamento continua no ROOT (e não no gy do grupo da arma) DE PROPÓSITO: gy é o que a
   VM3 mede como ângulo do cano, e jogar 40° de deslocamento vertical lá dentro seria mover
   a medida para fora do alcance da invariante — a fraude que a VM12 existe para impedir. */
/* SEM KILL-SWITCH AQUI DE PROPÓSITO. Tentei um ?vmpar=0 pra permitir A/B no navegador e a
   AUD1 FICOU VERMELHA na hora: o auditor avalia o corpo desta arrow com só VM_OFF e aspect
   em escopo (vm-mint-audit.mjs, loadOffYFn), então qualquer variável nova aqui faz o auditor
   deixar de medir a tela. Preferi manter a régua mordendo a ter a conveniência. Para
   comparar lado a lado, use o commit anterior — não afrouxe o loadOffYFn. */
const vmOffY = (aspect) => VM_OFF[1] * ((16 / 9) / (aspect || 16 / 9));

export class ArmaNaMao {
  // Visibilidade do viewmodel (uma regra só, usada pelo _switchWeapon e pelo
  // _resetPositions): caminho ÚNICO das 26 armas — GLB da Mint + braços FP. O bloco
  // Tripo (?tripovm=1, staticVms, lazy-load de 18 MB por classe) foi removido em
  // 07/08/2026 — o histórico está no git.
  _applyVmVisibility() {
    const w = this.player.weapon;
    const melee = this.vm.melee?.setWeapon(w) || false;
    const authored = melee ? false : (this.vm.authored?.setWeapon(w) || false);
    if (melee) this.vm.authored?.setWeapon('');
    // Primária e secundária ficam montadas ocultas: a troca não pisca o legado (playtest 06/11).
    this.vm.authored?.prime?.([this._slotPrimaria(), this.player.secondary || 'pistol'].filter((id) => id && id !== w && id !== 'knife'));
    // Sem controlador pronto, inclusive no toque, a arma alternativa precisa existir.
    // Reutiliza a raiz para preservar os controladores e o rig de luz já instalados.
    if (!authored && !melee && !this.vm.models[w]) {
      Object.assign(this.vm, this._buildViewModels({ fallback: true, root: this.vm.root }));
    }
    this._vmMontarTardio?.(w);
    const utilidade = this._utilidadeNaMao();
    this._vmPresentation = { authored, melee, utility: utilidade };
    this._syncVmPresentation();
    if (this.vmCamera) {
      this.vmCamera.fov = this._vmFov(w, this.vmCamera.aspect);
      this.vmCamera.updateProjectionMatrix();
    }
    if (this.testMode) {
      let badge = document.getElementById('vm-debug-badge');
      if (!badge) {
        badge = document.createElement('div'); badge.id = 'vm-debug-badge';
        badge.style.cssText = 'position:fixed;left:8px;bottom:96px;z-index:60;font:11px ui-monospace,monospace;padding:2px 7px;border-radius:5px;background:#000a;pointer-events:none';
        document.body.appendChild(badge);
      }
      badge.textContent = (melee ? `vm: faca autorada · ${w}` : authored
        ? `vm: AUTORADO ${w} (${AUTHORED_VM_MODELS[w] || '?'}) · ${({ gold: 'gold', fab: 'fábrica' })[(this.vm.authored?.entry(w)?.key || vmFonteDe(w).chave).split('#')[0]] || 'K'}` : `vm: legado · ${w}`) + ` · ${VM_RUNTIME.mode}`;
      badge.style.color = authored || melee ? '#8effa9' : '#ffd27d';
      if (AUTHORED_VM_ENABLED && QS.get('vmqa') === 'precision') this._ensureVmPrecisionQa();
    }
    return authored || melee;
  }
  // Bancada local `?vmqa=precision`; o capturador real usa esta mesma API.
  // Contrato e evidência: docs/reports/VIEWMODEL-PRECISION-CANDIDATES-ALPHA246-2026-09-10.md.
  _ensureVmPrecisionQa() {
    if (this._vmPrecisionQa) return this._vmPrecisionQa;
    const settle = () => {
      this.player.drawUntil = 0;
      this.player.nextShotAt = 0;
      this.player.reloadUntil = 0;
      this._scope(false, true);
      this._applyVmVisibility();
    };
    const equip = (weapon) => {
      if (!WEAPONS[weapon]) return false;
      if (!this.player.ammo[weapon] && weapon !== 'knife') {
        this.player.ammo[weapon] = { mag: WEAPONS[weapon].mag, res: WEAPONS[weapon].reserve };
      }
      if (this.player.weapon !== weapon) this._switchWeapon(weapon);
      settle();
      return this.player.weapon === weapon;
    };
    const api = {
      equip,
      shoot: () => {
        settle();
        const ammo = this.player.ammo[this.player.weapon];
        if (ammo) ammo.mag = Math.max(1, ammo.mag);
        this._tryShoot();
      },
      reload: () => {
        settle();
        const weapon = this.player.weapon;
        if (weapon === 'knife') return;
        const ammo = this.player.ammo[weapon];
        ammo.mag = 1; ammo.res = Math.max(WEAPONS[weapon].mag, ammo.res || 0);
        this._startReload();
      },
      ads: () => { this.player.reloadUntil = 0; this._scope(!this.player.scoped); },
      knife: (kind = 'quick') => { equip('knife'); this._tryKnifeAttack(kind); },
      state: () => ({
        weapon: this.player.weapon,
        authored: Boolean(this.vm.authored?.active(this.player.weapon)),
        melee: Boolean(this.vm.melee?.active),
        authoredState: this.vm.authored?.state(this.player.weapon) || null,
        fallback: Boolean(this._vmVisibility?.fallback),
        visible: { ...(this._vmVisibility || {}) },
      }),
    };
    this._vmPrecisionQa = api;
    window.__vmPrecisionQa = api;

    const panel = document.createElement('div');
    panel.id = 'vm-precision-qa';
    panel.style.cssText = 'position:fixed;left:8px;bottom:120px;z-index:61;width:260px;padding:9px;border:1px solid #65d88788;border-radius:7px;background:#07120eea;color:#eafff0;font:11px ui-monospace,monospace;line-height:1.35';
    panel.innerHTML = '<strong>VM precisão · QA local</strong><div data-vmqa="weapons"></div><div data-vmqa="actions"></div><div data-vmqa="state" style="margin-top:5px;color:#aee8c0"></div>';
    const button = (label, onClick) => {
      const el = document.createElement('button');
      el.type = 'button'; el.textContent = label;
      el.style.cssText = 'margin:5px 4px 0 0;padding:3px 6px;border:1px solid #65d88766;border-radius:4px;background:#13281d;color:#eafff0;font:inherit;cursor:pointer';
      el.addEventListener('click', (event) => { event.preventDefault(); event.stopPropagation(); onClick(); update(); });
      return el;
    };
    const weaponRow = panel.querySelector('[data-vmqa="weapons"]');
    for (const [label, weapon] of [['AK', 'ak'], ['Faca', 'knife'], ['M4', 'm4'], ['MD97', 'md97'], ['SCAR', 'scar'], ['FAMAS', 'famas'], ['M92', 'm92'], ['Carabina', 'carbine'], ['Tavor', 'tavor'], ['MGX5', 'lmg'], ['Mosin', 'mosin'], ['SVD', 'svd'], ['SKS', 'sks'], ['Fallback', 'pistol']]) {
      weaponRow.appendChild(button(label, () => equip(weapon)));
    }
    const actionRow = panel.querySelector('[data-vmqa="actions"]');
    for (const [label, action] of [['Tiro', api.shoot], ['Recarga', api.reload], ['ADS', api.ads],
      ['Faca rápida', () => api.knife('quick')], ['Faca pesada', () => api.knife('heavy')]]) {
      actionRow.appendChild(button(label, action));
    }
    const status = panel.querySelector('[data-vmqa="state"]');
    const update = () => {
      const current = api.state();
      status.textContent = `${current.weapon} · ${current.melee ? 'faca authored' : current.authored ? 'authored' : 'fallback'} · ${current.authoredState || 'idle'}`;
    };
    panel.addEventListener('pointerdown', (event) => event.stopPropagation());
    document.body.appendChild(panel);
    this._vmPrecisionQaTimer = setInterval(update, 150);
    update();
    return api;
  }
  _syncVmPresentation(realScope = false, scopeMask = this._scopeMask || 0) {
    const w = this.player.weapon;
    const presentation = this._vmPresentation || { authored: false, melee: false, utility: false };
    const state = viewmodelVisibility({
      alive: this.player.alive,
      firstPerson: this._olhoNaArma(),
      realScope,
      scopeMask,
      meleeReady: presentation.melee,
      authoredMode: AUTHORED_VM_ENABLED,
      authoredReady: presentation.authored,
      utilityReady: presentation.utility,
    });
    this.vm.root.visible = state.root;
    this.vm.melee?.setSuspended(!state.melee);
    if (this.vm.arms) this.vm.arms.group.visible = state.fallback;
    for (const k in this.vm.models) this.vm.models[k].visible = state.fallback && k === w;
    this._vmVisibility = state;
    return state;
  }
  /* Granada visível na mão: só quando existe pacote pago para ela. Sem o pacote o jogo
     mantém a arma na tela (degrada, não some) — e o arremesso continua saindo. */
  _utilidadeNaMao() {
    const kind = this.player?.nade || this.vm?.authored?.utilityHeld?.() || null;
    const emArremesso = Boolean(this.vm?.authored?.utility);
    if (!kind && !emArremesso) return false;
    return Boolean(this.vm?.authored?.utilityReady?.(kind || 'smoke'));
  }
  // A lente é de quem está na mão: com a da arma guardada, a granada sai da tela.
  _vmFov(arma, aspecto) {
    const { melee, authored } = this.vm || {};
    if (this._utilidadeNaMao()) return authored.utilityFov(aspecto);
    if (melee?.active) return melee.fov(aspecto);
    return authored?.active(arma) ? authored.fov(arma, aspecto) : vmFovForAspect(aspecto);
  }
  _enquadraArma() {
    if (!this.vmCamera) return;
    this.vmCamera.aspect = this.camera.aspect;
    this.vmCamera.fov = this._vmFov(this.player?.weapon, this.camera.aspect);
    this.vmCamera.updateProjectionMatrix();
  }
  /* F1: setProfile substitui o perfil INTEIRO — sem isto a troca de lado perdia as
     skins equipadas (docs/visual-consistency/SKINS-FLOW.md). */
  _vestirMaos(def) {
    const perfil = { id: def.id, faction: this.playerFaction, gloveSkinId: this.playerGloveId, weaponSkins: this.playerWeaponSkins, skin: def.pal?.skin, sleeve: def.pal?.shirt, accent: def.pal?.pants };
    this.vm?.authored?.setProfile(perfil);
    this.vm?.melee?.setProfile(perfil);
  }

  _armaNoSpawn() {
    for (const k in this.vm.models) this.vm.models[k].visible = k === this.player.weapon;
    // viewmodel estático Tripo por classe (mesma regra do _switchWeapon, agora num método
    // só — cobre também o lazy-load: classe não carregada cai no procedural e carrega).
    this._applyVmVisibility();
    // BUG-04: início de round/respawn zera o rig e SACA — sem isso o viewmodel podia
    // reaparecer no meio de uma recarga interrompida pela morte.
    this.vm.rig.reset();
    this.vm.authored?.resetLocomotion?.();
    this._sacaArma();
  }
  // Atualiza primeiro o controlador que possui a nova arma. Antes, ao trocar para a faca,
  // `melee.active` ainda refletia a arma anterior e o saque dedicado não era disparado.
  _armaTrocada(duracao) {
    this._applyVmVisibility();
    this._sacaArma(duracao);
  }
  _sacaArma(duracao) {
    const w = this.player.weapon;
    if (this.vm.melee?.active) this.vm.melee.draw();
    else if (this.vm.authored?.active(w)) this.vm.authored.draw(w, duracao ?? 0.38);
    else this.vm.rig?.startDraw?.(duracao);
  }
  _largaArma() {
    this.vm.authored?.abortUtility?.();
    this.vm.rig?.reset?.();
    this.vm.authored?.resetLocomotion?.();
    this._applyVmVisibility();
  }
  _recargaNaMao(w, vazio, faltam) {
    if (this.vm.authored?.active(w)) this.vm.authored.reload(w, WEAPONS[w].reload, vazio, faltam);
    else this.vm.rig.startReload(WEAPONS[w].reload);
  }
  _recargaNaMaoParou() {
    this.vm.authored?.idleWeapon?.(this.player.weapon);
    this.vm.rig?.cancelReload?.();
  }

  _tiroNaMao() { this.vm.authored?.shoot(this.player.weapon); }
  _coiceNaMao(kickMul) {
    const p = this.player, w = WEAPONS[p.weapon];
    // R1.c — AMPLITUDE DO KICK POR ARMA, curva SUBLINEAR. A forma antiga
    // `min(1.7, 0.42 + REC_DEG*0.30)` SATURAVA no teto: awp (4,9°), mosin (4,7°) e rem700
    // (4,8°) davam 1.89/1.83/1.86 e todas eram cortadas para exatamente 1.70 — as três armas
    // de maior coice do jogo ficavam INDISTINGUÍVEIS entre si e a 1,9× do fuzil. Com a raiz,
    // o teto some (nada satura) e a ordem por classe fica preservada e legível:
    //   awp 1.04 > mosin 1.03 > shotgun 0.94 > deagle 0.85 > ak 0.77 > mp5 0.69 > p90 0.68.
    const vmAmp = GUNFEEL ? (0.42 + Math.sqrt(REC_DEG[p.weapon] ?? 1.4) * 0.28) * (p.scoped ? 0.7 : 1)
                          : Math.min(1.5, 0.55 + (w.recoil || 0.01) * 13);
    this.vm.recoil.kick(vmAmp * (1 - 0.25 * p.crouchF) * kickMul);
    this.vm.kickSide = Math.random() * 2 - 1;
  }
  _claraoDoTiro() {
    const _cls = STATIC_CLASS[this.player.weapon] || 'rifle';
    // 3ª pessoa: clarão de MUNDO na boca da arma do corpo. O de 1ª pessoa é filho do vm.root,
    // que nem é desenhado em 3P — sobravam só faísca e luz, nascendo no viewmodel invisível.
    const _boca3p = this._olhoNaArma() ? null : this._bocaDaArmaDoCorpo(this.playerTP?.group);
    if (_boca3p) this._flash(_boca3p, this.camera.getWorldDirection(new THREE.Vector3()));
    else this._flash(this._muzzleWorld(_cls), this.camera.getWorldDirection(new THREE.Vector3()), _cls);
  }
  _facadaNaMao(heavy) {
    this.vm.recoil.kick(heavy ? 1.15 : 0.72);
    if (this.vm.melee?.active) this.vm.melee.attack(heavy ? 'heavy' : 'quick');
    else if (this.vm.authored?.active('knife')) this.vm.authored.shoot('knife');
    else this.vm.swingAt = this.time;
  }
  /* QA de viewmodel: anda pelo WEAPON_IDS. Só com `?debug=1` (`VM_QA_CICLO`). */
  _qaCicloArma(passo) {
    const atual = WEAPON_IDS.indexOf(this.player.weapon);
    const alvo = WEAPON_IDS[(atual + passo + WEAPON_IDS.length) % WEAPON_IDS.length];
    this._switchWeapon(alvo);
    console.log(`[vmqa] arma: ${alvo}`);   // o HUD já mostra o nome; o log é da régua
  }

  _inspectWeapon() {
    const p = this.player;
    if (!p.alive || this.state !== 'live' || p.weapon === 'knife' || this._reloading() || this.time < p.drawUntil) return false;
    this._scope(false, true);
    this.vm.inspectAt = this.time;
    if (!this.playerWeaponSkins[p.weapon]) this.vm.authored?.inspect(p.weapon);
    return true;
  }
  _cancelInspect() {
    this.vm.inspectAt = null;
    this.vm.inspectF = 0;
  }
  _inspectMix() {
    if (this.vm.inspectAt == null) return 0;
    const age = this.time - this.vm.inspectAt;
    const duration = 3.2;
    if (age < 0 || age >= duration) { this._cancelInspect(); return 0; }
    const raw = age < 0.28 ? age / 0.28 : age > 2.68 ? (duration - age) / 0.52 : 1;
    const clamped = Math.max(0, Math.min(1, raw));
    return clamped * clamped * (3 - 2 * clamped);
  }

  // Em 3ª pessoa a câmera entra na cabeça para usar a luneta: dali o que se vê é a arma de 1ª pessoa.
  _olhoNaArma() { return this.camView === 'first' || !!(this._lente?.f > 0 && this.playerTP?.selfOccluded); }
  // Boca do cano em WORLD SPACE no instante do tiro: offset local da classe transformada
  // pelo matrixWorld ATUAL do vm.root (com o kick acumulado) e depois pela câmera — usado
  // pelo tracer e pela luz/faísca do mundo no tiro do jogador (R7.6).
  // Amplia só o enquadramento do viewmodel, ancorado no canto inferior-direito: a arma
  // encolhe no canto em vez de ir pro centro. No ADS volta a 1 (mira no centro da tela).
  _vmTetoTela(ads = 0) {
    const cam = this.vmCamera;
    const w = typeof innerWidth === 'number' ? innerWidth : 0;
    const h = typeof innerHeight === 'number' ? innerHeight : 0;
    if (!cam || !w || !h) return;
    const k = 1 + (Math.max(1, w / VM_TETO_PX) - 1) * (1 - Math.min(1, Math.max(0, ads)));
    this._vmTetoK = k;
    if (k <= 1.0001) { if (cam.view?.enabled) cam.clearViewOffset(); return; }
    cam.setViewOffset(w, h, w - w * k, h - h * k, w * k, h * k);
  }
  _muzzleWorld(cls) {
    // 3ª pessoa: a arma visível é a do CORPO. Vinha antes do viewmodel autorado de propósito —
    // ele continua carregado (só invisível) e devolvia a boca de uma arma que não está na tela.
    if (!this._olhoNaArma()) {
      const boca = this._bocaDaArmaDoCorpo(this.playerTP?.group);
      if (boca) return boca;
    }
    // Caminho autorado: a boca vem da arma VISÍVEL (a legada fica oculta e o
    // _vmMuzzle dela apontaria flash/tracer para um cano que não está na tela).
    const vmPt = this.vm.authored?.muzzleVm?.(this.player?.weapon);
    if (vmPt) {
      // mesmo PIXEL da boca na tela: a vmCamera tem FOV próprio, localToWorld direto desalinhava
      const cam = this.camera.getWorldPosition(new THREE.Vector3());
      const ndc = vmPt.clone().project(this.vmCamera);
      const ray = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(this.camera).sub(cam).normalize();
      // A profundidade virtual não é distância física: >2 m ativava o cano de fallback.
      // Mantém o pixel autorado na mesma profundidade de apresentação do traçante.
      return cam.addScaledVector(ray, 1.5);
    }
    const authored = this.vm.authored?.muzzleWorld?.(this.player?.weapon, this.camera);
    if (authored) return authored;
    if (this.camView !== 'first') {
      // A câmera está atrás/acima, então a boca do cano NÃO pode sair dela: a fumaça nascia
      // lá em cima. Sai do OLHO, na direção da mira, descida pra altura da arma na mão.
      const dir = this.camera.getWorldDirection(new THREE.Vector3());
      const m = this._eyeWorld.clone().addScaledVector(dir, 0.5);
      m.y -= 0.28;
      return m;
    }
    const off = this._vmMuzzle[this.player?.weapon] || this._vmMuzzle[cls] || this._vmMuzzle.rifle;
    this.vm.root.updateWorldMatrix(true, false);
    const v = off.clone();
    this.vm.root.localToWorld(v);          // vmScene == espaço da câmera (vmCamera na origem)
    if (this._bocaLigada()) {
      // Mesmo PIXEL da boca, como no caminho autorado: a vmCamera tem FOV próprio (~48° contra
      // 70°) e o localToWorld direto punha o traçante ~136 px ao lado do cano a 1280×720.
      const cam = this.camera.getWorldPosition(new THREE.Vector3());
      const ndc = v.clone().project(this.vmCamera);
      const ray = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(this.camera).sub(cam).normalize();
      return cam.addScaledVector(ray, v.length());
    }
    return this.camera.localToWorld(v);
  }
  // Origem do traçante do PRÓPRIO jogador (offline e online): em 3P sai da arma do corpo; em
  // 1P, do raio câmera→boca do viewmodel (BUG-187), que é onde o cano aparece na tela.
  _origemTracerJogador(from, dir) {
    if (!this._olhoNaArma() && this.playerTP?.group) {
      const boca = this._bocaDaArmaDoCorpo(this.playerTP.group);
      if (boca) return boca;
      /* 3ª pessoa: o rastro nasce da ARMA DO CORPO (arma-glb/caixa do playerTP) e não da
         câmera, que está atrás do personagem — sem corpo montado, cai na receita dos bots. */
      const gun = this.playerTP.group.getObjectByName('arma-glb') || this.playerTP.group.getObjectByName('arma-caixa')
        || this.playerTP.parts?.gun || null;
      return (gun ? gun.getWorldPosition(new THREE.Vector3()) : from.clone())
        .addScaledVector(dir, gun ? 0.55 : 0.7);
    }
    // BUG-187: nasce no raio câmera→boca (onde o cano aparece na tela). A boca autorada
    // (bbox de malha skinned) caía 10,9 m atrás da câmera em produção: aí vale a da pose.
    const cam = this.camera.getWorldPosition(new THREE.Vector3());
    const rel = this._muzzleWorld(STATIC_CLASS[this.player.weapon] || 'rifle').clone().sub(cam);
    // A boca autorada da AK fica a 2,25 m na vmScene: o teto de 2 m a descartava (40 px fora do cano).
    const tetoRel = this._bocaLigada() ? 4 : 2;
    if (rel.length() > tetoRel || rel.dot(this.camera.getWorldDirection(new THREE.Vector3())) < 0.2) {
      rel.copy(this.camera.localToWorld(new THREE.Vector3(0.1, -0.06, -0.75))).sub(cam);
    }
    return cam.addScaledVector(rel.normalize(), 1.5);
  }

  _miraNaTela(sp, realScope) {
    const p = this.player;
    // LUNETA (G3-R1 — conserto da "faixa preta"). A máscara é um overlay circular de borda
    // escura cuja opacidade acompanha o progresso do zoom (smoothstep). O que quebrava antes
    // não era a máscara e sim a ORDEM: arma e crosshair sumiam no frame do clique, enquanto a
    // luneta ainda estava transparente -> alguns frames com a tela mascarada e NADA visível
    // ("não se vê a arma nem a mira"). Agora a arma só some quando a luneta já cobre (>0.55) e
    // a crosshair só some quando ela está praticamente opaca (>0.88): em nenhum frame da
    // transição o jogador fica sem referência de mira.
    let mask = 0;
    if (realScope) {
      const zf = Math.min(1, Math.max(0, (70 - this.camera.fov) / (70 - this._zoomFov(p.weapon))));
      mask = zf * zf * (3 - 2 * zf);
      this.el.scope.style.opacity = mask.toFixed(3);
    } else if (this.el.scope.style.opacity) { this.el.scope.style.opacity = ''; this.el.scope.classList.remove('on'); }
    this._scopeMask = mask;
    this.el.crosshair.style.display = mask > 0.88 ? 'none' : 'block';
    // crosshair fina de precisão no ADS: a arma NÃO desliza pra fora, então o gatilho é o
    // próprio progresso do ADS (a mira afina junto com a arma subindo).
    const precAds = (this.vm.adsF || 0) > 0.6;
    this.el.crosshair.classList.toggle('prec', precAds);
    // BUG-181: a cruz de ADS mostra o cone real, inclusive movimento e rajada.
    let gap = Math.max(3, Math.min(26, 5 + sp * 1.15 + this.vm.kick * 20 - p.crouchF * 2.5 - (p.scoped ? 4 : 0)));
    if (precAds) {
      const spread = aberturaCone({ crouchF: p.crouchF, sp, grounded: p.grounded,
        adsF: this._aimF, bloom: this.bloom, scoped: p.scoped }, WEAPONS[p.weapon]);
      // Piso menor no ADS: a AK agachada já tem cone estreito; com 3 px a
      // primeira rajada ficava quase indistinguível do repouso (3 → 3,3 px).
      gap = Math.max(2, Math.min(26, Math.tan(spread * 0.5) / Math.tan(this.camera.fov * Math.PI / 360) * (this.camera3p?.base ?? 1) * innerHeight / 2));
    }
    this.el.crosshair.style.setProperty('--ch', gap.toFixed(1) + 'px');
    this._updateCrosshairParallax();
    // 3ª pessoa esconde FP; melee idem; luneta cobre por último.
    this._syncVmPresentation(realScope, mask);
  }
  _armaNoQuadro(dt, { sp, moving, realScope, lente, landImpact }) {
    const p = this.player;
    // view model animation — recoil via RecoilAxis (spring snappy + residual, port CoD:
    // sobe instantâneo, volta quase tudo, settle lento; era decaimento linear dt*11)
    this.vm.kick = this.vm.recoil.step(dt);
    const bobAmp = Math.min(1, sp / 6.6);
    // bob figure-eight (Lissajous 1:2 travado na cadência dos passos, port CoD)
    const bobY = moving ? Math.sin(p.stepPhase * 2) * 0.010 * bobAmp : 0;
    const bobX = moving ? Math.sin(p.stepPhase) * 0.008 * bobAmp : 0;
    // Enquadramento derivado: só recalcula quando o ASPECTO da tela muda (redimensionar a
    // janela / entrar em fullscreen). Custo zero no frame comum — sai no 1º `if`.
    if (this._vmFrame) this._vmFrame(false);
    // ADS sem luneta: a arma entra na pose de foco junto com o FOV.
    // G3-R1: mesma rampa de duração fixa do FOV (ADS_T=0.11 s) — arma e zoom chegam JUNTOS.
    // O lerp dt*12 antigo levava ~250 ms e deixava a arma atrasada em relação ao zoom.
    const adsWant = p.scoped && !realScope ? 1 : 0;
    const naLente = this._lente?.passo(dt, { arma: p.weapon, mirando: !!adsWant, coice: this.vm.kick,
      livre: p.alive && (!lente || (!this._reloading() && !this._utilidadeNaMao())),
      giroX: p.yaw - (this._vmYaw ?? p.yaw), giroY: p.pitch - (this._vmPit ?? p.pitch) }) || null;
    const subida = !!this._lente?.ligada;   // a arma sobe no tempo da mira-lente.js; ?lente=0 é a rampa de 0,11 s
    if (subida) this.vm.adsF = this._lente.f;
    else {
      const cur = this.vm.adsF || 0;
      const stp = dt / 0.11;
      this.vm.adsF = adsWant > cur ? Math.min(adsWant, cur + stp) : Math.max(adsWant, cur - stp);
    }
    const a0 = this.vm.adsF;
    const a = subida ? a0 : a0 * a0 * (3 - 2 * a0);   // smoothstep: entra sem estalo, sem overshoot
    /* ===== RIG PROCEDURAL DO VIEWMODEL (BUG-04) =====
       `rg.pos`/`rg.rot` são OFFSETS somados ao enquadramento — nunca posição absoluta —, e
       valem ZERO em repouso. É isso que deixa o enquadramento medido (VM1/VM5/VM9/VM12/…)
       intacto: o auditor projeta o quadro parado, e parado o rig não desloca nada.
       SWAY vem do giro REAL do quadro (Δyaw/Δpitch em rad), não do `movementX` cru que os
       dois acumuladores `_swayX/_swayY` guardavam: aquilo dependia de DPI do mouse e de
       framerate (decaimento `1 - dt*7`) e ignorava a sensibilidade, então a arma balançava
       diferente em cada máquina. O sinal foi conferido contra o comportamento antigo —
       mouse pra direita continua levando a arma pra direita, mouse pra baixo pra cima.
       `lookDY` é positivo pra CIMA da tela, daí o `-`. */
    const dYaw = p.yaw - (this._vmYaw ?? p.yaw), dPit = p.pitch - (this._vmPit ?? p.pitch);
    this._vmYaw = p.yaw; this._vmPit = p.pitch;
    this.vm.rig.setAds(adsWant === 1);
    const rg = this.vm.rig.update(dt, {
      speed: sp, grounded: p.grounded !== false, crouch: p.crouchF > 0.5,
      lookDX: dYaw, lookDY: -dPit, vy: p.vel.y, landImpact,
    });
    // POSE DE ADS (G3-R1). O autorado alinha o pacote e o offset de foco da config
    // libera a cruz; o tiro segue o eixo da câmera, não a malha da arma.
    // ADS CONSISTENTE (dono: "simplicidade > realismo, o jogo tem que casar"): a detecção de
    // alça de mira por-arma (vm.ads[weapon]) era FRÁGIL — em várias GLBs a alça caía errada e a
    // pose virava -s.y grande, DERRUBANDO a arma pra baixo/fora ("miro e a arma aponta pra baixo,
    // não vejo mira"). Trocado por uma pose de mira por CLASSE, igual pra todas as armas: nudge
    // sutil pro centro + leve zoom, sempre legível, nunca some.
    const pose = this._adsPose[STATIC_CLASS[p.weapon]] || this._adsPose._hip;
    // draw animation: agora é o estado 'draw' do rig (ver _switchWeapon). `p.drawUntil`
    // continua sendo o que TRAVA o tiro — gameplay e animação seguem em variáveis separadas.
    // Kick mais PUNCHY (dono: "animação de tiro ruim"): recuo pra trás + salto pra cima + subida
    // do cano + um jolt lateral (roll/yaw) aleatório por tiro, escalado por arma (ver _tryShoot).
    // R1.d — KILL-SWITCH ?vmkick=<mult>. Multiplica em bloco os ganhos do kick do viewmodel
    // (posZ/posY/rotX/rotY/rotZ logo abaixo) para permitir A/B AO VIVO sem deploy:
    //   ?vmkick=0    desliga o coice cosmético (prova de que ele não move a mira)
    //   ?vmkick=1    padrão (ganhos calibrados de R1.a)
    //   ?vmkick=3.14 reproduz aproximadamente o coice antigo (0.22/0.07 = 3.14 em rotX)
    // Escala o `k` UMA vez em vez de repetir o fator em 5 termos: assim os ganhos continuam
    // literais no código (é deles que tools/eval/vm-kick-sim.mjs lê por regex) e o A/B não
    // pode dessincronizar um eixo do outro. Mesmo espírito do VM_KNOB (game.js:352), só que
    // resolvido na 1ª chamada e cacheado — o parse não pode entrar no loop de frame.
    // NÃO afeta a crosshair dinâmica nem o recuo de câmera: os dois leem outras fontes.
    if (this._vmKickQ === undefined) {
      const v = parseFloat(new URLSearchParams(location.search).get('vmkick'));
      this._vmKickQ = (isFinite(v) && v >= 0) ? Math.min(4, v) : 1;
    }
    const k = this.vm.kick * this._vmKickQ, ks = this.vm.kickSide || 0;
    // SWING da faca estilo CS (dono: "faca muito tímida"): varredura lateral + roll da lâmina + estocada.
    let swPz = 0, swRx = 0, swRy = 0, swRz = 0, knifeSwing = 0;
    if (this.vm.swingAt != null) {
      const st = (this.time - this.vm.swingAt) / 0.26;
      if (st < 1) { const e = Math.sin(st * Math.PI); knifeSwing = st; swRy = -e * 0.6; swRz = e * 0.5; swRx = e * 0.28; swPz = e * 0.12; }
      else this.vm.swingAt = null;
    }
    // GANHOS DO KICK (R1.a — medidos com tools/eval/vm-kick-sim.mjs, não chutados).
    // Antes: posZ 0.15 / posY 0.045 / rotX 0.22 / rotY 0.05 / rotZ 0.06. Com k de rajada
    // chegando a ~1.4, rotX=0.22 dava 18,4° de pitch do viewmodel — 4× o que a própria
    // REC_DEG da arma declara (a AWP declara 4,9°) e ~5× o que CS2/Valorant fazem (2-4°).
    // E posZ=0.15 empurrava a coronha 0,20 m EM DIREÇÃO À LENTE, cruzando o near plane
    // (0.01 m) em 16 das 26 armas — a arma literalmente se abria ao meio na rajada.
    // Os ganhos abaixo mantêm a MESMA forma de curva (mesma mola, mesma assinatura por
    // arma), só reduzem a amplitude cosmética. Esta camada NÃO mexe na mira: o recuo de
    // câmera é _shotRecoil/_installRecoil e continua intocado.
    const meleeActive = this.vm.melee?.active || false;
    this.vm.melee?.update(dt);
    const authoredActive = !meleeActive && (this.vm.authored?.active(p.weapon) || false);
    this.vm.authored?.setAim(p.weapon, a);
    // O rig procedural (rg) e o estado do frame viram contexto do mount autorado:
    // sway/ADS/recoil compõem lá dentro (dono único do transform — M5/M6 do BUG-75).
    // `_moveEntity` devolve o deslocamento XZ medido DENTRO da física (pós-colisão):
    // parede/bounds bloqueados e teleporte do chamador não viram marcha.
    const spEf = Number.isFinite(sp) ? Math.max(0, sp) : 0;
    const movingEf = spEf > 0.6 && p.grounded;
    this.vm.authored?.update(dt, {
      ads: a, sway: rg, speed: spEf, grounded: p.grounded !== false, scoped: !!p.scoped,
      stepPhase: p.stepPhase, moving: movingEf, lente: naLente, arco: subida && !lente ? this._lente.arco : null,
    });
    if (authoredActive || meleeActive) {
      // O clipe já inclui perspectiva e movimento; somar IK ou offsets quebraria contatos.
      this.vm.root.position.setScalar(0);
      this.vm.root.rotation.set(0, 0, 0);
      this.vm.root.scale.setScalar(1);
      if (this.vmCamera) {
        const baseFov = this._vmFov(p.weapon, this.vmCamera.aspect);
        // Pistolas aproximam as duas mãos do olho; abrir a projeção delas
        // preserva o alvo sem encolher a arma abaixo da referência aprovada.
        const shortGun = p.weapon === 'revolver38' || p.weapon === 'deagle' || p.weapon === 'pistol';
        const mira = authoredActive && !lente && !this._utilidadeNaMao() ? a : 0;
        const opticalWidth = Math.tan(THREE.MathUtils.degToRad(baseFov / 2)) * (1 + (shortGun ? 0.35 : 0.50) * mira);
        const fov = THREE.MathUtils.radToDeg(2 * Math.atan(opticalWidth));
        if (Math.abs(this.vmCamera.fov - fov) > 0.01) {
          this.vmCamera.fov = fov;
          this.vmCamera.updateProjectionMatrix();
        }
      }
    } else {
      this.vm.root.position.set(VM_OFF[0] + pose.x * a + bobX + rg.pos.x, vmOffY((this.vmCamera && this.vmCamera.aspect) || this.camera.aspect) + bobY - p.crouchF * 0.02 + pose.y * a + k * 0.015 + rg.pos.y, VM_OFF[2] + k * 0.050 + pose.z * a - swPz + rg.pos.z);
      // Coice, ADS, faca, rig e escala compõem apenas o caminho legado.
      this.vm.root.rotation.x = k * 0.070 + pose.rx * a + swRx + rg.rot.x;
      this.vm.root.rotation.y = ks * k * 0.018 + pose.ry * a + swRy + rg.rot.y;
      this.vm.root.rotation.z = ks * k * 0.022 + swRz + rg.rot.z;
      this.vm.root.scale.setScalar(1 - (1 - pose.s) * a);
    }
    this._vmTetoTela(a);
    const inspect = this._inspectMix();
    this.vm.inspectF = inspect;
    if (inspect > 0) {
      const shortGun = PISTOLS.has(p.weapon);
      const breathe = Math.sin((this.time - this.vm.inspectAt) * Math.PI * 1.2) * 0.012 * inspect;
      /* Inspeção vira a arma de lado: os packs não trazem clipe `inspect`, então é
         procedural. Kill-switch ?inspectlado=0. Régua: inspect-lado-check.mjs. */
      const lado = QS.get('inspectlado') !== '0' && authoredActive;
      // 1,05 rad enquadrava a boca OCA da manga golden; 0,70 não (grade em captura).
      // A/B sem build: ?inspecttune=dx,dy,dz,yaw,roll,encolhe.
      const tune = (QS.get('inspecttune') || '').split(',').map(Number);
      const T = (i, padrao) => (tune.length === 6 && Number.isFinite(tune[i]) ? tune[i] : padrao);
      const dx = lado ? T(0, 0.03) : (authoredActive ? -0.55 : -0.18);
      const dy = lado ? T(1, 0.06) : (shortGun ? 0.06 : 0.12);
      const dz = lado ? T(2, 0.10) : (shortGun ? 0.18 : 0.52);
      const yaw = lado ? T(3, shortGun ? 0.55 : 0.70) : (authoredActive ? 0.18 : -(shortGun ? 0.48 : 0.68));
      const roll = lado ? T(4, 0.12) : (shortGun ? 0.03 : 0.07);
      const encolhe = lado ? T(5, 0.12) : (shortGun ? 0.04 : 0.26);
      this.vm.root.position.x += dx * inspect;
      this.vm.root.position.y += dy * inspect + breathe;
      this.vm.root.position.z -= dz * inspect;
      this.vm.root.rotation.x -= (shortGun ? 0.02 : 0.06) * inspect;
      this.vm.root.rotation.z += roll * inspect;
      this.vm.root.rotation.y += yaw * inspect;
      this.vm.root.scale.multiplyScalar(1 - encolhe * inspect);
    }
    /* ADS ZERA O PITCH/YAW PRÓPRIOS DA ARMA (RODADA DO GRIP + PITCH).
       O `_adsPose` acima gira o vm.root INTEIRO (rx/ry por classe) e não enxerga a
       inclinação que o `_vmFrame` deu ao GRUPO da arma. Com pitch de ~12° e o ADS entrando,
       a arma ficaria apontando pra cima na hora exata em que o jogador precisa da alça no
       eixo — o "miro e a arma aponta pra outro lugar" que o dono já reclamou uma vez. A
       rampa é `vmAdsRot` (declarada no topo do arquivo e coberta pela VM17), aplicada AQUI e
       não no _vmFrame porque o _vmFrame só roda quando o ASPECTO muda, e o ADS é por frame.
       O ROLL NÃO É ZERADO de propósito: girar em torno do eixo da câmera não desalinha a
       alça, e era assim antes desta rodada. */
    if (!authoredActive && !meleeActive) {
      const wg = this.vm.models && this.vm.models[p.weapon];
      const vr = this.vm.rot && this.vm.rot[p.weapon];
      if (wg && vr && vr.ads) {
        wg.rotation.set(vmAdsRot(vr.pitch, a), vmAdsRot(vr.yaw, a), vr.roll);
        if (inspect > 0) {
          wg.rotation.x *= 1 - inspect;
          wg.rotation.y += (-Math.PI / 2 - wg.rotation.y) * inspect;
          wg.rotation.z *= 1 - inspect;
        }
      }
    }
    // Braços reais: IK trava as mãos na arma visível DEPOIS de todos os transforms do
    // vm.root (kick/dip/ADS/sway/bob/draw) — as mãos acompanham a arma em qualquer estado.
    if (!authoredActive && !meleeActive && this.vm.arms && this.vm.root.visible) {
      const wg = this.vm.models[p.weapon];
      if (wg) poseToWeapon(this.vm.arms, wg, p.weapon, this.vm.rig.reloadK, knifeSwing);
    }
    if (VMLAB) this._vmlabFrame(p, a);   // ?vmlab=1: troca pelo viewmodel do editor (isolado)
  }

  // ?vmlab=1 usa um viewmodel isolado e criado sob demanda.
  _vmlabEnsure(id) {
    if (!this._vmlab) {
      this._vmlab = { group: new THREE.Group(), models: {} };
      this.vmScene.add(this._vmlab.group);
    }
    if (this._vmlab.models[id]) return this._vmlab.models[id];
    const wm = weaponModel(id);
    const holder = new THREE.Group();
    if (wm) { wm.rotation.y = Math.PI; holder.add(wm); holder.userData.gun = wm; }   // +Z(cano) -> -Z(frente)
    holder.visible = false;
    this._vmlab.group.add(holder);
    this._vmlab.models[id] = holder;
    return holder;
  }
  _vmlabFrame(p, a) {
    const id = p.weapon;
    const holder = this._vmlabEnsure(id);
    if (this.vm && this.vm.root) this.vm.root.visible = false;          // esconde o calibrado (é forçado true no frame)
    if (this.vm && this.vm.arms) this.vm.arms.group.visible = false;    // editor é só-a-arma, sem braços
    for (const k in this._vmlab.models) this._vmlab.models[k].visible = (k === id);
    const scoped = VMLAB_SCOPED.has(id) && p.scoped && WEAPONS[id] && WEAPONS[id].scope;
    if (scoped) { holder.visible = false; return; }                    // sniper: some no ADS, a luneta cobre
    const P = vmlabPose(id), H = P.hip, A = P.ads;
    const R = Math.PI / 180, S = A.sz * 0.01, L = (x, y) => x + (y - x) * a;
    // MIRADO: alça auto-centrada no eixo (met.sight), salvo NO_ALIGN (posição à mão).
    const gun = holder.userData.gun, met = gun && gun.userData && gun.userData.metrics;
    let ax, ay, az;
    if (met && met.sight && !VMLAB_NO_ALIGN.has(id)) {
      const pt = met.sight.clone().divideScalar(met.norm || 1)
        .applyEuler(new THREE.Euler(0, Math.PI, 0)).multiplyScalar(S)
        .applyEuler(new THREE.Euler(A.rx * R, A.ry * R, A.wt * R));
      ax = -pt.x + A.wx * 0.01; ay = -pt.y + A.wy * 0.01; az = (A.wz * 0.01) - pt.z;
    } else { ax = A.wx * 0.01; ay = A.wy * 0.01; az = A.wz * 0.01; }
    holder.position.set(L(H.wx * 0.01, ax), L(H.wy * 0.01, ay), L(H.wz * 0.01, az));
    holder.scale.setScalar(L(H.sz, A.sz) * 0.01);
    holder.rotation.set(L(H.rx, A.rx) * R, L(H.ry, A.ry) * R, L(H.wt, A.wt) * R);
    if (this.vmCamera) {
      const fov = L(H.fov, A.fov);
      if (Math.abs(this.vmCamera.fov - fov) > 0.01) { this.vmCamera.fov = fov; this.vmCamera.updateProjectionMatrix(); }
    }
  }

  _armaDescartada() {
    clearInterval(this._vmPrecisionQaTimer); this._vmPrecisionQaTimer = null;
    document.getElementById('vm-precision-qa')?.remove();
    if (window.__vmPrecisionQa === this._vmPrecisionQa) delete window.__vmPrecisionQa;
    this._vmPrecisionQa = null;
    this.vm?.authored?.dispose();
    this.vm?.melee?.dispose();
    if (this._envRT) { this._envRT.dispose(); this._envRT = null; this._vmEnv = null; this.scene.environment = null; if (this.vmScene) this.vmScene.environment = null; }   // libera o env map (IBL)
  }
  _granadaNaMao(kind) { this.vm.authored?.holdUtility(kind); }
  _guardaGranada() { this.vm.authored?.releaseUtility(); }
  _arremessoNaMao(kind, duracao, solta) { return Boolean(this.vm.authored?.throwUtility(kind, duracao, solta)); }
}
