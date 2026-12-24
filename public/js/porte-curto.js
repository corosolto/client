/* Pistola e faca em 3ª pessoa, dentro de ?porte= e só no mandrake. As pernas são as do jogo; do quadril para cima entram
   camadas prontas (porte-curto.glb), a arma vai presa à mão direita e a esquerda chega à pistola por IK. */
import * as THREE from 'three';
import { Porte3P, congelados, liga } from './porte3p.js';
import { solveCCDIK } from './handik.js';
import { maoNaRecarga } from './porte-recarga.js';
import { PenteSolto } from './porte-pente.js';
import { morfaMaos } from './porte-maos.js';
import { BATIDAS_CURTA, COICE, GOLPE_S, PEGAS, PROPRIO, PUXAO_CURTO_M, ROSTO, rostoNaRecarga } from './porte-curto-dados.js';

const CLIPES = { pistol: { baixo: 'pistola_baixo', corre: 'pistola_corre', mira: 'pistola_mira', recarga: 'pistola_recarga' }, knife: { baixo: 'faca_baixo', corre: 'faca_corre', golpe: 'faca_golpe' } };
export const PALMA = new THREE.Vector3(-3.26, 8.13, 3.08);   // cm no osso da mão direita: o ponto em que a arma pendura
const CORRE_S = 0.2, MIRA_ENTRA_S = 0.1, MIRA_SAI_S = 0.25, RECARGA_ENTRA_S = 0.14, RECARGA_SAI_S = 0.16, VIVO_S = 0.15;
const PASSO_NO_TRONCO = 0.8;   // andando, 1/5 do balanço do clipe das pernas passa para o tronco
const G = Math.PI / 180, suave = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
export const rampa = (k, liga, dt, entra, sai) => Math.max(0, Math.min(1, k + (liga ? dt / entra : -dt / sai)));
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _X = new THREE.Vector3(1, 0, 0);
export const pegaDe = ({ punho, giro }) => ({ punho: new THREE.Vector3(...punho).divideScalar(100), giro: new THREE.Quaternion(...giro).normalize() });
/* Pendura o objeto na mão direita: devolve onde fica a origem dele em relação à palma, em metros e nos eixos dele. */
export const origemNaPalma = ({ punho, giro }) => PALMA.clone().divideScalar(100).applyQuaternion(giro).add(punho).negate();

export class PorteCurto extends Porte3P {
  _instala([porte, curto]) {
    const { ctrl } = this, t = ctrl.tpMount, C = CLIPES[this.arma], pega = PEGAS[this.arma], osso = (n) => { let r = null; ctrl.model.traverse((o) => { if (o.isBone && o.name === n && !r) r = o; }); return r; };
    let gun = null; t.mount.traverse((o) => { if (/^arma-(glb|caixa)$/.test(o.name) && !gun) gun = o; });
    ctrl.model.traverse((o) => { if (o.isSkinnedMesh && !this.malha) this.malha = o; });
    this.cam = Object.fromEntries(Object.entries(C).map(([k, nome]) => [k, this.adapta(nome, curto.clips, curto.ref)]).filter(([, clip]) => clip).map(([k, clip]) => [k, this._monta(clip)]));
    if (!gun || !this.malha || !this.cam.baixo) return;
    this._maosDe(this.arma); this._forma('mao_Right', 1); this._forma('mao_Left', 1);
    const cm = 100 * _v.setFromMatrixScale(t.handBone.matrixWorld).x, naMao = pegaDe(pega.direita);
    this.pegada = naMao.giro.clone().invert(); t.segue = this;
    t.palmLocal.copy(PALMA).divideScalar(cm); t.mount.position.copy(t.palmLocal); gun.position.copy(origemNaPalma(naMao));
    if (liga(2)) for (const nome of ['sprint_rifle', this.baixa]) { const clip = this.adapta(nome, porte.clips, porte.ref); if (clip) ctrl.actions[nome] = ctrl.mixer.clipAction(clip); }
    this.refSprint *= this.perna(porte.ref); this._parados = congelados(ctrl.actions[this.baixa]?.getClip(), ctrl.model);
    this.kVivo = 1; this.kCorre = 0; this.kPara = 0; this._golpeT = Infinity; this._relogio = 0; this._camada = this.cam.baixo;
    if (pega.apoio) {
      this.apoio = pegaDe(pega.apoio); this.noPente = { ...pegaDe(pega.pente), eixo: new THREE.Vector3(...pega.pente.eixo).normalize() };
      ctrl.ikL = { chain: [osso('LeftArm'), osso('LeftForeArm')], end: osso('LeftHand'), endOffset: new THREE.Vector3(), gun, fore: new THREE.Vector3() };
      if (liga(4)) this.pente = PenteSolto.de(gun, ctrl.ikL.end, pega.pente.caixa, ctrl.group);
    }
    this.pronto = true;
    if (this.baixa === 'vitrine') for (let i = 0; i < 20; i++) ctrl.update(1 / 30, 0, false, 0);
  }

