/* Medidas do guarda-mão no espaço do weaponModel (grip na origem, cano +Z, metros).
   Compartilhado por tools/gen-foregrips.mjs (escreve a tabela) e guarda-mao-check.mjs (cobra). */
import fs from 'node:fs';
import path from 'node:path';

export const REF_ARQUIVO = 'tools/eval/guarda-mao-ref.json';
export const lerRef = (root) => JSON.parse(fs.readFileSync(path.join(root, REF_ARQUIVO), 'utf8')).armas;

/* Medidas no elenco com `node tools/eval/guarda-mao-check.mjs --medir-mao` (59 corpos de public/, 23/12/2026):
   a pele da palma fica 1,1 cm acima do efetor do IK; o miolo da mão (p20-p80) ocupa ±3,9 cm ao longo do cano. */
export const PALMA_M = 0.011;
export const MEIA_PALMA_M = 0.04;
/* Com o alvo a 24 cm do grip, parado, o braço mais curto dos corpos de public/ ainda chega; ver --elenco. */
export const ALCANCE_M = 0.24;

export function malhaDaArma(THREE, gun) {
  const V = THREE.Vector3, tris = [], m = new THREE.Matrix4();
  gun.updateWorldMatrix(true, true);
  const inv = gun.matrixWorld.clone().invert(), s = gun.scale.x || 1;
  gun.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count;
    m.copy(inv).multiply(o.matrixWorld);
    for (let i = 0; i < n; i += 3) tris.push([0, 1, 2].map((q) => new V().fromBufferAttribute(p, ix ? ix.getX(i + q) : i + q).applyMatrix4(m).multiplyScalar(s)));
  });

  // y mais baixo da malha na vertical (x, z); null = nada ali
  const chao = (x, z) => {
    let y = Infinity;
    for (const [a, b, c] of tris) {
      const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
      if (Math.abs(d) < 1e-12) continue;
      const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d, w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      y = Math.min(y, u * a.y + v * b.y + w * c.y);
    }
    return y < Infinity ? y : null;
  };

  // centro da face inferior no corte z: a faixa a até 2 cm do ponto mais baixo
  const base = (z) => {
    const col = [];
    for (let x = -0.06; x <= 0.06; x += 0.0025) { const y = chao(x, z); if (y !== null) col.push([x, y]); }
    if (!col.length) return null;
    const y = Math.min(...col.map((c) => c[1])), faixa = col.filter((c) => c[1] < y + 0.02);
    return { x: (faixa[0][0] + faixa.at(-1)[0]) / 2, y };
  };

  const t = new THREE.Triangle(), q = new V();
  const distancia = (ponto, filtro = null) => {
    let d = Infinity, n = 0;
    for (const tri of tris) {
      if (filtro && !filtro((tri[0].y + tri[1].y + tri[2].y) / 3, (tri[0].z + tri[1].z + tri[2].z) / 3)) continue;
      n++; t.set(...tri); t.closestPointToPoint(ponto, q); d = Math.min(d, q.distanceTo(ponto));
    }
    return { d, n };
  };
  return { tris, base, distancia };
}

/* Alvo da palma: meio do guarda-mão, puxado até ALCANCE_M, com a palma inteira à frente do começo dele. */
export function alvoDaPalma(malha, { guarda: [z0, z1] }) {
  const z = Math.max(z0 + MEIA_PALMA_M, Math.min(ALCANCE_M, (z0 + z1) / 2)), b = malha.base(z);
  if (!b) throw new Error(`sem malha embaixo em z=${z}`);
  return [b.x, b.y - PALMA_M, z];
}
