/* Quem está em ELENCO, com arma longa; pistola, faca, granada e dedos fechados são só do mandrake sem skin: a arma segue a mão do clipe e a regra do cano fica para mirar. ?porte=0 volta à postura antiga.
   Passos: 1 é a arma na mão, e sem ele nada liga; 2 clipes, 3 mão fechada e 4 pente somam por cima.
   `t` estende ao elenco e às armas longas com os números do mandrake e da AK, sem ajuste: serve para medir. */
import * as THREE from 'three';
import { ONE_HANDED } from './weapons.js';
import { solveCCDIK } from './handik.js';
import { BATIDAS, PEGA_PENTE, maoNaRecarga, olharNaRecarga, pesoNaRecarga } from './porte-recarga.js';
import { PenteSolto } from './porte-pente.js';
import { morfaMaos } from './porte-maos.js';

const qp = new URLSearchParams(location.search);
const PASSOS = qp.get('porte') ?? '1234';
const TODOS = PASSOS.includes('t');
export const liga = (n) => PASSOS.includes(String(n));
export const PORTE_NA_URL = liga(1);
// personagem, ou personagem/skin: cada um medido em porte-elenco-check.mjs
export const ELENCO = new Set('esquerdomacho sindicato mst doutora mistico caminhoneiro sertanejo coach farialimer hipster ancap bonzo palhacomal jozo adjim titica padati cadequinha emo metaleiro punk skatista clubber reggae pagodeiro mandrake raul oakley criarj chave trapfunk fluxo ostentacao mariabonita lampiao boto curupira saci caipora barbudo capitao dama professor senador ministro deputado juiz julia-zanatta capitao-caveira teletreco-sinal-fraco assombracao-lanhouse dracula boneca-da-cristaleira satanista-talkshow bicho-do-bueiro sorridente-onibus padre-parapsicologo teletreco-fora-do-ar pm-arrego roqueiro-mistico-70 profeta-auditorio prata dom-pedro-i tiradentes corisco barbudo/lula-drip capitao/bolsonaro-drip dama/janja julia-zanatta/michelle-bolsonaro capitao/bolsonaro-cyborg juiz/aljuiz-toga-mandrake barbudo/lula-mandrake capitao/bolsonaro-mandrake julia-zanatta/michelle-mandrake lampiao/lampiao-cyborg mariabonita/mariabonita-cyborg emo/emo-cyborg curupira/curupira-cyborg zumbi blackmetal bandeirante bombado rapper funkraiz padata lobisomem proerd marina-silva chupa-cabra teletreco-antenao teletreco-chiadinho muro-de-caco coelho-pascoa-shopping nanica vlad senador/senador-drip barbudo/lula-cyborg senador/zero-um-mandrake mandrake/mandrake-cyborg lobisomem/lobisomem-cyborg'.split(' '));
const COM_SKIN = new Set([...ELENCO].map((x) => x.split('/')[0]));
export const temPorte = (id) => PORTE_NA_URL && (TODOS || COM_SKIN.has(id));
export const porteLigado = (def, skin, arma) => PORTE_NA_URL && !ONE_HANDED.has(arma) && (TODOS || ELENCO.has(skin ? `${def.id}/${def.skinId}` : def.id));
export const porteCurtoLigado = (def, skin, arma) => PORTE_NA_URL && !skin && def.id === 'mandrake' && (arma === 'pistol' || arma === 'knife');

