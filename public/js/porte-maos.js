/* Mãos fechadas na arma em 3ª pessoa: os dedos não têm osso, então a forma entra por alvos de forma na malha. */
import * as THREE from 'three';

const suave = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/* Mão do mandrake no espaço do osso, em cm (origem no punho, +Y dedos, +Z palma): juntas de cada dedo, medidas nos anéis
   de aresta da malha. Cada dedo: [x, y] de nó, meio, ponta e fim. Ângulos em graus por junta: a pose fixa do fuzil; `pente` é a
   mão em volta do carregador, com o polegar do outro lado (video/tira-recarga.png, 1000 ms). */
const MAOS = {
  Right: { sinal: 1, polegar: [[4.4, 3.0], [5.7, 6.2], [6.7, 9.3]], corte: 3.35, web: 5.0,
    dedos: [[[1.7, 7.4], [1.6, 11.3], [1.2, 14.3]], [[-1.0, 7.6], [-1.1, 12.5], [-1.4, 15.3]], [[-3.3, 7.2], [-3.6, 11.2], [-3.9, 14.0]], [[-5.2, 6.2], [-5.7, 9.7], [-6.1, 11.7]]],
    pose: [[-4, 4, 3, 14], [29, 90, 46, -3], [27, 82, 45, -3], [5, 65, 33, -3]], gatilho: [-8, 24, 21, 19], poseDedao: [62, 30, -22, 14, -14] },
  Left: { sinal: -1, polegar: [[-4.4, 6.0], [-5.7, 9.0], [-6.6, 12.1]], corte: -3.6, web: 8.0,
    dedos: [[[-2.3, 10.4], [-1.9, 14.2], [-1.5, 17.7]], [[0.5, 10.7], [0.9, 15.0], [1.1, 18.3]], [[2.9, 10.3], [3.3, 14.4], [3.7, 16.9]], [[4.9, 9.2], [5.5, 12.5], [5.8, 14.6]]],
    pose: [[62, 44, 26], [66, 46, 28], [68, 48, 30], [70, 48, 30]], poseDedao: [-6, -30, 0],
    pente: { pose: [[-3, 53, 44, -16], [7, 60, 68, -3], [20, 60, 16, -7], [1, 53, 35, 3]], poseDedao: [-30, 30, 0, 10, 0] } },
};
/* Os mesmos quatro alvos em volta da pistola, da faca e da granada (`null` = alvo vazio). `mao_Left` é a mão de apoio, em guarda
   ou no pino; `pente_Left` é a mão fechada: em volta do pente ou o punho de quem corre. */
const PUNHO_FECHADO = { pose: [[80, 90, 50, 0], [82, 92, 52, 0], [84, 92, 52, 0], [84, 88, 50, 0]], poseDedao: [80, 0, 30, 30, 20] };
const CONJUNTOS = {
  fuzil: {},
  dollynho: { luvas: true },
  pistol: { mao_Right: { pose: [[8, 6, 4, -8], [8, 70, 41, 18], [0, 66, 38, 18], [0, 51, 26, 8]], poseDedao: [95, 53, -40, 69, -60] }, gatilho: { gatilho: [-14, 69, 19, 0] },
    mao_Left: { pose: [[17, 70, 37, 2], [35, 46, 65, 4], [39, 37, 50, 18], [22, 58, 17, 17]], poseDedao: [-60, -28, -20, -12, -30] }, pente_Left: { pose: [[5, 88, 45, 0], [8, 88, 45, 0], [12, 86, 45, 0], [16, 80, 45, 0]], poseDedao: [60, 10, -22, 14, -14] } },
  knife: { mao_Right: { pose: [[2, 95, 55, 0], [6, 100, 60, 0], [10, 100, 60, 0], [8, 85, 45, 0]], poseDedao: [7, 36, -3, 24, -28] }, gatilho: null,
    mao_Left: { pose: [[15, 20, 12, 0], [18, 24, 14, 0], [20, 26, 16, 0], [22, 28, 16, 0]], poseDedao: [0, 10, 0, 0, 0] }, pente_Left: PUNHO_FECHADO },
  granada: { mao_Right: { pose: [[0, 85, 23, 0], [0, 90, 21, 0], [0, 60, 44, 0], [0, 32, 18, -6]], poseDedao: [-21, 30, -4, 25, -4] }, gatilho: null,
    mao_Left: { pose: [[30, 45, 25, 0], [38, 50, 28, 0], [42, 52, 28, 0], [44, 52, 28, 0]], poseDedao: [25, 10, 0, 10, 0] }, pente_Left: PUNHO_FECHADO },
};
CONJUNTOS.pistolaCorre = { ...CONJUNTOS.pistol, pente_Left: PUNHO_FECHADO };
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

