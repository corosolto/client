/* Kit favela, leitura do mapa pronto: que caixas existem, que lajes estão livres e para onde olha cada janela.
   É o que deixa o mesmo enfeite servir a qualquer mapa feito de caixas, sem lista de coordenadas. */
import * as THREE from 'three';

/* Metros acima de onde se pisa em que uma peça pode sair da parede sem esconder jogador. */
export const ALTURA_LIVRE = 2.3;

/* Sonda do que aparece na tela. Corpo trocado por GLB fica invisível: ele para o jogador, mas não segura telhado. */
export function sondaDe(root) {
  root.updateMatrixWorld(true); const alvo = [], R = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), c = new THREE.Box3(), acertos = [];
  root.traverseVisible((m) => {
    if (!m.isMesh || m.isSkinnedMesh || ![m.material].flat()[0].visible || m.userData.kfEnfeite) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const poe = (malha, mat) => { c.copy(m.geometry.boundingBox).applyMatrix4(mat); alvo.push({ malha, min: c.min.toArray(), max: c.max.toArray() }); };
    if (!m.isInstancedMesh) poe(m, m.matrixWorld);
    else for (let k = 0; k < m.count; k++) { const copia = new THREE.Mesh(m.geometry, m.material); m.getMatrixAt(k, copia.matrixWorld); copia.matrixWorld.premultiply(m.matrixWorld); poe(copia, copia.matrixWorld); }
  });
  /* O raio é curto e o mapa é grande: só vai à malha quem tem a caixa no caminho dele. */
  const bate = (a, rumo, longe) => {
    o.set(...a); d.set(...rumo).normalize(); R.set(o, d); R.far = longe; acertos.length = 0; const b = [a[0] + d.x * longe, a[1] + d.y * longe, a[2] + d.z * longe];
    for (const { malha, min, max } of alvo) { let perto = true; for (let q = 0; q < 3 && perto; q++) perto = Math.min(a[q], b[q]) <= max[q] + 0.001 && Math.max(a[q], b[q]) >= min[q] - 0.001; if (perto) malha.raycast(R, acertos); }
    let h = null; for (const q of acertos) if (!h || q.distance < h.distance) h = q; return h ? h.point.toArray() : null;
  };
  return {
    bate,
    /* Altura do que segura um pé posto em (x, z), procurando de `y` para baixo. */
    cai: (x, z, y, longe = 0.6) => bate([x, y, z], [0, -1, 0], longe)?.[1] ?? null,
    livre: (a, b, folga = 0.12) => { const v = b.map((q, k) => q - a[k]), L = Math.hypot(...v), u = v.map((q) => q / L); return L < folga * 2 || !bate(a.map((q, k) => q + u[k] * folga), u, L - folga * 2); },
  };
}

/* Caixas visíveis do mundo, uma por malha ou por cópia de lote. `molde` marca casa em GLB, cuja caixa não é laje.
   Casa em lote vem partida, uma malha por material: aqui ela volta a ser uma caixa só, com `lote: true`. */
export function caixasDe(root, serve = () => true) {
  const saida = [], m = new THREE.Matrix4(), lotes = new Map(); root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !serve(o)) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    let molde = false; for (let p = o; p; p = p.parent) if (p.userData.casario) molde = true;
    const poe = (mat) => { const b = o.geometry.boundingBox.clone().applyMatrix4(mat);
      if (o.isInstancedMesh && o.userData.mapPropId && !molde) { const k = [o.userData.mapPropId, mat.elements[12].toFixed(2), mat.elements[14].toFixed(2)].join(), c = lotes.get(k); if (c) { c.min.min(b.min); c.max.max(b.max); } else { lotes.set(k, { min: b.min, max: b.max, molde, malha: o, lote: true }); saida.push(lotes.get(k)); } return; }
      saida.push({ min: b.min, max: b.max, molde, malha: o }); };
    if (o.isInstancedMesh) for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m); poe(m.premultiply(o.matrixWorld)); } else poe(o.matrixWorld);
  });
  return saida;
}

/* Vão rente à parede: o lado que tem caixa grande atrás é o de dentro, o outro é para onde a janela olha. */
export function vaosDe(caixas, paredes) {
  const dentro = (x, y, z) => paredes.some((c) => x > c.min.x && x < c.max.x && z > c.min.z && z < c.max.z && y > c.min.y && y < c.max.y);
  return caixas.flatMap(({ min, max }) => {
    const x = (min.x + max.x) / 2, y = (min.y + max.y) / 2, z = (min.z + max.z) / 2, w = max.x - min.x, d = max.z - min.z, emX = w < d, f = (emX ? w : d) / 2; if (Math.max(w, d) < 0.4 || max.y - min.y < 0.4) return [];
    for (const s of [1, -1]) { const nx = emX ? s : 0, nz = emX ? 0 : s; if (dentro(x - nx * 0.2, y, z - nz * 0.2) && !dentro(x + nx * 0.2, y, z + nz * 0.2)) return [{ x: x + nx * f, z: z + nz * f, y0: min.y, y1: max.y, larg: Math.max(w, d), nx, nz }]; }
    return [];
  });
}

/* Piso mais alto a até `r` metros de um ponto, só onde o jogador anda. */
export function pisoPerto({ groundHeightAt, bounds }, x, z, r) {
  let y = -Infinity;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const a = x + i * r / 2, b = z + j * r / 2; if (a > bounds.minX && a < bounds.maxX && b > bounds.minZ && b < bounds.maxZ) y = Math.max(y, groundHeightAt(a, b)); }
  return y;
}

/* Lajes livres: topo plano de caixa que ninguém pisa e nada cobre. */
export function lajesLivres(caixas, mundo, menor = 1.7) {
  const topoEm = (x, z) => { let y = -Infinity; for (const c of caixas) if (x > c.min.x && x < c.max.x && z > c.min.z && z < c.max.z && c.max.y > y) y = c.max.y; return y; };
  const saida = [];
  for (const c of caixas) {
    const w = c.max.x - c.min.x, d = c.max.z - c.min.z; if (w < menor || d < menor || c.molde) continue;
    const x = (c.min.x + c.max.x) / 2, z = (c.min.z + c.max.z) / 2, y = topoEm(x, z), g = 0.45; if (y - c.max.y > 0.3 || y < 2.4) continue;
    const quinas = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * (w / 2 - g), z + j * (d / 2 - g)]); if (!quinas.every(([a, b]) => Math.abs(topoEm(a, b) - y) < 0.2)) continue;
    const livre = [...quinas, [x, z]].every(([a, b]) => y > pisoPerto(mundo, a, b, 2.5) + ALTURA_LIVRE); if (!livre || saida.some((l) => Math.abs(l.x - x) < 0.6 && Math.abs(l.z - z) < 0.6)) continue;
    saida.push({ x, z, y, w, d, quinas, lote: c.lote, fora: pisoPerto(mundo, x, z, 0) === -Infinity });
  }
  return saida;
}
