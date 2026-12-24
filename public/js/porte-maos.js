/* Mãos fechadas na arma em 3ª pessoa: os dedos não têm osso, então a forma entra por alvos de forma na malha. */
import * as THREE from 'three';

const suave = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/* Mão do mandrake no espaço do osso, em cm (origem no punho, +Y dedos, +Z palma): juntas de cada dedo, medidas nos anéis
   de aresta da malha. Cada dedo: [x, y] de nó, meio, ponta e fim. Ângulos em graus por junta: a pose fixa do fuzil; `pente` é a
   mão em volta do carregador, com o polegar do outro lado (video/tira-recarga.png, 1000 ms). */
const MAOS = {
  Right: { sinal: 1, polegar: [[4.4, 3.0], [5.7, 6.2], [6.7, 9.3]], corte: 3.35, web: 5.0,
    dedos: [[[1.7, 7.4], [1.6, 11.3], [1.2, 14.3]], [[-1.0, 7.6], [-1.1, 12.5], [-1.4, 15.3]], [[-3.3, 7.2], [-3.6, 11.2], [-3.9, 14.0]], [[-5.2, 6.2], [-5.7, 9.7], [-6.1, 11.7]]],
    pose: [[-1, 3, 3, 16], [18, 88, 58, 16], [13, 80, 57, 11], [10, 76, 40, 6]], gatilho: [-8, 30, 50, 28], poseDedao: [62, 30, -22, 14, -14] },
  Left: { sinal: -1, polegar: [[-4.4, 6.0], [-5.7, 9.0], [-6.6, 12.1]], corte: -3.6, web: 8.0,
    dedos: [[[-2.3, 10.4], [-1.9, 14.2], [-1.5, 17.7]], [[0.5, 10.7], [0.9, 15.0], [1.1, 18.3]], [[2.9, 10.3], [3.3, 14.4], [3.7, 16.9]], [[4.9, 9.2], [5.5, 12.5], [5.8, 14.6]]],
    pose: [[62, 44, 26], [66, 46, 28], [68, 48, 30], [70, 48, 30]], poseDedao: [-6, -30, 0],
    pente: { pose: [[-3, 53, 44, -16], [7, 60, 68, -3], [20, 60, 16, -7], [1, 53, 35, 3]], poseDedao: [-30, 30, 0, 10, 0] } },
};
const RAIO_JUNTA = 0.9;   // cm: a dobra se espalha pelo anel de arestas em vez de quebrar numa linha
const _q = new THREE.Quaternion(), _eixo = new THREE.Vector3(), _piv = new THREE.Vector3();
const gira = (p, n, px, py, pz, eixo, ang) => { if (Math.abs(ang) < 1e-5) return; _q.setFromAxisAngle(eixo, ang); _piv.set(px, py, pz); p.sub(_piv).applyQuaternion(_q).add(_piv); n.applyQuaternion(_q); };

/* Fecha a mão inteira ou só leva o indicador ao gatilho; o quarto ângulo dele o gira para baixo. Devolve true se mexeu no vértice. */
function fechaVertice(m, p, n, soGatilho) {
  const g = Math.PI / 180, x0 = p.x, y0 = p.y, S = m.sinal;
  const [d0, d1, d2] = m.polegar, lado = S * (x0 - m.corte - (d1[0] - d0[0]) * 0.12 * Math.max(0, (m.web - y0) / 3));
  if (lado > 0 && y0 > d0[1] - 1.5 && y0 < d2[1] + 1) {
    if (soGatilho) return false;
    const w = suave((y0 - d0[1] + 1.5) / 3) * suave(lado / 0.8), wi = suave((y0 - d1[1] + RAIO_JUNTA) / (2 * RAIO_JUNTA));
    const [vira, abre, meio, dobra = 0, ponta = 0] = m.poseDedao;
    gira(p, n, d1[0], d1[1], 2.6, _eixo.set(1, 0, 0), ponta * g * wi);
    gira(p, n, d1[0], d1[1], 2.6, _eixo.set(0, S, 0), -meio * g * wi);
    gira(p, n, d0[0], d0[1], 1.2, _eixo.set(0, S, 0), -vira * g * w);
    gira(p, n, d0[0], d0[1], 1.2, _eixo.set(0, 0, S), abre * g * w);
    gira(p, n, d0[0], d0[1], 1.2, _eixo.set(1, 0, 0), dobra * g * w);
    return true;
  }
  let melhor = -1, dist = Infinity;
  m.dedos.forEach(([a, , c], i) => { const k = Math.max(0, Math.min(1.4, (y0 - a[1]) / (c[1] - a[1]))), d = Math.abs(x0 - a[0] - (c[0] - a[0]) * k); if (d < dist) { dist = d; melhor = i; } });
  const dedo = m.dedos[melhor], ang = soGatilho ? m.gatilho : m.pose[melhor];
  if (y0 < dedo[0][1] - RAIO_JUNTA * 1.4 || (soGatilho && melhor !== 0)) return false;
  for (let j = 2; j >= 0; j--) {
    const [jx, jy] = dedo[j], r = j ? RAIO_JUNTA : RAIO_JUNTA * 1.4;
    gira(p, n, jx, jy, j ? 0.2 : 0, _eixo.set(1, 0, 0), ang[j] * g * suave((y0 - jy + r) / (2 * r)));
  }
  if (ang[3]) gira(p, n, dedo[0][0], dedo[0][1], 0, _eixo.set(0, 0, 1), ang[3] * g * suave((y0 - dedo[0][1] + RAIO_JUNTA) / (2 * RAIO_JUNTA)));
  return true;
}