export const MIRA_ENTRA_S = (parseFloat(qp.get('mirams')) || 50) / 1000;   // cano no alvo depois do tiro
const MIRA_SAI_S = 0.25, BRACO_ENTRA_S = 0.1;
const TIRO_SEGURA_S = 1.5;   // o prazo que netgame.js já usa no corpo remoto
const FASE_RUN_SPRINT = 0;
const RECARGA_ENTRA_S = 0.2, RECARGA_SAI_S = 0.2;
const SPRINT_REF = 5.7392;      // m/s do clipe no corpo de referência (catálogo da biblioteca)
const SPRINT_MIN = 3.4;         // m/s; abaixo disto a perna do sprint sai em câmera lenta
const EM_PE = /^(idle|idle_mira|vitrine|walk|run|walk_back|run_back|strafe_left|strafe_right|sprint_rifle|crouch|crouchwalk)$/;
const NIVELA = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 6 * Math.PI / 180);   // a regra do cano aponta 6° para cima; mirando ele fica reto
// só no corpo de quem joga: [RightArm, RightForeArm] em graus nos eixos do corpo, para a arma sair de trás das costas na câmera do jogo
const PROPRIO = { baixo: [[32, -8, 0], [-20, -24, 0]], mira: [[0, -12, 4], [0, 0, 0]], recarga: [[-6, 16, 16], [0, 0, 0]], corre: [[14, -8, 11], [0, 2, 0]] };
const OLHO_NA_MIRA = -8;        // graus: quanto o rosto desce sobre a coronha (o mesmo do clipe idle_mira)
const TRONCO_ACIMA = ['Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];

const PALMA_NO_PUNHO = new THREE.Vector3(-2.824, 9.694, 2.912);   // cm: onde o meio do punho encosta na mão fechada
const PUNHO_NA_PALMA = new THREE.Vector3(-0.5, -1, 2.8);   // cm, a partir do meio da palma de quem não fecha os dedos
const PUNHO = new THREE.Vector3(0.0095, -0.004, -0.066);   // meio do punho da AK: a origem da arma cai no guarda-mato, 7 cm à frente

const PALMA_NA_GUARDA = new THREE.Vector3(1.2, 8.0, 0.4);   // cm no osso da mão: o ponto que o IK leva ao apoio da tabela gerada
const CRUZA = 20 * Math.PI / 180;   // dedos por baixo da arma, inclinados para a frente: pulso em 9° a 41°, como no clipe
// metros: na pose de mira a coronha para à frente do ombro na medida do braço (118 corpos, erro de 0,7 mm); fora de 1 a 6 cm, o braço leva a arma até lá
const faltaDoBraco = (braco) => { const coronha = 0.372 * braco - 0.168; return Math.max(0.01, Math.min(0.06, coronha)) - coronha; };
const MAO_NA_GUARDA = (() => { const Q = () => new THREE.Quaternion(), E = (x, y, z) => new THREE.Vector3(x, y, z), base = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(E(0, 0, -1), E(-1, 0, 0), E(0, 1, 0)));
  return Q().setFromAxisAngle(E(0, 1, 0), CRUZA).multiply(base); })();

const G = Math.PI / 180;
const suave = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const freia = (x, n = 3) => 1 - (1 - Math.max(0, Math.min(1, x))) ** n;
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _giro = new THREE.Quaternion(), _alvo = new THREE.Vector3();

export class Porte3P {
  /* `fontes()` devolve os clipes de referência e o repouso deles; `adapta(nome, clipes, ref)` retarga para este corpo. */
  constructor(ctrl, { arma, vitrine, fontes, adapta, perna, encaixe = null, folga = 0, rosto = null, ergue = 0, peito = null, palma = null, dedos = true }) {
    this.ctrl = ctrl; this.arma = arma; this.baixa = vitrine ? 'vitrine' : 'idle_baixo'; this.adapta = adapta; this.perna = perna; this.refSprint = SPRINT_REF; this.pronto = false;
    this._desdeTiro = Infinity; this.k = 1; this._de = 1; this._para = 1; this._t = 0; this._dur = MIRA_ENTRA_S;
    this._mira = false; this._camada = null; this._deMira = null; this._emPe = 0; this._mao = {}; this.kRecarga = 0; this.kEsq = 0; this.kMira = 0;
    this.encaixe = encaixe; this.folga = folga; this.doPeito = [encaixe?.recarga, peito].reduce((a, b) => (b && !(a?.lengthSq() > b.lengthSq()) ? b : a), null); this.rosto = rosto; this.ergue = ergue; this.palma = palma; this.dedos = dedos; this.nivel = nivelDoRosto(ctrl); this.olhar = 0;   // até o pacote chegar, tudo é o de hoje
    void fontes().then((porte) => this._instala(porte)).catch((e) => { this.erro = e; });
  }

