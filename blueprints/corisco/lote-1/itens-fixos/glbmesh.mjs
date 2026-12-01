// Leitura do GLB do Corisco (pose de ligação, sem animação) e renderização ortográfica
// de traço com z-buffer próprio. Usado pela folha dos itens fixos (§10.6).
import fs from 'node:fs';

export function readGLB(file) {
  const b = fs.readFileSync(file); const jl = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + jl).toString()); const bin = b.subarray(20 + jl + 8);
  const acc = (i) => {
    const a = j.accessors[i], bv = j.bufferViews[a.bufferView];
    const C = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const sz = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[a.componentType];
    const off = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || C * sz; const out = [];
    for (let k = 0; k < a.count; k++) { const row = []; for (let c = 0; c < C; c++) { const o = off + k * stride + c * sz;
      row.push(a.componentType === 5126 ? bin.readFloatLE(o) : a.componentType === 5125 ? bin.readUInt32LE(o) : a.componentType === 5123 ? bin.readUInt16LE(o) : bin.readUInt8(o)); } out.push(row); }
    return out;
  };
  const p = j.meshes[0].primitives[0];
  const P = acc(p.attributes.POSITION), I = acc(p.indices).map((r) => r[0]);
  const J = acc(p.attributes.JOINTS_0), W = acc(p.attributes.WEIGHTS_0);
  const joints = j.skins[0].joints.map((n) => j.nodes[n].name);
  // o nó da malha não tem transformação (conferido): posições já estão no espaço do modelo
  const meshNode = j.nodes.find((n) => n.mesh === 0);
  return { j, P, I, J, W, joints, meshNode };
}

// componentes: soldados por posição (ilhas reais) e por índice (cascas de UV)
export function components(P, I, weld) {
  const par = [...Array(P.length).keys()];
  const f = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const u = (a, c) => { a = f(a); c = f(c); if (a !== c) par[a] = c; };
  if (weld) { const rep = new Map(); P.forEach((v, i) => { const k = v.map((x) => Math.round(x * 1e4)).join(','); if (rep.has(k)) u(i, rep.get(k)); else rep.set(k, i); }); }
  for (let t = 0; t < I.length; t += 3) { u(I[t], I[t + 1]); u(I[t], I[t + 2]); }
  return P.map((_, i) => f(i));
}

export const VIEWS = {
  frente: { right: [1, 0, 0], up: [0, 1, 0], look: [0, 0, -1], desc: 'frente do personagem (câmera em +Z olhando -Z); direita da tela = +X, cima +Y' },
  perfil: { right: [0, 0, 1], up: [0, 1, 0], look: [1, 0, 0], desc: 'perfil direito do personagem (câmera em -X olhando +X, lado da mão direita, que fica em -X); direita da tela = +Z (frente), cima +Y' },
  costas: { right: [-1, 0, 0], up: [0, 1, 0], look: [0, 0, 1], desc: 'costas (câmera em -Z olhando +Z); direita da tela = -X, cima +Y' },
  topo: { right: [1, 0, 0], up: [0, 0, -1], look: [0, -1, 0], desc: 'de cima (câmera em +Y olhando -Y); direita da tela = +X, cima da tela = -Z (costas)' },
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// tris: lista de [ax..cz]; layers: Map nome->Set(índice de tri) (todos os tris entram no z-buffer)
// extent: [minx,maxx,miny,maxy] em coordenadas de tela (m) para fixar o enquadramento
export function render(tris, view, pxpm, extent, drawSet, opts = {}) {
  const V = VIEWS[view]; const M = opts.margin ?? 30;
  const proj = (p) => [dot(p, V.right), dot(p, V.up), -dot(p, V.look)];
  const [minx, maxx, miny, maxy] = extent;
  const Wd = Math.ceil((maxx - minx) * pxpm) + 2 * M, Ht = Math.ceil((maxy - miny) * pxpm) + 2 * M;
  const toPx = (q) => [M + (q[0] - minx) * pxpm, M + (maxy - q[1]) * pxpm, q[2]];
  const Z = new Float32Array(Wd * Ht).fill(-Infinity); const OWN = new Int32Array(Wd * Ht).fill(-1);
  const PT = tris.map((t) => [toPx(proj([t[0], t[1], t[2]])), toPx(proj([t[3], t[4], t[5]])), toPx(proj([t[6], t[7], t[8]]))]);
  PT.forEach(([A, B, C], ti) => {
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(Wd - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
    const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(Ht - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    const den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]); if (Math.abs(den) < 1e-12) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const l1 = ((B[1] - C[1]) * (px - C[0]) + (C[0] - B[0]) * (py - C[1])) / den;
      const l2 = ((C[1] - A[1]) * (px - C[0]) + (A[0] - C[0]) * (py - C[1])) / den;
      const l3 = 1 - l1 - l2; if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      const z = l1 * A[2] + l2 * B[2] + l3 * C[2]; const i = y * Wd + x; if (z > Z[i]) { Z[i] = z; OWN[i] = ti; }
    }
  });
  return { Wd, Ht, Z, OWN, PT, toPx, proj, M };
}