/* Alvos de forma, sem mexer na malha nem no esqueleto: `mao_*` fecha a mão, `gatilho` leva o
   indicador direito de esticado ao gatilho e `pente_Left` substitui `mao_Left` enquanto a mão segura o pente. */
const ALVOS = [['mao_Right', 'Right', false], ['mao_Left', 'Left', false], ['gatilho', 'Right', true], ['pente_Left', 'Left', false, 'pente']];
const _comAlvos = new WeakMap();   // os corpos do mesmo personagem dividem a malha: os alvos vão numa cópia que usa os mesmos vértices
export function morfaMaos(malha) {
  const geo = malha.geometry;
  if (!_comAlvos.has(geo)) {
    const P = geo.attributes.position, N = geo.attributes.normal, J = geo.attributes.skinIndex, W = geo.attributes.skinWeight, GET = ['getX', 'getY', 'getZ', 'getW'];
    const pos = [], nor = [], p = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3(), on = new THREE.Vector3();
    for (const [nome, lado, soGatilho, pose] of ALVOS) {
      const j = malha.skeleton.bones.findIndex((b) => b.name === `${lado}Hand`), m = { ...MAOS[lado], ...MAOS[lado][pose] };
      const ida = malha.skeleton.boneInverses[j].clone().multiply(malha.bindMatrix), cm = escalaCm(malha, j); ida.premultiply(new THREE.Matrix4().makeScale(cm, cm, cm));
      const volta = ida.clone().invert(), nIda = new THREE.Matrix3().getNormalMatrix(ida), nVolta = new THREE.Matrix3().getNormalMatrix(volta);
      const dp = new Float32Array(P.count * 3), dn = new Float32Array(P.count * 3); let tocados = 0;
      for (let i = 0; i < P.count; i++) {
        let w = 0; for (let k = 0; k < 4; k++) if (J[GET[k]](i) === j) w += W[GET[k]](i);
        if (w < 0.5) continue;
        p.fromBufferAttribute(P, i); o.copy(p); p.applyMatrix4(ida); n.fromBufferAttribute(N, i); on.copy(n); n.applyMatrix3(nIda).normalize();
        if (!fechaVertice(m, p, n, soGatilho)) continue;
        tocados++; p.applyMatrix4(volta).sub(o).toArray(dp, i * 3); n.applyMatrix3(nVolta).normalize().sub(on).toArray(dn, i * 3);
        // os alvos somam: o do gatilho vale a diferença para o indicador já esticado de `mao_Right`
        if (soGatilho) for (let k = i * 3; k < i * 3 + 3; k++) { dp[k] -= pos[0].array[k]; dn[k] -= nor[0].array[k]; }
      }
      const a = new THREE.Float32BufferAttribute(dp, 3), b = new THREE.Float32BufferAttribute(dn, 3); a.name = b.name = nome; pos.push(a); nor.push(b); a.tocados = tocados;
    }
    const g = Object.assign(new THREE.BufferGeometry(), { name: geo.name, attributes: geo.attributes, index: geo.index, groups: geo.groups, boundingBox: geo.boundingBox, boundingSphere: geo.boundingSphere, userData: geo.userData });
    g.morphAttributes = { position: pos, normal: nor }; g.morphTargetsRelative = true; _comAlvos.set(geo, g);
  }
  malha.geometry = _comAlvos.get(geo); malha.updateMorphTargets();
  return malha;
}
// metros de jogo por unidade do osso, em cm
const escalaCm = (malha, j) => { malha.updateWorldMatrix(true, true); return 100 * new THREE.Vector3().setFromMatrixScale(malha.skeleton.bones[j].matrixWorld).x; };