  _instala(porte) {
    const { ctrl } = this;
    if (!ctrl.ikL) return;
    if (liga(3)) this._fecha();
    // a arma na mão, como no idle mirando da captura: braço e mão do retarget são absolutos, então vale para qualquer corpo
    const t = ctrl.tpMount;
    this.pegada = poseAbsoluta(porte.clips.idle_mira, porte.ref, 'RightHand', 0.5).invert().multiply(t.carry).multiply(NIVELA);
    t.segue = this;
    if (t.rArm && t.rFore) this.falta = faltaDoBraco(t.rArm.getWorldPosition(_v).distanceTo(t.rFore.getWorldPosition(_v2)) + _v2.distanceTo(t.handBone.getWorldPosition(_v)));
    this.refSprint = SPRINT_REF * this.perna(porte.ref);
    if (liga(2)) for (const nome of ['sprint_rifle', this.baixa, 'idle_mira']) {
      const clip = this.adapta(nome, porte.clips, porte.ref);
      if (clip) ctrl.actions[nome] = ctrl.mixer.clipAction(clip);
    }
    this._parados = congelados(ctrl.actions[this.baixa]?.getClip(), ctrl.model);
    const recarga = this.adapta('recarga', porte.clips, porte.ref);
    if (recarga) this._camada = this._monta(recarga);
    if (ctrl.actions.idle_mira) this._deMira = this._monta(ctrl.actions.idle_mira.getClip());
    const pega = liga(4) && (PEGA_PENTE[this.arma] || this.encaixe?.pente);
    if (pega) {
      this.pega = { palma: _v.fromArray(pega.palma).clone(), eixo: _v.fromArray(pega.eixo).normalize().clone(), giro: maoNoPente(pega), batidas: pega.batidas, puxao: pega.puxao };
      this.pente = PenteSolto.de(ctrl.ikL.gun, ctrl.ikL.end, pega.caixa, ctrl.group, pega.corta);
    }
    this.pronto = true;
    if (this.baixa === 'vitrine') for (let i = 0; i < 20; i++) ctrl.update(1 / 30, 0, false, 0);   // já nasce na pose, sem cruzar com a de antes
  }

  _monta(clip) {
    const it = (n) => clip.tracks.find((x) => x.name === n)?.createInterpolant();
    const ossos = [];
    for (const nome of TRONCO_ACIMA) {
      let bone = null; this.ctrl.model.traverse((o) => { if (!bone && o.isBone && o.name === nome) bone = o; });
      const trilha = it(`${nome}.quaternion`);
      if (bone && trilha) ossos.push({ bone, trilha, tronco: /^(Spine|neck|Head)/.test(nome) });
    }
    return { ossos, quadril: it('Hips.quaternion'), dur: clip.duration };
  }

  // `peso` da camada por cima do que o mixer escreveu (`tronco`: o da coluna e da cabeça); a base vai pela orientação no corpo, não pelo quadril de quem corre
  _veste(cam, tempo, peso, tronco = peso) {
    const c = this.ctrl, hips = c.torso?.hips;
    cam.ossos.forEach(({ bone, trilha, tronco: eTronco }, i) => {
      _q.fromArray(trilha.evaluate(tempo));
      if (i === 0 && cam.quadril && hips) { _q2.fromArray(cam.quadril.evaluate(tempo)); _q.premultiply(_q2).premultiply(_q3.copy(hips.quaternion).invert()); }
      c._guardarTpPose(bone);
      bone.quaternion.slerp(_q, eTronco ? tronco : peso);
    });
    c._tpFrontPoseAtiva = true;
  }

  // atirar parado não troca de clipe: fica na pose de mira, com o coice que já existe para quem anda
  get tiroPorCima() { return this.pronto && !!this._deMira; }
  get mira() { return this._mira; }
  get recarregando() { return this.pronto && !!this._camada && this.ctrl._reloadDur > 0; }

  /* Antes de escolher o clipe do quadro. */
  antes(temAlvo) {
    const c = this.ctrl; if (this._quadril) { c.torso.hips.position.copy(this._quadril); this._quadril = null; }
    if (c.shooting && c._shootUntil !== this._tiro) { this._tiro = c._shootUntil; this._desdeTiro = 0; }
    this._mira = !!temAlvo || !!c.mirando || this._desdeTiro < TIRO_SEGURA_S || !!c.miraDesconhecida;   // sem saber se ele mira, a arma fica erguida: quem está na frente precisa ver
  }

