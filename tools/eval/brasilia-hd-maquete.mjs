/* Extrai da maquete da planta A (GLB, fora do repo) as posições que o mapa tem de respeitar.
 *
 *   node tools/eval/brasilia-hd-maquete.mjs <a.glb>  -> tools/eval/brasilia-hd-maquete.json
 *
 * Uma peça é um pedaço conexo da malha de um lugar. Ficam de fora o que não é lugar da planta
 * (`folha-*`, `materiais`, `fundo`), junta de piso, metal fino e copa de árvore. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const FORA = /^(folha-.*|materiais|fundo)$/;
const MATERIAL_FORA = new Set(['metal', 'junta', 'folha', 'boneco', 'fogo']);
const CENARIO = new Set(['congresso', 'panteao', 'pira', 'mastro']);
const PELO_PE = { 'palmeira-imperial': ['tronco', 0.5], 'arvore-cerrado': ['casca', 0.25], luminaria: ['concreto', 9] };
/* Muros soltos da planta A que o mapa tirou para abrir a vista (C24): centro [x, z] de cada um. */
const MUROS_TIRADOS = [[7, -24], [-7, 24], [-9, -8], [15, 12], [27, -44], [14, -18], [-14, 18], [24, 20], [25, -22], [-36, 21], [-33, 36], [-36, -21], [-33, -36]];
const tirado = (nome, c) => nome === 'muro-granito' && MUROS_TIRADOS.some(([x, z]) => Math.hypot((c[0] + c[3]) / 2 - x, (c[2] + c[5]) / 2 - z) < 0.1);
const TIPOS = { 5121: [1, 'readUInt8'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] };
const LARGURA = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

const caminho = process.argv[2];
if (!caminho) { console.error('uso: node tools/eval/brasilia-hd-maquete.mjs <a.glb>'); process.exit(1); }
const arquivo = readFileSync(caminho);
const tamanhoJson = arquivo.readUInt32LE(12);
const glb = JSON.parse(arquivo.subarray(20, 20 + tamanhoJson));
const dados = arquivo.subarray(28 + tamanhoJson);

function leitura(i) {
  const a = glb.accessors[i], v = glb.bufferViews[a.bufferView], [bytes, le] = TIPOS[a.componentType], n = LARGURA[a.type];
  const inicio = (v.byteOffset || 0) + (a.byteOffset || 0), passo = v.byteStride || bytes * n;
  return Array.from({ length: a.count }, (_, k) => Array.from({ length: n }, (_x, c) => dados[le](inicio + k * passo + c * bytes)));
}

function pecasDe(primitiva, t) {
  const vertices = leitura(primitiva.attributes.POSITION);
  const indices = primitiva.indices === undefined ? vertices.map((_, k) => k) : leitura(primitiva.indices).flat();
  const pai = [], chave = new Map(), pontos = [];
  const raiz = (x) => { while (pai[x] !== x) { pai[x] = pai[pai[x]]; x = pai[x]; } return x; };
  const ids = vertices.map((v) => {
    const k = v.map((c) => c.toFixed(3)).join();
    if (!chave.has(k)) { chave.set(k, pai.length); pai.push(pai.length); pontos.push(v.map((c, e) => c + t[e])); }
    return chave.get(k);
  });
  for (let k = 0; k < indices.length; k += 3) for (const w of [1, 2]) pai[raiz(ids[indices[k + w]])] = raiz(ids[indices[k]]);
  const grupos = new Map();
  pontos.forEach((p, k) => { const r = raiz(k); if (!grupos.has(r)) grupos.set(r, []); grupos.get(r).push(p); });
  return [...grupos.values()];
}

const arredonda = (v) => Math.round(v * 1000) / 1000;
const extremos = (pontos) => [...[0, 1, 2].map((e) => arredonda(Math.min(...pontos.map((p) => p[e])))), ...[0, 1, 2].map((e) => arredonda(Math.max(...pontos.map((p) => p[e]))))];

/* A caixa alinhada não distingue +8° de -8°; o sinal da covariância distingue. */
const covarianciaXZ = (pontos) => {
  const media = (f) => pontos.reduce((s, p) => s + f(p), 0) / pontos.length;
  return media((p) => p[0] * p[2]) - media((p) => p[0]) * media((p) => p[2]);
};

const lugares = {};
for (const no of glb.nodes) {
  if (no.mesh === undefined || FORA.test(no.name)) continue;
  if (no.rotation || no.scale || no.children?.length) throw new Error(`${no.name}: a maquete deixou de ser só translação`);
  const lugar = lugares[no.name] = { origem: (no.translation || [0, 0, 0]).map(arredonda), pecas: [], giros: {}, pes: [] };
  for (const primitiva of glb.meshes[no.mesh].primitives) {
    const material = glb.materials[primitiva.material].name, grupos = pecasDe(primitiva, no.translation || [0, 0, 0]);
    const pe = PELO_PE[no.name];
    if (pe) {
      if (material !== pe[0]) continue;
      for (const pontos of grupos) {
        const chao = pontos.filter((p) => p[1] < pe[1]);
        if (!chao.length || Math.min(...chao.map((p) => p[1])) > 0.1) continue;
        const x = chao.reduce((s, p) => s + p[0], 0) / chao.length, z = chao.reduce((s, p) => s + p[2], 0) / chao.length;
        if (!lugar.pes.some(([a, b]) => Math.hypot(a - x, b - z) < 1.5)) lugar.pes.push([arredonda(x), arredonda(z)]);
      }
      continue;
    }
    if (MATERIAL_FORA.has(material)) continue;
    for (const pontos of grupos) {
      const caixa = extremos(pontos), lados = [0, 1, 2].map((e) => caixa[e + 3] - caixa[e]).sort((a, b) => b - a);
      if (lados[0] < (CENARIO.has(no.name) ? 8 : 1) || lados[1] < (CENARIO.has(no.name) ? 3 : 0.4)) continue;
      if (tirado(no.name, caixa)) continue;
      lugar.pecas.push([material, ...caixa]);
      if (pontos.length === 8) lugar.giros[lugar.pecas.length - 1] = arredonda(covarianciaXZ(pontos));
    }
  }
}

for (const l of Object.values(lugares)) for (const [k, v] of Object.entries(l.giros)) if (Math.abs(v) < 0.02) delete l.giros[k];
const saida = { fonte: 'maquete da planta A', sha256: createHash('sha256').update(arquivo).digest('hex'), lugares };
const texto = JSON.stringify(saida, null, 1).replace(/\[\s+([^[\]]*?)\s+\]/g, (_, miolo) => `[${miolo.replace(/\s*\n\s*/g, ' ')}]`);
writeFileSync(new URL('./brasilia-hd-maquete.json', import.meta.url), `${texto}\n`);
for (const [nome, l] of Object.entries(lugares)) console.log(`${nome.padEnd(20)} ${l.pecas.length} peças  ${l.pes.length} pés`);
