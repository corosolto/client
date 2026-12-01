// Folha de item da M4 (§10.6): traço ortográfico derivado do GLB do jogo, sem IA.
// Reproduz a transformação de weaponModel('m4') de public/js/weapons.js (CFG.m4 = len 0.84,
// rot [0,90,0], gripZ 0.62; sem skin, sem pente procedural: MAG não tem m4) e mede as
// âncoras com o mesmo código de gripPoints()/measureGun(). Renderiza cada vista com
// z-buffer próprio e desenha só as arestas visíveis (silhueta + vincos >= 30°).
//
// Uso: node m4-folha.mjs <m4.glb> <outdir> [px_por_metro]
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import sharp from 'sharp';

const [glbPath, outDir, pxpmArg] = process.argv.slice(2);
const PXPM = Number(pxpmArg || 2000);          // pixels por metro (mesma escala em todas as vistas)
const CFG = { len: 0.84, rot: [0, 90, 0], gripZ: 0.62 };
const CREASE_DEG = 30;
const t0 = Date.now();

/* ---------- GLB sem imagens: o GLTFLoader do three precisa de DOM para texturas.
   Só a geometria importa para o traço, então tiramos images/textures/samplers e as
   referências de material ANTES do parse. A geometria (accessors/bufferViews) fica intacta. */
function stripTextures(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + jsonLen)));
  const removed = { images: (json.images || []).length, textures: (json.textures || []).length };
  delete json.images; delete json.textures; delete json.samplers;
  for (const m of json.materials || []) {
    if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; }
    delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture;
    if (m.extensions) delete m.extensions;
  }
  if (json.extensionsUsed) json.extensionsUsed = json.extensionsUsed.filter((e) => !/texture/i.test(e));
  if (json.extensionsRequired) json.extensionsRequired = json.extensionsRequired.filter((e) => !/texture/i.test(e));
  let jb = Buffer.from(JSON.stringify(json));
  const pad = (4 - (jb.length % 4)) % 4; jb = Buffer.concat([jb, Buffer.alloc(pad, 0x20)]);
  const rest = buf.subarray(20 + jsonLen);               // chunk BIN como veio
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + jb.length + rest.length, 8);
  head.writeUInt32LE(jb.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  const out = Buffer.concat([head, jb, rest]);
  return { ab: out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength), removed };
}

const raw = fs.readFileSync(glbPath);
const { ab, removed } = stripTextures(raw);
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(ab, '', res, rej));

/* ---------- weaponModel('m4') sem skin ---------- */
const model = gltf.scene;
model.rotation.set(CFG.rot[0] * Math.PI / 180, CFG.rot[1] * Math.PI / 180, CFG.rot[2] * Math.PI / 180);
const wrap = new THREE.Group(); wrap.add(model); wrap.updateMatrixWorld(true);
const box0 = new THREE.Box3().setFromObject(wrap);
const zlen = (box0.max.z - box0.min.z) || 1;
const s = Math.min(8, Math.max(0.05, CFG.len / zlen));
wrap.scale.setScalar(s); wrap.updateMatrixWorld(true);
const b2 = new THREE.Box3().setFromObject(wrap);
const gripWorldZ = b2.max.z - (b2.max.z - b2.min.z) * CFG.gripZ;
model.position.z -= gripWorldZ / s;
wrap.updateMatrixWorld(true);

/* ---------- triângulos no espaço do grupo (grip na origem, cano +Z, metros) ---------- */
const tris = [];      // [ax,ay,az,bx,by,bz,cx,cy,cz]
const allPts = [];
wrap.traverse((o) => {
  if (!o.isMesh || !o.geometry?.attributes?.position) return;
  const g = o.geometry, pos = g.attributes.position, idx = g.index;
  const P = []; const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); P.push([v.x, v.y, v.z]); }
  const step = Math.max(1, Math.ceil(pos.count / 30000));
  for (let i = 0; i < pos.count; i += step) allPts.push(P[i]);
  const n = idx ? idx.count : pos.count;
  for (let i = 0; i < n; i += 3) {
    const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2;
    tris.push([...P[a], ...P[b], ...P[c]]);
  }
});

/* ---------- measureGun (mesmo algoritmo do runtime) ---------- */
const box = new THREE.Box3(); for (const p of allPts) box.expandByPoint(new THREE.Vector3(...p));
const L = Math.max(1e-4, box.max.z - box.min.z);
const cut = box.max.z - L * 0.02;
let mz = [0, 0, 0], nmz = 0;
for (const p of allPts) if (p[2] >= cut) { mz[0] += p[0]; mz[1] += p[1]; mz[2] += p[2]; nmz++; }
mz = nmz ? mz.map((x) => x / nmz) : [0, 0, box.max.z];
// coronha: NÃO existe âncora nomeada no runtime. Método derivado, espelho da boca:
// centroide dos vértices nos 2% mais recuados em -Z do mesmo box medido.
const cutB = box.min.z + L * 0.02;
let st = [0, 0, 0], nst = 0;
for (const p of allPts) if (p[2] <= cutB) { st[0] += p[0]; st[1] += p[1]; st[2] += p[2]; nst++; }
st = st.map((x) => x / nst);
const fore = [0.005, -0.045, 0.82 * CFG.len * (1 - CFG.gripZ) * 0.72];