  parado(padrao) { return this.pronto && liga(2) && this.ctrl.actions[this.baixa] ? (this._mira && !this.recarregando ? 'idle_mira' : this.baixa) : padrao; }
  correndo(padrao, vel) { return this.pronto && liga(2) && padrao === 'run' && vel > SPRINT_MIN && !this._mira && this.ctrl.actions.sprint_rifle ? 'sprint_rifle' : padrao; }
  fade(nome, padrao) { return this.pronto && this._mira && /^(run|idle_mira)$/.test(nome) ? BRACO_ENTRA_S : padrao; }

  // corrida e sprint trocam no meio da passada: a perna que estava à frente continua à frente
  fase(entra, sai) {
    const a = this.ctrl.actions, dFase = entra === a.sprint_rifle && sai === a.run ? FASE_RUN_SPRINT : entra === a.run && sai === a.sprint_rifle ? -FASE_RUN_SPRINT : null;
    if (dFase === null) return;
    const f = sai.time / sai.getClip().duration + dFase;
    entra.time = (f - Math.floor(f)) * entra.getClip().duration;
  }

  // corpo que acaba de nascer com outra arma: vai direto para o fim das rampas
  assenta() { this._t = Infinity; this._braco = 1; this._emPe = 1; }

  // o mixer não reescreve trilha constante: sem isto o giro de quadril do jogo somaria a cada quadro
  _guarda() { for (const b of this._parados) this.ctrl._guardarTpPose(b); this.ctrl._tpFrontPoseAtiva = true; }

  /* Depois do mixer: recarga com peso inteiro do quadril para cima (a camada do mixer divide meio a meio com a base). */
  depois(dt) {
    const c = this.ctrl, nome = c.curName || '';
    if (nome === this.baixa) this._guarda();
    const seguindo = this.pronto && (this.recarregando || (!this._mira && (nome === 'sprint_rifle' || nome === this.baixa || (nome === 'run' && !liga(2)))));
    const alvo = seguindo ? 0 : 1;
    if (alvo !== this._para) { this._de = this.k; this._para = alvo; this._t = 0; this._dur = alvo ? (this._mira ? MIRA_ENTRA_S : MIRA_SAI_S) : (this.recarregando ? RECARGA_ENTRA_S : MIRA_SAI_S); }
    this._t += dt;
    this.k = this._de + (this._para - this._de) * (this._para ? freia(this._t / this._dur) : suave(this._t / this._dur));
    this.kRecarga = 0; this.kEsq = 0; this._relogio = (this._relogio || 0) + dt; this._desdeTiro += dt;
    this._emPe = Math.max(0, Math.min(1, this._emPe + (EM_PE.test(nome) && !c.dead && !c.emotando ? dt : -dt) / RECARGA_ENTRA_S));
    this._braco = Math.min(this.k, (this._braco ?? 1) + dt / BRACO_ENTRA_S);
    const mirando = this.kMira = this._deMira ? freia(this._braco, 2) * suave(this._emPe) : 0;
    if (mirando > 0.004) this._veste(this._deMira, this._relogio % this._deMira.dur, mirando);
    this.olhar = this.pronto ? this.nivel + (OLHO_NA_MIRA * G + this.ergue) * mirando : 0; this._forma('gatilho', this.k);
    this.pente?.passa(dt);
    if (!this.recarregando) { if (this._tocou) { this._tocou = false; c._reloadClip = false; this.pente?.poe(false, false); } this._mostra(); this._encosta(); return; }
    this._tocou = true; c._reloadClip = true;
    const { _reloadT: t, _reloadDur: d } = c, cam = this._camada, ref = Math.min(1, t / d) * BATIDAS.total;
    this.tempoRef = ref;
    this.kRecarga = suave(t / RECARGA_ENTRA_S) * suave((d - t) / RECARGA_SAI_S);
    maoNaRecarga(ref, this._mao, this.pega?.batidas, this.pega?.puxao); this.olhar += olharNaRecarga(ref)[0] * G * this.kRecarga;
    this._veste(cam, ref, this.kRecarga);
    if (liga(2)) this._pesa(pesoNaRecarga(ref) / 100 * this.kRecarga * (c.actions[this.baixa]?.getEffectiveWeight() || 0));
    this._mostra(); this._encosta();
  }

