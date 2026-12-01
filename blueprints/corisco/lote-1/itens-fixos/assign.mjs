// Atribui cada face do corisco.glb a um item pelos volumes de volumes.json. Sem seleção manual oculta.
import fs from 'node:fs';
import { readGLB, components } from './glbmesh.mjs';
export function assign(glb, volFile) {
  const G = readGLB(glb); const vol = JSON.parse(fs.readFileSync(volFile));
  const weld = components(G.P, G.I, true);
  const islandOfPoint = (pt) => { let best = null, bd = 1e9; G.P.forEach((p, i) => { const dd = Math.hypot(p[0] - pt[0], p[1] - pt[1], p[2] - pt[2]); if (dd < bd) { bd = dd; best = weld[i]; } }); return best; };
  // ilhas e junta dominante
  const isl = new Map(); G.P.forEach((p, i) => { const k = weld[i]; if (!isl.has(k)) isl.set(k, { n: 0, maxy: -1e9, jw: {} }); const s = isl.get(k); s.n++; s.maxy = Math.max(s.maxy, p[1]); G.J[i].forEach((jj, c) => { if (G.W[i][c] > 0) s.jw[G.joints[jj]] = (s.jw[G.joints[jj]] || 0) + G.W[i][c]; }); });
  const dom = (s) => Object.entries(s.jw).sort((a, b) => b[1] - a[1])[0][0];
  const faces = []; for (let t = 0; t < G.I.length; t += 3) { const v = [G.I[t], G.I[t + 1], G.I[t + 2]]; const c = [0, 1, 2].map((k) => (G.P[v[0]][k] + G.P[v[1]][k] + G.P[v[2]][k]) / 3); faces.push({ v, c, w: weld[v[0]], item: null }); }
  const faceJoint = (f) => { const jw = {}; for (const i of f.v) G.J[i].forEach((jj, c) => { if (G.W[i][c] > 0) jw[G.joints[jj]] = (jw[G.joints[jj]] || 0) + G.W[i][c]; }); return Object.entries(jw).sort((a, b) => b[1] - a[1])[0][0]; };
  const inBox = (c, b) => c.every((x, k) => x >= b.min[k] && x <= b.max[k]);
  const resolved = {};
  for (const [item, def] of Object.entries(vol.itens)) {
    resolved[item] = [];
    for (const r of def.inclui) {
      let island = null;
      if (r.tipo === 'ilha_mais_alta_dominada_por_junta') { let top = -1e9; for (const [k, s] of isl) if (dom(s) === r.junta && s.maxy > top && s.n > 200) { top = s.maxy; island = k; } }
      else island = islandOfPoint(r.ilha_contendo_ponto);
      resolved[item].push({ ...r, ilha_resolvida: island });
      for (const f of faces) {
        if (f.item || f.w !== island) continue;
        if (r.tipo === 'ilha_mais_alta_dominada_por_junta') f.item = item;
        else if (r.tipo === 'caixa' && inBox(f.c, r.caixa) && !(r.exclui_junta_dominante || []).includes(faceJoint(f))) f.item = item;
        else if (r.tipo === 'plano_acima' && inBox(f.c, r.caixa) && f.c[1] > r.plano.y0 + r.plano.dydz * (f.c[2] - r.plano.z0)) f.item = item;
      }
    }
  }
  return { G, faces, resolved, weld };
}
