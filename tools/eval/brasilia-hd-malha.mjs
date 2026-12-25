/* A Praça HD vestida, em node: monta o mapa com as peças do disco e devolve os triângulos que barram luz. */
import { readFileSync, readdirSync } from 'node:fs';
import { THREE, MAPS, initTextures } from './harness.mjs';
import { acerta, entregaAcervo } from '../../public/js/map_brasilia_hd_pecas.js';
import { GLTFLoader } from '../../public/vendor/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../public/vendor/meshopt_decoder.module.js';

const PASTA = new URL('../../public/models/brasilia-hd/', import.meta.url);
/* Copa e capim deixam passar luz e mudam com a distância; água e morro não cobrem ninguém. */
const DE_FORA = /^hd-(bosque|serra|sombra-da-mata|capim|agua|espelhos|marcas|terra|chama|bandeira|peca-(cinturao|palmeira|arvore))/;

/* `volume`: luz do céu, para quem quer os materiais como vão para a placa. */
export async function pracaVestida(volume = null) {
  await MeshoptDecoder.ready; const cenas = new Map();
  for (const f of readdirSync(PASTA).filter((n) => n.endsWith('.glb'))) {
    const b = readFileSync(new URL(f, PASTA)), leitor = new GLTFLoader(), id = f.slice(0, -4); leitor.setMeshoptDecoder(MeshoptDecoder);
    const { scene } = await leitor.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); cenas.set(id, acerta(id, scene));
  }
  entregaAcervo({ ficha: JSON.parse(readFileSync(new URL('kit/materiais.json', PASTA))), cenas, texturas: new Map(), volume, ceu: null });
  try { const cena = new THREE.Scene(), W = MAPS.praca_poderes_hd.build(cena, initTextures()); W.root.updateMatrixWorld(true); return W; } finally { entregaAcervo(null); }
}

/* `menos`: peça que some, para o mutante da régua. */
export async function triangulosDaPraca(menos = null) {
  const { root } = await pracaVestida(), pos = [], v = new THREE.Vector3(), M = new THREE.Matrix4(), I = new THREE.Matrix4();
  const visita = (o) => {
    if (DE_FORA.test(o.name) || !o.visible) return;
    if (o.isMesh && !o.material.transparent && !o.material.alphaTest && !DE_FORA.test(o.material.name)) {
      const p = o.geometry.attributes.position, i = o.geometry.index, n = i ? i.count : p.count, vezes = o.isInstancedMesh ? o.count : 1;
      for (let c = 0; c < vezes; c++) {
        M.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(c, I); M.multiply(I); } const avesso = M.determinant() < 0;
        for (let k = 0; k < n; k += 3) for (const e of avesso ? [0, 2, 1] : [0, 1, 2]) { v.fromBufferAttribute(p, i ? i.getX(k + e) : k + e).applyMatrix4(M); pos.push(v.x, v.y, v.z); }
      }
    }
    for (const f of o.children) visita(f);
  };
  if (menos) { const o = root.getObjectByName(menos); if (!o) throw new Error(`peça ${menos} não está na praça`); o.visible = false; }
  visita(root);
  return Float32Array.from(pos);
}
