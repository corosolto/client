/* Granada na mão em 3ª pessoa, por cima do porte da arma que o corpo já tem (?porte=, só mandrake): a arma some, a mão direita
   segura a granada e a esquerda fica no pino; no arremesso ela sai da mão quando o jogo a cria. */
import * as THREE from 'three';
import { PALMA, origemNaPalma, pegaDe, rampa } from './porte-curto.js';
import { morfaMaos } from './porte-maos.js';
import { ARREMESSO, PEGAS, PROPRIO, ROSTO } from './porte-curto-dados.js';
import { ALCANCA, GUARDA, Troca3P } from './troca3p.js';

const TROCA_S = 0.4, CORRE_S = 0.2, G = Math.PI / 180;   // TROCA_S: guardar a arma e voltar com a granada do cinto
const suave = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const SOBE_M = 0.03;   // no centro da palma o punho fechado cobria a granada inteira
const COR = { frag: 0x4a2018, smoke: 0x38472c, flash: 0xc9ccd0 };   // as do projétil em game.js
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _caixa = new THREE.Box3();
const _reserva = {};

/* Sem o pacote pago (prévia, celular) o projétil é uma bola lisa; na mão vai um casco com a argola, do tamanho da flash (13 cm). */
function malhaDeReserva(tipo) {
  if (!_reserva[tipo]) {
    const cor = new THREE.MeshStandardMaterial({ color: COR[tipo] ?? COR.frag, metalness: 0.3, roughness: 0.6 }), metal = new THREE.MeshStandardMaterial({ color: 0x9a9a92, metalness: 0.7, roughness: 0.4 }), g = new THREE.Group();
    const corpo = tipo === 'frag' ? [[0, -4.6], [2, -4.3], [3.1, -2.6], [3.3, -0.4], [2.9, 1.8], [1.7, 3.4], [1.3, 3.6]] : [[0, -5.6], [2.6, -5.6], [2.7, -5.3], [2.7, 2.9], [2.5, 3.3], [1.3, 3.6]];
    g.add(new THREE.Mesh(new THREE.LatheGeometry(corpo.map(([r, y]) => new THREE.Vector2(r / 100, y / 100)), 18), cor));
    const topo = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.022, 12), metal); topo.position.y = 0.046; g.add(topo);
    const alavanca = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.075, 0.004), metal); alavanca.position.set(0.026, 0.02, 0); alavanca.rotation.z = -0.08; g.add(alavanca);
    const argola = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0018, 6, 16), metal); argola.position.set(-0.024, 0.048, 0); g.add(argola);
    _reserva[tipo] = g;
  }
  return _reserva[tipo].clone(true);
}

export class PorteGranada {
  constructor(ctrl, { fontes, adapta }) {
    this.ctrl = ctrl; this.tipo = null; this.volta = null; this.k = 0; this.kCorre = 0; this.joga = null; this.malhas = {}; this.pronto = false; this._t = 0; this._naMao = false; this.devolve = false;
    void fontes().then(({ clips, ref }) => {
      this.cam = {}; for (const [k, nome] of [['baixo', 'granada_baixo'], ['corre', 'solto_corre'], ['joga', 'granada_arremesso']]) { const clip = adapta(nome, clips, ref); if (!clip) return; this.cam[k] = ctrl.porte._monta(clip); }
      this.pronto = true;
    }).catch((e) => { this.erro = e; });
  }

  get ativa() { return !!(this.tipo || this.joga); }
  segura(tipo) { this.tipo = tipo || null; if (tipo) this.volta = tipo; }   // `volta`: a que ainda está na mão a caminho do cinto
  // a granada que já saiu do jogador termina o gesto mesmo sem outra no cinto
  arremessa(dur, tipo) { const t = tipo || this.tipo; if (!this.pronto || !t || this.ctrl.lod >= 2) return false; this.joga = { t: 0, r: 0, dur, tipo: t, solta: false }; return true; }
  // sem a animação paga o jogo cria a granada no clique: o corpo pula a preparação e já entra soltando
  solta() { const j = this.joga; if (!j) return; j.solta = true; this.volta = null; j.t = Math.max(j.t, (ARREMESSO.solta - 0.1) * j.dur); }
  antes() { if (this.ativa && this.ctrl.porte) this.ctrl.porte._mira = false; }

