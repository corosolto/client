/* Última camada da pose em 3ª pessoa: tira do tronco o braço que entrou nele e reparte a torção entre ombro, cotovelo e punho.
   Mão e arma não saem do lugar. Régua: tools/eval/braco-colete-check.mjs; o porquê em docs/ANIM-3P.md. */
import * as THREE from 'three';

const MEIO = { Left: -75, Right: 75 };   // graus: a soma das três torções vive em volta disto (AK: -220 a 24 na esquerda), então a volta de ±180 fica longe
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q4 = () => new THREE.Quaternion(), G = Math.PI / 180, VOLTA = 2 * Math.PI;
const _q = Q4(), _d = Q4(), _mao = Q4(), _s = V3(), _e = V3(), _w = V3(), _u = V3(), _p = V3(), _o = V3(), _x = V3(), _y = V3(), _c = V3(), _f = V3(), _g = V3(), _t = V3(), _z = V3(), _m = V3(), _r = Q4(), _d2 = Q4(), _l = {};
const torcao = (inv, osso, eixo) => { _d.copy(inv).multiply(osso.quaternion); return 2 * Math.atan2(_d.x * eixo.x + _d.y * eixo.y + _d.z * eixo.z, _d.w); };
const perto = (x, meio) => x - VOLTA * Math.round((x - meio) / VOLTA);
const TRONCO = /^(Hips|Spine\d*)$/, ALTURAS = 16, RUMOS = 24, PASSOS = 10, ABRE_MS = 1.2, FECHA_S = 0.25, VIVO_S = 0.15;
const NO_BRACO = [0.35, 0.5, 0.7, 0.85, 1], NO_ANTE = [0.2, 0.4, 0.6, 0.8];   // o começo do braço mora dentro da cava
const CLAVICULA = 25 * G, PULSO = 30 * G;   // PULSO: no pente, entre os 18° da prancha e o corte de 36° (PT29)

const osso = (malha, n) => malha.skeleton.bones.find((b) => b.name === n), repouso = (malha, b) => malha.skeleton.boneInverses[malha.skeleton.bones.indexOf(b)].clone().invert(), lugar = (malha, n) => V3().setFromMatrixPosition(repouso(malha, osso(malha, n)));
const _lugar = ({ base, x, y, z, alto }, p, c) => { _z.copy(p).sub(base); const a = _z.dot(x), b = _z.dot(z); c.h = _z.dot(y) / alto * (ALTURAS - 1); c.r = Math.hypot(a, b); c.f = ((Math.atan2(a, b) / VOLTA + 1) % 1) * RUMOS; return c; };

/* Corpo na pose de origem, medido uma vez por malha: o raio do tronco com a roupa em volta da coluna, por altura e rumo, quanto cada osso da
   coluna manda em cada altura e o raio de cada parte do braço. */
const _medidos = new WeakMap();
function mede(malhas) {
  const chave = malhas[0].geometry.attributes.skinIndex; if (_medidos.has(chave)) return _medidos.get(chave);
  const y = lugar(malhas[0], 'neck'), base = lugar(malhas[0], 'Hips'), alto = y.sub(base).length(), x = lugar(malhas[0], 'LeftArm').sub(lugar(malhas[0], 'RightArm')); y.divideScalar(alto); x.addScaledVector(y, -x.dot(y)).normalize();
  const m = { base, alto, x, y, z: x.clone().cross(y), raio: new Float32Array(ALTURAS * RUMOS), nomes: [...new Set(malhas.flatMap((s) => s.skeleton.bones.map((b) => b.name)).filter((n) => TRONCO.test(n)))], pele: {} }, pesos = Array.from({ length: ALTURAS }, () => m.nomes.map(() => 0)), p = [V3(), V3(), V3()], c = {};
  for (const s of malhas) {
    const { skinIndex: J, skinWeight: W, position: P } = s.geometry.attributes, I = s.geometry.index, nomes = s.skeleton.bones.map((b) => b.name);
    for (let t = 0; t < I.count; t += 3) {
      const v = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; if (v.filter((i) => TRONCO.test(nomes[J.getX(i)])).length < 2) continue; v.forEach((i, k) => p[k].fromBufferAttribute(P, i).applyMatrix4(s.bindMatrix));
      for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4 - a; b++) { _lugar(m, _p.copy(p[0]).multiplyScalar(1 - (a + b) / 4).addScaledVector(p[1], a / 4).addScaledVector(p[2], b / 4), c); const h = Math.round(c.h), k = h * RUMOS + Math.round(c.f) % RUMOS; if (h >= 0 && h < ALTURAS) m.raio[k] = Math.max(m.raio[k], c.r); }
      v.forEach((i, k) => { const l = pesos[Math.max(0, Math.min(ALTURAS - 1, Math.round(_lugar(m, p[k], c).h)))]; for (const g of ['X', 'Y', 'Z', 'W']) { const n = m.nomes.indexOf(nomes[J[`get${g}`](i)]); if (n >= 0) l[n] += W[`get${g}`](i); } });
    }
  }
  for (let h = 0; h < ALTURAS; h++) m.raio.set(casco(m.raio.slice(h * RUMOS, (h + 1) * RUMOS)), h * RUMOS);   // cava e abertura do colete contam como roupa fechada
  const soma = (l) => l.reduce((a, b) => a + b, 0); let cheia = pesos.find(soma); m.pesos = pesos.map((l) => { if (soma(l)) cheia = l; return cheia.map((w) => w / soma(cheia)); });
  for (const l of ['Left', 'Right']) for (const [de, ate] of [['Arm', 'ForeArm'], ['ForeArm', 'Hand']]) m.pele[l + de] = raioDe(malhas, l + de, lugar(malhas[0], l + de), lugar(malhas[0], l + ate));
  _medidos.set(chave, m); return m;
}