/* ---------- vistas ortográficas ---------- */
// cada vista: eixos de tela (direita, cima) e direção de visão (do olho para a cena)
const VIEWS = {
  perfil: { right: [0, 0, 1], up: [0, 1, 0], look: [1, 0, 0], desc: 'lado -X da arma (câmera em -X olhando +X); boca à direita (+Z), cima +Y' },
  frente: { right: [1, 0, 0], up: [0, 1, 0], look: [0, 0, -1], desc: 'de frente para a boca (câmera em +Z olhando -Z); direita da tela = +X, cima +Y' },
  costas: { right: [-1, 0, 0], up: [0, 1, 0], look: [0, 0, 1], desc: 'de frente para a coronha (câmera em -Z olhando +Z); direita da tela = -X, cima +Y' },
  topo: { right: [0, 0, 1], up: [1, 0, 0], look: [0, -1, 0], desc: 'de cima (câmera em +Y olhando -Y); boca à direita (+Z), cima da tela = +X' },
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const MARGIN = 40;

// arestas: adjacência por posição quantizada
const key = (x, y, z) => `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
const edgeMap = new Map();
const normals = tris.map((t) => {
  const u = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], w = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const l = Math.hypot(...n) || 1; return n.map((x) => x / l);
});
tris.forEach((t, ti) => {
  const V = [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]];
  for (let e = 0; e < 3; e++) {
    const a = V[e], b = V[(e + 1) % 3];
    const ka = key(...a), kb = key(...b); if (ka === kb) continue;
    const k = ka < kb ? ka + '|' + kb : kb + '|' + ka;
    if (!edgeMap.has(k)) edgeMap.set(k, { a, b, f: [] });
    edgeMap.get(k).f.push(ti);
  }
});
const cosCrease = Math.cos(CREASE_DEG * Math.PI / 180);
const edges = [...edgeMap.values()];

async function renderView(name) {
  const V = VIEWS[name];
  const proj = (p) => [dot(p, V.right), dot(p, V.up), -dot(p, V.look)];   // depth: maior = mais perto do olho
  // extensão
  let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
  for (const p of allPts) { const q = proj(p); minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); miny = Math.min(miny, q[1]); maxy = Math.max(maxy, q[1]); }
  const W = Math.ceil((maxx - minx) * PXPM) + 2 * MARGIN, H = Math.ceil((maxy - miny) * PXPM) + 2 * MARGIN;
  const toPx = (q) => [MARGIN + (q[0] - minx) * PXPM, MARGIN + (maxy - q[1]) * PXPM, q[2]];
  // z-buffer
  const Z = new Float32Array(W * H).fill(-Infinity);
  for (const t of tris) {
    const A = toPx(proj([t[0], t[1], t[2]])), B = toPx(proj([t[3], t[4], t[5]])), C = toPx(proj([t[6], t[7], t[8]]));
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
    const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    const den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]); if (Math.abs(den) < 1e-12) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const l1 = ((B[1] - C[1]) * (px - C[0]) + (C[0] - B[0]) * (py - C[1])) / den;
      const l2 = ((C[1] - A[1]) * (px - C[0]) + (A[0] - C[0]) * (py - C[1])) / den;
      const l3 = 1 - l1 - l2; if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      const z = l1 * A[2] + l2 * B[2] + l3 * C[2]; const i = y * W + x; if (z > Z[i]) Z[i] = z;
    }
  }
  // arestas a desenhar: silhueta (um lado frente, outro costas ou aresta de borda) e vincos
  const img = new Uint8Array(W * H).fill(255);
  const tol = 0.0025 + 2 / PXPM;   // folga de profundidade (m)
  const look = V.look; let drawn = 0;
  const plot = (x, y, wgt) => { for (let dy = -wgt; dy <= wgt; dy++) for (let dx = -wgt; dx <= wgt; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && dx * dx + dy * dy <= wgt * wgt + 0.5) img[Y * W + X] = 0; } };
  for (const e of edges) {
    let kind = null;
    if (e.f.length === 1) kind = 'borda';
    else {
      const f0 = dot(normals[e.f[0]], look) < 0, f1 = dot(normals[e.f[1]], look) < 0;
      if (f0 !== f1) kind = 'silhueta';
      else if (dot(normals[e.f[0]], normals[e.f[1]]) < cosCrease && f0) kind = 'vinco';
    }
    if (!kind) continue;
    const A = toPx(proj(e.a)), B = toPx(proj(e.b));
    const n = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) * 2));
    const wgt = kind === 'vinco' ? 1 : 2;
    for (let k = 0; k <= n; k++) {
      const u = k / n, x = A[0] + (B[0] - A[0]) * u, y = A[1] + (B[1] - A[1]) * u, z = A[2] + (B[2] - A[2]) * u;
      const xi = Math.floor(x), yi = Math.floor(y); if (xi < 0 || yi < 0 || xi >= W || yi >= H) continue;
      let zmax = -Infinity; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = xi + dx, Y = yi + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) zmax = Math.max(zmax, Z[Y * W + X]); }
      if (z >= zmax - tol || zmax === -Infinity) { plot(xi, yi, wgt); drawn++; }
    }
  }
  const file = path.join(outDir, `fonte-${name}.png`);
  await sharp(Buffer.from(img), { raw: { width: W, height: H, channels: 1 } }).png({ compressionLevel: 9 }).toFile(file);
  const anchorsPx = {};
  for (const [k, p] of Object.entries({ punho: [0, 0, 0], guarda: fore, boca: mz, coronha: st })) {
    const q = toPx(proj(p)); anchorsPx[k] = [+q[0].toFixed(1), +q[1].toFixed(1)];
  }
  // direções +Y e +Z projetadas nesta vista (vetor de tela, y para baixo)
  const dir = (d) => [+dot(d, V.right).toFixed(3), +(-dot(d, V.up)).toFixed(3)];
  return { arquivo: path.basename(file), largura: W, altura: H, px_por_metro: PXPM, margem_px: MARGIN, origem_tela_m: [minx, maxy], descricao: V.desc,
    eixos_tela: { direita: V.right, cima: V.up, olhar: V.look }, ancoras_px: anchorsPx, cima_mais_Y_na_tela: dir([0, 1, 0]), frente_mais_Z_na_tela: dir([0, 0, 1]), arestas_desenhadas_amostras: drawn };
}

fs.mkdirSync(outDir, { recursive: true });
const tRender0 = Date.now();
const vistas = {};
for (const n of Object.keys(VIEWS)) vistas[n] = await renderView(n);
const tRender = (Date.now() - tRender0) / 1000;

const r3 = (a) => a.map((x) => +x.toFixed(4));
const anc = {
  arma: 'm4', glb: 'public/models/weapons/m4.glb', unidade: 'metro', espaco: 'gun-space de weaponModel(\'m4\'): grip na origem, cano +Z, cima +Y, escala real (len 0.84)',
  eixos: { cima: [0, 1, 0], frente: [0, 0, 1] },
  ancoras: {
    punho: { ponto: [0, 0, 0], direcao: { cima: [0, 1, 0], frente: [0, 0, 1] }, origem: "gripPoints('m4').grip (public/js/weapons.js)" },
    guarda: { ponto: r3(fore), direcao: { cima: [0, 1, 0], frente: [0, 0, 1] }, origem: "gripPoints('m4').fore = (0.005, -0.045, 0.82 * len * (1 - gripZ) * 0.72) com len 0.84, gripZ 0.62" },
    boca: { ponto: r3(mz), direcao: { cima: [0, 1, 0], frente: [0, 0, 1] }, origem: "weaponMetrics('m4').muzzle, recalculado pelo mesmo algoritmo de measureGun: centroide dos vértices nos 2% mais avançados em +Z", vertices_usados: nmz },
    coronha: { ponto: r3(st), direcao: { cima: [0, 1, 0], frente: [0, 0, 1] }, origem: 'DERIVADA, não existe âncora nomeada no runtime: centroide dos vértices nos 2% mais recuados em -Z do mesmo box medido (espelho do método da boca)', vertices_usados: nst },
  },
  box_medido: { min: r3(box.min.toArray()), max: r3(box.max.toArray()), comprimento_z: +L.toFixed(4) },
  normalizacao: { rot_graus: CFG.rot, escala_s: +s.toFixed(6), zlen_antes: +zlen.toFixed(6), gripZ: CFG.gripZ, deslocamento_model_z: +(-gripWorldZ / s).toFixed(6) },
};
fs.writeFileSync(path.join(outDir, 'ancoras-m4.json'), JSON.stringify(anc, null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'vistas-m4.json'), JSON.stringify({ vistas, render_s: tRender, total_s: (Date.now() - t0) / 1000, triangulos: tris.length, pontos_medida: allPts.length, texturas_removidas_para_parse: removed, vinco_graus: CREASE_DEG }, null, 2) + '\n');
console.log(JSON.stringify({ tris: tris.length, s, L, muzzle: mz, stock: st, fore, render_s: tRender }));