  // conjunto de formas das mãos; troca com o alvo da mão fechada em zero, para não haver salto
  _maosDe(conjunto) {
    if (conjunto === this.conjunto) return;
    const antes = this.malha.morphTargetInfluences?.slice(); this.conjunto = conjunto; morfaMaos(this.malha, conjunto);
    this.malha.morphTargetInfluences.forEach((_, i, l) => { l[i] = antes?.[i] || 0; });
  }

  get tiroPorCima() { return this.pronto; }
  get recarregando() { return this.pronto && !!this.cam.recarga && this.ctrl._reloadDur > 0; }
  antes(temAlvo) { super.antes(temAlvo); if (!this.cam?.mira) this._mira = false; }
  parado(padrao) { return this.pronto && liga(2) && this.ctrl.actions[this.baixa] ? this.baixa : padrao; }
  golpeia() { if (!this.pronto || !this.cam.golpe) return false; this._golpeT = 0; return true; }
  orienta(maoMundo, regra) { return regra.copy(maoMundo).multiply(this.pegada); }

  depois(dt) {
    const c = this.ctrl, nome = c.curName || ''; this.pente?.passa(dt); this._desdeTiro += dt; if (!this.pronto) return;
    if (nome === this.baixa) this._guarda();
    const rec = this.recarregando, { _reloadT: t, _reloadDur: d } = c, { cam } = this; this._relogio += dt; this._golpeT += dt;
    this.kVivo = rampa(this.kVivo, !c.dead && !c.emotando && !/^(victory|defeat)$/.test(nome), dt, VIVO_S, VIVO_S);
    this.kCorre = rampa(this.kCorre, nome === 'sprint_rifle' && !this._mira && !rec, dt, CORRE_S, CORRE_S);
    this.kPara = rampa(this.kPara, nome === this.baixa, dt, CORRE_S, CORRE_S);
    this._km = rampa(this._km || 0, this._mira && !rec, dt, MIRA_ENTRA_S, MIRA_SAI_S);
    // quem levou um tiro cede: o clipe da reação aparece por baixo da camada
    this._kReage = rampa(this._kReage || 0, /^hit_/.test(c._upperName || ''), dt, 0.06, 0.15);
    const vivo = suave(this.kVivo) * (1 - 0.5 * suave(this._kReage)), corre = suave(this.kCorre), mira = this.kMira = suave(this._km) * vivo;
    const noTronco = PASSO_NO_TRONCO + (1 - PASSO_NO_TRONCO) * suave(this.kPara);
    if (vivo > 0) this._veste(cam.baixo, this._relogio % cam.baixo.dur, vivo, vivo * noTronco * (1 - corre));
    const a = c.actions.sprint_rifle; if (corre > 0 && a) this._veste(cam.corre, a.time % cam.corre.dur, corre * vivo);
    if (mira > 0) this._veste(cam.mira, this._relogio % cam.mira.dur, mira);
    this.kRecarga = rec ? suave(t / RECARGA_ENTRA_S) * suave((d - t) / RECARGA_SAI_S) * vivo : 0; this.tempoRef = rec ? Math.min(1, t / d) * BATIDAS_CURTA.total : 0;
    this.olhar = this.nivel + G * (ROSTO.baixo + (ROSTO.mira - ROSTO.baixo) * mira);
    if (rec) { this._tocou = true; c._reloadClip = true; maoNaRecarga(this.tempoRef, this._mao, BATIDAS_CURTA, PUXAO_CURTO_M); this._veste(cam.recarga, this.tempoRef, this.kRecarga); this.olhar += G * (rostoNaRecarga(this.tempoRef)[0] - ROSTO.baixo) * this.kRecarga; }
    else if (this._tocou) { this._tocou = false; c._reloadClip = false; this.pente?.poe(false, false); }
    const golpe = this._golpeT < GOLPE_S ? suave(this._golpeT / 0.06) * suave((GOLPE_S - this._golpeT) / 0.1) * vivo : 0; if (golpe > 0) this._veste(cam.golpe, this._golpeT, golpe);
    if (c.proprio) this._mostraArma(vivo * (1 - corre) * (1 - mira) * (1 - this.kRecarga) * (1 - golpe), mira, golpe);
    if (this._desdeTiro < COICE.volta && cam.mira) this._coice(1 - this._desdeTiro / COICE.volta);
    if (this.apoio) this._maosDe(corre > 0 && !rec ? 'pistolaCorre' : rec ? 'pistol' : this.conjunto);
    this._forma('gatilho', mira); this._forma('mao_Left', 1 - corre); this._forma('pente_Left', corre);
  }

