/* PROVA (23/12/2026), só mandrake com AK: a arma segue a mão do clipe e a regra do cano fica para mirar.
   ?porte=0 volta ao de hoje; cada dígito liga um passo: 1 arma na mão, 2 clipes, 3 mão fechada, 4 pente. */
import * as THREE from 'three';
import { solveCCDIK } from './handik.js';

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
// tempo da referência → tempo do clipe `reloading`, cuja mão chega ao pente em 0,6 s e o encaixa em 1,6 s
const RELOGIO = [[0, 0], [BATIDAS.agarra, 0.6], [BATIDAS.sai, 0.68], [2.0, 1.2], [BATIDAS.encaixa, 1.62], [BATIDAS.volta, 3.0], [BATIDAS.total, 3.3]];
const PENTE = new THREE.Vector3(0.012, -0.05, 0.112);      // meio do pente, no espaço da arma em metros
const PUNHO = new THREE.Vector3(0.0095, -0.004, -0.066);   // meio do punho: a origem da arma cai no guarda-mato, 7 cm à frente

const PALMA_NA_GUARDA = new THREE.Vector3(1.2, 8.0, 0.4);   // cm no osso da mão: o ponto que o IK leva ao apoio da tabela gerada
const CRUZA = 20 * Math.PI / 180;   // dedos por baixo da arma, inclinados para a frente: pulso em 9° a 41°, como no clipe
const MAO_NA_GUARDA = (() => { const Q = () => new THREE.Quaternion(), E = (x, y, z) => new THREE.Vector3(x, y, z), base = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(E(0, 0, -1), E(-1, 0, 0), E(0, 1, 0)));
  return Q().setFromAxisAngle(E(0, 1, 0), CRUZA).multiply(base); })();

const suave = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const freia = (x) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3;
const naTabela = (tab, x) => { let i = 1; while (i < tab.length - 1 && tab[i][0] < x) i++; const [a, b] = [tab[i - 1], tab[i]]; return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); };
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

