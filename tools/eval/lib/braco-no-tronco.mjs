/* Quanto do braço (malha com pele, não osso) está dentro da casca de tronco e colete. Um ponto está dentro quando a casca o envolve: número de voltas
   (soma dos ângulos sólidos dos triângulos do tronco sobre 4π) acima de meia volta, que aguenta casca aberta na cava, no pescoço e na frente do colete.
   Devolve, por lado, o ponto mais fundo em cm até a pele do tronco e a parte da área de braço e antebraço que está dentro, em %. */
const TRONCO = /^(Hips|Spine|neck|LeftShoulder|RightShoulder)/, BRACO = /^(Left|Right)(Arm|ForeArm)$/, PASSO = 0.025;
export function bracoNoTronco({ THREE, c }) {
  const V = () => new THREE.Vector3(), malhas = [], lado = ['Left', 'Right'];
  c.model.traverse((s) => { if (!s.isSkinnedMesh || !s.visible) return;
    const { skinIndex: J, skinWeight: W, position: P } = s.geometry.attributes, I = s.geometry.index, dono = new Int32Array(P.count), usa = new Set(), tronco = [], braco = [];
    const nomes = s.skeleton.bones.map((b) => b.name); for (let i = 0; i < P.count; i++) { let w = -1; for (const g of ['X', 'Y', 'Z', 'W']) { const x = W[`get${g}`](i); if (x > w) { w = x; dono[i] = J[`get${g}`](i); } } }
    const presa = (i) => ['X', 'Y', 'Z', 'W'].reduce((s, g) => s + (/Arm|Hand/.test(nomes[J[`get${g}`](i)]) ? 0 : W[`get${g}`](i)), 0);
    for (let t = 0; t < I.count; t += 3) { const v = [I.getX(t), I.getX(t + 1), I.getX(t + 2)], quem = v.map((i) => nomes[dono[i]]), b = quem.filter((n) => BRACO.test(n)), tr = quem.filter((n) => TRONCO.test(n));
      if (tr.length >= 2) tronco.push(v); else if (b.length >= 2) braco.push([v, lado.indexOf(BRACO.exec(b[0])[1]), v.every((i) => presa(i) < 0.02)]); else continue; v.forEach((i) => usa.add(i)); }
    malhas.push({ s, usa: [...usa], tronco: feixes(tronco, P), braco, pos: new Float64Array(P.count * 3) }); });
  const grupos = malhas.flatMap(({ tronco, pos }) => tronco.map((l) => ({ l, pos, T: new Float64Array(l.length * 9), c: V(), n: V(), r: 0 })));
  return () => {
    c.group.updateWorldMatrix(true, true); const p = V(), a = V(), b = V(), d = V(), q = V(), casca = new THREE.Box3();
    for (const { s, usa, pos } of malhas) for (const i of usa) { s.getVertexPosition(i, p).applyMatrix4(s.matrixWorld); pos[3 * i] = p.x; pos[3 * i + 1] = p.y; pos[3 * i + 2] = p.z; }
    for (const g of grupos) { const { l, pos, T } = g; let k = 0; g.c.set(0, 0, 0); g.n.set(0, 0, 0); for (const v of l) { for (const i of v) { T[k++] = pos[3 * i]; T[k++] = pos[3 * i + 1]; T[k++] = pos[3 * i + 2]; } a.fromArray(T, k - 9); b.fromArray(T, k - 6); d.fromArray(T, k - 3); g.c.add(a).add(b).add(d); casca.expandByPoint(a).expandByPoint(b).expandByPoint(d); g.n.addScaledVector(b.sub(a).cross(d.sub(a)), 0.5); }
      g.c.divideScalar(3 * l.length); g.r = 0; for (let i = 0; i < T.length; i += 3) g.r = Math.max(g.r, Math.hypot(T[i] - g.c.x, T[i + 1] - g.c.y, T[i + 2] - g.c.z)); }
    const voltas = (x, y, z) => { let soma = 0; for (const { c: o, n, r, T } of grupos) { const gx = o.x - x, gy = o.y - y, gz = o.z - z, D2 = gx * gx + gy * gy + gz * gz; if (D2 > (LONGE * r) ** 2) { soma += (gx * n.x + gy * n.y + gz * n.z) / (D2 * Math.sqrt(D2)); continue; }
      for (let k = 0; k < T.length; k += 9) { const ax = T[k] - x, ay = T[k + 1] - y, az = T[k + 2] - z, bx = T[k + 3] - x, by = T[k + 4] - y, bz = T[k + 5] - z, dx = T[k + 6] - x, dy = T[k + 7] - y, dz = T[k + 8] - z, A = Math.hypot(ax, ay, az), B = Math.hypot(bx, by, bz), D = Math.hypot(dx, dy, dz);
        soma += 2 * Math.atan2(ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx), A * B * D + (ax * bx + ay * by + az * bz) * D + (bx * dx + by * dy + bz * dz) * A + (dx * ax + dy * ay + dz * az) * B); } } return soma / (4 * Math.PI); };
    const tri = new THREE.Triangle(), perto = V(), fundo = (q) => { let m = Infinity; for (const { c: o, r, T } of grupos) { if (o.distanceTo(q) - r > m) continue; for (let k = 0; k < T.length; k += 9) { tri.a.fromArray(T, k); tri.b.fromArray(T, k + 3); tri.c.fromArray(T, k + 6); m = Math.min(m, tri.closestPointToPoint(q, perto).distanceTo(q)); } } return 100 * m; };
    const r = lado.map(() => ({ fundo: 0, dentro: 0, area: 0, solta: 0, fundoSolta: 0, onde: null }));
    for (const { braco, pos } of malhas) for (const [v, l, solta] of braco) { a.fromArray(pos, 3 * v[0]); b.fromArray(pos, 3 * v[1]); d.fromArray(pos, 3 * v[2]);
      const area = b.clone().sub(a).cross(d.clone().sub(a)).length() / 2, n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(d), d.distanceTo(a)) / PASSO)), cada = area / (n * n); r[l].area += area;
      for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) for (const [u, w] of j < n - i - 1 ? [[i + 1 / 3, j + 1 / 3], [i + 2 / 3, j + 2 / 3]] : [[i + 1 / 3, j + 1 / 3]]) {
        q.copy(a).multiplyScalar(1 - (u + w) / n).addScaledVector(b, u / n).addScaledVector(d, w / n); if (!casca.containsPoint(q) || voltas(q.x, q.y, q.z) <= 0.5) continue; r[l].dentro += cada; const f = fundo(q); if (f > r[l].fundo) { r[l].fundo = f; r[l].onde = q.clone(); } if (solta) { r[l].solta += cada; r[l].fundoSolta = Math.max(r[l].fundoSolta, f); } } }
    return Object.fromEntries(lado.map((n, i) => [n, { fundo: r[i].fundo, area: 100 * r[i].dentro / (r[i].area || 1), solta: 100 * r[i].solta / (r[i].area || 1), fundoSolta: r[i].fundoSolta, onde: r[i].onde }]));
  };
}
// parte os triângulos em feixes vizinhos na pose de origem: de longe um feixe vale pela soma das normais dele
const LONGE = 2.5;
function feixes(l, P) {
  if (l.length <= 24) return l.length ? [l] : []; const meio = (v, e) => v.reduce((s, i) => s + P[['getX', 'getY', 'getZ'][e]](i), 0), vao = [0, 1, 2].map((e) => { const m = l.map((v) => meio(v, e)); return Math.max(...m) - Math.min(...m); }), e = vao.indexOf(Math.max(...vao));
  const o = [...l].sort((a, b) => meio(a, e) - meio(b, e)), k = o.length >> 1; return [...feixes(o.slice(0, k), P), ...feixes(o.slice(k), P)];
}