  // no corpo de quem joga a arma sai de trás das costas; mirando ela anda de lado sem deixar de apontar para o alvo
  _mostraArma(baixo, mira, golpe) {
    const { handBone: b } = this.ctrl.tpMount, reto = b.getWorldQuaternion(new THREE.Quaternion());
    this._abre({ baixo, mira, golpe, recarga: this.kRecarga }, PROPRIO[this.arma]);
    if (mira > 0) { this.ctrl._guardarTpPose(b); b.parent.updateWorldMatrix(true, false); b.quaternion.slerp(_q.copy(reto).premultiply(b.parent.getWorldQuaternion(_q2).invert()), mira); }
  }

  // o tiro ergue a pistola pelo pulso; a mão esquerda vai junto porque o IK roda depois
  _coice(k) {
    const { handBone: b } = this.ctrl.tpMount; this.ctrl._guardarTpPose(b); b.parent.updateWorldMatrix(true, false);
    _v.copy(_X).applyQuaternion(this.ctrl.group.getWorldQuaternion(_q)).applyQuaternion(b.parent.getWorldQuaternion(_q2).invert());
    b.quaternion.premultiply(_q.setFromAxisAngle(_v, -COICE.graus * G * k * k));
  }

  /* Mão esquerda: na pistola, ou onde o roteiro da recarga manda. Correndo ela é a do clipe. */
  maoEsquerda({ chain, end, gun }) {
    if (!this.pronto || !this.apoio) return false;
    const rec = this.recarregando, m = this._mao, k = (1 - suave(this.kCorre)) * suave(this.kVivo), noPente = rec ? m.pente : 0; if (k <= 0) return false;
    gun.updateWorldMatrix(true, false); end.updateWorldMatrix(true, false);
    _v.copy(this.apoio.punho); _q2.copy(this.apoio.giro);
    if (rec) { _v.lerp(_v2.copy(this.noPente.punho).addScaledVector(this.noPente.eixo, m.puxa), noPente); _q2.slerp(this.noPente.giro, noPente); }
    this._naArma(gun, _v, _q2);
    // fora da pistola a mão é a da camada: na cintura, ou o punho de quem corre
    const doClipe = 1 - k * (rec ? 1 - m.solto : 1); _v.lerp(end.getWorldPosition(_v2), doClipe); _q2.slerp(end.getWorldQuaternion(_q), doClipe);
    const fecha = rec ? 1 - Math.max(0.25 * Math.sin(Math.PI * noPente), 0.8 * m.aberta) : 1, corre = suave(this.kCorre), fechada = Math.max(corre, noPente);
    this._forma('mao_Left', fecha * (1 - fechada)); this._forma('pente_Left', fecha * fechada);
    for (const b of chain) this.ctrl._guardarTpPose(b);
    this.ctrl._guardarTpPose(end); this.ctrl._tpFrontPoseAtiva = true;
    solveCCDIK(chain, end, _v, { iterations: 14 });
    end.parent.getWorldQuaternion(_q3); end.quaternion.copy(_q3.invert().multiply(_q2)); end.updateMatrixWorld(true);
    this.pente?.poe(rec && m.vazia, rec && m.naMao, (alvo) => alvo.compose(this._naArma(gun, _v.copy(this.noPente.punho), _q2.copy(this.noPente.giro)), _q2, end.getWorldScale(_v2)), m.dentro);
    return false;
  }

  // leva punho (metros) e giro do espaço da arma para o mundo
  _naArma(gun, punho, giro) { giro.premultiply(gun.getWorldQuaternion(_q3)); return gun.localToWorld(punho.divideScalar(gun.scale.x || 1)); }
}
