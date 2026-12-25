/* Texturas e peças prontas do Rossio. Sem elas o mapa abre com cor chapada e caixas no lugar dos modelos. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from './data/asseturl.js';
import { ehBaixa } from './mapquality.js';
import { bordaMacia, folhaViva, semBrilho, semClarao } from './map_brasilia_hd_pecas.js';
import { materialCalcada } from './map_lisboa_rua.js';
import { PECAS, POSTES, ARVORES, FONTES, CANDEEIROS, ANUNCIOS, ARRANJOS, EM_LOTE, desmonta } from './map_lisboa_lugares.js';

const PASTA = 'models/lisboa/', VIZINHO = 'models/brasilia-hd/';
const COM_DENSA = ['pedestal.glb', 'rei.glb', 'fonte.glb', 'eletrico.glb', 'quiosque.glb', 'galo.glb', 'tuktuk.glb', 'esplanada.glb', 'poste.glb', 'vasos.glb', 'candeeiro.glb', 'castanhas.glb', 'pipa.glb', 'caixote.glb', 'morris.glb'];
const MODELOS = {
  ...Object.fromEntries([...COM_DENSA, 'elevador.glb'].map((nome) => [nome.slice(0, -4), `${PASTA}${nome}`])),
  arvore: `${VIZINHO}arvore-cerrado-medio.glb`, 'arvore-b': `${VIZINHO}arvore-cerrado-b-medio.glb`,
};
const COM_RELEVO = ['lioz', 'reboco', 'rustico', 'paralelo', 'telha', 'calcada-branca', 'frontao'];
const CORES = ['lioz.cor.webp', 'reboco.cor.webp', 'rustico.cor.webp', 'paralelo.cor.webp', 'telha.cor.webp', 'calcada-branca.cor.webp', 'frontao.cor.webp', 'calcada-preta.cor.webp', 'azulejo-azul.cor.webp', 'azulejo-verde.cor.webp', 'azulejo-flor.cor.webp', 'mural.cor.webp', 'vaos.cor.webp', 'grade.cor.webp', 'flor.cor.webp'];

/* Versão densa, baixada depois do começo da partida: perto da câmera ela toma o lugar da leve. */
export const DENSAS = Object.freeze({ ...Object.fromEntries(COM_DENSA.map((nome) => [nome.slice(0, -4), `${PASTA}perto/${nome}`])), arvore: `${VIZINHO}arvore-cerrado.glb`, 'arvore-b': `${VIZINHO}arvore-cerrado-b.glb` });

export const ARQUIVOS = Object.freeze([...Object.values(MODELOS), ...Object.values(DENSAS), ...CORES.map((nome) => `${PASTA}kit/${nome}`), ...[...COM_RELEVO, 'azulejo'].map((n) => `${PASTA}kit/${n}.normal.webp`)]);

let acervo = null, preparo = null;
export const acervoPronto = () => acervo;

async function baixaAcervo() {
  const leitor = new GLTFLoader(), imagens = new THREE.TextureLoader(), baixa = ehBaixa(), cenas = new Map(), texturas = new Map();
  const { MeshoptDecoder } = await import('../vendor/meshopt_decoder.module.js');
  leitor.setMeshoptDecoder(MeshoptDecoder);
  const tenta = (nome, guarda) => guarda.catch((erro) => console.warn('[lisboa]', nome, erro));
  const textura = (nome, arquivo, cor) => tenta(nome, imagens.loadAsync(assetUrl(arquivo)).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = baixa ? 4 : 8; t.name = `lisboa-${nome}`; if (cor) t.colorSpace = THREE.SRGBColorSpace; texturas.set(nome, t);
  }));
  await Promise.all([
    ...Object.entries(MODELOS).map(([id, arquivo]) => tenta(id, leitor.loadAsync(assetUrl(arquivo)).then((g) => { g.scene.updateMatrixWorld(true); cenas.set(id, g.scene); }))),
    ...CORES.map((nome) => textura(nome.slice(0, -9), `${PASTA}kit/${nome}`, true)),
    ...(baixa ? [] : [...COM_RELEVO, 'azulejo'].map((n) => textura(`${n}.normal`, `${PASTA}kit/${n}.normal.webp`, false))),
    textura('casca', `${VIZINHO}kit/casca.cor.webp`, true), textura('copa-cerrado', `${VIZINHO}kit/copa-cerrado.cor.webp`, true), ...(baixa ? [] : ['casca', 'copa-cerrado'].map((n) => textura(`${n}.normal`, `${VIZINHO}kit/${n}.normal.webp`, false))), textura('agua.normal', `${VIZINHO}kit/agua.normal.webp`, false),
  ]);
  return { cenas, texturas };
}