// arestas visíveis (silhueta, borda, vinco) dos tris de drawSet, testadas contra o z-buffer de TODOS
export function edgeImage(tris, normals, R, view, drawSet, crease = 30) {
  const V = VIEWS[view]; const { Wd, Ht, Z, toPx, proj } = R;
  const key = (x, y, z) => `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
  const em = new Map();
  for (const ti of drawSet) { const t = tris[ti]; const P3 = [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]];
    for (let e = 0; e < 3; e++) { const a = P3[e], b = P3[(e + 1) % 3]; const ka = key(...a), kb = key(...b); if (ka === kb) continue;
      const k = ka < kb ? ka + '|' + kb : kb + '|' + ka; if (!em.has(k)) em.set(k, { a, b, f: [] }); em.get(k).f.push(ti); } }
  const img = new Uint8Array(Wd * Ht).fill(255); const cc = Math.cos(crease * Math.PI / 180);
  const tol = 0.003 + 2 / (R.pxpm || 2000);
  const plot = (x, y, w) => { for (let dy = -w; dy <= w; dy++) for (let dx = -w; dx <= w; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < Wd && Y < Ht && dx * dx + dy * dy <= w * w + 0.5) img[Y * Wd + X] = 0; } };
  for (const e of em.values()) {
    let kind = null;
    if (e.f.length === 1) kind = 'borda';
    else { const f0 = dot(normals[e.f[0]], V.look) < 0, f1 = dot(normals[e.f[1]], V.look) < 0;
      if (f0 !== f1) kind = 'silhueta'; else if (f0 && dot(normals[e.f[0]], normals[e.f[1]]) < cc) kind = 'vinco'; }
    if (!kind) continue;
    const A = toPx(proj(e.a)), B = toPx(proj(e.b)); const n = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) * 2)); const w = kind === 'vinco' ? 1 : 2;
    for (let k = 0; k <= n; k++) { const uu = k / n; const x = A[0] + (B[0] - A[0]) * uu, y = A[1] + (B[1] - A[1]) * uu, z = A[2] + (B[2] - A[2]) * uu;
      const xi = Math.floor(x), yi = Math.floor(y); if (xi < 0 || yi < 0 || xi >= Wd || yi >= Ht) continue;
      let zm = -Infinity; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = xi + dx, Y = yi + dy; if (X >= 0 && Y >= 0 && X < Wd && Y < Ht) zm = Math.max(zm, Z[Y * Wd + X]); }
      if (z >= zm - tol || zm === -Infinity) plot(xi, yi, w); }
  }
  return img;
}

export function triNormals(tris) {
  return tris.map((t) => { const u = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], w = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; return n.map((x) => x / l); });
}

// Traço por imagem: contorno = borda da máscara; linhas internas = salto de profundidade
// ou mudança de normal (sem sinal, porque a malha tem faces com enrolamento invertido).
export function edgeImageRaster(tris, normals, R, view, ownMask, opts = {}) {
  const V = VIEWS[view]; const { Wd, Ht, Z, OWN } = R;
  const dz = opts.depthJump ?? 0.015, ang = Math.cos((opts.normalDeg ?? 35) * Math.PI / 180);
  const look = V.look; const nrm = (ti) => { const n = normals[ti]; const s = (n[0] * look[0] + n[1] * look[1] + n[2] * look[2]) > 0 ? -1 : 1; return [n[0] * s, n[1] * s, n[2] * s]; };
  const inS = (i) => OWN[i] >= 0 && ownMask(OWN[i]);
  const img = new Uint8Array(Wd * Ht).fill(255);
  const set = (x, y, w) => { for (let yy = y - w; yy <= y + w; yy++) for (let xx = x - w; xx <= x + w; xx++) if (xx >= 0 && yy >= 0 && xx < Wd && yy < Ht) img[yy * Wd + xx] = 0; };
  for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) {
    const i = y * Wd + x; const a = inS(i);
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const X = x + dx, Y = y + dy; if (X >= Wd || Y >= Ht) continue; const j = Y * Wd + X; const b = inS(j);
      if (a !== b) { set(a ? x : X, a ? y : Y, 1); continue; }
      if (!a) continue;
      if (Math.abs(Z[i] - Z[j]) > dz) { set(Z[i] > Z[j] ? x : X, Z[i] > Z[j] ? y : Y, 1); continue; }
      if (OWN[i] !== OWN[j]) { const n1 = nrm(OWN[i]), n2 = nrm(OWN[j]); if (n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2] < ang) img[i] = 0; }
    }
  }
  return img;
}