  // arma que não é a AK do clipe, ou braço de outro tamanho: leva a mão do gatilho ao encaixe (porte-encaixe.js), sem girar a mão
  _encosta() {
    const t = this.ctrl.tpMount; if (!(this.encaixe || this.falta || this.folga || this.doPeito || this.rosto || this.palma) || !this._apoio || !t.rArm || !t.rFore) return;
    const mao = t.handBone; mao.updateWorldMatrix(true, false); mao.getWorldQuaternion(_giro);
    _alvo.set(0, 0, this.falta * this.kMira); if (this.rosto) _alvo.addScaledVector(this.rosto, this.kMira); if (this.encaixe) _alvo.add(this.encaixe.sempre).addScaledVector(this.encaixe.mira, this.kMira);
    _alvo.applyQuaternion(_q.copy(_giro).multiply(this.pegada)).add(mao.getWorldPosition(_v));
    if (this.doPeito) _alvo.addScaledVector(_v.copy(this.doPeito).applyQuaternion(this.ctrl.group.getWorldQuaternion(_q)), this.kRecarga);
    if (this.palma) _alvo.sub(_v.copy(this.palma).multiplyScalar(this._apoio.escala).applyQuaternion(_giro));
    if (this.folga) _alvo.add(_v.set(0, 0, this.folga * (1 - this.k)).applyQuaternion(this.ctrl.group.getWorldQuaternion(_q)));
    alcanca([t.rArm, t.rFore, mao], _alvo, _giro, this.ctrl); this.ctrl._tpFrontPoseAtiva = true;
  }

  // o mixer não reescreve o quadril de quem está parado: `antes` devolve a posição no quadro seguinte
  _pesa(m) {
    const c = this.ctrl, hips = c.torso?.hips; if (!hips || m < 1e-4) return;
    this._quadril = (this._quadrilDoMixer ||= new THREE.Vector3()).copy(hips.position);
    baixaQuadril(hips, this._pernas ||= pernasDe(c.model), m, c);
  }

  _mostra() {
    const c = this.ctrl; if (!c.proprio || !this._camada) return;
    const livre = (1 - this.kMira) * (1 - this.kRecarga), peso = (nome) => (c.actions[nome]?.isRunning() ? c.actions[nome].getEffectiveWeight() : 0) * livre;
    this._abre({ baixo: peso('idle_baixo'), corre: peso('sprint_rifle'), mira: this.kMira, recarga: this.kRecarga }, this._giros ??= { ...PROPRIO, corre: this.encaixe?.corre || PROPRIO.corre });
  }

  // soma ao braço direito os giros da `tabela`, cada linha com o peso dela
  _abre(pesos, tabela) {
    const c = this.ctrl;
    ['RightArm', 'RightForeArm'].forEach((nome, i) => {
      const { bone } = this._camada.ossos.find((o) => o.bone.name === nome); _v.set(0, 0, 0);
      for (const k in pesos) if (tabela[k]) _v.addScaledVector(_v2.fromArray(tabela[k][i]), pesos[k] * G);
      c._guardarTpPose(bone); bone.parent.updateWorldMatrix(true, false);
      bone.parent.getWorldQuaternion(_q2).invert().multiply(c.group.getWorldQuaternion(_q3));   // do corpo para o pai do osso
      bone.quaternion.premultiply(_q.setFromEuler(_e.set(_v.x, _v.y, _v.z)).premultiply(_q2).multiply(_q2.invert()));
    });
    c._tpFrontPoseAtiva = true;
  }

  /* Orientação de mundo da arma: k=1 é a regra do cano, k=0 é a mão do clipe. */
  orienta(maoMundo, regra) {
    if (this._deMira) regra.multiply(_q.identity().slerp(NIVELA, this.k * suave(this._emPe)));
    return this.k >= 1 ? regra : regra.slerp(_q.copy(maoMundo).multiply(this.pegada), 1 - this.k);
  }

