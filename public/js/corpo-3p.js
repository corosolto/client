/* O corpo de quem joga visto por fora: montagem, animação, queda, colete e a câmera atrás dele. */
import * as THREE from 'three';
import { WEAPONS } from './data/weapons.js';
import { perfilArma } from './data/weapon-profiles.js';
import { gloveSkinStyle } from './data/glove-skin-definitions.js';
import { ARMADURA } from './game.js';
import { vestirArmadura, ocultarArmadura } from './armadura-visual.js';
import { buildCharacter } from './characters.js';
import { buildCharacterModel, hasModel, getGloveHandle, GloveManifestUnavailable } from './glbchars.js';

const QS = new URLSearchParams(location.search);

export class Corpo3P {
  // Cicla 1ª → 3ª (longe) → ombro (perto, vê braços) → 1ª (tecla N). Constrói o
  // corpo 3ª pessoa na primeira vez (lazy).
  _toggleCamView() {
    // first = 1ª pessoa (só-arma, padrão do jogo) · third = OTS SOCOM (cintura pra cima) ·
    // shoulder = OTS colado (vê a arma de perto). A 1ª-pessoa-com-corpo (fpbody) foi removida.
    const order = ['first', 'third', 'shoulder'];
    this.setCamView(order[(order.indexOf(this.camView) + 1) % order.length]);
  }
  _swapShoulder() {
    this._tpShoulderSide = -(this._tpShoulderSide || 1);
    this._tpBoomClear = undefined;
    this._tpBoomBlockedGrace = 0;
    this._tpBoomLastBlocked = undefined;
    this.camera3p?.zera();
    return this._tpShoulderSide;
  }
  setCamView(mode) {
    if (!['first', 'third', 'shoulder'].includes(mode)) return false;
    this.camView = mode;
    this._tpOrbitYaw = 0;
    this._tpOrbitPitch = 0;
    this._tpBoomClear = undefined;
    this._tpBoomBlockedGrace = 0;
    this._tpBoomLastBlocked = undefined;
    this.camera3p?.zera(this);
    this.settings.camView = mode;
    if (mode !== 'first') this._ensurePlayerTP();
    this._syncCamViewVis();
    const realScope = this.player.scoped && !!WEAPONS[this.player.weapon].scope;
    this._syncVmPresentation(realScope);
    this.onCamViewChange?.(mode);
    return true;
  }

  // Visibilidade base ao alternar: corpo TP em qualquer modo 3ª pessoa. Os braços FP são
  // governados por frame no _updatePlayer, pra não brigar com o force-visible do ADS.
  _syncCamViewVis() {
    const tp = this.camView !== 'first';
    if (this.playerTP && this.playerTP.group) this.playerTP.group.visible = tp;
    if (this.vm && this.vm.root && !tp) this.vm.root.visible = true;
  }

