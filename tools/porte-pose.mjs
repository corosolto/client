/* Poseador offline do porte 3P: monta o esqueleto de referência com clipes da biblioteca, segura a arma onde a
   prancha mostra e devolve as rotações para tools/build-porte-pack.mjs gravar. Nada daqui roda no jogo. */
import * as THREE from 'three';

export const G = Math.PI / 180;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const Q = () => new THREE.Quaternion();
const X = V(1, 0, 0), Y = V(0, 1, 0), CM = 0.01;
export const suave = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
export const gira = (eixo, graus) => Q().setFromAxisAngle(eixo, graus * G);
/* Arma no corpo: cano `alt`° acima do horizonte, `lado`° para a esquerda do corpo, `rolo`° em torno do cano. */
export const arma = (alt, lado, rolo = 0) => Q().setFromEuler(new THREE.Euler(-alt * G, lado * G, rolo * G, 'YXZ'));

// mão no espaço do osso, em cm; os mesmos pontos que public/js/porte3p.js usa no jogo
export const PALMA_D = V(-2.824, 9.694, 2.912), PUNHO = V(0.95, -0.4, -6.6), PALMA_E = V(1.2, 8, 0.4);

const TORCE = { Right: [0, 50], Left: [-85, -20] };   // graus; faixa de reloading, idle-aiming e stop-walking
const FORA_DO_SETOR = 10;   // custo por grau: manda mais que o pulso, que sozinho leva o cotovelo para dentro do peito
const COTOVELO = 25;   // graus contra o repouso: até aqui o anel do cotovelo guarda o raio de quem está parado (PT30)
// quanto o pulso dobra e quanto torce (em torno dos dedos, +Y do osso) em relação ao repouso
function pulsoDe(q) {
  const t = Q().set(0, q.y, 0, q.w).normalize(), torce = 2 * Math.atan2(t.y, t.w) / G;
  return { dobra: q.angleTo(t) / G, torce: torce > 180 ? torce - 360 : torce < -180 ? torce + 360 : torce };
}
export class Boneco {
  constructor(doc) {
    const nos = new Map();
    for (const n of doc.getRoot().listNodes()) {
      const o = new THREE.Bone(); o.name = n.getName();
      o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); o.scale.fromArray(n.getScale());
      nos.set(n, o);
    }
    for (const [n, o] of nos) for (const f of n.listChildren()) o.add(nos.get(f));
    this.raiz = new THREE.Group();
    for (const o of nos.values()) if (!o.parent) this.raiz.add(o);
    this.ossos = new Map([...nos.values()].map((o) => [o.name, o]));
    this.repouso = new Map([...this.ossos].map(([n, o]) => [n, o.quaternion.clone()]));
  }
  o(nome) { return this.ossos.get(nome); }
  rot(nome) { return this.o(nome).getWorldQuaternion(Q()); }
  pos(nome) { return this.o(nome).getWorldPosition(V()); }
  /* clipe: Map "osso.canal" → (t) => array */
  poe(clipe, t, filtro = () => true) {
    for (const [chave, le] of clipe) {
      const i = chave.lastIndexOf('.'), osso = this.o(chave.slice(0, i)), canal = chave.slice(i + 1);
      if (osso && filtro(osso.name, canal)) osso[canal === 'rotation' ? 'quaternion' : 'position'].fromArray(le(t));
    }
    this.raiz.updateMatrixWorld(true);
  }
  orienta(nome, mundo) {
    const o = this.o(nome); o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(mundo)); o.updateMatrixWorld(true);
  }
  /* Braço de dois ossos até o punho: entre todos os giros do cotovelo em volta da linha ombro-punho fica o que
     menos quebra o pulso, com o cotovelo para baixo e a `abre` metros do lado do ombro (pesos por cm: `fecha`, `alto`).
     `vira`: graus que o tronco girou; o lado do ombro gira junto, para o cotovelo não entrar no colete.
     `setor`: [de, até] do cotovelo em graus, 0 para baixo e 90 para fora, como em tools/eval/lib/cotovelo.mjs. */
  braco(lado, punho, mao, { abre = 0.05, fecha = 1.5, alto = 4, vira = 0, setor = null } = {}) {
    const [A, F, H] = [`${lado}Arm`, `${lado}ForeArm`, `${lado}Hand`], S = this.pos(A);
    const a = S.distanceTo(this.pos(F)), b = this.pos(F).distanceTo(this.pos(H)), eixo = punho.clone().sub(S), fora = lado === 'Left' ? 1 : -1;
    const d = Math.min(eixo.length(), (a + b) * 0.985); eixo.normalize();
    const x = (a * a - b * b + d * d) / (2 * d), raio = Math.sqrt(Math.max(0, a * a - x * x)), alvo = S.clone().addScaledVector(eixo, d);
    const u = V(0, -1, 0).addScaledVector(eixo, eixo.y).normalize(), v = eixo.clone().cross(u);
    const qA = this.rot(A), qF = this.rot(F), dA = this.pos(F).sub(S).normalize(), dF = this.pos(H).sub(this.pos(F)).normalize(), solto = this.repouso.get(H);
    let melhor = null; const paraFora = V(fora, 0, 0).applyAxisAngle(Y, vira * G);
    const lateral = paraFora.clone().addScaledVector(eixo, -paraFora.dot(eixo)); lateral.addScaledVector(u, -lateral.dot(u)).normalize();
    const tenta = (g) => {
      const E = S.clone().addScaledVector(eixo, x).addScaledVector(u, raio * Math.cos(g * G)).addScaledVector(v, raio * Math.sin(g * G));
      const nA = Q().setFromUnitVectors(dA, E.clone().sub(S).normalize()).multiply(qA);
      const nF = Q().setFromUnitVectors(dF, alvo.clone().sub(E).normalize()).multiply(qF);
      const { dobra, torce } = pulsoDe(solto.clone().invert().multiply(nF.clone().invert().multiply(mao)));
      const giro = Math.atan2(Math.sin(g * G) * v.dot(lateral), Math.cos(g * G)) / G, sai = setor ? Math.max(0, setor[0] - giro, giro - setor[1]) : 0;
      const custo = dobra + 0.15 * Math.abs(torce) + fecha * Math.abs(E.clone().sub(S).dot(paraFora) - abre) * 100 + alto * Math.max(0, E.y - (S.y - 0.6 * a)) * 100 + FORA_DO_SETOR * sai;
      if (!melhor || custo < melhor.custo) melhor = { custo, nA, nF, dobra, torce, E, g, giro };
    };
    for (let g = -180; g < 180; g += 4) tenta(g);
    for (let p = 2; p > 0.05; p /= 2) { const { g } = melhor; tenta(g - p); tenta(g + p); }
    // o que o pulso torce além do que torce nos clipes da biblioteca vai para o antebraço
    const [t0, t1] = TORCE[lado], sobra = melhor.torce - Math.max(t0, Math.min(t1, melhor.torce));
    melhor.torce -= sobra; melhor.nF.premultiply(gira(alvo.clone().sub(melhor.E).normalize(), sobra));
    this.orienta(A, melhor.nA); this.orienta(F, melhor.nF);
    // a malha afina no cotovelo quando ele torce: o que passa de COTOVELO sobe para o braço, dentro da cava do colete
    const { torce } = pulsoDe(this.repouso.get(F).clone().invert().multiply(this.o(F).quaternion)), sobe = torce - Math.max(-COTOVELO, Math.min(COTOVELO, torce));
    if (sobe) { this.orienta(A, melhor.nA.premultiply(gira(melhor.E.clone().sub(S).normalize(), sobe))); this.orienta(F, melhor.nF); }
    this.orienta(H, mao);
    return { dobra: melhor.dobra, torce: melhor.torce, cotovelo: melhor.E, giro: melhor.giro, falta: S.distanceTo(punho) - d, sobe };
  }
  /* Leva o tornozelo a `alvo` com o pé na orientação `pe`, sem tirar o joelho do plano em que ele já dobra. */
  perna(lado, alvo, pe) {
    const [A, F, H] = [`${lado}UpLeg`, `${lado}Leg`, `${lado}Foot`], S = this.pos(A), J = this.pos(F), T = this.pos(H);
    const a = S.distanceTo(J), b = J.distanceTo(T), eixo = alvo.clone().sub(S), falta = eixo.length() - (a + b) * 0.998, d = Math.min(eixo.length(), (a + b) * 0.998);
    eixo.normalize();
    const x = (a * a - b * b + d * d) / (2 * d), frente = J.clone().sub(S); frente.addScaledVector(eixo, -frente.dot(eixo)).normalize();
    const E = S.clone().addScaledVector(eixo, x).addScaledVector(frente, Math.sqrt(Math.max(0, a * a - x * x)));
    const nA = Q().setFromUnitVectors(J.clone().sub(S).normalize(), E.clone().sub(S).normalize()).multiply(this.rot(A));
    const nF = Q().setFromUnitVectors(T.sub(J).normalize(), S.clone().addScaledVector(eixo, d).sub(E).normalize()).multiply(this.rot(F));
    this.orienta(A, nA); this.orienta(F, nF); this.orienta(H, pe);
    return Math.max(0, falta);
  }
  /* Punho da arma em `grip` (mundo) com a orientação `q`; a mão direita vai junto pela pegada. */
  direita(q, grip, pegada, opts) {
    const mao = q.clone().multiply(pegada.clone().invert());
    const punho = grip.clone().sub(PALMA_D.clone().multiplyScalar(CM).applyQuaternion(mao)).add(PUNHO.clone().multiplyScalar(CM).applyQuaternion(q));
    this.gun = { q: q.clone(), p: grip.clone() };
    return this.braco('Right', punho, mao, opts);
  }
  /* Palma esquerda num ponto da arma (metros, espaço dela) com a orientação `naArma` relativa à arma. */
  esquerda(ponto, naArma, opts) {
    const mao = this.gun.q.clone().multiply(naArma), alvo = ponto.clone().applyQuaternion(this.gun.q).add(this.gun.p);
    return this.braco('Left', alvo.sub(PALMA_E.clone().multiplyScalar(CM).applyQuaternion(mao)), mao, opts);
  }
  /* A mesma coisa com uma pegada medida (`{ punho, giro }` em cm no espaço da arma): a arma em `p` com o giro `q`. */
  segura(q, p, pega, opts) { this.gun = { q: q.clone(), p: p.clone() }; return this.naArma('Right', pega, opts); }
  naArma(lado, { punho, giro }, opts) {
    return this.braco(lado, V(...punho).multiplyScalar(CM).applyQuaternion(this.gun.q).add(this.gun.p), this.gun.q.clone().multiply(Q().set(...giro).normalize()), opts);
  }
}

export function media(qs) {
  const s = new THREE.Vector4(), r = qs[0];
  for (const q of qs) { const k = q.dot(r) < 0 ? -1 : 1; s.x += q.x * k; s.y += q.y * k; s.z += q.z * k; s.w += q.w * k; }
  return Q().set(s.x, s.y, s.z, s.w).normalize();
}
export const EIXOS = { X, Y };
