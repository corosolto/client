/* Peça do kit sem apoio: ponto declarado em `apoios` (ou ponta de fio) sem malha visível a menos de `perto` metros.
   Serve ao Node e ao navegador: quem chama passa o THREE e as raízes. */
export function semApoio(THREE, raizes, pontos, { ignora = () => false, perto = 0.08 } = {}) {
  const alvo = [], R = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), EIXOS = [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
  for (const raiz of raizes) { raiz.updateMatrixWorld(true); raiz.traverseVisible((m) => { if (m.isMesh && !m.isSkinnedMesh && [m.material].flat()[0].visible && !alvo.includes(m) && !ignora(m)) alvo.push(m); }); }
  R.far = perto * 2;
  return pontos.filter(([x, y, z]) => !EIXOS.some((e) => { d.set(...e); o.set(x, y, z).addScaledVector(d, -perto); R.set(o, d); return R.intersectObjects(alvo, false).length; }));
}
/* Todo ponto que precisa encostar em algo, com o nome da peça de quem ele é. */
export function pontosDe({ pecas, fita }) {
  return { pecas: pecas.userData.pecas.flatMap((p) => p.apoios.map((q) => Object.assign([...q], { peca: p.nome }))), fios: fita.userData.pontas.flat().map((q) => Object.assign([...q], { peca: 'fio' })) };
}
/* Apoio declarado longe da própria peça: a declaração mentiria e a sonda aprovaria um desenho solto. */
export function longeDaPeca(THREE, malha, pontos, perto = 0.16) {
  malha.updateMatrixWorld(true); const p = malha.geometry.attributes.position, t = new THREE.Triangle(), q = new THREE.Vector3(), c = new THREE.Vector3(), achou = new Uint8Array(pontos.length), idx = malha.geometry.index, n = (idx || p).count, v = (k) => (idx ? idx.getX(k) : k);
  for (let k = 0; k < n; k += 3) {
    t.a.fromBufferAttribute(p, v(k)).applyMatrix4(malha.matrixWorld); t.b.fromBufferAttribute(p, v(k + 1)).applyMatrix4(malha.matrixWorld); t.c.fromBufferAttribute(p, v(k + 2)).applyMatrix4(malha.matrixWorld);
    const x0 = Math.min(t.a.x, t.b.x, t.c.x) - perto, x1 = Math.max(t.a.x, t.b.x, t.c.x) + perto, z0 = Math.min(t.a.z, t.b.z, t.c.z) - perto, z1 = Math.max(t.a.z, t.b.z, t.c.z) + perto;
    for (let i = 0; i < pontos.length; i++) { const [x, y, z] = pontos[i]; if (achou[i] || x < x0 || x > x1 || z < z0 || z > z1) continue; if (t.closestPointToPoint(q.set(x, y, z), c).distanceTo(q) <= perto) achou[i] = 1; }
  }
  return pontos.filter((_, i) => !achou[i]);
}
