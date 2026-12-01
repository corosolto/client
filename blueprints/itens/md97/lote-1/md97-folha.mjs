import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';

const [glbPath, weaponsPath, outDir, pxpmArg] = process.argv.slice(2);
if (!glbPath || !weaponsPath || !outDir) {
  console.error('Uso: node md97-folha.mjs <md97.glb> <public/js/weapons.js> <outdir> [px_por_metro]');
  process.exit(2);
}
const PXPM = Number(pxpmArg || 2000);
const CREASE_DEG = 30;
const MARGIN = 40;
const t0 = Date.now();
const weapons = fs.readFileSync(weaponsPath, 'utf8');
const compact = weapons.replace(/\s+/g, ' ');
const cfgMatch = weapons.match(/md97:\s*\{\s*len:\s*([\d.]+),\s*rot:\s*\[([\d.,\s-]+)\],\s*gripZ:\s*([\d.]+)/);
assert(cfgMatch, 'CFG.md97 não encontrado');
const CFG = { len: Number(cfgMatch[1]), rot: cfgMatch[2].split(',').map(Number), gripZ: Number(cfgMatch[3]) };
assert.deepEqual(CFG.rot, [0, 270, 0], 'a derivação com yaw de 270 graus deixou de corresponder ao runtime');
const oneHanded = compact.match(/ONE_HANDED = new Set\(\[([^\]]*)\]\)/);
assert(oneHanded && !oneHanded[1].includes("'md97'"), 'MD97 entrou em ONE_HANDED; a âncora de guarda precisa ser revista');
const aliasMatch = compact.match(/const MODEL_ALIAS = \{([^}]*)\}/);
assert(aliasMatch && !/(?:^|[,\s])md97\s*:/.test(aliasMatch[1]), 'md97 passou a usar outro GLB por MODEL_ALIAS');
assert(compact.includes('model.rotation.set(cfg.rot[0] * Math.PI / 180, cfg.rot[1] * Math.PI / 180, cfg.rot[2] * Math.PI / 180)'), 'rotação do modelo mudou');
assert(compact.includes('new THREE.Vector3(0.005, -0.045, 0.82 * cfg.len * (1 - cfg.gripZ) * 0.72)'), 'fórmula de gripPoints mudou');
assert(compact.includes('const cut = box.max.z - L * 0.02'), 'medição da boca mudou');
assert(compact.includes('model.position.z -= gripWorldZ / s'), 'deslocamento do grip mudou');
const magMatch = compact.match(/md97: \{ x: (-?[\d.]+), cor: 0x[0-9a-fA-F]+, seg: \[(.*?)\] \}/);
assert(magMatch, 'MAG.md97 não encontrado');
const MAG = { x: Number(magMatch[1]), seg: [] };
for (const match of magMatch[2].matchAll(/\{ w: ([\d.]+), h: ([\d.]+), d: ([\d.]+), y: (-?[\d.]+), z: (-?[\d.]+), rake: (-?[\d.]+) \}/g)) {
  MAG.seg.push({ w: Number(match[1]), h: Number(match[2]), d: Number(match[3]), y: Number(match[4]), z: Number(match[5]), rake: Number(match[6]) });
}
assert.equal(MAG.seg.length, 2, 'a derivação espera os dois segmentos de MAG.md97');
assert(compact.includes("const MAG_ON = (typeof location === 'undefined') || new URLSearchParams(location.search).get('pente') !== '0'"), 'ativação do carregador mudou');
assert(compact.includes('geo = new THREE.BoxGeometry(s.w, s.h, s.d)'), 'geometria do carregador mudou');
assert(compact.includes('m.position.set(spec.x, s.y, s.z)'), 'posição do carregador mudou');
assert(compact.includes('m.rotation.x = (s.rake || 0) * Math.PI / 180'), 'inclinação do carregador mudou');
assert(compact.includes('mag.scale.setScalar(1 / s); wrap.add(mag)'), 'escala do carregador deixou de cancelar a normalização');

