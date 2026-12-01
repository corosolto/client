// Folhas dos itens fixos do Corisco (§10.6), derivadas só do corisco.glb (studio-0.2.0).
// Faces atribuídas por volumes.json (assign.mjs). Para cada item:
//  - PNGs-fonte de traço ortográfico do item sozinho: frente, perfil direito, costas, topo
//  - camadas da vista de frente: faces do item à frente do corpo x atrás do corpo
//  - renders de conferência da seleção (item em cor sobre o corpo em cinza)
//  - JSON com âncoras (ponto + direção), deformação (pesos de esqueleto), escala e camadas
// Uso: node itens-folha.mjs <corisco.glb> <volumes.json> <outdir> [px_por_metro]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { render, edgeImage, edgeImageRaster, triNormals, VIEWS } from './glbmesh.mjs';
import { assign } from './assign.mjs';

const [glb, volFile, outDir, pxArg] = process.argv.slice(2);
const PX = Number(pxArg || 2000); const t0 = Date.now();
const A = assign(glb, volFile); const G = A.G;
const tris = A.faces.map((f) => f.v.flatMap((i) => G.P[i]));
const normals = triNormals(tris);
fs.mkdirSync(outDir, { recursive: true });
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const r4 = (a) => a.map((x) => +x.toFixed(4));

/* ---- juntas na pose de ligação (matrizes do mundo pelos nós) ---- */
function nodeWorld() {
  const j = G.j; const W = new Array(j.nodes.length);
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const local = (n) => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation || [0, 0, 0, 1]; const [sx, sy, sz] = n.scale || [1, 1, 1]; const [tx, ty, tz] = n.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, (2 * (x * y + z * w)) * sx, (2 * (x * z - y * w)) * sx, 0, (2 * (x * y - z * w)) * sy, (1 - 2 * (x * x + z * z)) * sy, (2 * (y * z + x * w)) * sy, 0, (2 * (x * z + y * w)) * sz, (2 * (y * z - x * w)) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1]; };
  const parent = new Map(); j.nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
  const get = (i) => { if (W[i]) return W[i]; const L = local(j.nodes[i]); W[i] = parent.has(i) ? mul(get(parent.get(i)), L) : L; return W[i]; };
  const out = {}; j.skins[0].joints.forEach((ni) => { const m = get(ni); out[j.nodes[ni].name] = r4([m[12], m[13], m[14]]); }); return out;
}
const JOINT_POS = nodeWorld();

/* ---- itens ---- */
const GRUPOS = { chapeu: ['chapeu'], bornais: ['bornal_esquerdo', 'bornal_direito'] };
const allIdx = [...tris.keys()];
const result = { gerado_em: new Date().toISOString(), px_por_metro: PX, itens: {} };

