/* Troca de arma em 3ª pessoa: a mão leva a arma velha ao lugar dela, o corpo é refeito com a nova e a mão volta dali com ela.
   Camada por cima da pose pronta do quadro; tempos, origem das poses e régua em docs/ANIM-3P.md. */
import * as THREE from 'three';
import { ONE_HANDED } from './weapons.js';

export const GUARDA = 0.45, ALCANCA = 0.1;   // partes da troca: guardar a velha e ir até o lugar da nova
const PERNA_S = 0.12;
const BRACOS = ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand'];
// quadros 0,28 e 0,11 do clipe draw_rifle de extras.glb: a mão nas costas, onde pega o fuzil, e ao passar pelo quadril
const LUGAR = {
  costas: [[0.5597, -0.3916, 0.4512, 0.5743], [0.5531, -0.4185, 0.192, 0.6943], [-0.0419, 0.0257, -0.5996, 0.7988], [-0.0545, 0.5939, -0.1009, 0.7963],
    [-0.5844, -0.3651, 0.5313, -0.4928], [-0.3956, -0.1398, -0.1994, -0.8856], [-0.017, -0.0202, 0.2783, 0.9601], [-0.0039, 0.0075, 0.0101, 0.9999]],
  coldre: [[0.5641, -0.3883, 0.4705, 0.5565], [0.518, -0.3264, 0.1661, 0.773], [-0.0332, 0.0282, -0.4747, 0.8791], [0.0203, 0.5636, -0.0407, 0.8248],
    [-0.5795, -0.3738, 0.5238, -0.5002], [-0.4515, -0.1516, -0.1142, -0.8719], [-0.0163, -0.0202, 0.2664, 0.9635], [0.0116, 0.0868, 0.003, 0.9962]],
};
for (const k in LUGAR) LUGAR[k] = new Map(LUGAR[k].map((q, i) => [BRACOS[i], new THREE.Quaternion().fromArray(q).normalize()]));
// giro de origem das clavículas contra a coluna em mst.glb, o esqueleto do clipe
const CLAVICULA = { Left: [0.4662, 0.4669, -0.5294, 0.5333], Right: [0.4662, -0.4669, 0.534, 0.5287] }, ROLADA = 60 * Math.PI / 180;

/* Nos políticos e em quase toda skin a clavícula nasceu rolada no próprio eixo (87 a 174°; no resto do elenco, até 36). Neles o lugar leva o
   mesmo rolo e o braço o desconta: a mão vai ao mesmo ponto, sem dar a volta por cima da cabeça. */
function lugaresDe(model) {
  let malha = null; model.traverse((o) => { if (o.isSkinnedMesh && !malha) malha = o; }); const { bones = [], boneInverses } = malha?.skeleton || {}, L = { ...LUGAR };
  const origem = (b) => { const q = new THREE.Quaternion(); boneInverses[bones.indexOf(b)].clone().invert().decompose(new THREE.Vector3(), q, new THREE.Vector3()); return q; };
  for (const lado in CLAVICULA) {
    const osso = bones.find((b) => b.name === `${lado}Shoulder`); if (!bones.includes(osso?.parent)) continue;
    const rolo = new THREE.Quaternion().fromArray(CLAVICULA[lado]).invert().multiply(origem(osso.parent).invert().multiply(origem(osso))); rolo.set(0, rolo.y, 0, rolo.w).normalize();
    if (2 * Math.acos(Math.min(1, Math.abs(rolo.w))) > ROLADA) for (const k in L) L[k] = new Map(L[k]).set(osso.name, L[k].get(osso.name).clone().multiply(rolo)).set(`${lado}Arm`, rolo.clone().invert().multiply(L[k].get(`${lado}Arm`)));
  }
  return L;
}
const _q = new THREE.Quaternion(), alcance = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

export class Troca3P {
  constructor(ctrl) {
    this.ctrl = ctrl; this.ossos = []; this.k = 0; this.pede = false; this.dur = 0; this.saque = null; this.passagem = null; this.mexeu = false; this.lugar = lugaresDe(ctrl.model); const vistos = new Set();
    ctrl.model.traverse((o) => { if (o.isBone && !vistos.has(o.name)) { vistos.add(o.name); this.ossos.push({ osso: o, vivo: new THREE.Quaternion(), visto: new THREE.Quaternion(), braco: BRACOS.includes(o.name) }); } });
    this.quadril = this.ossos.find(({ osso }) => osso.name === 'Hips')?.osso || null; this.vivo = { quadril: new THREE.Vector3(), y: 0 }; this.visto = { quadril: new THREE.Vector3(), y: 0 };
  }

  /* Pedida a cada quadro enquanto a arma do jogo não é a da mão; falso quando a velha já está guardada. Quem para de pedir desiste e a arma volta. */
  guarda(saque) {
    const g = this.ctrl.porteGranada; if (g?.k > GUARDA) { g.devolve = true; return !(this.guardou = g.k <= 0.5); }   // com granada na mão é ela que volta ao cinto
    if (this.guardou = this.k >= 1) return false;
    if (!this.pede && this.k === 0) this.ctrl.cancelReload();
    this.pede = true; this.dur = saque * GUARDA; return true;
  }