const raw = fs.readFileSync(glbPath);
const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
assert.equal(dv.getUint32(0, true), 0x46546c67, 'não é GLB');
assert.equal(dv.getUint32(4, true), 2, 'GLB não é versão 2');
assert.equal(dv.getUint32(8, true), raw.length, 'comprimento GLB divergente');
const jsonLen = dv.getUint32(12, true);
assert.equal(dv.getUint32(16, true), 0x4e4f534a, 'chunk JSON ausente');
const gltf = JSON.parse(new TextDecoder().decode(raw.subarray(20, 20 + jsonLen)));
const binHeader = 20 + jsonLen;
const binLen = dv.getUint32(binHeader, true);
assert.equal(dv.getUint32(binHeader + 4, true), 0x004e4942, 'chunk BIN ausente');
const bin = raw.subarray(binHeader + 8, binHeader + 8 + binLen);
assert.equal(gltf.nodes.length, 1, 'a derivação espera o nó único da MD97');
for (const key of ['matrix', 'translation', 'rotation', 'scale']) assert.equal(gltf.nodes[0][key], undefined, `transformação de nó não tratada: ${key}`);

function componentReader(componentType) {
  if (componentType === 5126) return (b, o) => b.readFloatLE(o);
  if (componentType === 5125) return (b, o) => b.readUInt32LE(o);
  if (componentType === 5123) return (b, o) => b.readUInt16LE(o);
  if (componentType === 5121) return (b, o) => b.readUInt8(o);
  throw new Error(`componentType não tratado: ${componentType}`);
}
function accessor(index, expectedType) {
  const a = gltf.accessors[index];
  assert.equal(a.type, expectedType);
  const view = gltf.bufferViews[a.bufferView];
  const components = { SCALAR: 1, VEC3: 3 }[expectedType];
  const sizes = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 };
  const read = componentReader(a.componentType);
  const stride = view.byteStride || components * sizes[a.componentType];
  const start = (view.byteOffset || 0) + (a.byteOffset || 0);
  const rows = [];
  for (let i = 0; i < a.count; i++) {
    const row = [];
    for (let c = 0; c < components; c++) row.push(read(bin, start + i * stride + c * sizes[a.componentType]));
    rows.push(row);
  }
  return rows;
}
const sourcePoints = [];
const sourceTriangles = [];
for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) {
  assert.equal(primitive.mode ?? 4, 4, 'somente triângulos');
  const positions = accessor(primitive.attributes.POSITION, 'VEC3');
  const indices = accessor(primitive.indices, 'SCALAR').map((v) => v[0]);
  const offset = sourcePoints.length;
  sourcePoints.push(...positions);
  for (let i = 0; i < indices.length; i += 3) sourceTriangles.push(indices.slice(i, i + 3).map((v) => v + offset));
}
const bounds = (points) => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p[i]); max[i] = Math.max(max[i], p[i]); }
  return { min, max };
};
const yaw = CFG.rot[1] * Math.PI / 180;
const cos = Math.cos(yaw), sin = Math.sin(yaw);
const rotatedPoints = sourcePoints.map((p) => [cos * p[0] + sin * p[2], p[1], -sin * p[0] + cos * p[2]]);
const box0 = bounds(rotatedPoints);
const zlen = box0.max[2] - box0.min[2] || 1;
const s = Math.min(8, Math.max(0.05, CFG.len / zlen));
const gripWorldZ = box0.max[2] * s - (box0.max[2] - box0.min[2]) * s * CFG.gripZ;
const points = rotatedPoints.map((p) => [p[0] * s, p[1] * s, p[2] * s - gripWorldZ]);
const glbPointCount = points.length;
const magTriangles = [];
const corners = [
  [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
  [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
];
const boxFaces = [
  [0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3],
  [1, 2, 6, 5], [0, 1, 5, 4], [3, 7, 6, 2],
];
for (const seg of MAG.seg) {
  const offset = points.length;
  const angle = seg.rake * Math.PI / 180, c = Math.cos(angle), sn = Math.sin(angle);
  for (const face of boxFaces) {
    for (const corner of face) {
      const [sx, sy, sz] = corners[corner];
      const x = sx * seg.w / 2, y = sy * seg.h / 2, z = sz * seg.d / 2;
      points.push([x + MAG.x, c * y - sn * z + seg.y, sn * y + c * z + seg.z]);
    }
  }
  for (let face = 0; face < 6; face++) {
    const a = offset + face * 4;
    magTriangles.push([a, a + 1, a + 2], [a, a + 2, a + 3]);
  }
}
assert.equal(magTriangles.length, 24, 'o carregador procedural precisa de 12 triângulos por segmento');
assert(points.length <= 30000, 'acima de 30 mil pontos a amostragem precisa ser por malha, como no runtime');
const step = Math.max(1, Math.ceil(points.length / 30000));
const allPts = points.filter((_, i) => i % step === 0);
const tris = [...sourceTriangles, ...magTriangles].map((ids) => ids.flatMap((id) => points[id]));
const box = bounds(allPts);
const L = Math.max(1e-4, box.max[2] - box.min[2]);
assert(Math.abs(L - CFG.len) < 1e-6, 'comprimento normalizado diverge de CFG.len');
const cut = box.max[2] - L * 0.02;
const advanced = allPts.filter((p) => p[2] >= cut);
assert(advanced.length > 0, 'boca sem vértices');
const mz = [0, 1, 2].map((i) => advanced.reduce((sum, p) => sum + p[i], 0) / advanced.length);
const cutB = box.min[2] + L * 0.02;
const receded = allPts.filter((p) => p[2] <= cutB);
assert(receded.length > 0, 'coronha sem vértices');
const st = [0, 1, 2].map((i) => receded.reduce((sum, p) => sum + p[i], 0) / receded.length);
const fore = [0.005, -0.045, 0.82 * CFG.len * (1 - CFG.gripZ) * 0.72];
const anchors = { punho: [0, 0, 0], guarda: fore, boca: mz, coronha: st };

const VIEWS = {
  perfil: { right: [0, 0, 1], up: [0, 1, 0], look: [1, 0, 0], desc: 'lado -X da arma (câmera em -X olhando +X); boca à direita (+Z), cima +Y' },
  frente: { right: [1, 0, 0], up: [0, 1, 0], look: [0, 0, -1], desc: 'de frente para a boca (câmera em +Z olhando -Z); direita da tela = +X, cima +Y' },
  costas: { right: [-1, 0, 0], up: [0, 1, 0], look: [0, 0, 1], desc: 'de frente para a coronha (câmera em -Z olhando +Z); direita da tela = -X, cima +Y' },
  topo: { right: [0, 0, 1], up: [1, 0, 0], look: [0, -1, 0], desc: 'de cima (câmera em +Y olhando -Y); boca à direita (+Z), cima da tela = +X' },
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const key = (p) => p.map((x) => Math.round(x * 1e5)).join(',');
const edgeMap = new Map();
const normals = tris.map((t) => {
  const u = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], w = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const l = Math.hypot(...n) || 1;
  return n.map((x) => x / l);
});
tris.forEach((t, ti) => {
  const vertices = [t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)];
  for (let e = 0; e < 3; e++) {
    const a = vertices[e], b = vertices[(e + 1) % 3];
    const ka = key(a), kb = key(b);
    if (ka === kb) continue;
    const edgeKey = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    if (!edgeMap.has(edgeKey)) edgeMap.set(edgeKey, { a, b, f: [] });
    edgeMap.get(edgeKey).f.push(ti);
  }
});
const edges = [...edgeMap.values()];
const cosCrease = Math.cos(CREASE_DEG * Math.PI / 180);

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function writePng(file, width, height, gray) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 0;
  const rows = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) rows.set(gray.subarray(y * width, (y + 1) * width), y * (width + 1) + 1);
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]));
}