/* Espessura da pele numa junta, em % da do repouso: distância média dos vértices que dividem o peso entre os dois ossos até o eixo do osso de baixo.
   Pele torcida em volta do eixo murcha como papel de bala: com T graus de torção sobra cos(T/2). Vale para ombro, cotovelo e punho. */
export function grossura({ THREE, c }, juntas = { ombro: ['Shoulder', 'Arm'], cotovelo: ['Arm', 'ForeArm'], punho: ['ForeArm', 'Hand'] }) {
  const V = () => new THREE.Vector3(), l = [], eixo = V(), o = V(), p = V(), M = new THREE.Matrix4();
  c.model.traverse((s) => { if (!s.isSkinnedMesh || !s.visible) return; const { skinIndex: J, skinWeight: W, position: P } = s.geometry.attributes, bones = s.skeleton.bones;
    for (const lado of ['Left', 'Right']) for (const [junta, [a, b]] of Object.entries(juntas)) { const ia = bones.findIndex((x) => x.name === lado + a), ib = bones.findIndex((x) => x.name === lado + b); if (ia < 0 || ib < 0) continue;
      const osso = bones[ib], filho = osso.children.find((x) => x.isBone) || null, anel = [];
      for (let i = 0; i < P.count; i++) { let wa = 0, wb = 0; for (const g of ['X', 'Y', 'Z', 'W']) { const j = J[`get${g}`](i), w = W[`get${g}`](i); if (j === ia) wa += w; if (j === ib) wb += w; } if (wa > 0.2 && wb > 0.2 && wa + wb > 0.7) anel.push(i); }
      if (anel.length < 4) continue; const inv = s.skeleton.boneInverses[ib].clone().multiply(s.bindMatrix), dir = (filho ? filho.position.clone() : V().set(0, 1, 0)).normalize(), antes = anel.map((i) => { p.fromBufferAttribute(P, i).applyMatrix4(inv); return p.addScaledVector(dir, -p.dot(dir)).length(); });
      l.push({ s, osso, anel, dir, lado, junta, antes: antes.reduce((x, y) => x + y, 0) / antes.length }); } });
  return () => { c.group.updateWorldMatrix(true, true); const r = {}; for (const { s, osso, anel, dir, lado, junta, antes } of l) { M.copy(osso.matrixWorld).invert(); let soma = 0; for (const i of anel) { s.getVertexPosition(i, p).applyMatrix4(s.matrixWorld).applyMatrix4(M); soma += p.addScaledVector(dir, -p.dot(dir)).length(); } (r[junta] ||= {})[lado] = 100 * soma / anel.length / antes; } return r; };
}
