/* Traçado de luz da Praça HD em cima de triângulos soltos: a ferramenta que assa e a régua que confere usam a mesma conta. */
const REBOTE = 0.6, CHAO = 1, AFASTA = 0.65, FUNDO = 400;

export const direcoes = (n) => { const d = new Float32Array(n * 3), ouro = Math.PI * (3 - Math.sqrt(5)); for (let k = 0; k < n; k++) { const y = 1 - 2 * (k + 0.5) / n, r = Math.sqrt(1 - y * y), a = ouro * k; d.set([Math.cos(a) * r, y, Math.sin(a) * r], 3 * k); } return d; };

/* Árvore de caixas por corte no meio do eixo maior, em vetores que passam para outra linha sem cópia. */
export function arvoreDe(pos) {
  const n = pos.length / 9, ordem = new Uint32Array(new SharedArrayBuffer(n * 4)), centro = new Float32Array(n * 3), caixas = [], nos = [];
  for (let k = 0; k < n; k++) { ordem[k] = k; for (let e = 0; e < 3; e++) centro[3 * k + e] = (Math.min(pos[9 * k + e], pos[9 * k + 3 + e], pos[9 * k + 6 + e]) + Math.max(pos[9 * k + e], pos[9 * k + 3 + e], pos[9 * k + 6 + e])) / 2; }
  const monta = (de, ate) => {
    const id = nos.length / 2, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], c = [...b]; nos.push(0, 0);
    for (let i = de; i < ate; i++) for (let k = ordem[i], e = 0; e < 3; e++) {
      for (let v = 0; v < 3; v++) { const q = pos[9 * k + 3 * v + e]; if (q < b[e]) b[e] = q; if (q > b[3 + e]) b[3 + e] = q; }
      const q = centro[3 * k + e]; if (q < c[e]) c[e] = q; if (q > c[3 + e]) c[3 + e] = q;
    }
    for (let e = 0; e < 6; e++) caixas[6 * id + e] = b[e];
    const eixo = [0, 1, 2].sort((p, q) => (c[3 + q] - c[q]) - (c[3 + p] - c[p]))[0];
    if (ate - de <= 4 || c[3 + eixo] - c[eixo] < 1e-6) { nos[2 * id] = -de - 1; nos[2 * id + 1] = ate - de; return id; }
    ordem.set(ordem.slice(de, ate).sort((p, q) => centro[3 * p + eixo] - centro[3 * q + eixo]), de);
    const meio = (de + ate) >> 1, e1 = monta(de, meio), e2 = monta(meio, ate); nos[2 * id] = e1; nos[2 * id + 1] = e2; return id;
  };
  monta(0, n);
  const parte = (T, v) => { const s = new T(new SharedArrayBuffer(v.length * T.BYTES_PER_ELEMENT)); s.set(v); return s; };
  return { pos: parte(Float32Array, pos), ordem, caixas: parte(Float32Array, caixas), nos: parte(Int32Array, nos) };
}

/* `luz`: 4 números por célula, lado e média; `null` na primeira volta. Devolve a célula e a fração de raios que saiu pelo avesso. */
export function tracador({ pos, ordem, caixas, nos }, { nx, ny, nz, y0, z0, meio, longe }, D) {
  const pilha = new Int32Array(128), raios = D.length / 3; let qual = -1, frente = false;
  const raio = (ox, oy, oz, dx, dy, dz) => {
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let perto = FUNDO, topo = 0; qual = -1; pilha[topo++] = 0;
    while (topo) {
      const no = pilha[--topo], c = 6 * no;
      let a = (caixas[c] - ox) * ix, b = (caixas[c + 3] - ox) * ix, lo = Math.min(a, b), hi = Math.max(a, b);
      a = (caixas[c + 1] - oy) * iy; b = (caixas[c + 4] - oy) * iy; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
      a = (caixas[c + 2] - oz) * iz; b = (caixas[c + 5] - oz) * iz; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
      if (hi < Math.max(lo, 0) || lo > perto) continue;
      const e = nos[2 * no]; if (e >= 0) { pilha[topo++] = e; pilha[topo++] = nos[2 * no + 1]; continue; }
      for (let i = -e - 1, f = i + nos[2 * no + 1]; i < f; i++) {
        const k = 9 * ordem[i], ax = pos[k], ay = pos[k + 1], az = pos[k + 2], e1x = pos[k + 3] - ax, e1y = pos[k + 4] - ay, e1z = pos[k + 5] - az, e2x = pos[k + 6] - ax, e2y = pos[k + 7] - ay, e2z = pos[k + 8] - az;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-9 && det < 1e-9) continue;
        const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t > 1e-4 && t < perto) { perto = t; qual = k; frente = det > 0; }
      }
    }
    return perto;
  };
  const amostra = (luz, x, y, z, nX, nY, nZ) => {
    const ax = Math.abs(x), u = Math.sign(x) * (ax < meio ? ax : meio + (ax - meio) / longe) + nx / 2 - 0.5, fx = Math.max(0, Math.min(nx - 1.001, u)), fy = Math.max(0, Math.min(ny - 1.001, y - y0 - 0.5)), fz = Math.max(0, Math.min(nz - 1.001, z - z0 - 0.5));
    const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz), a = fx - i, b = fy - j, c = fz - k; let s = 0;
    for (let q = 0; q < 8; q++) { const X = q & 1, Y = (q >> 1) & 1, Z = q >> 2, w = (X ? a : 1 - a) * (Y ? b : 1 - b) * (Z ? c : 1 - c), p = 4 * (i + X + nx * (j + Y + ny * (k + Z))); s += w * (luz[p + 3] + luz[p] * nX + luz[p + 1] * nY + luz[p + 2] * nZ); }
    return Math.max(0, Math.min(1, s));
  };
  return (ox, oy, oz, luz) => {
    let m = 0, mx = 0, my = 0, mz = 0, avesso = 0;
    for (let r = 0; r < raios; r++) {
      const dx = D[3 * r], dy = D[3 * r + 1], dz = D[3 * r + 2], t = raio(ox, oy, oz, dx, dy, dz); let v = 1;
      if (qual >= 0) {
        if (!frente) avesso++;
        const k = qual, e1x = pos[k + 3] - pos[k], e1y = pos[k + 4] - pos[k + 1], e1z = pos[k + 5] - pos[k + 2], e2x = pos[k + 6] - pos[k], e2y = pos[k + 7] - pos[k + 1], e2z = pos[k + 8] - pos[k + 2];
        let a = e1y * e2z - e1z * e2y, b = e1z * e2x - e1x * e2z, c = e1x * e2y - e1y * e2x; const l = Math.hypot(a, b, c) * (a * dx + b * dy + c * dz > 0 ? -1 : 1); a /= l; b /= l; c /= l;
        const hx = ox + dx * t, hy = oy + dy * t, hz = oz + dz * t, chao = b > 0.9 && hy < 0.6;
        v = luz ? (chao ? CHAO : REBOTE) * amostra(luz, hx + a * AFASTA, hy + b * AFASTA, hz + c * AFASTA, a, b, c) : (chao ? 0.7 : 0.5);
      } else if (dy < 0 && oy < 0) v = 0;
      m += v; mx += v * dx; my += v * dy; mz += v * dz;
    }
    return [2 * mx / raios, 2 * my / raios, 2 * mz / raios, m / raios, avesso / raios];
  };
}