fs.mkdirSync(outDir, { recursive: true });
const tRender0 = Date.now();
const vistas = {};
const art = {};
const silhouetteAudit = {};
for (const [name, V] of Object.entries(VIEWS)) {
  const project = (p) => [dot(p, V.right), dot(p, V.up), -dot(p, V.look)];
  let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
  for (const p of allPts) {
    const q = project(p);
    minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); miny = Math.min(miny, q[1]); maxy = Math.max(maxy, q[1]);
  }
  const W = Math.ceil((maxx - minx) * PXPM) + 2 * MARGIN, H = Math.ceil((maxy - miny) * PXPM) + 2 * MARGIN;
  const toPx = (q) => [MARGIN + (q[0] - minx) * PXPM, MARGIN + (maxy - q[1]) * PXPM, q[2]];
  const Z = new Float32Array(W * H).fill(-Infinity);
  for (const t of tris) {
    const A = toPx(project(t.slice(0, 3))), B = toPx(project(t.slice(3, 6))), C = toPx(project(t.slice(6, 9)));
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
    const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    const den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
    if (Math.abs(den) < 1e-12) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const l1 = ((B[1] - C[1]) * (px - C[0]) + (C[0] - B[0]) * (py - C[1])) / den;
      const l2 = ((C[1] - A[1]) * (px - C[0]) + (A[0] - C[0]) * (py - C[1])) / den;
      const l3 = 1 - l1 - l2;
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      const z = l1 * A[2] + l2 * B[2] + l3 * C[2], i = y * W + x;
      if (z > Z[i]) Z[i] = z;
    }
  }
  const img = new Uint8Array(W * H).fill(255);
  const tol = 0.0025 + 2 / PXPM;
  let drawn = 0;
  const plot = (x, y, weight) => {
    for (let dy = -weight; dy <= weight; dy++) for (let dx = -weight; dx <= weight; dx++) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < W && Y < H && dx * dx + dy * dy <= weight * weight + 0.5) img[Y * W + X] = 0;
    }
  };
  for (const e of edges) {
    let kind = null;
    if (e.f.length === 1) kind = 'borda';
    else {
      const f0 = dot(normals[e.f[0]], V.look) < 0, f1 = dot(normals[e.f[1]], V.look) < 0;
      if (f0 !== f1) kind = 'silhueta';
      else if (dot(normals[e.f[0]], normals[e.f[1]]) < cosCrease && f0) kind = 'vinco';
    }
    if (!kind) continue;
    const A = toPx(project(e.a)), B = toPx(project(e.b));
    const n = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) * 2));
    const weight = kind === 'vinco' ? 1 : 2;
    for (let k = 0; k <= n; k++) {
      const u = k / n, x = A[0] + (B[0] - A[0]) * u, y = A[1] + (B[1] - A[1]) * u, z = A[2] + (B[2] - A[2]) * u;
      const xi = Math.floor(x), yi = Math.floor(y);
      if (xi < 0 || yi < 0 || xi >= W || yi >= H) continue;
      let zmax = -Infinity;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = xi + dx, Y = yi + dy;
        if (X >= 0 && Y >= 0 && X < W && Y < H) zmax = Math.max(zmax, Z[Y * W + X]);
      }
      if (z >= zmax - tol || zmax === -Infinity) { plot(xi, yi, weight); drawn++; }
    }
  }
  const silhouette = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!Number.isFinite(Z[i])) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= W || Y >= H || !Number.isFinite(Z[Y * W + X])) silhouette[i] = 1;
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (silhouette[y * W + x]) plot(x, y, 2);
  const missingSilhouette = (image) => silhouette.reduce((sum, required, i) => sum + (required && image[i] !== 0 ? 1 : 0), 0);
  const firstSilhouette = silhouette.findIndex((v) => v === 1);
  const mutant = img.slice(); mutant[firstSilhouette] = 255;
  const mutantMissing = missingSilhouette(mutant);
  assert.equal(mutantMissing, 1, `mutante de silhueta não detectado em ${name}`);
  const missing = missingSilhouette(img);
  silhouetteAudit[name] = { pixels_silhueta: silhouette.reduce((sum, v) => sum + v, 0), pixels_sem_traco: missing, mutante_pixels_sem_traco: mutantMissing };
  if (missing) console.error(`vista ${name}: ${missing} pixels de silhueta sem traço`);
  assert(img.some((v) => v === 0), `vista ${name} vazia`);
  const file = path.join(outDir, `fonte-${name}.png`);
  writePng(file, W, H, img);
  art[name] = { img, W, H };
  const anchorsPx = {};
  for (const [k, p] of Object.entries(anchors)) {
    const q = toPx(project(p));
    anchorsPx[k] = [+q[0].toFixed(1), +q[1].toFixed(1)];
    assert(q[0] >= 0 && q[0] <= W && q[1] >= 0 && q[1] <= H, `âncora ${k}/${name} fora da vista`);
  }
  const dir = (d) => [+dot(d, V.right).toFixed(3), +(-dot(d, V.up)).toFixed(3)];
  vistas[name] = {
    arquivo: path.basename(file), largura: W, altura: H, px_por_metro: PXPM, margem_px: MARGIN,
    origem_tela_m: [minx, maxy], descricao: V.desc,
    eixos_tela: { direita: V.right, cima: V.up, olhar: V.look }, ancoras_px: anchorsPx,
    cima_mais_Y_na_tela: dir([0, 1, 0]), frente_mais_Z_na_tela: dir([0, 0, 1]), arestas_desenhadas_amostras: drawn,
  };
}
const missingTotal = Object.values(silhouetteAudit).reduce((sum, v) => sum + v.pixels_sem_traco, 0);
assert.equal(missingTotal, 0, `silhueta incompleta: ${JSON.stringify(silhouetteAudit)}`);
const renderSeconds = (Date.now() - tRender0) / 1000;
const r4 = (a) => a.map((x) => +x.toFixed(4));
const anc = {
  arma: 'md97', glb: 'public/models/weapons/md97.glb', unidade: 'metro',
  espaco: `gun-space de weaponModel('md97'): grip na origem, cano +Z, cima +Y, escala real (len ${CFG.len.toFixed(2)})`,
  eixos: { cima: [0, 1, 0], frente: [0, 0, 1] },
  ancoras: {
    punho: { ponto: [0, 0, 0], direcao: { cima: [0, 1, 0], frente: [0, 0, 1] }, origem: "gripPoints('md97').grip (public/js/weapons.js)" },
    guarda: { ponto: r4(fore), direcao: { cima: [0, 1, 0], frente: [0, 0, 1] }, origem: `gripPoints('md97').fore = (0.005, -0.045, 0.82 * len * (1 - gripZ) * 0.72) com len ${CFG.len.toFixed(2)}, gripZ ${CFG.gripZ}` },
    boca: { ponto: r4(mz), direcao: { cima: [0, 1, 0], frente: [0, 0, 1] }, origem: "weaponMetrics('md97').muzzle, recalculado pelo mesmo algoritmo de measureGun: centroide dos vértices nos 2% mais avançados em +Z", vertices_usados: advanced.length },
    coronha: { ponto: r4(st), direcao: { cima: [0, 1, 0], frente: [0, 0, 1] }, origem: 'DERIVADA, não existe âncora nomeada no runtime: centroide dos vértices nos 2% mais recuados em -Z do mesmo box medido (espelho do método da boca)', vertices_usados: receded.length },
  },
  box_medido: { min: r4(box.min), max: r4(box.max), comprimento_z: +L.toFixed(4) },
  normalizacao: { rot_graus: CFG.rot, escala_s: +s.toFixed(6), zlen_antes: +zlen.toFixed(6), gripZ: CFG.gripZ, deslocamento_model_z: +(-gripWorldZ / s).toFixed(6) },
  carregador_procedural: {
    presente_no_glb: false, origem: "MAG.md97 e buildMag('md97') em public/js/weapons.js; geometria ausente no GLB e acrescentada por weaponModel",
    x: MAG.x, segmentos: MAG.seg, vertices: points.length - glbPointCount, triangulos: magTriangles.length,
    transformacao: 'BoxGeometry por segmento, rotação X=rake e translação (MAG.x,y,z); a escala 1/s do grupo cancela a escala s do wrap, preservando metros no gun-space',
  },
};
fs.writeFileSync(path.join(outDir, 'ancoras-md97.json'), `${JSON.stringify(anc, null, 2)}\n`);
fs.writeFileSync(path.join(outDir, 'vistas-md97.json'), `${JSON.stringify({
  vistas, render_s: renderSeconds, total_ate_svg_s: (Date.now() - t0) / 1000,
  triangulos: tris.length, vertices: points.length, pontos_medida: allPts.length,
  triangulos_glb: sourceTriangles.length, vertices_glb: glbPointCount,
  carregador_procedural: { vertices: points.length - glbPointCount, triangulos: magTriangles.length, segmentos: MAG.seg.length },
  vinco_graus: CREASE_DEG, dependencias: 'Node.js stdlib; SVG composto pelo ffmpeg/librsvg instalado',
}, null, 2)}\n`);