  /* Neste quadro o braço fica no lugar da arma com este `peso`; `cinto` leva dali ao da granada. */
  passa(peso, cinto) { this.passagem = { peso, cinto }; }

  _volta(velho, dur, alcanca) {
    this.saque = { t: 0, dur, alcanca, de: new Map(velho.ossos.map(({ osso, visto }) => [osso.name, visto.clone()])), quadril: velho.visto.quadril.clone(), y: velho.visto.y, fase: null };
  }

  /* A pose do próximo quadro muda de repente (recarga cancelada): parte da que está à vista. */
  amacia(dur) {
    if (this.saque?.nasce) return; for (const { osso, visto } of this.ossos) visto.copy(osso.quaternion);
    if (this.quadril) this.visto.quadril.copy(this.quadril.position); this.visto.y = this.ctrl.model.position.y; this._volta(this, dur, 0);
  }

  /* `velho`: a camada do corpo que sai. O novo nasce na pose em que ele foi visto, com a passada dele. */
  saca(velho, saque) {
    const a = velho.ctrl, c = this.ctrl; this._volta(velho, saque * (1 - GUARDA - ALCANCA), saque * ALCANCA);
    this.saque.nasce = true; if (a.cur?.getClip().duration > 0) this.saque.fase = a.cur.time / a.cur.getClip().duration;
    for (const n of ['_loco', '_leanK', '_yawAtraso', '_aimCorr', '_airK', 'aimPitch', 'crouch', 'lod', 'proprio', 'miraDesconhecida']) c[n] = a[n];
    this._some(true);
  }

  _some(sim) { const m = this.ctrl.tpMount?.mount; if (m && !this.ctrl.emotando) m.visible = !sim; }

  /* Enquanto a mão está vazia o corpo novo assenta: sem cruzar clipe, sem rampa do porte e na passada do velho. */
  _assenta(s) {
    const c = this.ctrl, vivos = new Set([c.cur, c._locoA, c._locoB]); c._locoSaindo?.clear(); c.porte?.assenta(); c._upperAction?.stopFading(); c._porte1hK = c._quer1h ? 1 : 0;
    for (const a of Object.values(c.actions)) if (!vivos.has(a)) a.stop(); else if (!s.vivos?.has(a) && s.fase !== null && c._legsMoving && a !== c.actions.jump) a.time = s.fase * a.getClip().duration;
    s.vivos = vivos; if (c._legsMoving && c.cur?.getClip().duration > 0) s.fase = c.cur.time / c.cur.getClip().duration;
  }

  antes() {
    if (!this.mexeu) return; this.mexeu = false;
    for (const { osso, vivo } of this.ossos) osso.quaternion.copy(vivo);
    this.quadril?.position.copy(this.vivo.quadril); this.ctrl.model.position.y = this.vivo.y;
  }

  depois(dt) {
    const c = this.ctrl; if (c.dead || c.emotando) { this.saque = this.passagem = null; this.k = 0; this.pede = false; this._some(false); return; }
    if (this.pede) this.k = Math.min(1, this.k + dt / this.dur); else if (this.k) { this._volta(this, this.dur, 0); this.k = 0; }
    this.pede = false; const s = this.saque, p = this.passagem; this.passagem = null; if (!s && !this.k && !p) return;
    if (s?.nasce && s.t < s.alcanca) this._assenta(s);
    this.mexeu = true; for (const x of this.ossos) x.vivo.copy(x.osso.quaternion);
    if (this.quadril) this.vivo.quadril.copy(this.quadril.position); this.vivo.y = c.model.position.y;
    const { coldre, costas } = this.lugar, meu = ONE_HANDED.has(c.weaponId) ? coldre : costas, guarda = Math.max(alcance(this.k), p?.peso || 0), ida = s?.alcanca ? alcance(s.t / s.alcanca) : 0, volta = s ? alcance((s.t - s.alcanca) / s.dur) : 1, resto = s ? alcance(s.t / Math.max(PERNA_S, s.dur)) : 1;
    for (const { osso, vivo, visto, braco } of this.ossos) {
      const q = osso.quaternion, de = s?.de.get(osso.name);
      if (de) { q.copy(de); if (braco && !osso.name.startsWith('Left')) q.slerp(meu.get(osso.name), ida); q.slerp(vivo, braco ? volta : resto); }
      if (braco && guarda) q.slerp(_q.copy(meu.get(osso.name)).slerp(coldre.get(osso.name), p?.cinto || 0), guarda);
      visto.copy(q);
    }
    if (s) {
      if (this.quadril) this.quadril.position.lerpVectors(s.quadril, this.vivo.quadril, resto);
      c.model.position.y = s.y + (this.vivo.y - s.y) * resto; if (s.nasce) this._some(s.t < s.alcanca);
      s.t += dt; if (s.t - dt >= s.alcanca + s.dur) this.saque = null;
    }
    if (this.quadril) this.visto.quadril.copy(this.quadril.position); this.visto.y = c.model.position.y;
  }
}