let densas = null;
export function baixaDensas() {
  if (!acervo || ehBaixa()) return Promise.resolve(null);
  densas ||= import('../vendor/meshopt_decoder.module.js').then(async ({ MeshoptDecoder }) => {
    const leitor = new GLTFLoader(), cenas = new Map(); leitor.setMeshoptDecoder(MeshoptDecoder);
    await Promise.all(Object.entries(DENSAS).map(([id, arquivo]) => leitor.loadAsync(assetUrl(arquivo)).then((g) => { g.scene.updateMatrixWorld(true); cenas.set(id, g.scene); }, (erro) => console.warn('[lisboa] sem versão densa', id, erro))));
    return cenas;
  });
  return densas;
}

export function preloadLisboa() {
  preparo ||= baixaAcervo().then((a) => { acervo = a; }, (erro) => { preparo = null; console.warn('[lisboa] fica a cor chapada', erro); });
  return preparo;
}

/* cor chapada de reserva, textura, relevo, rugosidade. */
const FICHAS = {
  lioz: [0xd9cfc0, 'lioz', 'lioz.normal', 0.72], reboco: [0xe6e0d6, 'reboco', 'reboco.normal', 0.94], rustico: [0xc3b59c, 'rustico', 'rustico.normal', 0.86], paralelo: [0x77736b, 'paralelo', 'paralelo.normal', 0.78], telha: [0xb0704c, 'telha', 'telha.normal', 0.9],
  'azulejo-azul': [0x93a4bb, 'azulejo-azul', 'azulejo.normal', 0.26], 'azulejo-verde': [0xc5c3ae, 'azulejo-verde', 'azulejo.normal', 0.26], 'azulejo-flor': [0x9da5aa, 'azulejo-flor', 'azulejo.normal', 0.26],
  mural: [0x9fb2cc, 'mural', null, 0.28], cantaria: [0xe0d6c6, 'reboco', 'reboco.normal', 0.7], vaos: [0x55463e, 'vaos', null, 0.42], frontao: [0xa89c8a, 'frontao', 'frontao.normal', 0.8], grade: [0x1d2824, 'grade', null, 0.55], calcada: [0xc7bcaa, 'calcada-branca', 'calcada-branca.normal', 0.58],
  salao: [0xd8cdbb, 'reboco', null, 0.3], 'grade-lioz': [0xd9cfc0, 'lioz', 'lioz.normal', 0.75], ferro: [0x23272a, null, null, 0.6], aco: [0x9a9c9e, null, null, 0.32], ouro: [0xd9a441, null, null, 0.3], forro: [0xe0d6c6, 'reboco', null, 0.9], sulco: [0xffffff, null, null, 1], esmalte: [0x1f4a38, null, null, 0.4], lona: [0xffffff, null, null, 0.95], longe: [0xffffff, null, null, 1],
  luz: [0xfff0cf, null, null, 0.6], agua: [0x24443f, null, 'agua.normal', 0.08], flor: [0xffffff, 'flor', null, 0.85], casca: [0xe8e2d8, 'casca', 'casca.normal', 0.95], 'galho-fino': [0xffffff, 'copa-cerrado', 'copa-cerrado.normal', 0.8],
};
export const MATERIAIS = Object.freeze(Object.keys(FICHAS));
const REFLETE = { 'azulejo-azul': 0.75, 'azulejo-verde': 0.75, 'azulejo-flor': 0.75, mural: 0.3, vaos: 0.55, salao: 0.16, agua: 0.62, aco: 0.9, ouro: 1.25, esmalte: 0.5, calcada: 0.3, paralelo: 0.3 };

