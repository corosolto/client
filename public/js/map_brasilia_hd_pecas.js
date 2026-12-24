/* Peças prontas da Praça HD: a malha vem sem textura e o material sai de um kit único, pelo nome. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from './data/asseturl.js';
import { ehBaixa } from './mapquality.js';

const PASTA = 'models/brasilia-hd/';
const PECAS = [
  'stf', 'planalto', 'congresso', 'casa-cha', 'espaco-lucio-costa', 'pombal', 'museu-cidade', 'panteao', 'pira', 'mastro',
  'muro-granito', 'barreira', 'banco', 'sebe', 'canteiro', 'guarita', 'barraca', 'onibus', 'luminaria',
  'palmeira-imperial', 'palmeira-imperial-medio', 'palmeira-imperial-longe', 'arvore-cerrado', 'arvore-cerrado-medio', 'arvore-cerrado-longe',
  'arvore-cerrado-b', 'arvore-cerrado-b-medio', 'arvore-cerrado-b-longe', 'arvore-mata-a-medio', 'arvore-mata-a-longe', 'arvore-mata-b-medio', 'arvore-mata-b-longe', 'cinturao',
];
export const MANCHA = 'models/brasilia-hd/kit/chao-mancha.webp';

let acervo = null, preparo = null;
export const acervoPronto = () => acervo;

/* Peça que falhar deixa o volume cinza daquele lugar; sem a ficha do kit, o mapa inteiro fica cinza. */
async function baixaAcervo() {
  const leitor = new GLTFLoader(), imagens = new THREE.TextureLoader(), baixa = ehBaixa();
  const { MeshoptDecoder } = await import('../vendor/meshopt_decoder.module.js');
  leitor.setMeshoptDecoder(MeshoptDecoder);
  const resposta = await fetch(assetUrl(`${PASTA}kit/materiais.json`));
  if (!resposta.ok) throw new Error(`kit HD: ${resposta.status}`);
  const ficha = await resposta.json(), cenas = new Map(), texturas = new Map(), pedidos = new Map([[MANCHA, false]]);
  for (const f of Object.values(ficha)) {
    if (f.cor) pedidos.set(f.cor, true);
    if (!baixa) for (const x of [f.normal, f.rugosidade]) if (x) pedidos.set(x, false);
  }
  const tenta = (arquivo, guarda) => guarda.catch((erro) => console.warn('[brasilia-hd]', arquivo, erro));
  await Promise.all([
    ...PECAS.map((id) => tenta(id, leitor.loadAsync(assetUrl(`${PASTA}${id}.glb`)).then((g) => { g.scene.updateMatrixWorld(true); cenas.set(id, g.scene); }))),
    ...[...pedidos].map(([arquivo, cor]) => tenta(arquivo, imagens.loadAsync(assetUrl(arquivo)).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 8; t.name = `hd-${arquivo.split('/').pop()}`;
      if (cor) t.colorSpace = THREE.SRGBColorSpace;
      texturas.set(arquivo, t);
    }))),
  ]);
  return { ficha, cenas, texturas };
}

export function preloadBrasiliaHd() {
  preparo ||= baixaAcervo().then((a) => { acervo = a; }, (erro) => { preparo = null; console.warn('[brasilia-hd] fica o volume cinza', erro); });
  return preparo;
}

/* `ambiente`: panorama do céu do mapa. A cena do jogo não tem reflexo próprio (só o viewmodel), então ele entra por material. */
export function kitDeMateriais({ ficha, texturas }, ambiente = null, forcaAmbiente = 1.2) {
  const prontos = new Map(), textura = (arquivo) => (arquivo && texturas.get(arquivo)) || null;
  /* `comCor`: a sombra de contato da peça mora na cor do vértice; sem o atributo, ligar isto pinta de preto. */
  const material = (nome, comCor = false) => {
    const chave = `${nome}|${comCor}`;
    if (prontos.has(chave)) return prontos.get(chave);
    const f = ficha[nome];
    if (!f) throw new Error(`peça HD pede material fora do kit: ${nome}`);
    const orm = textura(f.rugosidade), normal = textura(f.normal), [r, g, b, a] = f.fator, mescla = f.alfa === 'BLEND';
    const m = new THREE.MeshStandardMaterial({
      name: `hd-${nome}`, vertexColors: comCor, map: textura(f.cor), normalMap: normal, roughnessMap: orm, metalnessMap: orm,
      roughness: f.rugosidade && !orm ? 0.85 : f.rug, metalness: f.metal, transparent: mescla, opacity: a, depthWrite: !mescla,
      alphaTest: f.alfa === 'MASK' ? f.corte : 0, side: f.doisLados ? THREE.DoubleSide : THREE.FrontSide, envMap: ambiente, envMapIntensity: forcaAmbiente,
    });
    m.color.setRGB(r, g, b, THREE.LinearSRGBColorSpace); m.emissive.setRGB(...f.emissao, THREE.LinearSRGBColorSpace);
    if (normal) m.normalScale.setScalar(f.escalaNormal);
    prontos.set(chave, m); return m;
  };
  return { ficha, material, textura, desfaz() { for (const m of prontos.values()) m.dispose(); prontos.clear(); for (const t of texturas.values()) t.dispose(); } };
}

/* `postos`: [{ x, y, z, ang, ex, ey, ez }]. Repetida vira InstancedMesh; única fica Mesh, que o índice de tiro sabe percorrer. */
export function montaPeca(id, cena, kit, postos) {
  const grupo = new THREE.Group(), lixo = [], giro = new THREE.Object3D();
  grupo.name = `hd-peca-${id}`;
  const matrizes = postos.map((p) => { giro.position.set(p.x, p.y || 0, p.z); giro.rotation.y = p.ang || 0; giro.scale.set(p.ex || 1, p.ey || 1, p.ez || 1); giro.updateMatrix(); return giro.matrix.clone(); });
  cena.traverse((o) => {
    if (!o.isMesh) return;
    const mat = kit.material(o.material.name, !!o.geometry.attributes.color), unica = postos.length === 1;
    const malha = unica ? new THREE.Mesh(o.geometry, mat) : new THREE.InstancedMesh(o.geometry, mat, postos.length);
    if (unica) { matrizes[0].clone().multiply(o.matrixWorld).decompose(malha.position, malha.quaternion, malha.scale); } else {
      matrizes.forEach((m, k) => malha.setMatrixAt(k, m.clone().multiply(o.matrixWorld)));
      malha.computeBoundingSphere(); lixo.push(malha);
    }
    malha.name = `hd-${id}-${o.material.name}`; malha.castShadow = !mat.transparent; malha.receiveShadow = true;
    grupo.add(malha); lixo.push(o.geometry);
  });
  return { grupo, seguraTiro: grupo.children.filter((m) => !m.material.transparent && !m.material.alphaTest), desfaz() { grupo.removeFromParent(); for (const x of lixo) x.dispose(); } };
}
