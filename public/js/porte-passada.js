/* Pés da corrida no chão do jogo: o quadril segue a onda do clipe com um ajuste só, e cada perna dobra ou estica para a
   sola do tênis tocar o piso no apoio. Roda uma vez por corpo, ao adaptar o clipe. */
import * as THREE from 'three';

const SOLTA = 0.35;   // altura do pé na referência, em fração do tornozelo ao chão, em que ele já não é puxado para o piso
const _m = new THREE.Matrix4(), S = new THREE.Vector3(), J = new THREE.Vector3(), T = new THREE.Vector3(), E = new THREE.Vector3(), eixo = new THREE.Vector3(), frente = new THREE.Vector3(), alvo = new THREE.Vector3(), lixo = new THREE.Vector3();
const qPai = new THREE.Quaternion(), qA = new THREE.Quaternion(), qF = new THREE.Quaternion(), qH = new THREE.Quaternion(), gira = new THREE.Quaternion();
const suave = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const giroDe = (m, q) => m.decompose(lixo, q, E);

/* Quanto o pé saiu do repouso na referência: 0 = apoiado. */
export function alturaDoPe(ref, mats, lado) {
  return Math.max(0, Math.min(...[`${lado}Foot`, `${lado}ToeBase`].filter((n) => ref.ossos.has(n)).map((n) => mats[ref.indice.get(n)].elements[13] - ref.ossos.get(n).pW.y)));
}

/* Sola mais baixa de um pé com o esqueleto em `mats`. */
function sola(apoio, tgt, mats, lado) {
  let baixo = Infinity;
  for (const p of apoio.pts) {
    if (!tgt.ordem[p.dom].nome.startsWith(lado) || p.classe !== 'pe') continue;
    let y = 0;
    for (let k = 0; k < p.j.length; k++) { const e = mats[p.j[k]].elements, q = p.q[k]; y += p.w[k] * (e[1] * q.x + e[5] * q.y + e[9] * q.z + e[13]); }
    if (y < baixo) baixo = y;
  }
  return baixo;
}

/* Um quadro: `quats` são as rotações locais do corpo (na ordem de `tgt`), já postas em `mats`; `altura` vem de alturaDoPe. */
export function assentaPe({ tgt, apoio, mats, quats, lado, altura, tornozelo }) {
  const [a, f, h] = ['UpLeg', 'Leg', 'Foot'].map((n) => tgt.indice.get(lado + n));
  const puxa = 1 - suave(altura / (SOLTA * tornozelo));
  if ([a, f, h].includes(undefined) || !puxa) return;
  const dy = puxa * (apoio.chaoPe + altura - sola(apoio, tgt, mats, lado));
  S.setFromMatrixPosition(mats[a]); J.setFromMatrixPosition(mats[f]); T.setFromMatrixPosition(mats[h]); alvo.copy(T); alvo.y += dy;
  const coxa = S.distanceTo(J), canela = J.distanceTo(T), d = Math.min(S.distanceTo(alvo), (coxa + canela) * 0.998);
  eixo.copy(alvo).sub(S).normalize(); frente.copy(J).sub(S); frente.addScaledVector(eixo, -frente.dot(eixo)).normalize();
  const x = (coxa * coxa - canela * canela + d * d) / (2 * d);
  giroDe(mats[tgt.indice.get(tgt.ordem[a].pai)], qPai); giroDe(mats[a], qA); giroDe(mats[f], qF); giroDe(mats[h], qH);
  const joelho = alvo.copy(S).addScaledVector(eixo, x).addScaledVector(frente, Math.sqrt(Math.max(0, coxa * coxa - x * x)));
  qA.premultiply(gira.setFromUnitVectors(lixo.copy(J).sub(S).normalize(), E.copy(joelho).sub(S).normalize()));
  qF.premultiply(gira.setFromUnitVectors(T.sub(J).normalize(), S.addScaledVector(eixo, d).sub(joelho).normalize()));
  quats[a].copy(qPai.invert()).multiply(qA); quats[f].copy(qA.invert()).multiply(qF); quats[h].copy(qF.invert()).multiply(qH);
}
