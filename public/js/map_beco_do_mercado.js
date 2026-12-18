import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildLajesNavigation } from './lajes_navigation.js';

const URL = '/mapas/previa/trecho-beco-do-mercado.glb';
// Topo a 3,64 m: acima do pico do pulo de 3,14 m mais a folga de corpo de 0,30 m.
const RAISE_STAIR_WALLS = .38;
export const AVISO = { x: -6.5, y: 0, z: -4 };
export const ENCONTRO = { x: 5, y: 2.4, z: -14.1 };
const bounds = { minX: -11, maxX: 5.42, minZ: -20, maxZ: -3.58 };
export const BECO_SPAWNS = {
  E: [{ x: -6.5, z: -4, yaw: Math.PI }, { x: -7.2, z: -4.55, yaw: Math.PI }],
  B: [{ x: -5.7, z: -4.55, yaw: Math.PI }],
};
const within = (box, x, z) => x >= box.minX - 1e-6 && x <= box.maxX + 1e-6
  && z >= box.minZ - 1e-6 && z <= box.maxZ + 1e-6;
let template;
let pending;

export function preloadBecoDoMercado(bytes) {
  if (pending) return pending;
  pending = (async () => {
    const loader = new GLTFLoader();
    const glb = bytes ? await loader.parseAsync(bytes, '') : await loader.loadAsync(URL);
    const floors = [], solids = [];
    glb.scene.updateMatrixWorld(true);
    glb.scene.traverse(mesh => {
      if (!mesh.isMesh) return;
      const name = glb.parser.json.nodes[glb.parser.associations.get(mesh)?.nodes]?.name || mesh.name;
      const box = new THREE.Box3().setFromObject(mesh, true);
      if (name.startsWith('Mureta do escadão') || /^Corrimão\.00[67]$/.test(name)) {
        const vertices = mesh.geometry.attributes.position;
        const wall = name.startsWith('Mureta do escadão');
        for (let i = 0; i < vertices.count; i++) {
          const y = vertices.getY(i);
          if (!wall || y > box.min.y + 1e-5) vertices.setY(i, y + RAISE_STAIR_WALLS);
        }
        vertices.needsUpdate = true;
        mesh.geometry.computeBoundingBox();
        mesh.geometry.computeBoundingSphere();
        box.setFromObject(mesh, true);
      }
      const volume = { nome: name,
        minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y,
        minZ: box.min.z, maxZ: box.max.z };
      if (/^(Escada 1 · degrau|Patamar do escadão|Terraço)/.test(name)) {
        const tipo = name.startsWith('Escada') ? 'degrau' : 'piso';
        floors.push({ ...volume, tipo });
      } else {
        const tipo = name.startsWith('Mureta') ? 'mureta'
          : name.startsWith('Beco · cobertura') ? 'cobertura'
          : / · (piso [12]|embasamento)$/.test(name.replace(/\.\d+$/, '')) ? 'parede' : null;
        if (tipo) solids.push({ ...volume, tipo });
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    if (floors.filter(f => f.tipo === 'degrau').length !== 15 || !solids.some(c => c.tipo === 'cobertura')) {
      throw new Error('Beco do Mercado: GLB sem a escada ou cobertura do recorte');
    }
    template = { scene: glb.scene, floors, solids };
  })().catch(error => { pending = null; throw error; });
  return pending;
}

const edges = [
  { nome: 'Ombreira do portal sul · oeste', tipo: 'borda', minX: -11, maxX: -8, minZ: -4.01, maxZ: -3.55, minY: 0, maxY: 2.4 },
  { nome: 'Ombreira do portal sul · leste', tipo: 'borda', minX: -5, maxX: 5, minZ: -4.45, maxZ: -3.55, minY: 0, maxY: 2.4 },
  { nome: 'Ombreira do portal leste · norte', tipo: 'borda', minX: 5, maxX: 5.45, minZ: -20, maxZ: -15.2, minY: 0, maxY: 4.7 },
  { nome: 'Ombreira do portal leste · sul', tipo: 'borda', minX: 5, maxX: 5.45, minZ: -13, maxZ: -4, minY: 0, maxY: 4.7 },
];
const westGuard = {
  nome: 'Contenção oeste do patamar até o portal sul', tipo: 'borda',
  minX: bounds.minX, maxX: -8, minZ: -11.96, maxZ: -4, minY: 0, maxY: 3.6,
};
// Desenha somente a guarda original. O resto do volume bloqueia o lote
// sem cobrir a fachada nem sobrepor a face da mureta.
const westGuardVisual = { ...westGuard, maxZ: -11.78 };
const marketGuard = {
  nome: 'Guarda do terraço do mercado', tipo: 'borda',
  minX: .4, maxX: 5.42, minZ: -12.95, maxZ: -12.77, minY: 2.4, maxY: 3.64,
};
const feet = [
  { minX: -8, maxX: -5, minZ: -4, maxZ: bounds.maxZ, maxY: 0 },
  { minX: 5, maxX: bounds.maxX, minZ: -15.2, maxZ: -13, maxY: 2.4 },
];
const navAreas = [
  { minX: -8, maxX: -5, minZ: bounds.minZ, maxZ: bounds.maxZ },
  { minX: -6.51, maxX: bounds.maxX, minZ: -15.2, maxZ: -13 },
];

export function buildBecoDoMercado(scene) {
  if (!template) throw new Error('Beco do Mercado: carregue o GLB antes de construir');
  const root = template.scene.clone(true);
  scene.add(root);
  const local = [];
  const structures = [...feet.map(f => ({ ...f, minY: f.maxY - .1 })), westGuardVisual, marketGuard];
  const parts = structures.map(box => new THREE.BoxGeometry(
    box.maxX - box.minX, box.maxY - box.minY, box.maxZ - box.minZ,
  ).translate((box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2, (box.minZ + box.maxZ) / 2));
  const structure = new THREE.Mesh(mergeGeometries(parts),
    new THREE.MeshStandardMaterial({ color: 0xbfb2a1, roughness: .88 }));
  for (const part of parts) part.dispose();
  structure.receiveShadow = true;
  local.push(structure);
  root.add(structure);
  for (const [point, color] of [[AVISO, 0xd9aa56], [ENCONTRO, 0x3f8c82]]) {
    const marker = new THREE.Mesh(new THREE.RingGeometry(.27, .39, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    marker.position.set(point.x, point.y + .018, point.z);
    marker.rotation.x = -Math.PI / 2;
    local.push(marker);
    root.add(marker);
  }
  const occluders = [];
  root.traverse(mesh => { if (mesh.isMesh && mesh.geometry.type !== 'RingGeometry') occluders.push(mesh); });
  const floors = [...template.floors, ...feet];
  const colliders = [...template.solids, ...template.floors, ...edges, westGuard, marketGuard];
  function groundHeightAt(x, z) {
    let y = -1;
    for (const floor of floors) if (within(floor, x, z)) y = Math.max(y, floor.maxY);
    return y;
  }
  const navGroundHeightAt = (x, z) => {
    const floor = groundHeightAt(x, z);
    if (navAreas.some(a => within(a, x, z)) && floor >= 0) return floor;
    // A faixa superior junto à guarda liga-se pelo patamar, mas é estreita para uma célula.
    if (x >= bounds.minX && x < -8 && z >= -12.75 && z <= -12 && floor >= 2.4) return floor;
    return NaN;
  };
  const nav = buildLajesNavigation({
    colliders, bounds, spawns: BECO_SPAWNS, bridges: [],
    platforms: [
      { x0: -8, x1: -5, z0: -19.55, z1: -12, y: 2.4 },
      { x0: -6.88, x1: bounds.maxX, z0: -15.2, z1: -13, y: 2.4 },
    ],
    stairs: [{ name: 'Escadão', x: -6.5, z: -6, dirZ: -1, run: 6, height: 2.4, width: 3, steps: 15 }],
    groundHeightAt: navGroundHeightAt,
  });
  const cover = template.solids.find(c => c.tipo === 'cobertura');
  scene.background = new THREE.Color(0x9caab5);
  const hemi = new THREE.HemisphereLight(0xc5ddf2, 0x7d6859, 1.65);
  const sun = new THREE.DirectionalLight(0xffe2bf, 2.15);
  sun.position.set(-16, 27, 22);
  sun.target.position.set(0, 0, -13);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, far: 100 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -.0004;
  scene.add(hemi, sun, sun.target);
  return {
    ...nav, root, colliders, occluders, bounds: { ...bounds }, spawns: BECO_SPAWNS, pickups: [], sun, hemi,
    navGroundHeightAt,
    mode: 'beco-preview', pontos: { aviso: AVISO, encontro: ENCONTRO }, groundHeightAt, snapDownSteps: true, layeredNavigation: true, botLayeredNavigation: true,
    nearestWaypoint(x, z, yRef) {
      return nav.nearestWaypoint(x, z, Number.isFinite(yRef) ? yRef : groundHeightAt(x, z));
    },
    authoredSpawnYaw: true,
    ceilingHeightAt(x, z, y, height) {
      return y < cover.minY && within(cover, x, z) ? cover.minY - height : Infinity;
    },
    dispose() {
      scene.remove(root, hemi, sun, sun.target);
      sun.shadow.dispose();
      for (const mesh of local) { mesh.geometry.dispose(); mesh.material.dispose(); }
    },
  };
}