class Tronco {
  constructor(malha, m) { this.m = m; this.ossos = m.nomes.map((n) => { const b = osso(malha, n); return { b, repouso: repouso(malha, b), m: new THREE.Matrix4() }; }); }
  // do mundo para a pose de origem, por osso; vale para o quadro inteiro
  quadro() { for (const o of this.ossos) o.m.copy(o.b.matrixWorld).invert().premultiply(o.repouso); }
  // do ponto de mundo até a pele do tronco, na unidade da malha; negativo dentro dele
  folga(p) {
    const { ossos, m } = this, R = m.raio, topo = ALTURAS - 1, w = m.pesos[Math.max(0, Math.min(topo, Math.round(_lugar(m, _y.copy(p).applyMatrix4(ossos[ossos.length - 1].m), _l).h)))];
    _x.set(0, 0, 0); for (let i = 0; i < ossos.length; i++) if (w[i]) _x.addScaledVector(_y.copy(p).applyMatrix4(ossos[i].m), w[i]);
    _lugar(m, _x, _l); const y = Math.max(0, Math.min(topo, _l.h)), h = Math.floor(y), h1 = Math.min(topo, h + 1), f = Math.floor(_l.f) % RUMOS, f1 = (f + 1) % RUMOS, df = _l.f - Math.floor(_l.f), dh = y - h;
    const r = (R[h * RUMOS + f] * (1 - df) + R[h * RUMOS + f1] * df) * (1 - dh) + (R[h1 * RUMOS + f] * (1 - df) + R[h1 * RUMOS + f1] * df) * dh;
    return _l.r - r * Math.max(0, Math.min(1, 1 + topo - _l.h));   // acima do pescoço o tronco acaba em uma fatia
  }
}