  depois(dt) {
    const c = this.ctrl, p = c.porte, vivo = !c.dead && !c.emotando; if (!this.pronto || !p?.pronto) return;
    this._t += dt; const j = this.joga; if (j) j.r += dt; if (j && ((j.t += dt) >= j.dur || !vivo)) this.joga = null;
    const quer = this.ativa && vivo && !this.devolve; this.devolve = false; this.k = rampa(this.k, quer, c.shooting && !quer ? 3 * dt : dt, TROCA_S, TROCA_S); this.kCorre = rampa(this.kCorre, c.curName === 'sprint_rifle', dt, CORRE_S, CORRE_S);
    const naMao = this.k > 0.5; if (naMao !== this._naMao) this._troca(naMao);
    if (this.k <= 0) return;
    const k = suave(this.k), corre = suave(this.kCorre), a = c.actions.sprint_rifle, { cam } = this;
    p._veste(cam.baixo, this._t % cam.baixo.dur, k, k * (1 - corre)); if (corre > 0 && a) p._veste(cam.corre, a.time % cam.corre.dur, k * corre);
    const gesto = j ? suave(j.r / 0.08) * suave((j.dur - j.t) / 0.15) : 0; if (j) p._veste(cam.joga, Math.min(1, j.t / j.dur) * ARREMESSO.total, k * gesto);
    if (c.proprio) p._abre({ baixo: k * (1 - corre) * (1 - gesto), corre: k * corre * (1 - gesto) }, PROPRIO.granada);
    p.olhar += (p.nivel + ROSTO.granada * G - p.olhar) * k; p.kMira = (p.kMira || 0) * (1 - k);
    if (this.k < 1) { (c.troca ??= new Troca3P(c)).passa(suave(Math.min(this.k, 1 - this.k) / GUARDA), suave((this.k - GUARDA) / ALCANCA)); if (!naMao && !c.emotando) c.tpMount.mount.visible = this.k < GUARDA; }
    if (naMao) this._mostra(corre);
  }

  _troca(naMao) {
    const c = this.ctrl, p = c.porte, malha = p.malha; this._naMao = naMao; if (c.tpMount?.mount) c.tpMount.mount.visible = !naMao && !c.emotando;
    if (malha) { if (naMao) { this._antes = malha.morphTargetInfluences?.slice(); morfaMaos(malha, 'granada'); malha.morphTargetInfluences.fill(0); p._forma('mao_Right', 1); } else { morfaMaos(malha, p.conjunto || 'fuzil'); malha.morphTargetInfluences.forEach((_, i, l) => { l[i] = this._antes?.[i] || 0; }); } }
    if (!naMao) for (const { g } of Object.values(this.malhas)) g.visible = false;
  }

  _mostra(corre) {
    const c = this.ctrl, p = c.porte, { joga } = this, tipo = joga ? (joga.solta ? null : joga.tipo) : this.volta; c.tpMount.mount.visible = false;
    p._forma('mao_Right', joga?.solta ? 0.35 : 1); p._forma('gatilho', 0); p._forma('mao_Left', 1 - corre); p._forma('pente_Left', corre);
    const molde = tipo && c.granadaDe?.(tipo) || null; if (tipo && this.malhas[tipo]?.molde !== molde) this._pendura(tipo, molde);
    for (const [t, m] of Object.entries(this.malhas)) m.g.visible = t === tipo && this.k > 1 - GUARDA;
  }

  // `molde`: a malha do arremesso, que pode chegar depois da de reserva
  _pendura(tipo, molde) {
    const mao = this.ctrl.tpMount.handBone, m = molde ? molde.clone(true) : malhaDeReserva(tipo), eixo = new THREE.Group(), g = new THREE.Group(), pega = pegaDe(PEGAS.granada.direita), esc = 1 / _v.setFromMatrixScale(mao.matrixWorld).x;
    m.position.set(0, 0, 0); m.visible = true; m.updateMatrixWorld(true); m.position.sub(_caixa.setFromObject(m).getCenter(_v));
    m.traverse((o) => { o.userData.noHit = true; if (o.isMesh) { o.raycast = () => {}; o.castShadow = true; } });
    eixo.add(m); eixo.position.copy(origemNaPalma(pega)); eixo.position.y += SOBE_M; g.name = `granada-${tipo}`; g.add(eixo); g.scale.setScalar(esc); g.quaternion.copy(_q.copy(pega.giro).invert()); g.position.copy(PALMA).multiplyScalar(esc / 100);
    this.malhas[tipo]?.g.removeFromParent(); mao.add(g); this.malhas[tipo] = { g, molde }; this.ctrl.aoPendurar?.(g);
  }

  /* A mão esquerda da arma larga o IK na mesma medida em que o braço vai para a granada. */
  maoEsquerda(ik) {
    const { porte } = this.ctrl, k = suave(this.k); if (k <= 0) return porte.maoEsquerda(ik); if (k >= 1) return false;
    const ossos = [...ik.chain, ik.end], antes = ossos.map((b) => b.quaternion.clone()); porte.maoEsquerda(ik);
    ossos.forEach((b, i) => b.quaternion.slerp(antes[i], k)); if (this._naMao) this._mostra(suave(this.kCorre)); return false;
  }
}
