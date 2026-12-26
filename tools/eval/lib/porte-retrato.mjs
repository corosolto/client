/* Retrato do corpo em Node, sem browser: projeta as malhas por uma câmera e devolve, por pixel, quem está na frente.
   Serve às cláusulas de tools/eval/porte-3p-check.mjs que dependem do que se vê: silhueta, arma tapada, pente escondido. */
export const NADA = 0, CORPO = 1, ARMA = 2, PENTE = 3, MAO = 4;   // MAO: a pele presa ao osso `mao` (índice no esqueleto), quando pedido

export function retrato({ THREE, grupo, arma, cam, W, H, mao = -1 }) {
  const quem = new Uint8Array(W * H), z = new Float32Array(W * H).fill(Infinity), total = [0, 0, 0, 0, 0], p = new THREE.Vector3();
  cam.updateMatrixWorld(true); const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), naArma = new Set(); arma.traverse((o) => naArma.add(o));
  const visivel = (o) => { for (let v = o; v && v !== grupo; v = v.parent) if (!v.visible) return false; return true; }, malhas = [];
  grupo.traverse((o) => { const k = o.isSkinnedMesh ? CORPO : /^pente-/.test(o.name) ? PENTE : naArma.has(o) ? ARMA : NADA; if (o.isMesh && k && visivel(o)) malhas.push([o, k]); });
  for (const [m, k] of malhas) {
    const P = m.geometry.attributes.position, I = m.geometry.index, s = new Float32Array(P.count * 3), feito = new Uint8Array(P.count), so = new Uint8Array(W * H), { skinIndex: J, skinWeight: S } = m.geometry.attributes, daMao = (i) => J.getX(i) === mao && S.getX(i) > 0.5;
    const poe = (i) => { if (feito[i]) return; feito[i] = 1; if (m.isSkinnedMesh) m.getVertexPosition(i, p); else p.fromBufferAttribute(P, i); p.applyMatrix4(m.matrixWorld).applyMatrix4(vp); s[i * 3] = (p.x + 1) / 2 * W; s[i * 3 + 1] = (1 - p.y) / 2 * H; s[i * 3 + 2] = p.z; };
    for (let t = 0; t < I.count; t += 3) {
      const [a, b, c] = [I.getX(t), I.getX(t + 1), I.getX(t + 2)], q = mao >= 0 && m.isSkinnedMesh && daMao(a) && daMao(b) && daMao(c) ? MAO : k; poe(a); poe(b); poe(c); if (s[a * 3 + 2] > 1 || s[b * 3 + 2] > 1 || s[c * 3 + 2] > 1) continue;
      const [ax, ay, bx, by, cx, cy] = [s[a * 3], s[a * 3 + 1], s[b * 3], s[b * 3 + 1], s[c * 3], s[c * 3 + 1]], area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, w1 = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / area, w2 = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / area; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
        const i = y * W + x, d = s[a * 3 + 2] * (1 - w1 - w2) + s[b * 3 + 2] * w1 + s[c * 3 + 2] * w2; if (!so[i]) { so[i] = 1; total[q]++; } if (d < z[i]) { z[i] = d; quem[i] = q; }
      }
    }
  }
  return { quem, total, visto: (k) => quem.reduce((n, v) => n + (v === k), 0) };
}

/* Recorte da cabeça ao quadril, alinhado pelo topo e pelo centro da cabeça, como em _artifacts/arma-na-mao-etapa3-20261224
   (ferramentas/mede-silhueta.mjs): `alto` pixels abaixo do topo. */
export function recorte({ quem }, W, alto) {
  const P = []; quem.forEach((v, i) => { if (v) P.push([i % W, Math.floor(i / W)]); });
  const topo = P.reduce((m, [, y]) => Math.min(m, y), Infinity), cab = P.filter(([, y]) => y < topo + alto * 8 / 62), cx = Math.round(cab.reduce((s, [x]) => s + x, 0) / cab.length);
  return new Set(P.filter(([, y]) => y < topo + alto).map(([x, y]) => (x - cx) * 4096 + (y - topo)));
}
export const difere = (a, b) => { let i = 0; for (const p of a) if (b.has(p)) i++; return 100 * (1 - i / (a.size + b.size - i)); };