export function kitDeMateriais(ceu) {
  const prontos = new Map(), tex = (n) => (n && acervo?.texturas.get(n)) || null;
  const material = (nome) => {
    if (prontos.has(nome)) return prontos.get(nome);
    const [cor, map, relevo, rugosidade] = FICHAS[nome], mapa = tex(map), normal = tex(relevo);
    const m = new THREE.MeshStandardMaterial({ name: `lisboa-${nome}`, color: mapa ? 0xffffff : cor, map: mapa, normalMap: normal, roughness: rugosidade, metalness: { aco: 0.8, ouro: 0.85 }[nome] || 0, vertexColors: true });
    if (normal) m.normalScale.set(0.9, -0.9);
    if (REFLETE[nome] && ceu) { m.envMap = ceu; m.envMapIntensity = REFLETE[nome]; }
    if (nome === 'grade' && mapa) { m.alphaTest = 0.4; m.side = THREE.DoubleSide; bordaMaciaSegura(m); }
    if (nome === 'lona') m.side = THREE.DoubleSide;
    /* Telhado é casca aberta: sem as duas faces no mapa de sombra, o sol atravessa a casa. */
    if (nome === 'telha') m.shadowSide = THREE.DoubleSide;
    if (nome === 'luz') { m.emissive.setHex(0xffdf9e); m.emissiveIntensity = 1.6; }
    if (nome === 'sulco') { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; }
    if (nome === 'galho-fino') { m.side = THREE.DoubleSide; semBrilho(m); if (mapa) { m.alphaTest = 0.5; bordaMacia(m); } folhaViva(m); }
    if (nome === 'flor') { m.side = THREE.DoubleSide; semBrilho(m); if (mapa) { m.alphaTest = 0.5; bordaMacia(m); } }
    if (nome === 'agua') { m.onBeforeCompile = semClarao; m.customProgramCacheKey = () => 'lisboa-agua'; if (normal) { m.normalScale.set(0.35, -0.35); normal.repeat.set(0.28, 0.28); } }
    if (nome === 'calcada') { if (mapa) materialCalcada(m, tex('calcada-preta')); else m.vertexColors = false; }
    prontos.set(nome, m); return m;
  };
  return { material, tex, desfaz() { for (const m of prontos.values()) m.dispose(); prontos.clear(); } };
}
function bordaMaciaSegura(m) { bordaMacia(m); m.customProgramCacheKey = () => 'lisboa-grade'; }

/* Onde cada modelo entra na cena: é o que a régua de peso soma. */
export function contaPeca() {
  const par = ([x, z]) => ({ x, z }), onde = new Map([['rei', [{ x: 0, z: 0 }]], ['fonte', FONTES.map(({ x, z }) => ({ x, z }))], ['elevador', [{ x: -84, z: 30 }]], ['poste', POSTES.map(par)], ['candeeiro', CANDEEIROS.map(par)], ['arvore', ARVORES.filter((_, k) => k % 2 === 0).map(par)], ['arvore-b', ARVORES.filter((_, k) => k % 2).map(par)]]);
  onde.set('morris', ANUNCIOS.map(par));
  for (const p of [...PECAS.filter((q) => !ARRANJOS[q.id]), ...desmonta(() => 0)]) onde.set(p.id, [...(onde.get(p.id) || []), { x: p.x, z: p.z }]);
  return [...onde].map(([id, postos]) => ({ id, arquivo: MODELOS[id], densa: DENSAS[id] || null, postos, junto: EM_LOTE.has(id) }));
}

/* Um modelo em vários postos {x, y, z, ang, e}. `junto`: InstancedMesh (enfeite); senão uma Mesh por posto, que o índice de tiro percorre. */
export function montaPeca(id, postos, { ceu, junto = false, materialDe = null, cena = acervo?.cenas.get(id) } = {}) {
  if (!cena) return null;
  const malhas = [], giro = new THREE.Object3D(), matrizes = postos.map((p) => { giro.position.set(p.x, p.y, p.z); giro.rotation.set(0, p.ang || 0, 0); giro.scale.setScalar(p.e || 1); giro.updateMatrix(); return giro.matrix.clone(); });
  cena.traverse((o) => {
    if (!o.isMesh) return;
    const mat = materialDe ? materialDe(o.material.name) : o.material;
    if (!materialDe && !mat.userData.lisboa) { mat.userData.lisboa = true; mat.metalness = Math.min(mat.metalness, 0.35); mat.roughness = Math.max(mat.roughness, 0.55); if (ceu) { mat.envMap = ceu; mat.envMapIntensity = 0.55; } if (mat.map) mat.map.anisotropy = 4; mat.needsUpdate = true; } else if (!materialDe && ceu) mat.envMap = ceu;
    if (junto) { const m = new THREE.InstancedMesh(o.geometry, mat, postos.length); matrizes.forEach((q, k) => m.setMatrixAt(k, q.clone().multiply(o.matrixWorld))); m.computeBoundingSphere(); malhas.push(m); } else for (const q of matrizes) { const m = new THREE.Mesh(o.geometry, mat); q.clone().multiply(o.matrixWorld).decompose(m.position, m.quaternion, m.scale); malhas.push(m); }
  });
  for (const m of malhas) { m.name = `lisboa-peca-${id}`; m.castShadow = m.receiveShadow = true; }
  return malhas;
}
