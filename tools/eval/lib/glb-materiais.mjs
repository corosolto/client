// Lê de um GLB só o que as réguas de material precisam: fatores, imagens e área por material.
import { createHash } from 'node:crypto';

const VETOR = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const LEITOR = { 5126: ['getFloat32', 4], 5125: ['getUint32', 4], 5123: ['getUint16', 2], 5121: ['getUint8', 1] };

export function lerGlb(bytes, revisao = '') {
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (revisao && !sha.startsWith(revisao)) throw new Error(`GLB ${sha.slice(0, 10)} não é a revisão servida ${revisao}`);
  const n = bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20, 20 + n)), bin = bytes.subarray(28 + n);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const acessor = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], k = VETOR[a.type], [get, tam] = LEITOR[a.componentType];
    const passo = v.byteStride || k * tam, inicio = (v.byteOffset || 0) + (a.byteOffset || 0), saida = new Float64Array(a.count * k);
    for (let e = 0; e < a.count; e += 1) for (let c = 0; c < k; c += 1) saida[e * k + c] = dv[get](inicio + e * passo + c * tam, true);
    return saida;
  };
  const imagem = (t) => {
    const tex = json.textures[t], v = json.bufferViews[json.images[tex.source ?? tex.extensions.EXT_texture_webp.source].bufferView];
    return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  };
  return { json, acessor, imagem };
}

export function areaPorMaterial({ json, acessor }) {
  const area = new Map();
  let total = 0;
  for (const node of json.nodes) {
    if (node.mesh === undefined || !/WEAPON/.test(node.name)) continue;
    for (const p of json.meshes[node.mesh].primitives) {
      const pos = acessor(p.attributes.POSITION), idx = p.indices === undefined ? null : acessor(p.indices);
      let soma = 0;
      for (let i = 0; i < (idx ? idx.length : pos.length / 3); i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => { const o = (idx ? idx[i + k] : i + k) * 3; return [pos[o], pos[o + 1], pos[o + 2]]; });
        const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
        soma += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
      }
      const nome = json.materials[p.material].name;
      area.set(nome, (area.get(nome) || 0) + soma);
      total += soma;
    }
  }
  const arred = (v) => +v.toFixed(4);
  return [...area].map(([nome, a]) => {
    const pbr = json.materials.find((m) => m.name === nome).pbrMetallicRoughness || {};
    return { nome, area: arred(a / total), cor: (pbr.baseColorFactor || [1, 1, 1]).slice(0, 3).map(arred),
      rug: arred(pbr.roughnessFactor ?? 1), metal: arred(pbr.metallicFactor ?? 1), textura: Boolean(pbr.baseColorTexture) };
  });
}
