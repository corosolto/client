/* Leitor de QR da régua (ISO/IEC 18004, versões 1 a 10, sem correção de erro): o Chrome Linux não tem
   BarcodeDetector. Exige síndromes RS nulas e não usa nada de public/js/tp/qr.js. Autoteste: qr-ler-check.mjs. */
export function lerQr({ data, width, height }) {
  const lum = (x, y) => { const i = (y * width + x) * 4; return data[i + 3] > 127 ? (data[i] + data[i + 1] + data[i + 2]) / 765 : 1; };
  let rmin = 1, rmax = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const l = lum(x, y); rmin = Math.min(rmin, l); rmax = Math.max(rmax, l); }
  /* ISO/IEC 15415: contraste SC = Rmax − Rmin, grau A com SC ≥ 70%; limiar global no meio. */
  if (rmax - rmin < 0.7) return null;
  const meio = (rmax + rmin) / 2, escuro = (x, y) => lum(x, y) < meio;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (escuro(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return null;
  let corrida = 0;
  const yf = y0 + 1;
  while (x0 + corrida <= x1 && escuro(x0 + corrida, yf)) corrida++;
  const n = 17 + 4 * Math.round(((x1 - x0 + 1) / (corrida / 7) - 17) / 4);
  if (n < 21 || n > 57) return null;
  const mx = (x1 - x0 + 1) / n, my = (y1 - y0 + 1) / n;
  /* zona de silêncio de 4 módulos (ISO/IEC 18004 §9.1), com meio módulo de folga do raster */
  if (Math.min(x0, y0, width - 1 - x1, height - 1 - y1) < 3.5 * Math.max(mx, my)) return null;
  const g = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => escuro(Math.floor(x0 + (x + 0.5) * mx), Math.floor(y0 + (y + 0.5) * my))));
  const v = (n - 17) / 4;
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const d = Math.max(Math.abs(dx), Math.abs(dy));
    if (g[cy + dy][cx + dx] !== (d !== 2)) return null;
  }
  for (let i = 8; i < n - 8; i++) if (g[6][i] !== (i % 2 === 0) || g[i][6] !== (i % 2 === 0)) return null;

  const bch = (d, bits, poli, grau) => { let r = d << grau; for (let i = bits + grau - 1; i >= grau; i--) if ((r >>> i) & 1) r ^= poli << (i - grau); return (d << grau) | r; };
  const lido = (pos) => pos.reduce((a, [x, y], i) => a | ((g[y][x] ? 1 : 0) << i), 0);
  const copia1 = [], copia2 = [];
  for (let i = 0; i <= 5; i++) copia1.push([8, i]);
  copia1.push([8, 7], [8, 8], [7, 8]);
  for (let i = 9; i < 15; i++) copia1.push([14 - i, 8]);
  for (let i = 0; i < 8; i++) copia2.push([n - 1 - i, 8]);
  for (let i = 8; i < 15; i++) copia2.push([8, n - 15 + i]);
  const dist = (a, b) => { let c = 0; for (let t = a ^ b; t; t &= t - 1) c++; return c; };
  let formato = -1, melhor = 4;
  for (let d = 0; d < 32; d++) {
    const cod = bch(d, 5, 0x537, 10) ^ 0x5412;
    const e = Math.min(dist(cod, lido(copia1)), dist(cod, lido(copia2)));
    if (e < melhor) { melhor = e; formato = d; }
  }
  if (formato < 0) return null;
  const nivel = ['M', 'L', 'H', 'Q'][formato >>> 3], mascara = formato & 7;
  if (v >= 7) {
    const pos = [];
    for (let i = 0; i < 18; i++) pos.push([n - 11 + (i % 3), Math.floor(i / 3)]);
    if (dist(lido(pos), bch(v, 6, 0x1f25, 12)) > 3) return null;
  }

  const funcao = Array.from({ length: n }, () => new Array(n).fill(false));
  const marca = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < n && j < n) funcao[j][i] = true; };
  marca(0, 0, 9, 9); marca(n - 8, 0, 8, 9); marca(0, n - 8, 9, 8);
  marca(6, 0, 1, n); marca(0, 6, n, 1);
  const AL = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]][v];
  const canto = (c) => c === 6 || c === n - 7;
  for (const ax of AL) for (const ay of AL) if (!(canto(ax) && canto(ay) && !(ax === n - 7 && ay === n - 7))) marca(ax - 2, ay - 2, 5, 5);
  if (v >= 7) { marca(n - 11, 0, 3, 6); marca(0, n - 11, 6, 3); }
  const MASC = [(i, j) => (i + j) % 2 === 0, (i) => i % 2 === 0, (i, j) => j % 3 === 0, (i, j) => (i + j) % 3 === 0,
    (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0, (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
    (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0, (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2 === 0][mascara];
  const bits = [];
  for (let dir = n - 1; dir >= 1; dir -= 2) {
    if (dir === 6) dir = 5;
    const sobe = ((dir + 1) & 2) === 0;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const x = dir - j, y = sobe ? n - 1 - k : k;
      if (!funcao[y][x]) bits.push(g[y][x] !== MASC(y, x) ? 1 : 0);
    }
  }
  const TOTAL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346][v];
  const TAB = {
    L: [[7, 1], [10, 1], [15, 1], [20, 1], [26, 1], [18, 2], [20, 2], [24, 2], [30, 2], [18, 4]],
    M: [[10, 1], [16, 1], [26, 1], [18, 2], [24, 2], [16, 4], [18, 4], [22, 4], [22, 5], [26, 5]],
    Q: [[13, 1], [22, 1], [18, 2], [26, 2], [18, 4], [24, 4], [18, 6], [22, 6], [20, 8], [24, 8]],
    H: [[17, 1], [28, 1], [22, 2], [16, 4], [22, 4], [28, 4], [26, 5], [26, 6], [24, 8], [28, 8]],
  };
  const [ec, nb] = TAB[nivel][v - 1];
  const cw = [];
  for (let i = 0; i + 8 <= bits.length && cw.length < TOTAL; i += 8) cw.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  if (cw.length !== TOTAL) return null;
  const curtos = nb - (TOTAL % nb), lenDados = (b) => Math.floor(TOTAL / nb) - ec + (b < curtos ? 0 : 1);
  const blocos = Array.from({ length: nb }, () => []);
  let p = 0;
  for (let i = 0; i < lenDados(nb - 1); i++) for (let b = 0; b < nb; b++) if (i < lenDados(b)) blocos[b].push(cw[p++]);
  for (let i = 0; i < ec; i++) for (let b = 0; b < nb; b++) blocos[b].push(cw[p++]);

  const EXP = new Array(512), LOG = new Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  for (const bl of blocos) for (let k = 0; k < ec; k++) {
    let s = 0;
    for (const c of bl) s = mul(s, EXP[k]) ^ c;
    if (s) return null;
  }

  const dados = blocos.flatMap((bl, b) => bl.slice(0, lenDados(b)));
  let q = 0;
  const le = (k) => { let r = 0; for (let i = 0; i < k; i++, q++) r = (r << 1) | ((dados[q >>> 3] >>> (7 - (q & 7))) & 1); return r; };
  const fim = dados.length * 8, saida = [];
  const ALFA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  while (q + 4 <= fim) {
    const modo = le(4);
    if (modo === 0) break;
    if (modo === 4) { const c = le(v < 10 ? 8 : 16); for (let i = 0; i < c; i++) saida.push(le(8)); }
    else if (modo === 1) {
      let c = le(v < 10 ? 10 : 12);
      for (; c >= 3; c -= 3) saida.push(...new TextEncoder().encode(String(le(10)).padStart(3, '0')));
      if (c) saida.push(...new TextEncoder().encode(String(le(c === 2 ? 7 : 4)).padStart(c, '0')));
    } else if (modo === 2) {
      let c = le(v < 10 ? 9 : 11);
      for (; c >= 2; c -= 2) { const t = le(11); saida.push(ALFA.charCodeAt(Math.floor(t / 45)), ALFA.charCodeAt(t % 45)); }
      if (c) saida.push(ALFA.charCodeAt(le(6)));
    } else return null;
  }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(saida)); } catch { return null; }
}