  /* Mão de apoio: no guarda-mão, ou onde o roteiro da recarga manda: pente, puxão, bolso, pente, guarda-mão.
     Devolve true para deixar o IK de hoje rodar. */
  maoEsquerda(ik) {
    const rec = this.recarregando, ap = this._apoio;
    if (!ap || (rec && !this.pega)) return !rec;
    const { chain, end, gun } = ik, m = this._mao, esc = gun.scale.x || 1;
    gun.updateWorldMatrix(true, false); end.updateWorldMatrix(true, false);
    gun.getWorldQuaternion(_q3); _q2.copy(_q3).multiply(MAO_NA_GUARDA); _v.copy(ik.fore);
    if (rec) {
      _v.lerp(_v2.copy(this.pega.palma).addScaledVector(this.pega.eixo, m.puxa).divideScalar(esc), m.pente);
      _q2.slerp(_q3.multiply(this.pega.giro), m.pente).slerp(end.getWorldQuaternion(_q), m.solto);
    }
    gun.localToWorld(_v);
    // fora da arma a mão é a do clipe, que já vai ao bolso
    if (rec && m.solto) _v.lerp(end.localToWorld(_v2.copy(ik.endOffset)), m.solto);
    this.kEsq = rec ? 1 - m.solto : 1;
    // abre um pouco no caminho entre o guarda-mão e o pente, e de todo ao largar o velho
    const fecha = 1 - (rec ? Math.max(0.25 * Math.sin(Math.PI * m.pente), 0.8 * m.aberta) : 0), noPente = rec ? m.pente : 0;
    this._forma('mao_Left', fecha * (1 - noPente)); this._forma('pente_Left', fecha * noPente);
    for (const b of chain) this.ctrl._guardarTpPose(b);
    this.ctrl._guardarTpPose(end); this.ctrl._tpFrontPoseAtiva = true;
    solveCCDIK(chain, end, _v.sub(_v2.copy(ik.endOffset).multiplyScalar(ap.escala).applyQuaternion(_q2)), { iterations: 14 });
    end.parent.getWorldQuaternion(_q3); end.quaternion.copy(_q3.invert().multiply(_q2)); end.updateMatrixWorld(true);
    this.pente?.poe(rec && m.vazia, rec && m.naMao, (alvo) => this._maoNoPoco(ik, alvo), m.dentro);
    return false;
  }

  // matriz de mundo da mão esquerda pegando o pente ainda no poço, para ele não pular quando troca de dono
  _maoNoPoco({ gun, end }, alvo) {
    gun.getWorldQuaternion(_q3); _q2.copy(_q3).multiply(this.pega.giro);
    gun.localToWorld(_v.copy(this.pega.palma).divideScalar(gun.scale.x || 1));
    _v.sub(_v2.copy(this.ctrl.ikL.endOffset).multiplyScalar(this._apoio.escala).applyQuaternion(_q2));
    return alvo.compose(_v, _q2, end.getWorldScale(_v2));
  }

  _forma(nome, k) { const i = this.malha?.morphTargetDictionary?.[nome]; if (i !== undefined) this.malha.morphTargetInfluences[i] = k; }