export class Porte3P {
  /* `fontes()` devolve os clipes de referência e o repouso deles; `adapta(nome, clipes, ref)` retarga para este corpo. */
  constructor(ctrl, { fontes, adapta, perna }) {
    this.ctrl = ctrl; this.adapta = adapta; this.perna = perna; this.refSprint = SPRINT_REF; this.pronto = false;
    this.k = 1; this._de = 1; this._para = 1; this._t = 0; this._dur = MIRA_ENTRA_S;
    this._mira = false; this._camada = null; this.kRecarga = 0; this.kEsq = 0;
    if (liga(3)) this._fecha();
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
    this._parados = congelados(ctrl.actions.idle_baixo?.getClip(), ctrl.model);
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

  // o mixer não reescreve trilha constante: sem isto o giro de quadril do jogo somaria a cada quadro
  _guarda() { for (const b of this._parados) this.ctrl._guardarTpPose(b); this.ctrl._tpFrontPoseAtiva = true; }

  /* Depois do mixer: recarga com peso inteiro do quadril para cima (a camada do mixer divide meio a meio com a base). */
  depois(dt) {
    const c = this.ctrl, nome = c.curName || '';
    if (nome === 'idle_baixo') this._guarda();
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
    const tc = liga(4) ? naTabela(RELOGIO, ref) : ref / BATIDAS.total * cam.dur;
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

  /* Mão de apoio: guarda-mão → pente (sai) → livre, no bolso do clipe → pente (encaixa) → guarda-mão.
     Fora da recarga fica no guarda-mão. Devolve true para deixar o IK de hoje rodar. */
  maoEsquerda(ik) {
    const rec = this.recarregando;
    if (!rec && !this._apoio) return true;
    if (rec && !liga(4)) { this._aperta(0); return false; }
    const r = this.tempoRef, esc = ik.gun.scale.x || 1, B = BATIDAS;
    const noPente = !rec ? 0 : r < 2 ? suave((r - 0.35) / (B.agarra - 0.35)) : 1 - suave((r - B.encaixa) / (B.volta - B.encaixa));
    const preso = !rec ? 1 : r < 2 ? 1 - suave((r - B.sai) / 0.33) : suave((r - (B.encaixa - 0.45)) / 0.45);
    this.kEsq = preso; this._aperta(preso);
    if (preso <= 0.001) return false;
    const { chain, end, gun } = ik, ap = this._apoio;
    gun.updateWorldMatrix(true, false); end.updateWorldMatrix(true, false);
    _v.copy(ik.fore).lerp(_v2.copy(PENTE).divideScalar(esc), noPente); gun.localToWorld(_v);
    if (preso < 1) _v.lerp(end.localToWorld(_v2.copy(ik.endOffset)), 1 - preso);
    for (const b of chain) this.ctrl._guardarTpPose(b);
    this.ctrl._tpFrontPoseAtiva = true;
    if (!ap) { solveCCDIK(chain, end, _v, { iterations: 14, endOffset: ik.endOffset }); return false; }
    // o pulso gira até os dedos cruzarem o cano; no clipe eles correm quase ao longo dele
    this.ctrl._guardarTpPose(end);
    end.getWorldQuaternion(_q2); gun.getWorldQuaternion(_q3).multiply(MAO_NA_GUARDA);
    _q2.slerp(_q3, preso * (1 - noPente));
    _v.sub(_v2.copy(ik.endOffset).multiplyScalar(ap.escala).applyQuaternion(_q2));
    solveCCDIK(chain, end, _v, { iterations: 14 });
    end.parent.getWorldQuaternion(_q3); end.quaternion.copy(_q3.invert().multiply(_q2)); end.updateMatrixWorld(true);
    return false;
  }

  _aperta(k) { const i = this.malha?.morphTargetDictionary?.mao_Left; if (i !== undefined) this.malha.morphTargetInfluences[i] = 0.35 + 0.65 * k; }

  _fecha() {
    const { ctrl } = this;
    ctrl.model.traverse((o) => { if (o.isSkinnedMesh && !this.malha) this.malha = o; });
    if (!this.malha) return;
    morfaMaos(this.malha);
    this.malha.morphTargetInfluences.fill(1);
    // o meio do punho vai para dentro da mão fechada; a origem da arma está no guarda-mato
    const t = ctrl.tpMount, gun = ctrl.ikL.gun, cm = 100 * new THREE.Vector3().setFromMatrixScale(t.handBone.matrixWorld).x;
    t.palmLocal.copy(PALMA_NO_PUNHO).divideScalar(cm); t.mount.position.copy(t.palmLocal);
    gun.position.copy(PUNHO).negate();
    ctrl.ikL.endOffset.copy(PALMA_NA_GUARDA).divideScalar(cm);
    this._apoio = { escala: cm / 100 };
  }
}

// ossos cuja rotação não muda no clipe inteiro
function congelados(clip, model) {
  const nomes = new Set();
  for (const { name, values: v } of clip?.tracks || []) if (name.endsWith('.quaternion') && v.every((x, i) => Math.abs(x - v[i % 4]) < 1e-5)) nomes.add(name.slice(0, -11));
  const l = []; model.traverse((o) => { if (o.isBone && nomes.has(o.name)) l.push(o); });
  return l;
}

function poseAbsoluta(clip, ref, osso, t) {
  const q = new THREE.Quaternion(), loc = new THREE.Quaternion(), cadeia = [];
  for (let o = ref.ossos.get(osso); o; o = ref.ossos.get(o.pai)) cadeia.unshift(o);
  for (const o of cadeia) { const tr = clip.tracks.find((x) => x.name === `${o.nome}.quaternion`); q.multiply(tr ? loc.fromArray(tr.createInterpolant().evaluate(t)) : o.q); }
  return q;
}

/* Mão do mandrake no espaço do osso, em cm (origem no punho, +Y dedos, +Z palma): juntas de cada dedo, medidas nos anéis
   de aresta da malha. Cada dedo: [x, y] de nó, meio, ponta e fim. Ângulos em graus por junta: a pose fixa do fuzil. */
const MAOS = {
  Right: { sinal: 1, polegar: [[4.4, 3.0], [5.7, 6.2], [6.7, 9.3]], corte: 3.35, web: 5.0,
    dedos: [[[1.7, 7.4], [1.6, 11.3], [1.2, 14.3]], [[-1.0, 7.6], [-1.1, 12.5], [-1.4, 15.3]], [[-3.3, 7.2], [-3.6, 11.2], [-3.9, 14.0]], [[-5.2, 6.2], [-5.7, 9.7], [-6.1, 11.7]]],
    pose: [[22, 48, 20], [38, 88, 50], [40, 90, 52], [42, 88, 50]], poseDedao: [48, 14, 24] },
  Left: { sinal: -1, polegar: [[-4.4, 6.0], [-5.7, 9.0], [-6.6, 12.1]], corte: -3.6, web: 8.0,
    dedos: [[[-2.3, 10.4], [-1.9, 14.2], [-1.5, 17.7]], [[0.5, 10.7], [0.9, 15.0], [1.1, 18.3]], [[2.9, 10.3], [3.3, 14.4], [3.7, 16.9]], [[4.9, 9.2], [5.5, 12.5], [5.8, 14.6]]],
    pose: [[62, 44, 26], [66, 46, 28], [68, 48, 30], [70, 48, 30]], poseDedao: [44, -38, 10] },
};
const RAIO_JUNTA = 0.9;   // cm: a dobra se espalha pelo anel de arestas em vez de quebrar numa linha
const PALMA_NO_PUNHO = new THREE.Vector3(-1.5, 8.3, 3.2);   // cm: onde o meio do punho encosta na mão fechada
const _eixo = new THREE.Vector3(), _piv = new THREE.Vector3();
const gira = (p, n, px, py, pz, eixo, ang) => { if (Math.abs(ang) < 1e-5) return; _q.setFromAxisAngle(eixo, ang); _piv.set(px, py, pz); p.sub(_piv).applyQuaternion(_q).add(_piv); n.applyQuaternion(_q); };

function fechaVertice(m, p, n) {
  const g = Math.PI / 180, x0 = p.x, y0 = p.y, S = m.sinal;
  const [d0, d1, d2] = m.polegar, lado = S * (x0 - m.corte - (d1[0] - d0[0]) * 0.12 * Math.max(0, (m.web - y0) / 3));
  if (lado > 0 && y0 > d0[1] - 1.5 && y0 < d2[1] + 1) {
    const w = suave((y0 - d0[1] + 1.5) / 3) * suave(lado / 0.8), wi = suave((y0 - d1[1] + RAIO_JUNTA) / (2 * RAIO_JUNTA));
    gira(p, n, d1[0], d1[1], 2.6, _eixo.set(0, S, 0), -m.poseDedao[2] * g * wi);
    gira(p, n, d0[0], d0[1], 1.2, _eixo.set(0, S, 0), -m.poseDedao[0] * g * w);
    gira(p, n, d0[0], d0[1], 1.2, _eixo.set(0, 0, S), m.poseDedao[1] * g * w);
    return true;
  }
  let melhor = -1, dist = Infinity;
  m.dedos.forEach(([a, , c], i) => { const k = Math.max(0, Math.min(1.4, (y0 - a[1]) / (c[1] - a[1]))), d = Math.abs(x0 - a[0] - (c[0] - a[0]) * k); if (d < dist) { dist = d; melhor = i; } });
  const dedo = m.dedos[melhor], ang = m.pose[melhor];
  if (y0 < dedo[0][1] - RAIO_JUNTA * 1.4) return false;
  for (let j = 2; j >= 0; j--) {
    const [jx, jy] = dedo[j], r = j ? RAIO_JUNTA : RAIO_JUNTA * 1.4;
    gira(p, n, jx, jy, j ? 0.2 : 0, _eixo.set(1, 0, 0), ang[j] * g * suave((y0 - jy + r) / (2 * r)));
  }
  return true;
}

/* Alvo de forma por mão (`mao_Right`, `mao_Left`): a malha e o esqueleto ficam iguais, só entra um alvo que fecha os dedos. */
export function morfaMaos(malha) {
  const geo = malha.geometry;
  if (!geo.morphAttributes.position?.maos) {
    const P = geo.attributes.position, N = geo.attributes.normal, J = geo.attributes.skinIndex, W = geo.attributes.skinWeight, GET = ['getX', 'getY', 'getZ', 'getW'];
    const pos = [], nor = [], p = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3(), on = new THREE.Vector3();
    for (const lado of ['Right', 'Left']) {
      const j = malha.skeleton.bones.findIndex((b) => b.name === `${lado}Hand`), m = MAOS[lado];
      const ida = malha.skeleton.boneInverses[j].clone().multiply(malha.bindMatrix), cm = escalaCm(malha, j); ida.premultiply(new THREE.Matrix4().makeScale(cm, cm, cm));
      const volta = ida.clone().invert(), nIda = new THREE.Matrix3().getNormalMatrix(ida), nVolta = new THREE.Matrix3().getNormalMatrix(volta);
      const dp = new Float32Array(P.count * 3), dn = new Float32Array(P.count * 3); let tocados = 0;
      for (let i = 0; i < P.count; i++) {
        let w = 0; for (let k = 0; k < 4; k++) if (J[GET[k]](i) === j) w += W[GET[k]](i);
        if (w < 0.5) continue;
        p.fromBufferAttribute(P, i); o.copy(p); p.applyMatrix4(ida); n.fromBufferAttribute(N, i); on.copy(n); n.applyMatrix3(nIda).normalize();
        if (!fechaVertice(m, p, n)) continue;
        tocados++; p.applyMatrix4(volta).sub(o).toArray(dp, i * 3); n.applyMatrix3(nVolta).normalize().sub(on).toArray(dn, i * 3);
      }
      const a = new THREE.Float32BufferAttribute(dp, 3), b = new THREE.Float32BufferAttribute(dn, 3); a.name = b.name = `mao_${lado}`; pos.push(a); nor.push(b); a.tocados = tocados;
    }
    pos.maos = true; geo.morphAttributes.position = pos; geo.morphAttributes.normal = nor; geo.morphTargetsRelative = true;
  }
  malha.updateMorphTargets();
  return malha;
}
// metros de jogo por unidade do osso, em cm
const escalaCm = (malha, j) => { malha.updateWorldMatrix(true, true); return 100 * new THREE.Vector3().setFromMatrixScale(malha.skeleton.bones[j].matrixWorld).x; };
