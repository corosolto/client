/* PROVA (23/12/2026), só mandrake com AK: a arma segue a mão do clipe e a regra do cano fica para mirar.
   ?porte=0 volta ao de hoje; cada dígito liga um passo: 1 arma na mão, 2 clipes, 3 mão fechada, 4 pente. */
import * as THREE from 'three';

const qp = new URLSearchParams(location.search);
const PASSOS = qp.get('porte') ?? '1234';
export const porteLigado = (def, skin, arma) => !skin && def.id === 'mandrake' && arma === 'ak' && /[1-4]/.test(PASSOS);
const liga = (n) => PASSOS.includes(String(n));

export const MIRA_ENTRA_S = (parseFloat(qp.get('mirams')) || 50) / 1000;   // cano no alvo depois do tiro
const MIRA_SAI_S = 0.25;
const SPRINT_REF = 5.7392;      // m/s do clipe no corpo de referência (catálogo da biblioteca)
const SPRINT_MIN = 3.4;         // m/s; abaixo disto a perna do sprint sai em câmera lenta
const FASE_RUN_SPRINT = 0;
const RECARGA_ENTRA_S = 0.14, RECARGA_SAI_S = 0.2;
const TRONCO_ACIMA = ['Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];

/* Batidas da referência (vídeo de 3,3 s): pente sai, encaixa, mão volta. No jogo a recarga dura 2,5 s e elas encolhem juntas. */
export const BATIDAS = Object.freeze({ total: 3.3, agarra: 1.0, sai: 1.292, encaixa: 2.75, volta: 3.292 });
const suave = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const freia = (x) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3;
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();

export class Porte3P {
  /* `fontes()` devolve os clipes de referência e o repouso deles; `adapta(nome, clipes, ref)` retarga para este corpo. */
  constructor(ctrl, { fontes, adapta, perna }) {
    this.ctrl = ctrl; this.adapta = adapta; this.perna = perna; this.refSprint = SPRINT_REF; this.pronto = false;
    this.k = 1; this._de = 1; this._para = 1; this._t = 0; this._dur = MIRA_ENTRA_S;
    this._mira = false; this._camada = null; this.kRecarga = 0; this.kEsq = 0;
    void fontes().then(([porte, extras]) => this._instala(porte, extras)).catch((e) => { this.erro = e; });
  }

  _instala(porte, extras) {
    const { ctrl } = this;
    // a arma na mão, como no idle mirando da captura: braço e mão do retarget são absolutos, então vale para qualquer corpo
    const t = ctrl.tpMount;
    this.pegada = poseAbsoluta(porte.clips.idle_mira, porte.ref, 'RightHand', 0.5).invert().multiply(t.carry);
    t.segue = this;
    this.refSprint = SPRINT_REF * this.perna(porte.ref);
    if (liga(2)) for (const nome of ['sprint_rifle', 'idle_baixo', 'idle_mira']) {
      const clip = this.adapta(nome, porte.clips, porte.ref);
      if (clip) ctrl.actions[nome] = ctrl.mixer.clipAction(clip);
    }
    const recarga = this.adapta('reload_rifle', extras.clips, extras.ref);
    if (recarga) this._camada = this._monta(recarga);
    this.pronto = true;
  }

  _monta(clip) {
    const it = (n) => clip.tracks.find((x) => x.name === n)?.createInterpolant();
    const ossos = [];
    for (const nome of TRONCO_ACIMA) {
      let bone = null; this.ctrl.model.traverse((o) => { if (!bone && o.isBone && o.name === nome) bone = o; });
      const trilha = it(`${nome}.quaternion`);
      if (bone && trilha) ossos.push({ bone, trilha });
    }
    return { ossos, quadril: it('Hips.quaternion'), dur: clip.duration };
  }

  get recarregando() { return this.pronto && !!this._camada && this.ctrl._reloadDur > 0; }

  /* Antes de escolher o clipe do quadro. */
  antes(temAlvo) { this._mira = !!temAlvo || this.ctrl.shooting; }

  parado(padrao) { return this.pronto && liga(2) && this.ctrl.actions.idle_baixo ? (this._mira && !this.recarregando ? 'idle_mira' : 'idle_baixo') : padrao; }
  correndo(padrao, vel) { return this.pronto && liga(2) && padrao === 'run' && vel > SPRINT_MIN && !this._mira && this.ctrl.actions.sprint_rifle ? 'sprint_rifle' : padrao; }
  // o clipe que entra para mirar chega junto com o cano
  fade(nome, padrao) { return this.pronto && this._mira && /^(run|idle_mira)$/.test(nome) ? MIRA_ENTRA_S : padrao; }

  // corrida e sprint trocam no meio da passada: a perna que estava à frente continua à frente
  fase(entra, sai) {
    const a = this.ctrl.actions, dFase = entra === a.sprint_rifle && sai === a.run ? FASE_RUN_SPRINT : entra === a.run && sai === a.sprint_rifle ? -FASE_RUN_SPRINT : null;
    if (dFase === null) return;
    const f = sai.time / sai.getClip().duration + dFase;
    entra.time = (f - Math.floor(f)) * entra.getClip().duration;
  }

  /* Depois do mixer: recarga com peso inteiro do quadril para cima (a camada do mixer divide meio a meio com a base). */
  depois(dt) {
    const c = this.ctrl, nome = c.curName || '';
    const seguindo = this.pronto && (this.recarregando || (!this._mira && (nome === 'sprint_rifle' || nome === 'idle_baixo' || (nome === 'run' && !liga(2)))));
    const alvo = seguindo ? 0 : 1;
    if (alvo !== this._para) { this._de = this.k; this._para = alvo; this._t = 0; this._dur = alvo ? MIRA_ENTRA_S : (this.recarregando ? RECARGA_ENTRA_S : MIRA_SAI_S); }
    this._t += dt;
    this.k = this._de + (this._para - this._de) * (this._para ? freia(this._t / this._dur) : suave(this._t / this._dur));
    this.kRecarga = 0; this.kEsq = 0;
    if (!this.recarregando) { if (this._tocou) { this._tocou = false; c._reloadClip = false; } return; }
    this._tocou = true; c._reloadClip = true;
    const { _reloadT: t, _reloadDur: d } = c, cam = this._camada, ref = Math.min(1, t / d) * BATIDAS.total;
    this.tempoRef = ref;
    this.kRecarga = suave(t / RECARGA_ENTRA_S) * suave((d - t) / RECARGA_SAI_S);
    const tc = ref / BATIDAS.total * cam.dur;
    const hips = c.torso?.hips;
    cam.ossos.forEach(({ bone, trilha }, i) => {
      _q.fromArray(trilha.evaluate(tc));
      // a base do tronco vai pela orientação no corpo, não pelo quadril de quem está correndo
      if (i === 0 && cam.quadril && hips) { _q2.fromArray(cam.quadril.evaluate(tc)); _q.premultiply(_q2).premultiply(_q3.copy(hips.quaternion).invert()); }
      c._guardarTpPose(bone);
      bone.quaternion.slerp(_q, this.kRecarga);
    });
    c._tpFrontPoseAtiva = true;
  }

  /* Orientação de mundo da arma: k=1 é a regra do cano, k=0 é a mão do clipe. */
  orienta(maoMundo, regra) { return this.k >= 1 ? regra : regra.slerp(_q.copy(maoMundo).multiply(this.pegada), 1 - this.k); }

  // na recarga a mão de apoio solta o guarda-mão e segue o clipe
  maoEsquerda() { return !this.recarregando; }
}

function poseAbsoluta(clip, ref, osso, t) {
  const q = new THREE.Quaternion(), loc = new THREE.Quaternion(), cadeia = [];
  for (let o = ref.ossos.get(osso); o; o = ref.ossos.get(o.pai)) cadeia.unshift(o);
  for (const o of cadeia) { const tr = clip.tracks.find((x) => x.name === `${o.nome}.quaternion`); q.multiply(tr ? loc.fromArray(tr.createInterpolant().evaluate(t)) : o.q); }
  return q;
}