for (const [nome, itens] of Object.entries(GRUPOS)) {
  const sel = new Set(A.faces.map((f, i) => (itens.includes(f.item) ? i : -1)).filter((i) => i >= 0));
  const selTris = [...sel].map((i) => tris[i]); const selN = [...sel].map((i) => normals[i]);
  const dir = path.join(outDir, nome); fs.mkdirSync(dir, { recursive: true });
  const vistas = {};
  // extensão comum por vista a partir dos vértices do item
  const verts = [...sel].flatMap((i) => A.faces[i].v.map((v) => G.P[v]));
  for (const view of Object.keys(VIEWS)) {
    const V = VIEWS[view]; const pr = (p) => [dot(p, V.right), dot(p, V.up)];
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9; for (const p of verts) { const q = pr(p); mnx = Math.min(mnx, q[0]); mxx = Math.max(mxx, q[0]); mny = Math.min(mny, q[1]); mxy = Math.max(mxy, q[1]); }
    const ext = [mnx, mxx, mny, mxy];
    const R = render(selTris, view, PX, ext, null, { margin: 30 }); R.pxpm = PX;
    const img = edgeImageRaster(selTris, selN, R, view, () => true);
    const file = path.join(dir, `fonte-${view}.png`);
    await sharp(Buffer.from(img), { raw: { width: R.Wd, height: R.Ht, channels: 1 } }).png({ compressionLevel: 9 }).toFile(file);
    vistas[view] = { arquivo: path.basename(file), tamanho_px: [R.Wd, R.Ht], margem_px: 30, origem_tela_m: [mnx, mxy], descricao: V.desc, eixos_tela: { direita: V.right, cima: V.up, olhar: V.look },
      cima_mais_Y_na_tela: [+dot([0, 1, 0], V.right).toFixed(3), +(-dot([0, 1, 0], V.up)).toFixed(3)], frente_mais_Z_na_tela: [+dot([0, 0, 1], V.right).toFixed(3), +(-dot([0, 0, 1], V.up)).toFixed(3)], _ext: ext };
  }
  // camadas na vista de frente: z-buffer do corpo (sem o item) x profundidade de cada face do item
  const V = VIEWS.frente; const bodyIdx = allIdx.filter((i) => !sel.has(i));
  const ext = vistas.frente._ext;
  const Rb = render(bodyIdx.map((i) => tris[i]), 'frente', PX, ext, null, { margin: 30 });
  const frente = [], tras = [];
  for (const i of sel) { const t = tris[i]; const c = [(t[0] + t[3] + t[6]) / 3, (t[1] + t[4] + t[7]) / 3, (t[2] + t[5] + t[8]) / 3];
    const q = Rb.toPx(Rb.proj(c)); const xi = Math.floor(q[0]), yi = Math.floor(q[1]); const zb = (xi >= 0 && yi >= 0 && xi < Rb.Wd && yi < Rb.Ht) ? Rb.Z[yi * Rb.Wd + xi] : -Infinity;
    (q[2] >= zb - 0.002 ? frente : tras).push(i); }
  for (const [lname, idxs] of [['frente', frente], ['tras', tras]]) {
    const R = render(selTris, 'frente', PX, ext, null, { margin: 30 }); R.pxpm = PX;
    const map = new Map([...sel].map((gi, li) => [gi, li]));
    const keep = new Set(idxs.map((gi) => map.get(gi)));
    const img = edgeImageRaster(selTris, selN, R, 'frente', (ti) => keep.has(ti));
    await sharp(Buffer.from(img), { raw: { width: R.Wd, height: R.Ht, channels: 1 } }).png({ compressionLevel: 9 }).toFile(path.join(dir, `camada-${lname}.png`));
  }
  // conferência da seleção: item em cor sobre o personagem inteiro, frente/perfil/costas
  const COL = { chapeu: [220, 40, 60], bornal_esquerdo: [40, 90, 220], bornal_direito: [0, 170, 200] };
  for (const view of ['frente', 'perfil', 'costas']) {
    const e = view === 'perfil' ? [-0.25, 0.25, 0.0, 1.75] : [-0.8, 0.8, 0.0, 1.75];
    const R = render(tris, view, 500, e); const img = Buffer.alloc(R.Wd * R.Ht * 3, 255);
    for (let i = 0; i < R.Wd * R.Ht; i++) { const ti = R.OWN[i]; if (ti < 0) continue; const it = A.faces[ti].item; img.set(it && itens.includes(it) ? COL[it] : [215, 215, 215], i * 3); }
    await sharp(img, { raw: { width: R.Wd, height: R.Ht, channels: 3 } }).png().toFile(path.join(dir, `conferencia-${view}.png`));
  }
  // deformação: pesos de esqueleto dos vértices do item
  const jw = {}; let nv = 0; const vs = new Set([...sel].flatMap((i) => A.faces[i].v));
  for (const v of vs) { nv++; G.J[v].forEach((jj, c) => { if (G.W[v][c] > 0) jw[G.joints[jj]] = (jw[G.joints[jj]] || 0) + G.W[v][c]; }); }
  const pesos = Object.fromEntries(Object.entries(jw).sort((a, b) => b[1] - a[1]).map(([k, w]) => [k, +(w / nv).toFixed(3)]));
  // âncoras
  const cen = (pts) => r4([0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length));
  const ancoras = {};
  if (nome === 'chapeu') {
    const def = JSON.parse(fs.readFileSync(volFile)).itens.chapeu.inclui[1].plano;
    const crown = [...sel].filter((i) => A.faces[i].w !== A.resolved.chapeu[0].ilha_resolvida);
    // distância assinada ao plano da testa, medida em Y: d = y − (y0 + dydz·(z − z0)); a borda serrilhada fica dos dois lados
    const dist = (p) => p[1] - (def.y0 + def.dydz * (p[2] - def.z0));
    const base = [...new Set(crown.flatMap((i) => A.faces[i].v))].map((v) => G.P[v]).filter((p) => Math.abs(dist(p)) <= 0.012);
    if (!base.length || base.some((p) => Math.abs(dist(p)) > 0.012)) throw new Error('âncora cabeca: vértice fora da faixa de ±1,2 cm');
    const ds = base.map(dist);
    ancoras.cabeca = { ponto: cen(base), metodo: 'DERIVADA: centroide dos vértices da copa a até 1,2 cm da linha da testa (|distância ao plano| ≤ 1,2 cm, medida em Y), a borda inferior da copa, onde o chapéu assenta na cabeça', vertices: base.length,
      faixa_assinada_m: { min: +Math.min(...ds).toFixed(5), max: +Math.max(...ds).toFixed(5) }, junta_associada: { nome: 'Head', posicao_ligacao: JOINT_POS.Head } };
  } else {
    for (const b of itens) {
      const fi = [...sel].filter((i) => A.faces[i].item === b); const pts = [...new Set(fi.flatMap((i) => A.faces[i].v))].map((v) => G.P[v]);
      ancoras[`${b}_corpo`] = { ponto: cen(pts), metodo: 'centroide dos vértices do corpo rígido do bornal', vertices: pts.length };
      // alça: faces não atribuídas da ilha do tronco logo acima do bornal (caixa declarada em volumes.json)
      const ab = JSON.parse(fs.readFileSync(volFile)).itens[b].alca_acima;
      const strap = A.faces.filter((f) => !f.item && f.w === A.resolved[b][0].ilha_resolvida && f.c.every((x, k) => x >= ab.min[k] && x <= ab.max[k]));
      const sv = strap.flatMap((f) => f.v.map((v) => G.P[v]));
      const near = (tol) => pts.filter((p) => sv.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < tol));
      const contato = near(0.012), aprox = near(0.03).filter((p) => p[2] > -0.02);
      ancoras[`${b}_juncao_alca_tras`] = { ponto: cen(contato), metodo: 'DERIVADA: centroide dos vértices do bornal a menos de 1,2 cm de uma face da alça (contato); a alça NÃO está nesta folha', vertices: contato.length, faces_alca_consideradas: strap.length };
      if (aprox.length) ancoras[`${b}_juncao_alca_frente`] = { ponto: cen(aprox), metodo: 'DERIVADA e APROXIMADA: na frente a alça não toca o bornal; centroide dos vértices do bornal a menos de 3 cm da alça, com z > -0,02', vertices: aprox.length };
    }
    for (const k of Object.keys(ancoras)) ancoras[k].junta_associada = { nome: 'Spine02', posicao_ligacao: JOINT_POS.Spine02, nota: 'junta de maior peso nos vértices do bornal' };
  }
  for (const k of Object.keys(ancoras)) { ancoras[k].ponto = r4(ancoras[k].ponto); ancoras[k].unidade = 'metro'; ancoras[k].espaco = 'modelo do corisco.glb, pose de ligação em T, pés em y=0, frente +Z'; ancoras[k].direcao = { cima: [0, 1, 0], frente: [0, 0, 1] }; }
  // pixels das âncoras em cada vista
  for (const [view, v] of Object.entries(vistas)) { const Vw = VIEWS[view]; const [mnx, , , mxy] = v._ext;
    v.ancoras_px = Object.fromEntries(Object.entries(ancoras).map(([k, a]) => [k, [+(30 + (dot(a.ponto, Vw.right) - mnx) * PX).toFixed(1), +(30 + (mxy - dot(a.ponto, Vw.up)) * PX).toFixed(1)]])); delete v._ext; }
  const bbox = (() => { let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const p of verts) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); } return { min: r4(mn), max: r4(mx), dimensoes_m: r4(mx.map((x, k) => x - mn[k])) }; })();
  const info = { itens: itens, faces: sel.size, vertices: vs.size, bbox, vistas, camadas_vista_frente: { frente: { arquivo: 'camada-frente.png', faces: frente.length }, tras: { arquivo: 'camada-tras.png', faces: tras.length }, metodo: 'face vai para "frente" quando, no centroide projetado, a profundidade dela é maior ou igual à do corpo sem o item (tolerância de 2 mm); senão vai para "tras"' },
    deformacao: { pesos_medios_por_junta: pesos, juntas_com_peso: Object.keys(pesos).length }, ancoras };
  fs.writeFileSync(path.join(dir, `dados-${nome}.json`), JSON.stringify(info, null, 2) + '\n');
  result.itens[nome] = { faces: sel.size, camadas: [frente.length, tras.length], pesos };
}
result.tempo_s = (Date.now() - t0) / 1000;
result.selecao = A.resolved;
fs.writeFileSync(path.join(outDir, 'execucao.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result.itens), 'tempo', result.tempo_s);