  // (Re)constrói o corpo TP com a arma ATUAL na mão, pelo mesmo caminho dos bots. Sem GLB
  // ainda, cai no box e faz upgrade quando o asset chegar. Ver docs/RIG-PEGA-ARMA.md.
  _ensurePlayerTP() {
    if (this._disposed || this.dedicated) return;
    const w = this.player.weapon, def = this._defNoLado(this.playerDef, this.playerTeam);
    // A pintura equipada também vale em 3ª pessoa; a faca vive em campo próprio (pack). Kill-switch: ?skin3p=0.
    const skinTP = QS.get('skin3p') === '0' ? null : (w === 'knife' ? (this.playerKnifeSkinId || null) : (this.playerWeaponSkins?.[w] || null));
    const gloveId = gloveSkinStyle(this.playerGloveId)?.id || null;
    const weaponChanged = this.playerTP && (this._tpWeapon !== w || this._tpDefId !== def.id || this._tpSkinId !== (def.skinId || null) || this._tpEyewearId !== (def.eyewearId || null) || this._tpArmaSkin !== skinTP);
    if (weaponChanged && this._tpDefId === def.id && !this._tpDead && this.playerTP.group.visible && this.playerTP.ctrl?.guardaArma?.(perfilArma(w).saque)) return;
    const wantUpgrade = this.playerTP && !this.playerTP.isGLB && hasModel(def.id, def.skinId);
    const gloveHandle = this.playerTP?.isGLB && !weaponChanged ? this.playerTP.gloveHandle : getGloveHandle(def.id, def.skinId);
    const gloveKey = gloveHandle?.key || null;
    const demandKey = JSON.stringify([gloveKey, gloveId]);
    if (this._tpGloveDemand?.key !== demandKey) {
      this._tpGloveDemand = { key: demandKey, retried: false };
      this._tpGloveAsked?.clear();
    }
    const demand = this._tpGloveDemand;
    const gloveReady = Boolean(gloveId && gloveHandle?.ready);
    if (gloveId && gloveHandle && !gloveReady) {
      const asked = this._tpGloveAsked ||= new Set();
      if (!asked.has(gloveKey)) {
        asked.add(gloveKey);
        void gloveHandle.preload().catch((e) => {
          if (e instanceof GloveManifestUnavailable) {
            e.warn();
            if (!this._disposed && this._tpGloveDemand === demand && !demand.retried) {
              demand.retried = true;
              asked.delete(gloveKey);
            }
          } else console.warn('[luvas] pacote TP indisponível');
        });
      }
    }
    const gloveChanged = this.playerTP?.isGLB && !this._tpDead
      && (this._tpGloveId !== gloveId || this._tpGloveReady !== gloveReady || this._tpGloveKey !== gloveKey);
    if (gloveChanged && !weaponChanged && !wantUpgrade && this.playerTP.setGloveSkin) {
      const tp = this.playerTP;
      const { removed, added } = tp.setGloveSkin(this.playerGloveId);
      const old = new Set(removed);
      tp.selfMeshes = tp.selfMeshes.filter(item => !old.has(item.object));
      for (const mesh of added) {
        mesh.userData.noHit = true;
        mesh.userData.selfBody = true;
        tp.selfMeshes.push({ object: mesh, visible: mesh.visible });
        if (tp.selfOccluded) mesh.visible = false;
      }
      this._tpGloveId = gloveId;
      this._tpGloveReady = gloveReady;
      this._tpGloveKey = gloveKey;
      return;
    }
    if (this.playerTP && !weaponChanged && !wantUpgrade && !gloveChanged) return;
    // Tenta o GLB (grip real). Se ainda não carregou e já temos algo, mantém o atual —
    // evita reconstruir o box a cada frame enquanto os clips não chegam.
    const glb = buildCharacterModel(def, { weaponId: w, weaponSkinId: skinTP, gloveSkinId: this.playerGloveId });
    if (!glb && this.playerTP && !weaponChanged) return;
    if (this.playerTP && this.playerTP.group) {
      this.scene.remove(this.playerTP.group);
      if (!this.playerTP.isGLB) this.playerTP.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
    const tp = glb || buildCharacter(def), velho = this.playerTP;
    tp.selfMeshes = [];
    tp.group.traverse(o => {
      o.userData.noHit = true;
      o.userData.selfBody = true;
      if (o.isMesh) tp.selfMeshes.push({ object: o, visible: o.visible });
    });
    tp.group.visible = (this.camView === 'third');
    this.scene.add(tp.group);
    this.playerTP = tp;
    if (tp.ctrl?.porteGranada) {
      tp.ctrl.granadaDe = (tipo) => this._grenTemplates[tipo];
      tp.ctrl.aoPendurar = (g) => g.traverse((o) => { o.userData.selfBody = true; if (o.isMesh) tp.selfMeshes.push({ object: o, visible: true }); });
    }
    if (weaponChanged) tp.ctrl?.draw?.(velho.ctrl, perfilArma(w).saque);
    this._tpGloveId = gloveId;
    this._tpGloveReady = gloveReady;
    this._tpGloveKey = tp.gloveHandle?.key || null;
    this._tpWeapon = w;
    this._tpDefId = def.id; this._tpSkinId = def.skinId || null; this._tpEyewearId = def.eyewearId || null;
    this._tpArmaSkin = skinTP;
  }

  // Anima o corpo TP a partir do estado do jogador e põe a câmera atrás dele.
  // `sp` = velocidade horizontal real; `eye` = altura do olho já com crouch/dip.
  _updatePlayerTP(dt, sp, eye) {
    this._ensurePlayerTP();
    const tp = this.playerTP, p = this.player;
    if (!tp) return;
    // corpo: posição + yaw do jogador (mesma convenção dos bots: rotation.y = yaw).
    tp.group.visible = true;
    tp.group.position.copy(p.pos);
    tp.group.rotation.set(0, p.yaw + Math.PI, 0);   // +180°: o corpo olha pra onde a câmera olha (de costas p/ ela)
    // animação: locomoção pela velocidade + agachado + mira da cabeça pelo pitch.
    if (tp.ctrl) {
      tp.ctrl.setCrouch?.(p.crouchF > 0.5);
      tp.ctrl.setMantle?.(p.mantle ? p.mantleF : null);
      tp.ctrl.setAr?.(p.grounded === false, p.vel.y);
      tp.ctrl.aimPitch = p.pitch;
      tp.ctrl.mirando = p.scoped;
      tp.ctrl.granada?.(p.nade);
      tp.ctrl.proprio = true;   // braço mais aberto só aqui: as costas tapavam a arma (PT24)
      const back = -(p.vel.x * Math.sin(p.yaw) + p.vel.z * Math.cos(p.yaw)) < -0.25;
      // lateral no espaco do corpo (F x up): alimenta o lean do ctrl.
      const lateral = p.vel.x * Math.cos(p.yaw) - p.vel.z * Math.sin(p.yaw);
      tp.ctrl.update(dt, sp > 0.6 ? 1 : 0, false, sp, back, lateral);
    } else if (tp.mixer) {
      tp.mixer.update(dt);
    }
    this._updatePlayerTPCamera(dt, eye);
  }

  // Câmera de 3ª pessoa (viva OU morta): enquadramento, boom/oclusão e máscara própria.
  // Extraído fiel de _updatePlayerTP — o morto reutiliza sem religar o relógio de animação.
  _updatePlayerTPCamera(dt, eye, anchor = null) {
    const tp = this.playerTP, p = this.player;
    if (!tp) return;
    this._tpEul.set(Math.max(-1.45, Math.min(1.45, p.pitch + this._tpOrbitPitch)), p.yaw + this._tpOrbitYaw, 0, 'YXZ');
    const fwd = this._tpFwd.set(0, 0, -1).applyEuler(this._tpEul);
    const right = this._tpRight.set(1, 0, 0).applyEuler(this._tpEul);
    const cam = this.camera;
    // 'third' = over-the-shoulder perto, cintura pra cima (estilo SOCOM): ~1,7 m atrás,
    // ~1,8 m de altura olhando reto → pernas caem fora. 'shoulder' = mais colado ainda.
    const shoulder = this.camView === 'shoulder';
    const ads = p.scoped ? Math.min(1, (this._tpAdsF || 0) + dt / 0.11) : Math.max(0, (this._tpAdsF || 0) - dt / 0.11);
    this._tpAdsF = ads;
    // Abre o enquadramento do Reborn vivo sem alterar a câmera de morte nem a mira estabilizada.
    const rebornHip = !shoulder && p.alive && p.def?.id === 'bebe-reborn' ? 1 - ads : 0;
    const orbitBlend = Math.min(1, Math.abs(this._tpOrbitYaw) / 0.45);
    /* Dancando, a camera de COMBATE cola nas costas e esconde o passo: afasta e sobe
       enquanto o emote roda (rampa pra nao dar solavanco). */
    this._emoteCamK = (this._emoteCamK || 0) + ((this._emoteAtual ? 1 : 0) - (this._emoteCamK || 0)) * Math.min(1, dt * 5);
    const danca = this._emoteCamK;
    if (this.camera3p && !shoulder) { this.camera3p.enquadra(this, dt, { eye, anchor, fwd, right, ads, orbita: orbitBlend, danca }); return; }
    const longe = shoulder && WEAPONS[p.weapon]?.scope ? 1 - ads * ads * (3 - 2 * ads) : 1;   // 0 = na luneta, com a câmera no olho
    const TP_DIST = (shoulder ? 0.85 : 1.7) + 0.35 * rebornHip
      + (shoulder ? 0.30 : 0.50) * ads + (shoulder ? 0.85 : 0) * orbitBlend + 1.5 * danca;
    const TP_UP = shoulder ? 0.10 : 0.18 - 0.14 * rebornHip;
    const TP_SIDE = (shoulder ? 0.34 : 0.28 - 0.06 * rebornHip) + (shoulder ? 0.16 : 0.22) * ads;
    const eyePos = this._tpEyePos || (this._tpEyePos = new THREE.Vector3());
    if (anchor) eyePos.copy(anchor);
    else eyePos.set(p.pos.x, p.pos.y + eye, p.pos.z);
    cam.position.copy(eyePos).addScaledVector(fwd, -TP_DIST * longe).addScaledVector(right, TP_SIDE * longe * (this._tpShoulderSide || 1));
    cam.position.y += (TP_UP - 0.45 * orbitBlend + 0.35 * danca) * longe;
    const gy = this.world.groundHeightAt(cam.position.x, cam.position.z, cam.position.y) + 0.2;
    if (cam.position.y < gy) cam.position.y = gy;   // não atravessa o chão
    /* OCLUSÃO DO BOOM: câmera de 3ª pessoa não entra em prop atrás do jogador (relato
       out/2026). Occluders seguram bala; world.camBlockers é PANO (câmera para, tiro passa). */
    const boom = this._tpBoom || (this._tpBoom = new THREE.Vector3());
    boom.copy(cam.position).sub(eyePos);
    const boomLen = boom.length();
    if (boomLen > 1e-4) {
      boom.multiplyScalar(1 / boomLen);
      let claro = boomLen;
      // Cinco probes paralelos dão 12 cm de volume à lente e seguram quinas que o raio
      // central atravessava, sem criar geometria ou outra convenção de collider.
      const probeOrigin = this._tpBoomProbe || (this._tpBoomProbe = new THREE.Vector3());
      const probeRight = this._tpBoomProbeRight || (this._tpBoomProbeRight = new THREE.Vector3());
      const probeUp = this._tpBoomProbeUp || (this._tpBoomProbeUp = new THREE.Vector3());
      probeRight.copy(right).addScaledVector(boom, -right.dot(boom)).normalize();
      probeUp.crossVectors(boom, probeRight).normalize();
      const hits = this._tpBoomHits || (this._tpBoomHits = []);
      const pt = this._tpBoxPt || (this._tpBoxPt = new THREE.Vector3());
      for (let probe = 0; probe < 5; probe++) {
        const lateral = probe === 1 ? 0.12 : probe === 2 ? -0.12 : 0;
        const vertical = probe === 3 ? 0.10 : probe === 4 ? -0.10 : 0;
        probeOrigin.copy(eyePos).addScaledVector(probeRight, lateral).addScaledVector(probeUp, vertical);
        this.ray.set(probeOrigin, boom);
        this.ray.far = boomLen;
        if (this.world.occluders?.length) {
          hits.length = 0;
          this.ray.intersectObjects(this.world.occluders, true, hits);
          const hit = hits[0];
          if (hit && hit.distance < claro) claro = hit.distance;
        }
        if (this.world.camBlockers?.length) {
          for (const box of this.world.camBlockers) {
            if (this.ray.ray.intersectBox(box, pt)) {
              const d = probeOrigin.distanceTo(pt);
              if (d < claro) claro = d;
            }
          }
        }
      }
      // GLB com grupos/triângulos adjacentes pode perder um único raycast na emenda.
      // Segura o último bloqueio por 80 ms: entra na hora, não pulsa um frame para fora.
      const bloqueado = claro < boomLen - 1e-3;
      let piso = bloqueado ? Math.max(0, claro - 0.18) : boomLen;
      if (bloqueado) {
        this._tpBoomLastBlocked = piso;
        this._tpBoomBlockedGrace = 0.08;
      }
      const segurando = !bloqueado && (this._tpBoomBlockedGrace || 0) > 0 && Number.isFinite(this._tpBoomLastBlocked);
      if (segurando) {
        piso = Math.min(piso, this._tpBoomLastBlocked);
        this._tpBoomBlockedGrace = Math.max(0, this._tpBoomBlockedGrace - dt);
      }
      const atual = this._tpBoomClear ?? boomLen;
      // 5 m/s para acompanhar um bloqueio que recua ou recompor depois da janela estável.
      this._tpBoomClear = bloqueado
        ? (piso < atual ? piso : Math.min(piso, atual + dt * 5))
        : segurando ? Math.min(atual, piso) : (piso < atual ? piso : Math.min(boomLen, atual + dt * 5));
      if (this._tpBoomClear < boomLen - 1e-3)
        cam.position.copy(eyePos).addScaledVector(boom, this._tpBoomClear);
    }
    // Dentro da cápsula local não existe enquadramento útil: oculta só as malhas próprias
    // até o boom recuperar, sem afetar o rig, a arma dos demais ou a silhueta à distância.
    const selfOccluded = Math.min(boomLen, this._tpBoomClear ?? boomLen) < 0.38 + cam.near;
    if (selfOccluded) {
      for (const item of tp.selfMeshes) item.object.visible = false;
    } else if (tp.selfOccluded) {
      for (const item of tp.selfMeshes) item.object.visible = item.visible;
    }
    tp.selfOccluded = selfOccluded;
    if (tp.isGLB) ocultarArmadura(tp.ctrl?.model, selfOccluded);   // colete/capacete entram depois de selfMeshes
    // Cruz no alvo do raio autoritativo a distância de combate; o tiro continua
    // saindo do olho com yaw/pitch, igual ao servidor multiplayer.
    const aimPoint = this._tpAimPoint || (this._tpAimPoint = new THREE.Vector3());
    aimPoint.copy(anchor || this._eyeWorld).addScaledVector(fwd, 12 * (1 - orbitBlend));
    aimPoint.y -= 0.7 * orbitBlend;
    cam.lookAt(aimPoint);
  }

  // BUG-181: em câmera deslocada, a cruz projeta o primeiro impacto do raio do olho.
  _updateCrosshairParallax() {
    const el = this.el.crosshair;
    if (this.camView === 'first') {
      el.style.visibility = 'visible';
      el.style.left = '50%'; el.style.top = '50%';
      return;
    }
    const dir = this._tpReticleDir || (this._tpReticleDir = new THREE.Vector3());
    this._tpAimEul.set(this.player.pitch, this.player.yaw, 0, 'YXZ');
    dir.set(0, 0, -1).applyEuler(this._tpAimEul);
    const cameraDir = this._tpReticleCameraDir || (this._tpReticleCameraDir = new THREE.Vector3());
    cameraDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    if (dir.dot(cameraDir) <= 0) {
      el.style.visibility = 'hidden';
      return;
    }
    const enemyGroups = this.bots.filter(b => b.alive && b.team !== this.player.team).map(b => b.mesh.group);
    // A profundidade vista pela câmera evita cruz falsa atrás da cobertura.
    this.ray.set(this.camera.position, cameraDir);
    this.ray.far = 200;
    const cChar = enemyGroups.length ? this.ray.intersectObjects(enemyGroups, true)[0] : null;
    const cWorld = this.ray.intersectObjects(this.world.occluders, false)[0];
    const cHit = cChar && (!cWorld || cChar.distance < cWorld.distance) ? cChar : cWorld;
    const point = this._tpReticlePoint || (this._tpReticlePoint = new THREE.Vector3());
    const depth = cHit ? Math.max(0.1, point.copy(cHit.point).sub(this._eyeWorld).dot(dir)) : 200;
    point.copy(this._eyeWorld).addScaledVector(dir, depth);
    // Cobertura entre olho e plano de mira bloqueia o tiro antes do alvo.
    this.ray.set(this._eyeWorld, dir);
    const eChar = enemyGroups.length ? this.ray.intersectObjects(enemyGroups, true)[0] : null;
    const eWorld = this.ray.intersectObjects(this.world.occluders, false)[0];
    const eHit = eChar && (!eWorld || eChar.distance < eWorld.distance) ? eChar : eWorld;
    if (eHit && eHit.distance < depth - 0.02) point.copy(eHit.point);
    else this.camera3p?.cruzNoTiro(this, dir, eHit, point);
    // A pose da câmera acabou de mudar neste tick; project() não atualiza a
    // matrixWorldInverse por conta própria. Sem isso a cruz usa o quadro anterior.
    this.camera.updateMatrixWorld(true);
    point.project(this.camera);
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y) || point.z < -1 || point.z > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) {
      el.style.visibility = 'hidden';
      return;
    }
    el.style.visibility = 'visible';
    el.style.left = `${((point.x + 1) * 50).toFixed(3)}%`;
    el.style.top = `${((1 - point.y) * 50).toFixed(3)}%`;
  }

  // Morte em 3ª pessoa: toca a animação de queda no corpo TP e o mantém caindo
  _tpDeath(dt) {
    this._ensurePlayerTP();
    const tp = this.playerTP, p = this.player;
    if (!tp) return;
    /* P2 31/10 (CRITICO-MOTION-REAL-R2): a câmera de morte em 1ª pessoa fica no olho,
       dentro do próprio crânio — o corpo só é visível na queda vista em third/shoulder. */
    const first = this.camView === 'first';
    if (first) {
      tp.group.visible = false;
      if (!tp.selfOccluded) {
        for (const item of tp.selfMeshes) item.object.visible = false;
        if (tp.isGLB) ocultarArmadura(tp.ctrl?.model, true);
        tp.selfOccluded = true;
      }
    } else {
      // Saiu de first ainda morto: devolve grupo/flags ORIGINAIS; a máscara do boom abaixo
      // volta a decidir se o corpo some (câmera dentro da cápsula). Respeita item.visible.
      tp.group.visible = true;
      if (tp.selfOccluded) {
        for (const item of tp.selfMeshes) item.object.visible = item.visible;
        tp.selfOccluded = false;
      }
      if (tp.isGLB) ocultarArmadura(tp.ctrl?.model, false);
    }
    if (!this._tpDead) {
      this._tpDead = true;
      tp.group.position.copy(p.pos);
      tp.group.rotation.set(0, p.yaw + Math.PI, 0);
      if (tp.ctrl && tp.ctrl.die) tp.ctrl.die(p._matadorPos ? { x: p.pos.x - p._matadorPos.x, z: p.pos.z - p._matadorPos.z } : null);
    }
    if (tp.ctrl) tp.ctrl.update(dt, 0, false, 0, false);
    else if (tp.mixer) tp.mixer.update(dt);
    if (!first) {
      // O cadáver desloca a cabeça em XYZ; câmera e boom acompanham a pose animada.
      // Sem âncora válida, permanece o enquadramento anterior, sem alterar a posição física.
      const eye = 1.62 - 0.52 * p.crouchF;
      let anchor = null;
      const head = tp.ctrl?.headBone || tp.parts?.head;
      if (head) {
        tp.group.updateMatrixWorld(true);
        const point = head.getWorldPosition(this._tpDeathHead || (this._tpDeathHead = new THREE.Vector3()));
        if (point.toArray().every(Number.isFinite)) {
          point.y = Math.max(p.pos.y + 0.3, Math.min(p.pos.y + eye, point.y));
          anchor = point;
        }
      }
      if (anchor) this._eyeWorld.copy(anchor);
      else this._eyeWorld.set(p.pos.x, p.pos.y + eye, p.pos.z);
      this._updatePlayerTPCamera(dt, eye, anchor);
    }
  }

  /* Desarma o _tpDeath no respawn. No online o respawn vem por SNAPSHOT e não passa pelo
     _respawnPlayer — sem esta reversão o corpo TP ficava DEITADO pra sempre, arrastado pelo
     mundo (BUG-86, KNOWN-BUGS.md). Chamado pelo _respawnPlayer (SP) e pelo netgame (MP). */
  _tpRevive() {
    this._tpDead = false;
    this.player.mantle = null;
    this.player.mantleF = 0;
    const tp = this.playerTP;
    if (!tp) return;
    if (tp.selfOccluded) {
      for (const item of tp.selfMeshes) item.object.visible = item.visible;
      tp.selfOccluded = false;
    }
    if (tp.isGLB) ocultarArmadura(tp.ctrl?.model, false);
    if (tp.ctrl && tp.ctrl.revive) tp.ctrl.revive();
    if (tp.group) {
      tp.group.visible = this.camView !== 'first';
      tp.group.rotation.set(0, this.player.yaw + Math.PI, 0);
    }
  }

  // Visual provisório (armadura-visual.js) segue o estado; barato porque só monta quando a chave do modelo muda.
  _sincronizarArmaduraVisual() {
    if (!ARMADURA) return;
    const vestir = (ent, model) => model && vestirArmadura(model, { colete: ent.armor > 0, capacete: !!ent.helmet && ent.armor > 0 });
    if (this.playerTP?.isGLB) vestir(this.player, this.playerTP.ctrl?.model);
    for (const b of this.bots) if (b.mesh?.isGLB) vestir(b, b.mesh.ctrl?.model);
  }
}