const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fmt = (n) => +Number(n).toFixed(2);
const COR = { punho: '#cd0037', guarda: '#e67800', boca: '#8200aa', coronha: '#007878' };
const RED = '#cd0037', GRN = '#008c3c', BLU = '#005adc', GRY = '#5a5a5a';
const pad = 60, title = 70, GAP = 300, LB = 120;
const W = pad + art.perfil.W + GAP + art.frente.W + GAP + art.costas.W + GAP;
const row1 = title + 40 + LB + 10 + art.perfil.H;
const row2 = 60 + art.topo.H + LB + 110;
const mannPxM = 380;
const row3 = 60 + Math.trunc(1.8 * mannPxM) + 80;
const H = row1 + row2 + row3 + 80;
const pos = {
  perfil: [pad, title + 40 + LB + 10],
  frente: [pad + art.perfil.W + GAP, title + 40 + LB + 10],
  costas: [pad + art.perfil.W + GAP + art.frente.W + GAP, title + 40 + LB + 10],
  topo: [pad, row1 + 60],
};
const names = { perfil: 'PERFIL (lado -X, boca à direita)', frente: 'FRENTE (boca)', costas: 'COSTAS (coronha)', topo: 'TOPO (boca à direita)' };
let svg = '';
const text = (x, y, value, size = 20, fill = '#1e1e1e', weight = 'normal') => {
  svg += `<text x="${fmt(x)}" y="${fmt(y)}" font-family="FreeSans, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(value)}</text>`;
};
const line = (x1, y1, x2, y2, stroke, width = 2) => {
  svg += `<line x1="${fmt(x1)}" y1="${fmt(y1)}" x2="${fmt(x2)}" y2="${fmt(y2)}" stroke="${stroke}" stroke-width="${width}"/>`;
};
svg += `<rect width="${W}" height="${H}" fill="white"/>`;
text(pad, 40, 'MD97 · folha de item (§10.6) · GLB + carregador MAG.md97 do runtime · ortográfica, mesma escala nas 4 vistas (2000 px = 1 m)', 26, '#1e1e1e', 'bold');
for (const [k, [x, y]] of Object.entries(pos)) {
  const encoded = fs.readFileSync(path.join(outDir, vistas[k].arquivo)).toString('base64');
  svg += `<image x="${x}" y="${y}" width="${art[k].W}" height="${art[k].H}" href="data:image/png;base64,${encoded}"/>`;
  text(x, y - (k === 'perfil' ? LB + 30 : 34), names[k], 20, RED);
}
function arrow(x0, y0, vx, vy, col, length = 46) {
  const n = Math.hypot(vx, vy);
  if (n < 0.2) return;
  const ux = vx / n, uy = vy / n, x1 = x0 + ux * length, y1 = y0 + uy * length;
  line(x0, y0, x1, y1, col, 3);
  const a = Math.atan2(uy, ux);
  for (const side of [2.6, -2.6]) line(x1, y1, x1 - 12 * Math.cos(a + side * 0.35), y1 - 12 * Math.sin(a + side * 0.35), col, 3);
}
function perpendicular(x0, y0, sign, col) {
  const cx = x0 + 22, cy = y0 - 30;
  svg += `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="9" fill="white" stroke="${col}" stroke-width="2"/>`;
  if (sign > 0) svg += `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="3" fill="${col}"/>`;
  else { line(cx - 6, cy - 6, cx + 6, cy + 6, col, 2); line(cx - 6, cy + 6, cx + 6, cy - 6, col, 2); }
}
const labels = [];
const show = { perfil: ['coronha', 'punho', 'guarda', 'boca'], topo: ['coronha', 'punho', 'guarda', 'boca'], frente: ['boca'], costas: ['coronha'] };
for (const [k, anchorNames] of Object.entries(show)) {
  const [px, py] = pos[k], up = vistas[k].cima_mais_Y_na_tela, fw = vistas[k].frente_mais_Z_na_tela;
  for (const n of anchorNames) {
    const [ax, ay] = vistas[k].ancoras_px[n], X = px + ax, Y = py + ay, col = COR[n];
    svg += `<circle cx="${fmt(X)}" cy="${fmt(Y)}" r="8" fill="none" stroke="${col}" stroke-width="3"/>`;
    line(X - 14, Y, X + 14, Y, col); line(X, Y - 14, X, Y + 14, col);
    if (Math.hypot(...up) >= 0.2) arrow(X, Y, up[0], up[1], GRN);
    else {
      svg += `<circle cx="${fmt(X)}" cy="${fmt(Y - 34)}" r="9" fill="white" stroke="${GRN}" stroke-width="2"/>`;
      svg += `<circle cx="${fmt(X)}" cy="${fmt(Y - 34)}" r="3" fill="${GRN}"/>`;
    }
    if (Math.hypot(...fw) >= 0.2) arrow(X, Y, fw[0], fw[1], BLU);
    else perpendicular(X, Y, k === 'frente' ? 1 : -1, BLU);
    labels.push({ k, n, X, Y, col });
  }
}
const boxes = [];
for (const k of ['perfil', 'topo', 'frente', 'costas']) {
  const [px, py] = pos[k];
  const items = labels.filter((l) => l.k === k).sort((a, b) => a.X - b.X);
  const ty = k === 'perfil' ? py - LB + 8 : k === 'topo' ? py + art[k].H + 30 : py + art[k].H + 14;
  let nextx = px;
  for (const item of items) {
    const w = 250, h = 46;
    const tx = ['perfil', 'topo'].includes(k) ? Math.max(nextx, Math.min(item.X - w / 2, px + art[k].W - w)) : px;
    const box = [Math.trunc(tx), Math.trunc(ty), Math.trunc(tx + w), Math.trunc(ty + h)];
    const gx = Math.min(Math.max(item.X, box[0] + 6), box[2] - 6), gy = ty < item.Y ? box[3] : box[1];
    const angle = Math.atan2(gy - item.Y, gx - item.X);
    line(item.X + 16 * Math.cos(angle), item.Y + 16 * Math.sin(angle), gx, gy, item.col, 1);
    svg += `<rect x="${box[0]}" y="${box[1]}" width="${w}" height="${h}" fill="white" stroke="${item.col}" stroke-width="1"/>`;
    text(box[0] + 6, box[1] + 18, item.n, 16, item.col);
    const p = anc.ancoras[item.n].ponto;
    text(box[0] + 6, box[1] + 39, `(${p.map((v) => `${v >= 0 ? '+' : ''}${v.toFixed(3)}`).join(', ')}) m`, 16, item.col);
    boxes.push({ vista: k, ancora: item.n, caixa: box });
    nextx = tx + w + 20;
  }
}
function artDarkIn(box) {
  for (const [k, [px, py]] of Object.entries(pos)) {
    const ix0 = Math.max(box[0], px), iy0 = Math.max(box[1], py), ix1 = Math.min(box[2], px + art[k].W), iy1 = Math.min(box[3], py + art[k].H);
    for (let y = iy0; y < iy1; y++) for (let x = ix0; x < ix1; x++) if (art[k].img[(y - py) * art[k].W + x - px] < 128) return k;
  }
  return null;
}
const checks = boxes.map((entry, i) => ({
  ...entry,
  sobre_traco: artDarkIn(entry.caixa),
  sobre_outro_rotulo: boxes.slice(i + 1).filter((other) => !(entry.caixa[2] <= other.caixa[0] || other.caixa[2] <= entry.caixa[0] || entry.caixa[3] <= other.caixa[1] || other.caixa[3] <= entry.caixa[1])).map((other) => other.ancora),
}));
fs.writeFileSync(path.join(outDir, 'md97-folha-rotulos.json'), `${JSON.stringify(checks, null, 2)}\n`);
assert(!checks.some((c) => c.sobre_traco || c.sobre_outro_rotulo.length), 'rótulo em conflito com traço ou outro rótulo');
const scaleY = pos.topo[1] + art.topo.H + LB + 40;
const scaleL = 0.10 * PXPM;
line(pad, scaleY, pad + scaleL, scaleY, '#000000', 4);
line(pad, scaleY - 8, pad, scaleY + 8, '#000000', 3); line(pad + scaleL, scaleY - 8, pad + scaleL, scaleY + 8, '#000000', 3);
text(pad + scaleL + 10, scaleY + 7, '10 cm (200 px)', 20, '#000000');
const oy = row1 + row2 + 70, ground = oy + Math.trunc(1.8 * mannPxM), bx = pad + 140;
text(pad, oy - 40, `ESCALA REAL · boneco de 1,8 m e a MD97 com ${CFG.len.toFixed(2).replace('.', ',')} m, os dois a 380 px por metro (composição)`, 20, RED);
const manH = 1.8 * mannPxM, head = manH / 7.5, manCol = '#969696';
svg += `<ellipse cx="${bx}" cy="${fmt(ground - manH + head / 2)}" rx="${fmt(head * 0.42)}" ry="${fmt(head / 2)}" fill="white" stroke="${manCol}" stroke-width="3"/>`;
const sh = ground - manH + head * 1.25;
line(bx, ground - manH + head, bx, ground - manH * 0.48, manCol, 3);
line(bx - head * 0.9, sh, bx + head * 0.9, sh, manCol, 3);
line(bx - head * 0.9, sh, bx - head * 1.1, ground - manH * 0.45, manCol, 3);
line(bx + head * 0.9, sh, bx + head * 1.1, ground - manH * 0.45, manCol, 3);
line(bx, ground - manH * 0.48, bx - head * 0.5, ground, manCol, 3);
line(bx, ground - manH * 0.48, bx + head * 0.5, ground, manCol, 3);
line(pad, ground, bx + 900, ground, '#b4b4b4', 2);
line(bx - 120, ground - manH, bx - 120, ground, '#000000', 2);
line(bx - 130, ground - manH, bx - 110, ground - manH, '#000000', 2); line(bx - 130, ground, bx - 110, ground, '#000000', 2);
text(bx - 115, ground - manH / 2, '1,8 m', 20, '#000000');
const k = mannPxM / PXPM, gw = art.perfil.W * k, gh = art.perfil.H * k, gx = bx + 160, gy = Math.trunc(ground - manH * 0.55 - gh / 2);
const gunEncoded = fs.readFileSync(path.join(outDir, 'fonte-perfil.png')).toString('base64');
svg += `<image x="${fmt(gx)}" y="${fmt(gy)}" width="${fmt(gw)}" height="${fmt(gh)}" href="data:image/png;base64,${gunEncoded}"/>`;
const gl = CFG.len * mannPxM, gm = MARGIN * k;
line(gx + gm, gy + gh + 14, gx + gm + gl, gy + gh + 14, '#000000', 2);
text(gx + gm + gl / 2 - 35, gy + gh + 36, `${CFG.len.toFixed(2).replace('.', ',')} m`, 20, '#000000');
text(pad, H - 72, "Âncoras no gun-space de weaponModel('md97'): punho e guarda = gripPoints; boca = measureGun; coronha = método derivado (2% mais recuados em -Z).", 16, GRY);
text(pad, H - 46, 'O GLB não contém o carregador: os dois segmentos de MAG.md97 entram no traço como no runtime. Setas verde/azul = +Y/+Z; cor só na composição.', 16, GRY);
const document = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${svg}</svg>\n`;
fs.writeFileSync(path.join(outDir, 'md97-folha.svg'), document);
fs.writeFileSync(path.join(outDir, 'vistas-md97.json'), `${JSON.stringify({
  vistas, render_s: renderSeconds, total_s: (Date.now() - t0) / 1000,
  triangulos: tris.length, vertices: points.length, pontos_medida: allPts.length,
  triangulos_glb: sourceTriangles.length, vertices_glb: glbPointCount,
  carregador_procedural: { vertices: points.length - glbPointCount, triangulos: magTriangles.length, segmentos: MAG.seg.length },
  vinco_graus: CREASE_DEG, dependencias: 'Node.js stdlib; SVG composto pelo ffmpeg/librsvg instalado',
  prancha_svg_px: [W, H], rotulos: { quantidade: checks.length, sobre_traco: 0, sobre_outro_rotulo: 0 },
  silhueta: silhouetteAudit,
}, null, 2)}\n`);
console.log(JSON.stringify({ tris: tris.length, vertices: points.length, glb_tris: sourceTriangles.length, glb_vertices: glbPointCount, mag_tris: magTriangles.length, mag_vertices: points.length - glbPointCount, s, L, muzzle: mz, stock: st, fore, render_s: renderSeconds, prancha_svg_px: [W, H], rotulos: checks.length, silhueta: silhouetteAudit }));