export class Bracos {
  constructor(ctrl, manga = 0) {
    this.ctrl = ctrl; this.manga = manga; this.k = 1; this.lados = []; this.salvos = []; const malhas = []; ctrl.model.traverse((o) => { if (o.isSkinnedMesh && o.visible) malhas.push(o); });
    const [s] = malhas; if (!s || ['Hips', 'neck', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand'].some((n) => !osso(s, n))) return;
    const m = mede(malhas), mundo = (b) => { const q = Q4(); repouso(s, b).decompose(V3(), q, V3()); return q; };
    for (const lado of ['Left', 'Right']) {
      const [ombro, braco, ante, mao, outro] = [`${lado}Shoulder`, `${lado}Arm`, `${lado}ForeArm`, `${lado}Hand`, `${lado === 'Left' ? 'Right' : 'Left'}Arm`].map((n) => osso(s, n)); if (!ombro) continue;
      const rep = (b, p) => mundo(b).invert().multiply(mundo(p)), eBraco = ante.position.clone().normalize(), eAnte = mao.position.clone().normalize(), rMao = rep(mao, ante);
      this.lados.push({ ombro, braco, ante, mao, outro, eBraco, eAnte, eMao: eAnte.clone().applyQuaternion(rMao), rBraco: rep(braco, ombro), rAnte: rep(ante, braco), rMao, apoio: lado === 'Left', meio: MEIO[lado] * G, abre: 0, frente: 0, vem: (lado === 'Left' ? -1 : 1) * CLAVICULA, rBra: m.pele[`${lado}Arm`] + (lado === 'Right' && manga), rAn: m.pele[`${lado}ForeArm`] + (lado === 'Right' && manga) });
      for (const b of [ombro, braco, ante, mao]) this.salvos.push([b, Q4()]);
    }
    this.eixo = [osso(s, 'Hips'), osso(s, 'neck')]; this.cima = V3(); this.tronco = new Tronco(s, m);
  }

  // devolve a pose que o resto do corpo escreveu, para nada somar de um quadro para o outro
  antes() { if (this.mexeu) for (const [b, q] of this.salvos) b.quaternion.copy(q); this.mexeu = false; }

  // troca de arma: o corpo novo nasce com o braço tão aberto quanto o do velho
  herda(velho) { this.lados.forEach((l, i) => { l.abre = velho?.lados[i]?.abre ?? 0; l.frente = velho?.lados[i]?.frente ?? 0; }); this.k = velho?.k ?? 1; this.herdou = !!velho?.mexeu; }

  depois(dt) {
    const c = this.ctrl; if (!c.porte?.pronto && !this.herdou) return;
    this.k = Math.max(0, Math.min(1, this.k + (c.dead || c.emotando || !c.porte ? -dt : dt) / VIVO_S)); if (!this.k || !this.tronco) return;   // morto, dançando ou com arma sem porte, o braço é o do clipe
    for (const [b, q] of this.salvos) q.copy(b.quaternion); this.mexeu = true;
    c.group.updateWorldMatrix(true, true); this.tronco.quadro(); this.cima.setFromMatrixPosition(this.eixo[1].matrixWorld).sub(_c.setFromMatrixPosition(this.eixo[0].matrixWorld)).normalize();
    for (const l of this.lados) { this._abre(l, dt); this._torce(l); }
  }

  _torce({ braco, ante, mao, eBraco, eAnte, eMao, rBraco, rAnte, rMao, meio }) {
    const a = torcao(rBraco, braco, eBraco), { k } = this, cada = a + (perto(a + torcao(rAnte, ante, eAnte) + torcao(rMao, mao, eMao), meio) / 3 - a) * k;
    braco.quaternion.multiply(_q.setFromAxisAngle(eBraco, cada - a)); ante.quaternion.premultiply(_q.invert());
    const f = torcao(rAnte, ante, eAnte); ante.quaternion.multiply(_q.setFromAxisAngle(eAnte, (cada - f) * k)); mao.quaternion.premultiply(_q.invert());
  }

  /* Tira do tronco o braço que entrou nele, com a mão parada: o cotovelo gira em volta de ombro-punho rumo à linha dos ombros (SETOR_GRAUS da
     régua do cotovelo) e a clavícula vem à frente junto, na mesma fração. Vale a menor fração que limpa, ou a que mais limpa. */
  _abre(l, dt) {
    const { ombro, braco, ante, mao, outro } = l; _c.setFromMatrixPosition(ombro.matrixWorld); _s.setFromMatrixPosition(braco.matrixWorld); _e.setFromMatrixPosition(ante.matrixWorld); _w.setFromMatrixPosition(mao.matrixWorld);
    _m.copy(l.eMao).applyQuaternion(mao.getWorldQuaternion(_mao)); l.a = _s.distanceTo(_e); l.b = _e.distanceTo(_w); _u.copy(_w).sub(_s).normalize(); _p.copy(_e).sub(_s); _p.addScaledVector(_u, -_p.dot(_u)); _o.setFromMatrixPosition(outro.matrixWorld).sub(_s).setY(0).negate(); _o.addScaledVector(_u, -_o.dot(_u));
    l.teto = (Math.sign(_x.crossVectors(_p, _o).dot(_u)) || 1) * _p.angleTo(_o);
    l.frente += (l.vem * (l.apoio || this.ctrl.oneHanded ? 1 : 1 - (this.ctrl.porte?.kMira ?? 0)) - l.frente) * (1 - Math.exp(-dt / FECHA_S));   // mirando, a coronha mora na frente deste ombro
    let de = 0, fDe = this._folga(l, 0), dDe = l.dobra, quer = 0, melhor = fDe; const teto = l.apoio && this.ctrl.porte?.recarregando ? Math.max(PULSO, dDe) : Infinity;
    for (let i = 1; fDe < 0 && i <= PASSOS; i++) {
      const k = i / PASSOS, f = this._folga(l, k), d = l.dobra; if (d > teto) { if (f > melhor) quer = de + (k - de) * (teto - dDe) / (d - dDe); break; }
      if (f >= 0) { quer = de + (k - de) * fDe / (fDe - f); break; } if (f > melhor) { melhor = f; quer = k; } de = k; fDe = f; dDe = d;
    }
    const passo = ABRE_MS * dt / (Math.abs(l.teto) * _p.length() + Math.abs(l.frente) * _s.distanceTo(_c) + 1e-6);
    l.abre += quer > l.abre ? Math.min(passo, quer - l.abre) : (quer - l.abre) * (1 - Math.exp(-dt / FECHA_S)); const k = l.abre * this.k; if (k < 1e-3) return;
    this._cotovelo(l, k); mao.getWorldQuaternion(_mao);
    noMundo(ombro, _r); braco.getWorldPosition(_s); noMundo(braco, _q.setFromUnitVectors(ante.getWorldPosition(_x).sub(_s).normalize(), _y.copy(_f).sub(_s).normalize()));
    ante.getWorldPosition(_s); noMundo(ante, _q.setFromUnitVectors(mao.getWorldPosition(_x).sub(_s).normalize(), _y.copy(_w).sub(_s).normalize()));
    mao.quaternion.copy(ante.getWorldQuaternion(_q).invert().multiply(_mao)); mao.updateWorldMatrix(false, true);
  }

  // com a fração `k`: a clavícula gira `_r`, o ombro vai para `_g` e o cotovelo para `_f`
  _cotovelo({ a, b, teto, frente }, k) {
    _r.setFromAxisAngle(this.cima, frente * k); _g.copy(_s).sub(_c).applyQuaternion(_r).add(_c); _y.copy(_w).sub(_g); const d = Math.min(_y.length(), (a + b) * 0.999), x = (a * a - b * b + d * d) / (2 * d); _y.normalize();
    _f.copy(_p).applyQuaternion(_q.setFromAxisAngle(_u, teto * k)); _f.addScaledVector(_y, -_f.dot(_y)).setLength(Math.sqrt(Math.max(0, a * a - x * x))).addScaledVector(_y, x).add(_g);
  }

  // a menor distância entre a pele do braço e a do tronco com a fração `k`; a do braço pode encostar na roupa
  _folga(l, k) {
    this._cotovelo(l, k); let m = Infinity; const { tronco } = this; l.dobra = _y.copy(_w).sub(_f).angleTo(_m);
    for (const t of NO_BRACO) m = Math.min(m, tronco.folga(_t.lerpVectors(_g, _f, t)) - l.rBra); for (const t of NO_ANTE) m = Math.min(m, tronco.folga(_t.lerpVectors(_f, _w, t)) - l.rAn); return m;
  }
}
const noMundo = (osso, giro) => { osso.parent.getWorldQuaternion(_d); osso.quaternion.premultiply(_d2.copy(_d).invert().multiply(giro).multiply(_d)); osso.updateWorldMatrix(false, true); };

// contorno convexo de uma fatia dada em raios por rumo
function casco(R) {
  const N = R.length, passo = VOLTA / N, S = (k) => Math.sin(k * passo);
  return R.map((r0, k) => { let r = r0; for (let i = 1; i < N / 2; i++) for (let j = 1; i + j < N / 2; j++) { const a = R[(k - i + N) % N], b = R[(k + j) % N]; if (a && b) r = Math.max(r, a * b * S(i + j) / (a * S(i) + b * S(j))); } return r; });
}

// raio da pele em volta do osso, entre as juntas `a` e `b` da pose de origem: três em cada quatro vértices cabem nele
function raioDe(malhas, nome, a, b) {
  const eixo = b.clone().sub(a), L = eixo.length(), l = []; eixo.divideScalar(L);
  for (const s of malhas) { const { skinIndex: J, position: P } = s.geometry.attributes, j = s.skeleton.bones.findIndex((x) => x.name === nome); for (let i = 0; i < P.count; i++) { if (J.getX(i) !== j) continue; _p.fromBufferAttribute(P, i).applyMatrix4(s.bindMatrix).sub(a); const t = _p.dot(eixo); if (t > 0.2 * L && t < 0.8 * L) l.push(_p.addScaledVector(eixo, -t).length()); } }
  return l.sort((x, y) => x - y)[Math.floor(l.length * 0.75)] || 0;
}