  _fecha() {
    const { ctrl } = this;
    ctrl.model.traverse((o) => { if (o.isSkinnedMesh && !this.malha) this.malha = o; });
    if (!this.malha) return;
    if (this.dedos) { morfaMaos(this.malha); this.malha.morphTargetInfluences.fill(1); this._forma('gatilho', 0); this._forma('pente_Left', 0); }
    // o meio do punho vai para dentro da mão fechada; a origem da arma está no guarda-mato
    const t = ctrl.tpMount, gun = ctrl.ikL.gun, cm = 100 * new THREE.Vector3().setFromMatrixScale(t.handBone.matrixWorld).x;
    t.palmLocal.copy(PALMA_NO_PUNHO).divideScalar(cm);
    // dedo aberto: o punho encosta no meio da palma deste corpo; `_encosta` leva a mão até a arma, que não sai do lugar
    if (this.palma) { this.palma = PUNHO_NA_PALMA.clone().divideScalar(cm).add(this.palma).sub(t.palmLocal); t.palmLocal.add(this.palma); }
    t.mount.position.copy(t.palmLocal);
    gun.position.copy(this.encaixe?.punho || PUNHO).negate();
    ctrl.ikL.endOffset.copy(PALMA_NA_GUARDA).divideScalar(cm);
    this._apoio = { escala: cm / 100 };
  }
}

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), ESTICADO_M = 0.02;
const pernasDe = (model) => ['Left', 'Right'].map((l) => ['UpLeg', 'Leg', 'Foot'].map((n) => model.getObjectByName(l + n)));
const giraNoMundo = (osso, de, para) => { osso.getWorldQuaternion(_q); osso.parent.getWorldQuaternion(_q2); osso.quaternion.copy(_q2.invert().multiply(_q.premultiply(_q3.setFromUnitVectors(de.normalize(), para.normalize())))); osso.updateWorldMatrix(false, true); };
/* Desce o quadril `m` metros com os pés onde estão. O joelho dobra no plano em que já dobrava; o que está esticado (ou para trás) dobra para onde o pé aponta. */
function baixaQuadril(hips, pernas, m, ctrl) {
  hips.updateWorldMatrix(true, true);
  const pes = pernas.map(([, , pe]) => [pe.getWorldPosition(V3()), pe.getWorldQuaternion(new THREE.Quaternion())]);
  hips.parent.worldToLocal(hips.getWorldPosition(_v).setY(_v.y - m)); hips.position.copy(_v); hips.updateWorldMatrix(false, true);
  pernas.forEach((perna, i) => { const [alvo, giro] = pes[i]; alcanca(perna, alvo, giro, ctrl, V3(0, 1, 0).applyQuaternion(giro).setY(0).normalize()); });
}

// dois ossos até `alvo` com a ponta no `giro` de mundo; a junta dobra no plano em que já dobrava, ou para `bico` se estiver esticada
function alcanca([coxa, canela, pe], alvo, giro, ctrl, bico = null) {
  const S = coxa.getWorldPosition(V3()), J = canela.getWorldPosition(V3()), T = pe.getWorldPosition(V3());
  const a = S.distanceTo(J), b = J.distanceTo(T), eixo = alvo.clone().sub(S), d = Math.min(eixo.length(), (a + b) * 0.999), x = (a * a - b * b + d * d) / (2 * d); eixo.normalize();
  const frente = J.clone().sub(S); frente.addScaledVector(eixo, -frente.dot(eixo)); if (bico && frente.dot(bico) < ESTICADO_M) frente.copy(bico).addScaledVector(eixo, -bico.dot(eixo));
  const joelho = S.clone().addScaledVector(eixo, x).addScaledVector(frente.normalize(), Math.sqrt(Math.max(0, a * a - x * x)));
  for (const o of [coxa, canela, pe]) ctrl._guardarTpPose(o);
  giraNoMundo(coxa, J.sub(S), joelho.clone().sub(S)); giraNoMundo(canela, pe.getWorldPosition(T).sub(joelho), alvo.clone().sub(joelho));
  pe.quaternion.copy(pe.parent.getWorldQuaternion(_q).invert().multiply(giro)); pe.updateWorldMatrix(false, true);
}

// giro da mão no espaço da arma: dedos em volta do pente, polegar para o receptor
function maoNoPente({ dedos, minimo }) {
  const x = _v.fromArray(minimo).normalize().clone(), y = _v.fromArray(dedos).addScaledVector(x, -_v.dot(x)).normalize().clone();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
}

// quanto o +Z do osso da cabeça aponta para cima no repouso, com o rosto reto: a malha fechada do jogo nivela esse eixo
function nivelDoRosto({ headBone, model, group }) {
  let malha = null; model.traverse((o) => { if (o.isSkinnedMesh && !malha) malha = o; });
  const j = malha ? malha.skeleton.bones.indexOf(headBone) : -1; if (j < 0) return 0;
  malha.updateWorldMatrix(true, false);
  const m = malha.skeleton.boneInverses[j].clone().multiply(malha.bindMatrix).invert().premultiply(malha.matrixWorld);
  return Math.asin(_v.set(0, 0, 1).transformDirection(m).dot(_v2.set(0, 1, 0).applyQuaternion(group.getWorldQuaternion(_q))));
}

// ossos cuja rotação não muda no clipe inteiro
export function congelados(clip, model) {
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