// A luva tem três dedos inteiros e um polegar lateral. O arco parte da base dos dedos em cm no espaço da mão.
function fechaLuva(p, n, direita) {
  const base = direita ? 15 : 18;
  if (p.y <= base || (direita ? p.x : -p.x) > 9) return false;
  const raio = direita ? 4.8 : 6;
  const ang = (p.y - base) / raio;
  const r = raio - p.z;
  p.y = base + r * Math.sin(ang);
  p.z = raio - r * Math.cos(ang);
  n.applyAxisAngle(_eixo.set(1, 0, 0), ang);
  return true;
}

/* Alvos de forma, sem mexer na malha nem no esqueleto: `mao_*` fecha a mão, `gatilho` leva o
   indicador direito de esticado ao gatilho e `pente_Left` substitui `mao_Left` enquanto a mão segura o pente. */
// Sem indicador articulado ou troca de pente no porte do mascote, o gatilho seria nulo e o pente duplicaria a esquerda.
const ALVOS_LUVA = [['mao_Right', 'Right', false], ['mao_Left', 'Left', false]];
const ALVOS = [...ALVOS_LUVA, ['gatilho', 'Right', true], ['pente_Left', 'Left', false, 'pente']];
const _comAlvos = new WeakMap(), _crua = new WeakMap();   // os corpos do mesmo personagem dividem a malha: os alvos vão numa cópia que usa os mesmos vértices
export function morfaMaos(malha, conjunto = 'fuzil') {
  const geo = _crua.get(malha.geometry) || malha.geometry, C = CONJUNTOS[conjunto];
  if (!_comAlvos.has(geo)) _comAlvos.set(geo, new Map());
  const prontas = _comAlvos.get(geo);
  if (!prontas.has(conjunto)) {
    const P = geo.attributes.position, N = geo.attributes.normal, J = geo.attributes.skinIndex, W = geo.attributes.skinWeight, GET = ['getX', 'getY', 'getZ', 'getW'];
    const pos = [], nor = [], p = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3(), on = new THREE.Vector3();
    for (const [nome, lado, soGatilho, pose] of C.luvas ? ALVOS_LUVA : ALVOS) {
      const j = malha.skeleton.bones.findIndex((b) => b.name === `${lado}Hand`), m = { ...MAOS[lado], ...MAOS[lado][pose], ...C[nome] };
      const ida = malha.skeleton.boneInverses[j].clone().multiply(malha.bindMatrix), cm = escalaCm(malha, j); ida.premultiply(new THREE.Matrix4().makeScale(cm, cm, cm));
      const volta = ida.clone().invert(), nIda = new THREE.Matrix3().getNormalMatrix(ida), nVolta = new THREE.Matrix3().getNormalMatrix(volta);
      const dp = new Float32Array(P.count * 3), dn = new Float32Array(P.count * 3); let tocados = 0;
      for (let i = 0; i < P.count; i++) {
        let w = 0; for (let k = 0; k < 4; k++) if (J[GET[k]](i) === j) w += W[GET[k]](i);
        if (w < 0.5 || C[nome] === null) continue;
        p.fromBufferAttribute(P, i); o.copy(p); p.applyMatrix4(ida); n.fromBufferAttribute(N, i); on.copy(n); n.applyMatrix3(nIda).normalize();
        if (!(C.luvas ? fechaLuva(p, n, lado === 'Right') : fechaVertice(m, p, n, soGatilho))) continue;
        tocados++; p.applyMatrix4(volta).sub(o).toArray(dp, i * 3); n.applyMatrix3(nVolta).normalize().sub(on).toArray(dn, i * 3);
        // os alvos somam: o do gatilho vale a diferença para o indicador já esticado de `mao_Right`
        if (soGatilho) for (let k = i * 3; k < i * 3 + 3; k++) { dp[k] -= pos[0].array[k]; dn[k] -= nor[0].array[k]; }
      }
      const a = new THREE.Float32BufferAttribute(dp, 3), b = new THREE.Float32BufferAttribute(dn, 3); a.name = b.name = nome; pos.push(a); nor.push(b); a.tocados = tocados;
    }
    const g = Object.assign(new THREE.BufferGeometry(), { name: geo.name, attributes: geo.attributes, index: geo.index, groups: geo.groups, boundingBox: geo.boundingBox, boundingSphere: geo.boundingSphere, userData: geo.userData });
    g.morphAttributes = { position: pos, normal: nor }; g.morphTargetsRelative = true; prontas.set(conjunto, g); _crua.set(g, geo);
  }
  malha.geometry = prontas.get(conjunto); malha.updateMorphTargets();
  return malha;
}
// metros de jogo por unidade do osso, em cm
const escalaCm = (malha, j) => { malha.updateWorldMatrix(true, true); return 100 * new THREE.Vector3().setFromMatrixScale(malha.skeleton.bones[j].matrixWorld).x; };
