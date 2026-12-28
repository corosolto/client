/* Quanto da arma está dentro do tronco de quem a segura. Cada ponto da superfície da arma olha para a frente do corpo: se há pele de coluna ou quadril
   até 30 cm adiante, virada para a frente, o ponto está dentro, e a distância até ela é a profundidade. Devolve cm e o ponto mais fundo, em cm na arma. */
export function armaNoTronco({ THREE, c, gun, amostra }) {
  const partes = [], escolhe = ['X', 'Y', 'Z', 'W'], pontos = amostra.filter((_, i) => i % 4 === 0);
  c.model.traverse((s) => { if (!s.isSkinnedMesh) return;
    const { skinIndex: J, skinWeight: W } = s.geometry.attributes, I = s.geometry.index, tronco = new Uint8Array(J.count), tris = [], usa = new Set();
    for (let i = 0; i < J.count; i++) { let peso = -1, osso = 0; for (const g of escolhe) { const w = W[`get${g}`](i); if (w > peso) { peso = w; osso = J[`get${g}`](i); } } tronco[i] = /^(Hips|Spine)/.test(s.skeleton.bones[osso].name) ? 1 : 0; }
    for (let i = 0; i < I.count; i += 3) { const v = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (v.every((q) => tronco[q])) { tris.push(v); v.forEach((q) => usa.add(q)); } }
    partes.push({ s, tris, usa: [...usa] }); });
  return () => {
    c.group.updateWorldMatrix(true, true); const inv = c.group.matrixWorld.clone().invert(), naArma = 0.01 / gun.scale.x; let fundo = 0, onde = null;
    const ps = pontos.map((p) => [gun.localToWorld(p.clone().multiplyScalar(naArma)).applyMatrix4(inv), p]);
    for (const { s, tris, usa } of partes) {
      const P = new Map(usa.map((i) => [i, s.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(s.matrixWorld).applyMatrix4(inv)]));
      for (const t of tris) {
        const [A, B, D] = t.map((i) => P.get(i)), area = (B.x - A.x) * (D.y - A.y) - (D.x - A.x) * (B.y - A.y); if (area < 1e-10) continue;
        const x0 = Math.min(A.x, B.x, D.x), x1 = Math.max(A.x, B.x, D.x), y0 = Math.min(A.y, B.y, D.y), y1 = Math.max(A.y, B.y, D.y);
        for (const [q, p] of ps) {
          if (q.x < x0 || q.x > x1 || q.y < y0 || q.y > y1) continue;
          const u = ((q.x - A.x) * (D.y - A.y) - (D.x - A.x) * (q.y - A.y)) / area, w = ((B.x - A.x) * (q.y - A.y) - (q.x - A.x) * (B.y - A.y)) / area; if (u < 0 || w < 0 || u + w > 1) continue;
          const dentro = 100 * (A.z + u * (B.z - A.z) + w * (D.z - A.z) - q.z); if (dentro > fundo && dentro < 30) { fundo = dentro; onde = p; }
        }
      }
    }
    return { fundo, onde };
  };
}
