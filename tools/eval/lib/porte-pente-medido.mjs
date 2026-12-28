/* O pente que sai da arma na recarga em 3ª pessoa, medido em cm no espaço dela. Quem usa: porte-longas-check.mjs (AL10 a AL12). `k` vem de medidas(). */
import { BATIDAS } from '../../../public/js/porte-recarga.js';
import { DT } from './porte-corpo.mjs';

const faces = (k, malha, geo) => { const m = k.inv().multiply(malha.matrixWorld), l = []; for (let i = 0; i < geo.index.count; i += 3) l.push([0, 1, 2].map((q) => k.cm(k.V().fromBufferAttribute(geo.attributes.position, geo.index.getX(i + q)), m))); return l; };
const espalha = (l) => l.flatMap(([a, b, d]) => { const N = Math.min(24, 1 + Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(d)))), p = []; for (let u = 0; u <= N; u++) for (let v = 0; v <= N - u; v++) p.push(a.clone().multiplyScalar(1 - (u + v) / N).addScaledVector(b, u / N).addScaledVector(d, v / N)); return p; });

/* Roda uma recarga de `D` segundos. null se nenhum pente sai da arma. */
export function recarregaMedindo({ c, THREE }, k, D) {
  const p = c.porte?.pente; if (!p) return null;
  k.anda(150); const pente = espalha(faces(k, p.malha, p.pente.geometry)), resto = []; k.gun.traverse((o) => { if (o.isMesh && o.visible) resto.push(...espalha(faces(k, o, o === p.malha ? p.sem : o.geometry))); });
  const caixa = new THREE.Box3().setFromPoints(pente), meio = caixa.getCenter(k.V());
  // metade de fora: a que aparece embaixo da arma, ou em cima quando o pente entra por cima
  const cima = c.porte.pega.eixo.y > 0, fora = caixa.clone().expandByScalar(-0.3); fora[cima ? 'min' : 'max'].y = meio.y;
  const sobra = resto.filter((q) => fora.containsPoint(q)).length / pente.filter((q) => (cima ? q.y > meio.y : q.y < meio.y)).length;
  const lugar = (malha) => k.cm(p.meio.clone().applyMatrix4(malha.matrixWorld)), r = { sobra, maos: [], pulos: [], cai: 0, peito: Infinity }; let antes = null, caiu = false, t = 0;
  const S = k.corpo.geometry.attributes.skinIndex, W = k.corpo.geometry.attributes.skinWeight, tronco = ['Spine', 'Spine1', 'Spine2', 'Spine01', 'Spine02'].map((n) => k.corpo.skeleton.bones.indexOf(k.osso(n))).filter((j) => j >= 0), T = []; for (let i = 0; i < S.count; i++) if (tronco.includes(S.getX(i)) && W.getX(i) > 0.6) T.push(i);
  c.reload(D); k.anda(Math.round(D / DT) - 2, 0, { cada: () => {
    t += DT; const b = t / D * BATIDAS.total, agora = p.vazia ? (p.pente.visible ? p.pente : null) : p.malha;
    if (agora && antes && antes.dono !== agora) r.pulos.push(antes.lugar.distanceTo(lugar(agora)));
    if ((b > BATIDAS.agarra + 0.05 && b < BATIDAS.sai) || (b > BATIDAS.encaixa && b < BATIDAS.solta - 0.02)) r.maos.push(Math.max(...k.PONTAS.Left.map((i) => k.perto(k.naArma(i), pente))));
    if (p.queda && !caiu) { caiu = true; const m = k.gun.matrixWorld, q = p.queda.p; for (const s of resto) { const w = s.clone().divideScalar(100 * k.gun.scale.x).applyMatrix4(m); if (Math.hypot(w.x - q.x, w.z - q.z) < 0.03) r.cai = Math.max(r.cai, 100 * (q.y - w.y)); } }
    if (c.porte._mao.pente > 0.6 && c.porte._mao.solto < 0.3) { const inv = c.group.matrixWorld.clone().invert(), L = (n) => k.lugar(n).applyMatrix4(inv), cot = L('LeftForeArm'), pul = L('LeftHand'), pele = T.map((i) => k.mundo(i).applyMatrix4(inv)); for (const f of [0, 0.35, 0.7]) { const q = cot.clone().lerp(pul, f), frente = Math.max(-1, ...pele.filter((v) => Math.hypot(v.x - q.x, v.y - q.y) < 0.05).map((v) => v.z)); r.peito = Math.min(r.peito, 100 * (q.z - frente)); } }
    antes = agora && { dono: agora, lugar: lugar(agora) };
  } });
  return r;
}
