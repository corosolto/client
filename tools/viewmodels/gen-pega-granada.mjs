#!/usr/bin/env node
/* Resolve a pega das três granadas no pacote real e grava GRANADA em public/js/data/vmmao.js.
     node tools/viewmodels/gen-pega-granada.mjs --glb=<pasta com grenade.glb>
   A peça atravessa a palma, com o detonador do lado do polegar; cada junta fecha até a pele encostar. */
import { readFile, writeFile } from 'node:fs/promises';
import { carregar, THREE } from './prep/vmpose.mjs';

const { Vector3: V, Quaternion: Q, Matrix4: M4 } = THREE;
const pasta = process.argv.find((a) => a.startsWith('--glb='))?.slice(6);
if (!pasta) { console.error('uso: --glb=<pasta com grenade.glb>'); process.exit(2); }
// Medidas do pacote em cm: raio, centro do corpo no eixo da peça e meia altura (sem ela = esfera).
export const PECAS = {
  he: { no: 'UTILITY_HE', raio: 3.2, centro: -3.4, inclina: 18, z: -0.9 },
  flash: { no: 'UTILITY_FLASH', raio: 2.45, centro: -0.4, meia: 6.8, inclina: 45, z: -0.1 },
  smoke: { no: 'UTILITY_SMOKE', raio: 3.2, centro: -0.4, meia: 6.8, inclina: 45, z: -0.1 },
};
const PALMA_X = -11, CEDE = 0.45, APERTO = 0.12, GRAU = Math.PI / 180;
const pose = await carregar(`${pasta}/grenade.glb`), I = (n) => pose.byName.get(n);
const mundo = (aj) => pose.mundo(pose.local('idle', 0, (trs) => {
  for (const [n, q] of Object.entries(aj)) trs[I(n)].r = new Q(...q).multiply(new Q(...trs[I(n)].r)).toArray();
}));
const giroDe = (m) => { const q = new Q(); m.decompose(new V(), q, new V()); return q; };
const repouso = mundo({}), mao = repouso[I('hand_r')], naMao = mao.clone().invert();
const lugar = (w, n) => new V().setFromMatrixPosition(w[I(n)]).applyMatrix4(naMao);

function pele(w, filtro) {
  const saida = {};
  for (const n of pose.nodes) {
    if (!n.getMesh() || !n.getSkin() || !/Glove|SK_Hand/i.test(n.getName())) continue;
    const ibm = n.getSkin().getInverseBindMatrices().getArray(), ossos = n.getSkin().listJoints();
    const mats = ossos.map((j, k) => naMao.clone().multiply(w[pose.index.get(j)]).multiply(new M4().fromArray(ibm, k * 16)));
    for (const prim of n.getMesh().listPrimitives()) {
      const [P, J, W] = ['POSITION', 'JOINTS_0', 'WEIGHTS_0'].map((a) => prim.getAttribute(a)), p = [], j = [], peso = [];
      for (let k = 0; k < P.getCount(); k += 1) {
        P.getElement(k, p); J.getElement(k, j); W.getElement(k, peso);
        const dono = ossos[j[peso.indexOf(Math.max(...peso))]].getName();
        if (!filtro.test(dono)) continue;
        const v = new V();
        peso.forEach((x, q) => { if (x > 0) v.addScaledVector(new V(...p).applyMatrix4(mats[j[q]]), x); });
        (saida[dono] ||= []).push(v);
      }
    }
  }
  return saida;
}

function resolver({ raio, centro, meia, inclina, z }) {
  const aj = {}, eixo = new V(-Math.sin(inclina * GRAU), 0, Math.cos(inclina * GRAU)), lado = eixo.clone().cross(new V(0, 1, 0)).normalize();
  const R = new Q().setFromRotationMatrix(new M4().makeBasis(lado, eixo, lado.clone().cross(eixo))), C = new V(PALMA_X, -2, z);
  const longe = (v) => {
    const d = v.clone().sub(C), s = d.dot(eixo);
    if (!meia) return d.length();
    return Math.abs(s) > meia + 0.3 ? 99 : d.addScaledVector(eixo, -s).length();
  };
  const fixa = Object.values(pele(repouso, /^hand_r$|(index|middle|ring|pinky)_01_r/)).flat();
  while (C.y > -12 && !fixa.every((v) => longe(v) >= raio - CEDE)) C.y -= 0.1;
  const girar = (osso, graus, e) => {
    const pai = giroDe(mundo(aj)[pose.parent[I(osso)]]), q = new Q().setFromAxisAngle(e.clone().applyQuaternion(giroDe(mao)), graus * GRAU);
    aj[osso] = pai.clone().invert().multiply(q).multiply(pai).multiply(new Q(...(aj[osso] || [0, 0, 0, 1]))).toArray();
  };
  for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (const j of [1, 2, 3]) {
    const osso = `${f}_0${j}_r`, polegar = f === 'thumb', so = new RegExp(`^${osso}$`), w = mundo(aj);
    const [a, b, c] = [1, 2, 3].map((q) => lugar(repouso, `${f}_0${q}_r`));
    let e = b.clone().sub(a).cross(c.clone().sub(b));
    if (polegar) {   // o polegar não dobra num plano só: fecha na direção da peça
      const de = lugar(w, osso), pts = pele(w, /thumb_03_r/).thumb_03_r;
      const ate = j < 3 ? lugar(w, `${f}_0${j + 1}_r`) : pts.reduce((s, v) => s.add(v), new V()).multiplyScalar(1 / pts.length);
      const alvo = C.clone();
      if (meia) alvo.addScaledVector(eixo, Math.max(-meia, Math.min(meia, de.clone().sub(C).dot(eixo))));
      e = ate.sub(de).cross(alvo.sub(de));
    }
    e.normalize();
    const [min, max] = j > 1 ? [-45, 65] : polegar ? [-45, 30] : [-30, 45];
    let melhor = null, reserva = null;
    for (let g = min; g <= max; g += 3) {
      delete aj[osso];
      girar(osso, g, e);
      const q = mundo(aj);
      let d = Math.min(...pele(q, so)[osso].map(longe));
      if (j < 3) d = Math.min(d, longe(lugar(q, `${f}_0${j + 1}_r`)) - (polegar ? 1.9 : 1));
      if (!reserva || d > reserva.d) reserva = { g, d };
      if (d >= raio - APERTO) melhor = { g, d }; else if (melhor) break;
    }
    delete aj[osso];
    girar(osso, (melhor || reserva).g, e);
  }
  return { peca: { p: C.sub(new V(0, centro, 0).applyQuaternion(R)).toArray(), q: R.toArray() }, dedos: aj };
}

const n4 = (l) => `[${l.map((x) => +x.toFixed(4)).join(', ')}]`;
const texto = Object.entries(PECAS).map(([tipo, p]) => {
  const { peca, dedos } = resolver(p);
  return `  ${tipo}: {\n    peca: { p: ${n4(peca.p)}, q: ${n4(peca.q)} },\n    dedos: {\n${Object.entries(dedos).map(([o, q]) => `      ${o}: ${n4(q)},`).join('\n')}\n    },\n  },`;
}).join('\n');
const alvo = new URL('../../public/js/data/vmmao.js', import.meta.url), antes = await readFile(alvo, 'utf8');
const novo = antes.replace(/(export const GRANADA = Object\.freeze\(\{\n)[\s\S]*?(\}\);)/, (_, a, b) => `${a}${texto}\n${b}`);
await writeFile(alvo, novo);
console.log(novo === antes ? 'sem mudança' : 'vmmao.js atualizado');
