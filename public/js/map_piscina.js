// ============================================================================
// PISCINA DA TRETA — homenagem ao piscina_treta do CS 1.6.
//
// POR QUE ESTE ARQUIVO VOLTOU (31/07)
// A versão temática "Piscinão de Ramos" (1.887 linhas, agora em map_piscinao_ramos.js)
// foi reprovada pelo dono depois de jogar: "é o pior mapa de todos. Muito poluído,
// não dá pra entender nada, a água está feia, o mapa está feio... tudo em volta e
// as coisas no meio do mapa estão tudo confuso". Decisão dele: voltar para a
// piscina anterior, sem tema.
//
// Este é o mapa original (commit 7871a7b): um salão FECHADO de piscina azulejado —
// paredes de azulejo branco com faixa azul-marinho, piso branco, uma piscina funda
// e ciano que domina a sala, armários de metal como cobertura, espreguiçadeiras,
// trampolim, boxes de chuveiro e uma clarabóia. Compacto, legível, um material por
// superfície. É exatamente o que a régua nova pede (BAR-CONSISTENCIA §2/§3):
// consistência e leitura de espaço acima de riqueza visual.
//
// A versão do Piscinão NÃO foi apagada — está em map_piscinao_ramos.js, fora do
// registro de mapas. Se um dia for refeita com o espaço de jogo limpo, é só
// registrar de volta em maps.js.
// ============================================================================
// piscina_treta homage — the classic CS 1.6 "full weapons" map, rebuilt from the
// real map: a COMPACT INDOOR tiled swimming-pool hall. White-tile walls with a
// navy accent band, white-tile floor, a big recessed cyan pool that dominates the
// room, banks of metal lockers as cover, blue lounge chairs, a white diving board,
// shower stalls, a glass skylight roof — and rows of weapons on the deck.
// Same buildWorld contract as map.js.
import * as THREE from 'three';
import { decalIds, paredeAtras, offsetTinta } from './map_decals.js';
import { superficieGrafitavel } from './graffiti_surface.js';
import { grafitar, esconderSeFaltar } from './graffiti_pass.js';   // cobertura medida, não coordenada à mão
import { GRAFITE } from './graffiti_layout.js';
import { setMapSky } from './map_sky.js';
import { createWater } from './water.js';
import { createFavelaAmbience } from './ambientlife.js';
import { AMB_LOOPS } from './soundscape.js';
import { aplicaSombraSol } from './mapquality.js';
import { hasProp, placeProp } from './mapprops.js';

/* Mobiliário Mint (procedência em public/models/props/FONTE.md). Sem o GLB (node, falha de
   rede ou ?piscinaProps=0) as caixas de sempre continuam; o colisor nunca muda. */
export const PISCINA_PROPS = ['piscina_armarios', 'piscina_banco', 'piscina_espreguicadeira', 'piscina_escada'];

const HALF_X = 17, HALF_Z = 25;   // interior half-extents (walls sit just outside)
const WALL_H = 7, CEIL = 7;
const FAIXA_AZUL_Y0 = 2.0, FAIXA_AZUL_Y1 = 2.6;
const suporteComFaixaAzul = (x, z) =>
  Math.abs(Math.abs(x) - HALF_X) < 0.2
  || Math.abs(Math.abs(x) - 20.97) < 0.2
  || Math.abs(Math.abs(z) - HALF_Z) < 0.2;
const SERVICE = { minX: -21, maxX: -17, minZ: -15, maxZ: 15, axisX: -19 };
const EAST_SERVICE = { minX: 17, maxX: 21, minZ: -15, maxZ: 15, axisX: 19 };
const SIDE_CORRIDORS = [SERVICE, EAST_SERVICE];
const SIDE_PORTALS = [-11, 0, 11];
const SPAWN_WALL_Z = 15;
const SPAWN_PORTALS = [-12, 0, 12];

function filtrarRepeticoesGrafite(layout, distancia = 9) {
  const aceitas = [];
  for (const p of layout?.pecas || []) {
    const [f, x, , z, ry] = p;
    const repetida = aceitas.some((q) => {
      if (q[0] !== f || Math.abs(Math.cos(ry - q[4])) < 0.9) return false;
      const dx = x - q[1], dz = z - q[3];
      if (Math.abs(dx * Math.sin(ry) + dz * Math.cos(ry)) > 0.3) return false;
      return Math.abs(dx * Math.cos(ry) - dz * Math.sin(ry)) < distancia;
    });
    if (!repetida) aceitas.push(p);
  }
  return { ...layout, pecas: aceitas };
}

function filtrarFaixaGrafite(layout) {
  return {
    ...layout,
    pecas: (layout?.pecas || []).filter(([, x, y, z, , , h]) => {
      if (!suporteComFaixaAzul(x, z)) return true;
      const topo = y + h / 2;
      const base = y - h / 2;
      return topo <= FAIXA_AZUL_Y0 || base >= FAIXA_AZUL_Y1;
    }),
  };
}

export function piscinaTrimLayout({ coplanar = false } = {}) {
  return {
    minimumGap: 0.04,
    portal: {
      halfWidth: 1.5,
      height: 3.1,
      wallDepth: 0.6,
      jamb: { width: 0.12, height: 3.1, depth: coplanar ? 0.68 : 0.8, offset: coplanar ? 1.56 : 1.52, bottom: 0 },
      header: { width: 3.24, height: 0.12, depth: coplanar ? 0.68 : 0.8, bottom: coplanar ? 3.1 : 3.06 },
    },
    band: { thickness: coplanar ? 0.12 : 0.06, height: 0.6, decalOffset: 0.08 },
    render: { collide: false, castShadow: false },
  };
}

/* A antiga pilha importava `map_uv.js`, que não existe na main. Mantemos a régua
   métrica somente neste mapa para o PR continuar isolado, sem reintroduzir helper
   ou material compartilhado. */
function poolGeometryFactories(cache = new Map(), texelTarget = 128) {
  const metric = (material) => {
    const map = material?.map;
    if (!map?.image?.width) return null;
    const repeats = (wrap) => wrap === THREE.RepeatWrapping || wrap === THREE.MirroredRepeatWrapping;
    if (!repeats(map.wrapS) || !repeats(map.wrapT)) return null;
    return {
      u: (map.image.width * (map.repeat?.x || 1)) / texelTarget,
      v: ((map.image.height || map.image.width) * (map.repeat?.y || 1)) / texelTarget,
      elevation: Boolean(material.userData?.uvElevacao),
    };
  };
  const key = (m) => m ? `${m.u.toFixed(4)}:${m.v.toFixed(4)}:${m.elevation ? 'e' : 't'}` : '0';
  const scaleFaces = (geometry, pairs, m) => {
    const uv = geometry.attributes?.uv;
    if (!m || !uv) return geometry;
    for (let face = 0; face < pairs.length; face++) {
      const [spanU, spanV] = pairs[face];
      for (let i = face * 4; i < face * 4 + 4 && i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * spanU / m.u, m.elevation ? uv.getY(i) : uv.getY(i) * spanV / m.v);
      }
    }
    uv.needsUpdate = true;
    return geometry;
  };
  const box = (w, h, d, material) => {
    const m = metric(material), id = `b:${w}:${h}:${d}:${key(m)}`;
    if (!cache.has(id)) cache.set(id, scaleFaces(new THREE.BoxGeometry(w, h, d), [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], m));
    return cache.get(id);
  };
  const plano = (w, h, material) => {
    const m = metric(material), id = `p:${w}:${h}:${key(m)}`;
    if (!cache.has(id)) cache.set(id, scaleFaces(new THREE.PlaneGeometry(w, h), [[w, h]], m));
    return cache.get(id);
  };
  const cilindro = (r, h, segments, material) => {
    const m = metric(material), id = `c:${r}:${h}:${segments}:${key(m)}`;
    if (!cache.has(id)) {
      const geometry = new THREE.CylinderGeometry(r, r, h, segments);
      const uv = geometry.attributes?.uv;
      if (m && uv) {
        const trunk = (segments + 1) * 2;
        const scaleU = 2 * Math.PI * r / m.u, scaleV = h / m.v, scaleTop = 2 * r / m.u;
        for (let i = 0; i < uv.count; i++) {
          if (i < trunk) uv.setXY(i, uv.getX(i) * scaleU, m.elevation ? uv.getY(i) : uv.getY(i) * scaleV);
          else uv.setXY(i, .5 + (uv.getX(i) - .5) * scaleTop, .5 + (uv.getY(i) - .5) * scaleTop);
        }
        uv.needsUpdate = true;
      }
      cache.set(id, geometry);
    }
    return cache.get(id);
  };
  return { box, plano, cilindro };
}

/* ---------- inline procedural tile textures ---------- */
function mkTex(c, rx = 1, rz = 1, clamp = false) {
  const t = new THREE.CanvasTexture(c);
  let query;
  try { query = new URLSearchParams(location.search); } catch (e) { query = new URLSearchParams(''); }
  t.anisotropy = query.get('texel') === '0' ? 1 : query.get('q') === 'low' ? 4 : 8;
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.repeat.set(rx, rz);
  return t;
}
function tileTex(base, line, n, rx, rz) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = line; x.lineWidth = 3;
  const s = 128 / n;
  for (let i = 0; i <= n; i++) {
    x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, 128); x.stroke();
    x.beginPath(); x.moveTo(0, i * s); x.lineTo(128, i * s); x.stroke();
  }
  for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(120,140,160,${Math.random() * 0.05})`; x.fillRect(Math.random() * 128, Math.random() * 128, 4, 4); }
  return mkTex(c, rx, rz);
}
function lockerTex(base = '#a9b7c2', dark = '#586875') {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#758692'); g.addColorStop(0.08, base);
  g.addColorStop(0.52, '#d2dbe0'); g.addColorStop(0.92, base); g.addColorStop(1, '#667784');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = dark; x.lineWidth = 6; x.strokeRect(7, 5, 242, 246);
  x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 2; x.strokeRect(14, 12, 228, 232);
  x.fillStyle = dark;
  for (const y of [42, 50, 58, 66]) x.fillRect(58, y, 140, 5);
  x.fillRect(204, 116, 13, 48); x.fillRect(197, 134, 27, 7);
  x.fillStyle = 'rgba(42,55,63,.28)'; x.fillRect(17, 205, 222, 24);
  for (let i = 0; i < 34; i++) {
    const px = (i * 73 + 19) % 238 + 9, py = (i * 47 + 31) % 224 + 10;
    x.fillStyle = `rgba(45,59,68,${0.035 + (i % 4) * 0.012})`;
    x.fillRect(px, py, 2 + (i % 7), 1);
  }
  return mkTex(c, 1, 1);
}
function utilityTex(base, seam, accent) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  x.fillStyle = accent; x.fillRect(0, 194, 256, 62);
  x.strokeStyle = seam; x.lineWidth = 3;
  for (let p = 0; p <= 256; p += 64) { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, 256); x.stroke(); }
  for (let p = 0; p <= 256; p += 48) { x.beginPath(); x.moveTo(0, p); x.lineTo(256, p); x.stroke(); }
  for (let i = 0; i < 48; i++) {
    const px = (i * 91 + 23) % 256, py = (i * 53 + 11) % 256;
    x.fillStyle = `rgba(20,30,34,${0.025 + (i % 5) * 0.012})`; x.fillRect(px, py, 10 + i % 18, 2);
  }
  return mkTex(c, 1.25, 1.25);
}
function signTexture(bg, fg, title, sub, titleSize = 44, subSize = 20) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = fg; x.lineWidth = 8; x.strokeRect(6, 6, 500, 116);
  x.textAlign = 'center'; x.fillStyle = fg;
  x.font = `bold ${titleSize}px "Arial Black",Impact,sans-serif`; x.fillText(title, 256, 60);
  if (sub) { x.font = `bold ${subSize}px Arial,sans-serif`; x.fillText(sub, 256, 96); }
  return mkTex(c, 1, 1, true);
}

export function buildPoolDay(scene, T) {
  const colliders = [];
  const occluders = [];
  const pickups = [];
  const camBlockers = [];
  const graffitiMutant = globalThis.process?.env?.PISCINA_GRAFFITI_MUTANT || null;
  const root = new THREE.Group();
  const trimLayout = piscinaTrimLayout();
  /* O mutante existe só para a régua Node: mantém a declaração boa acima, mas devolve
     a geometria antiga ao MESMO caminho que chama addBox. Assim a contraprova pega uma
     regressão de construção mesmo quando alguém deixa piscinaTrimLayout() intacto. */
  const trimConstructionMutant = globalThis.process?.env?.PISCINA_TRIM_MUTANT || null;
  const trimConstructionLayout = piscinaTrimLayout({ coplanar: trimConstructionMutant === 'coplanar' });
  const trimEvidence = [];
  const trimReferenceEvidence = [];
  scene.add(root);

  const lam = (opts) => new THREE.MeshLambertMaterial(opts);
  /* UV em metros: densidade de texel pelo tamanho no mundo. */
  const { box: geoBox, plano: geoPlano, cilindro: geoCil } = poolGeometryFactories();
  function addBox(w, h, d, mat, x, y, z, opts = {}) {
    const m = new THREE.Mesh(geoBox(w, h, d, mat), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = opts.cast !== false; m.receiveShadow = true;
    if (opts.ry) m.rotation.y = opts.ry;
    if (opts.rx) m.rotation.x = opts.rx;
    if (opts.rz) m.rotation.z = opts.rz;
    m.userData.piscinaStaticBox = true;
    m.userData.graffitiWhiteWall = mat === MAT.wall || mat.userData.graffitiWhiteWall === true;
    root.add(m);
    if (opts.collide !== false) {
      const pad = opts.pad || 0;
      const ex = (opts.ry || opts.rz) ? Math.max(w, d) / 2 : w / 2;
      const ez = (opts.ry || opts.rz) ? Math.max(w, d) / 2 : d / 2;
      colliders.push({ minX: x - ex - pad, maxX: x + ex + pad, minY: y, maxY: y + h, minZ: z - ez - pad, maxZ: z + ez + pad });
      if (mat.colorWrite !== false) occluders.push(m);
    } else if ((opts.bala || opts.occlude === true) && mat.colorWrite !== false) occluders.push(m);   // visível dentro de colisor alheio: a bala para nele (BUG-54)
    return m;
  }

  function actualBox(id, m) {
    const p = m.geometry.parameters;
    return {
      id, w: p.width, h: p.height, d: p.depth,
      x: m.position.x, y: m.position.y - p.height / 2, z: m.position.z,
    };
  }

  function addTrimBox(id, w, h, d, x, y, z, material = MAT.navy) {
    const before = colliders.length;
    const m = addBox(w, h, d, material, x, y, z,
      { collide: trimConstructionLayout.render.collide, cast: trimConstructionLayout.render.castShadow });
    if (id.startsWith('wall-band') && graffitiMutant !== 'faixa') m.userData.graffitiSupportExcluded = true;
    trimEvidence.push({ ...actualBox(id, m), colliderDelta: colliders.length - before, castShadow: m.castShadow });
    return m;
  }

  function recordTrimReference(id, m) {
    trimReferenceEvidence.push(actualBox(id, m));
    return m;
  }

  function recordTrimPlaneReference(id, m) {
    const p = m.geometry.parameters;
    trimReferenceEvidence.push({
      id, w: p.width, h: p.height,
      x: m.position.x, y: m.position.y, z: m.position.z, ry: m.rotation.y,
    });
    return m;
  }

  function batchStaticBoxes() {
    let enabled = true;
    try { enabled = new URLSearchParams(location.search).get('piscinaBatch') !== '0'; } catch { /* node */ }
    if (!enabled) return { meshes: 0, batches: 0 };

    const groups = new Map();
    for (const mesh of [...root.children]) {
      if (!mesh.isMesh || !mesh.userData?.piscinaStaticBox || Array.isArray(mesh.material)) continue;
      const key = [mesh.geometry.uuid, mesh.material.uuid, mesh.castShadow ? 1 : 0,
        mesh.receiveShadow ? 1 : 0, mesh.renderOrder || 0, mesh.visible ? 1 : 0,
        superficieGrafitavel(mesh) ? 1 : 0].join(':');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(mesh);
    }

    let meshes = 0, batches = 0;
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const first = list[0];
      const batch = new THREE.InstancedMesh(first.geometry, first.material, list.length);
      batch.castShadow = first.castShadow;
      batch.receiveShadow = first.receiveShadow;
      batch.renderOrder = first.renderOrder;
      batch.name = 'piscina:static-batch';
      batch.visible = first.visible;
      // O lote perde nomes e ancestrais dos membros; preserva a permissão de
      // pintura separadamente, sem alterar a colisão física.
      batch.userData.graffitiSupportExcluded = !superficieGrafitavel(first);
      batch.userData.graffitiWhiteWall = !!first.userData.graffitiWhiteWall;
      list.forEach((mesh, i) => {
        mesh.updateMatrix();
        batch.setMatrixAt(i, mesh.matrix);
      });
      batch.instanceMatrix.needsUpdate = true;

      const occludes = list.some((mesh) => occluders.includes(mesh));
      const members = new Set(list);
      for (let i = occluders.length - 1; i >= 0; i--)
        if (members.has(occluders[i])) occluders.splice(i, 1);
      if (occludes) occluders.push(batch);

      for (const mesh of list) root.remove(mesh);
      root.add(batch);
      meshes += list.length;
      batches++;
    }
    root.userData.piscinaBatch = { meshes, batches };
    return root.userData.piscinaBatch;
  }
  function batchAuthoredProps() {
    let enabled = true;
    try { enabled = new URLSearchParams(location.search).get('piscinaBatch') !== '0'; } catch { /* node */ }
    if (!enabled) return { meshes: 0, batches: 0 };
    root.updateMatrixWorld(true);
    const rootInverse = root.matrixWorld.clone().invert();
    const groups = new Map();
    for (const child of [...root.children]) {
      if (!/^piscina:/.test(child.name || '')) continue;
      const meshes = [];
      child.traverse((node) => { if (node.isMesh) meshes.push(node); });
      if (meshes.length !== 1 || Array.isArray(meshes[0].material)) continue;
      const mesh = meshes[0];
      const key = `${child.name}:${mesh.geometry.uuid}:${mesh.material.uuid}:${superficieGrafitavel(mesh)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ child, mesh });
    }
    let meshes = 0, batches = 0;
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const first = list[0].mesh;
      const batch = new THREE.InstancedMesh(first.geometry, first.material, list.length);
      batch.name = `${list[0].child.name}:batch`;
      // Como no lote estático: o lote nasce na raiz, sem o grupo do prop, então leva
      // a permissão de pintura medida antes de tirar os membros da árvore.
      batch.userData.mapPropId = list[0].child.userData.mapPropId;
      batch.userData.graffitiNomeDoAsset = !!list[0].child.userData.graffitiNomeDoAsset;
      batch.userData.graffitiSupportExcluded = !superficieGrafitavel(first);
      batch.userData.graffitiWhiteWall = !!first.userData.graffitiWhiteWall;
      const matrix = new THREE.Matrix4();
      list.forEach(({ child, mesh }, index) => {
        mesh.updateWorldMatrix(true, false);
        matrix.multiplyMatrices(rootInverse, mesh.matrixWorld);
        batch.setMatrixAt(index, matrix);
        root.remove(child);
      });
      batch.instanceMatrix.needsUpdate = true;
      batch.computeBoundingBox();
      batch.computeBoundingSphere();
      root.add(batch);
      meshes += list.length;
      batches++;
    }
    root.userData.piscinaAuthoredBatch = { meshes, batches };
    return root.userData.piscinaAuthoredBatch;
  }
  function addPlane(w, h, arte, x, y, z, ry = 0, rx = 0) {
    const mat = arte.isTexture ? lam({ map: arte, side: THREE.DoubleSide }) : arte;
    const m = new THREE.Mesh(geoPlano(w, h, mat), mat);
    m.position.set(x, y, z); m.rotation.y = ry; m.rotation.x = rx;
    m.receiveShadow = true; root.add(m); return m;
  }
  function addBoxInstances(w, h, d, mat, items) {
    if (!items.length) return null;
    const m = new THREE.InstancedMesh(geoBox(w, h, d, mat), mat, items.length);
    const q = new THREE.Object3D();
    items.forEach((p, i) => {
      q.position.set(p.x, p.y + h / 2, p.z); q.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
      q.scale.set(p.sx || 1, p.sy || 1, p.sz || 1); q.updateMatrix(); m.setMatrixAt(i, q.matrix);
    });
    m.castShadow = false; m.receiveShadow = true; root.add(m); return m;
  }

  const TEX = {
    wall: tileTex('#eef3f6', '#c2d0d8', 4, 8, 3),
    floor: tileTex('#e7ecef', '#ccd6dd', 4, 12, 16),
    pool: tileTex('#60b8c7', '#a0d8df', 4, 4, 5),
  };
  const MAT = {
    wall: lam({ map: TEX.wall }), floor: lam({ map: TEX.floor }), pool: lam({ map: TEX.pool }),
    navy: lam({ map: tileTex('#294862', '#1c354d', 2, 2, 2) }),
    white: lam({ map: tileTex('#f2f5f7', '#d1d9de', 4, 2, 2) }),
    locker: lam({ map: lockerTex() }), lockerDark: lam({ map: lockerTex('#778894', '#34434e') }),
    chair: lam({ map: utilityTex('#294984', '#1b315c', '#203764') }),
    steel: lam({ map: utilityTex('#89949c', '#505b63', '#707b83') }),
    service: lam({ map: utilityTex('#355268', '#203846', '#243b4b') }),
    warning: lam({ map: utilityTex('#e3b23c', '#8a6417', '#bd7c1e') }),
    /* TEX1 — o forro eram 4 lajes de 105 a 180 m² de cor CHAPADA (0xe4ebef, luminância de
       albedo 0,82): quatro retângulos brancos lisos ocupando o topo inteiro do quadro, que é
       literalmente o "retângulo branco grande e liso" que o dono descreveu. O caminho certo
       já existia neste arquivo desde sempre — `tileTex`, o mesmo gerador do piso e das
       paredes; o forro é que nunca tinha passado por ele. Placa de forro modular de 60 cm com
       junta: n=4 divisões no canvas de 128², repeat 10×6 no maior painel (~0,6 m por placa).
       Custo: UM canvas 128² a mais no boot do mapa (os outros três já existiam). */
    ceil: lam({ map: tileTex('#e4ebef', '#c6cfd6', 4, 10, 6) }),
  };

  let propsOn = true;
  try { propsOn = new URLSearchParams(location.search).get('piscinaProps') !== '0'; } catch { /* node */ }
  const temProp = (id) => propsOn && hasProp(id);
  // Caixa que só colide: o GLB por cima é a imagem, ela é o contrato físico.
  const OCULTO = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  // GLB esticado na caixa w×h×d (largura X, frente +Z). Sombra só na escada: em tudo
  // custava +150 mil tris e estourava PIS5 (números no commit).
  function encaixa(id, x, y, z, w, h, d, ry = 0) {
    const o = placeProp(id, { x: 0, y: 0, z: 0, targetH: h });
    if (!o) return null;
    if (id !== 'piscina_escada') o.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    const size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    o.scale.multiply(new THREE.Vector3(w / (size.x || 1), 1, d / (size.z || 1)));
    o.position.x = x; o.position.y += y; o.position.z = z; o.rotation.y = ry;
    o.name = `piscina:${id}`;
    root.add(o);
    return o;
  }

  /* ENTORNO DO CLUBE — cenário puro, 18 cm abaixo do salão. Antes as paredes externas
     terminavam diretamente no céu e o mapa aéreo lia como uma caixa branca flutuante.
     Estes dois planos não têm collider nem waypoint; servem apenas de chão para o horizonte. */
  {
    const grassTex = T.grass.clone(); grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(18, 22);
    const courtTex = T.concreteDark.clone(); courtTex.wrapS = courtTex.wrapT = THREE.RepeatWrapping; courtTex.repeat.set(10, 20);
    const grassMat = lam({ map: grassTex, color: 0x77935d });
    const courtMat = lam({ map: courtTex, color: 0xa7aaa8 });
    const patch = (w, d, x, z, y, mat) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; root.add(m);
    };
    // Anéis, nunca planos inteiros: o miolo precisa ficar vazio porque a piscina desce 1,5 m.
    for (const sz of [-1, 1]) patch(72, 20, 0, sz * 36, -0.20, grassMat);
    for (const sx of [-1, 1]) patch(18, 52, sx * 27, 0, -0.20, grassMat);
    for (const sz of [-1, 1]) patch(46, 9, 0, sz * 30.5, -0.16, courtMat);
    for (const sx of [-1, 1]) patch(5, 52, sx * 20.5, 0, -0.16, courtMat);
    // Coqueiros e coroas de folhas dão escala de clube tropical à caixa vista do exterior.
    const trunk = lam({ color: 0x76552f });
    const leaf = new THREE.MeshBasicMaterial({ color: 0x285b38, side: THREE.DoubleSide });
    for (const [px, pz] of [[-27, -31], [27, -31], [-27, 31], [27, 31]]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 5.8, 8), trunk);
      t.position.set(px, 2.7, pz); t.castShadow = true; root.add(t);
      for (let i = 0; i < 6; i++) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.65), leaf);
        f.position.set(px, 5.65, pz); f.rotation.x = -Math.PI / 2; f.rotation.z = i * Math.PI / 3; root.add(f);
      }
    }
  }

  /* ---------------- pool basin (recessed, sloped sides) ----------------
     GEOMETRIA REFEITA (04/08) — pedido do dono: "o respawn tinha que ser maior, assim como
     os corredores laterais".

     CAUSA RAIZ das duas queixas é a mesma e não está no respawn nem no corredor: o salão tem
     tamanho FIXO (34 × 50 m). Corredor e deck são o que SOBRA da piscina. Com o basin antigo
     (cz=-1, hx=9, hz=11 → OUTX 11,5 / OUTZ 13,5) sobrava:
       · corredor lateral   17 − 11,5 = 5,50 m  — e 1,8 m disso era box de chuveiro
       · deck do PET (sul)  25 − 14,5 = 10,50 m
       · deck do BOL (norte) 25 − 12,5 = 12,50 m  ← 2,00 m A MAIS que o adversário
     O `cz: -1` era vantagem de lado num mapa competitivo, e aparecia medida em MAP2
     (exposição 37,0% PET × 36,3% BOL, visada 47,8 m × 48,5 m).

     Piscina CENTRADA (cz 0) e 1,5 m menor em cada semi-eixo (hx 9→7,5, hz 11→9,5):
       · corredor lateral   17 − 10 = 7,00 m   (+1,50 m por lado, +27%)
       · deck dos DOIS      25 − 12 = 13,00 m  (PET +2,50 m, BOL +0,50 m, e agora IGUAIS)
     A lâmina d'água continua 20 × 24 m dentro de um salão de 34 × 50 m: a piscina segue
     dominando a sala, que é a identidade deste arquivo (ver cabeçalho). */
  const POOL = { cx: 0, cz: 0, hx: 7.5, hz: 9.5, m: 2.5, depth: 1.5 };
  const OUTX = POOL.hx + POOL.m, OUTZ = POOL.hz + POOL.m;
  const nX = POOL.cx + OUTX, sX = POOL.cx - OUTX, nZ = POOL.cz + OUTZ, sZ = POOL.cz - OUTZ;
  function poolDepth(x, z) {
    const ox = Math.abs(x - POOL.cx), oz = Math.abs(z - POOL.cz);
    if (ox > OUTX || oz > OUTZ) return 0;
    const penX = Math.min(1, Math.max(0, (OUTX - ox) / POOL.m));
    const penZ = Math.min(1, Math.max(0, (OUTZ - oz) / POOL.m));
    return -POOL.depth * Math.min(penX, penZ);
  }

  /* ---------------- floor tiles framing the pool hole ---------------- */
  const addFloor = (w, d, x, z) => { const m = new THREE.Mesh(geoPlano(w, d, MAT.floor), MAT.floor); m.rotation.x = -Math.PI / 2; m.position.set(x, 0, z); m.receiveShadow = true; root.add(m); };
  addFloor(HALF_X * 2, HALF_Z - nZ, 0, (nZ + HALF_Z) / 2);
  addFloor(HALF_X * 2, sZ + HALF_Z, 0, (sZ - HALF_Z) / 2);
  addFloor(HALF_X - nX, nZ - sZ, (nX + HALF_X) / 2, POOL.cz);
  addFloor(sX + HALF_X, nZ - sZ, (sX - HALF_X) / 2, POOL.cz);
  // Duas rotas laterais fechadas, espelhadas, sem invadir o salão central.
  for (const corridor of SIDE_CORRIDORS)
    addFloor(corridor.maxX - corridor.minX, corridor.maxZ - corridor.minZ,
      (corridor.minX + corridor.maxX) / 2, 0);

  const wetPatch = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), new THREE.MeshPhongMaterial({ color: 0x667c84, transparent: true, opacity: 0.6, shininess: 110, specular: 0xd6e8ed, depthWrite: false }));
  wetPatch.rotation.x = -Math.PI / 2; wetPatch.scale.set(1.5, 0.65, 1); wetPatch.position.set(-10.8, 0.018, -11.1); root.add(wetPatch);

  const coneMat = new THREE.MeshPhongMaterial({ color: 0xe7a629, shininess: 40 });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.65, 12), coneMat);
  cone.position.set(-10.85, 0.325, -12.75); root.add(cone); occluders.push(cone);
  colliders.push({ minX: -11.1, maxX: -10.6, minY: 0, maxY: 0.65, minZ: -13.0, maxZ: -12.5 });
  const coneLabel = lam({ map: signTexture('#f3c629', '#222222', 'PISO', 'MOLHADO', 68, 32), side: THREE.DoubleSide });
  addPlane(0.20, 0.14, coneLabel, -10.85, 0.32, -12.995, Math.PI);

  /* ---------------- the pool ---------------- */
  {
    const fl = new THREE.Mesh(geoPlano(POOL.hx * 2, POOL.hz * 2, MAT.pool), MAT.pool);
    fl.rotation.x = -Math.PI / 2; fl.position.set(POOL.cx, -POOL.depth + 0.02, POOL.cz); fl.receiveShadow = true; root.add(fl);
    const ang = Math.atan2(POOL.depth, POOL.m), L = Math.hypot(POOL.depth, POOL.m);
    function addPoolRamp(w, d, x, z, opts) {
      const espessura = 0.1;
      const rampa = addBox(w, espessura, d, MAT.pool, x, -POOL.depth / 2 - espessura / 2, z, opts);
      const normal = new THREE.Vector3(0, 1, 0).applyEuler(rampa.rotation);
      // A espessura fica abaixo do plano da rampa, sem deslocar seus extremos.
      rampa.position.addScaledVector(normal, -espessura / 2);
    }
    addPoolRamp(OUTX * 2, L, POOL.cx, POOL.cz + POOL.hz + POOL.m / 2, { collide: false, rx: -ang, cast: false });
    addPoolRamp(OUTX * 2, L, POOL.cx, POOL.cz - POOL.hz - POOL.m / 2, { collide: false, rx: ang, cast: false });
    addPoolRamp(L, OUTZ * 2, POOL.cx + POOL.hx + POOL.m / 2, POOL.cz, { collide: false, rz: ang, cast: false });
    addPoolRamp(L, OUTZ * 2, POOL.cx - POOL.hx - POOL.m / 2, POOL.cz, { collide: false, rz: -ang, cast: false });
    const alturaJunta = fl.position.y + POOL.depth;
    const { position, normal, uv } = fl.geometry.attributes;
    const posicoes = Array.from(position.array), normais = Array.from(normal.array);
    const uvs = Array.from(uv.array), indices = Array.from(fl.geometry.index.array);
    const escalaU = uv.getX(1) / (POOL.hx * 2), escalaV = uv.getY(0) / (POOL.hz * 2);
    const perimetro = [[-POOL.hx, -POOL.hz], [-POOL.hx, POOL.hz], [POOL.hx, POOL.hz], [POOL.hx, -POOL.hz]];
    // Estender a geometria existente preserva o RNG consumido pelos UUIDs do Three.js.
    for (let i = 0; i < perimetro.length; i++) {
      const [ax, ay] = perimetro[i], [bx, by] = perimetro[(i + 1) % perimetro.length];
      const dx = bx - ax, dy = by - ay, comprimento = Math.hypot(dx, dy), base = posicoes.length / 3;
      posicoes.push(ax, ay, 0, bx, by, 0, ax, ay, -alturaJunta, bx, by, -alturaJunta);
      for (let v = 0; v < 4; v++) normais.push(-dy / comprimento, dx / comprimento, 0);
      uvs.push(0, alturaJunta * escalaV, comprimento * escalaU, alturaJunta * escalaV, 0, 0, comprimento * escalaU, 0);
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    fl.geometry.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
    fl.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normais, 3));
    fl.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    fl.geometry.setIndex(indices);
    const agua = createWater(scene, T, 'piscina_treta', { nivel: -0.4, centro: [POOL.cx, POOL.cz],
      tamanho: [OUTX * 2 - 0.3, OUTZ * 2 - 0.3], segmentos: 8, raso: 0x8be4e4, fundo: 0x0870a6,
      profEscala: 2.0, espumaFaixa: 0.35, espumaMiolo: 0.07, profFallback: 0.6, ampEscala: 0.3, parent: root });
    agua.mesh.userData.nonSolidSurface = true;
    agua.material.uniforms.uCeuCor.value.set(0xdff3fb);   // salão coberto: reflete forro/claraboia, não o horizonte do LOOK
    agua.material.side = THREE.DoubleSide;   // piscina é entrável: de dentro o fundo lê a película
    // navy tile border
    addBox(OUTX * 2 + 0.7, 0.16, 0.5, MAT.navy, POOL.cx, 0, nZ + 0.15, { collide: false });
    addBox(OUTX * 2 + 0.7, 0.16, 0.5, MAT.navy, POOL.cx, 0, sZ - 0.15, { collide: false });
    addBox(0.5, 0.16, OUTZ * 2 + 0.7, MAT.navy, nX + 0.15, 0, POOL.cz, { collide: false });
    addBox(0.5, 0.16, OUTZ * 2 + 0.7, MAT.navy, sX - 0.15, 0, POOL.cz, { collide: false });
    for (const lx of [-6, -2, 2, 6])
      addPlane(0.2, POOL.hz * 2 - 1, MAT.navy, POOL.cx + lx, -POOL.depth + 0.04, POOL.cz, 0, -Math.PI / 2);
    const drains = [];
    for (let x = -8.4; x <= 8.4; x += 1.4) {
      drains.push({ x, y: 0.01, z: nZ + 0.52 }, { x, y: 0.01, z: sZ - 0.52 });
    }
    for (let z = -10.5; z <= 10.5; z += 1.4) {
      drains.push({ x: nX + 0.52, y: 0.01, z, ry: Math.PI / 2 },
        { x: sX - 0.52, y: 0.01, z, ry: Math.PI / 2 });
    }
    addBoxInstances(1.08, 0.025, 0.16, MAT.steel, drains);
    const depthMat = lam({ map: signTexture('#edf6f8', '#183f72', '1,50 M', 'PROFUNDIDADE') });
    for (const x of [-5.4, 5.4]) {
      addPlane(2.15, 0.62, depthMat, x, 0.035, nZ + 0.88, 0, -Math.PI / 2);
      addPlane(2.15, 0.62, depthMat, -x, 0.035, sZ - 0.88, Math.PI, -Math.PI / 2);
    }
    // ladders
    for (const sx of [1, -1]) {
      const lx = POOL.cx + sx * (OUTX - 0.1);
      // z = sx*3: as duas escadas ficam simétricas pela ROTAÇÃO DE 180° em torno do centro,
      // que é a simetria real do mapa (TIME E em -z, BOL em +z). Antes as duas estavam em z=+3,
      // ou seja, o lado do BOL tinha as duas saídas da piscina mais perto.
      if (temProp('piscina_escada')) { encaixa('piscina_escada', lx, -0.55, POOL.cz + sx * 3, 0.55, 1.34, 0.62, -sx * Math.PI / 2); continue; }
      for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), MAT.white); r.rotation.z = Math.PI / 2; r.position.set(lx, -0.15 - i * 0.28, POOL.cz + sx * 3); root.add(r); }
      for (const dz of [-0.35, 0.35]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), MAT.white); r.position.set(lx, -0.05, POOL.cz + sx * 3 + dz); root.add(r); }
    }
  }

  /* ---------------- diving board (north end over the water) ----------------
     Os PÉS saíram de nZ+1,1 para nZ+1,7 (13,1 → 13,7 m) e a prancha ficou 0,5 m mais para
     dentro do deck para continuar apoiada neles. Motivo medido: a grade de waypoints deste
     mapa NÃO é centrada (x vai de -15 a 12,2 e z de -23 a 21,2, porque o passo de 3,4 m não
     divide 30 nem 46), e a primeira fileira do deck norte cai em z=14,4 enquanto a do sul
     cai em z=-12,8. Com o pé em |z|=13,1 o inflate de 0,5 m do `blocked()` comia o nó do
     lado SUL (onde fica o bloco de partida, espelho da prancha) e não o do norte — a
     prancha valia um nó de navegação a mais para o BOL. Em |z|=13,7 nenhum lado perde nó. */
  addBox(0.3, 1.3, 0.3, MAT.steel, POOL.cx - 0.8, 0, nZ + 1.7);
  addBox(0.3, 1.3, 0.3, MAT.steel, POOL.cx + 0.8, 0, nZ + 1.7);
  addBox(1.4, 0.15, 4.0, MAT.white, POOL.cx, 1.3, nZ - 0.4, { collide: false, bala: true });

  /* ---------------- walls: white tile + navy accent band ---------------- */
  const wX = HALF_X + 0.5, wZ = HALF_Z + 0.5;
  recordTrimReference('boundary-wall', addBox(HALF_X * 2 + 2, WALL_H, 1, MAT.wall, 0, 0, -wZ));
  recordTrimReference('boundary-wall', addBox(HALF_X * 2 + 2, WALL_H, 1, MAT.wall, 0, 0, wZ));
  // As antigas laterais abertas viram fachadas simétricas com três portais de 2,8 m.
  // A parede ainda fecha o salão até as pontas; os portais apenas recortam z=-11/0/+11.
  const sideSpans = [[-25.5, -12.4], [-9.6, -1.4], [1.4, 9.6], [12.4, 25.5]];
  for (const side of [-1, 1]) {
    const x = side * wX;
    for (const [a, b] of sideSpans)
      recordTrimReference('boundary-wall', addBox(1, WALL_H, b - a, MAT.wall, x, 0, (a + b) / 2));
    for (const z of SIDE_PORTALS) addBox(1, WALL_H - 3.0, 2.8, MAT.wall, x, 3.0, z);
  }
  // Envelope completo dos dois corredores: parede exterior, tampas e teto opaco.
  for (const corridor of SIDE_CORRIDORS) {
    const side = corridor.axisX < 0 ? -1 : 1;
    addBox(1, WALL_H, corridor.maxZ - corridor.minZ + 1, MAT.service,
      side * 21.5, 0, 0);
    addBox(corridor.maxX - corridor.minX + 1, WALL_H, 1, MAT.service,
      corridor.axisX, 0, corridor.minZ - 0.5);
    addBox(corridor.maxX - corridor.minX + 1, WALL_H, 1, MAT.service,
      corridor.axisX, 0, corridor.maxZ + 0.5);
    addBox(corridor.maxX - corridor.minX + 1, 0.35,
      corridor.maxZ - corridor.minZ + 1, MAT.ceil, corridor.axisX, CEIL - 0.35, 0,
      { collide: false, cast: false });
  }
  const localTile = tileTex('#eef3f6', '#8797a0', 4, 8, 3);
  const localCeramic = new THREE.MeshPhongMaterial({ map: localTile, color: 0xe4c6a5, bumpMap: localTile, bumpScale: 0.018, shininess: 55, specular: 0x777777 });
  localCeramic.userData.graffitiWhiteWall = true;
  const localMetal = new THREE.MeshPhongMaterial({ map: MAT.navy.map, shininess: 75, specular: 0x777f86 });
  const farPortalTile = MAT.wall.clone();
  farPortalTile.color.multiplyScalar(0.98);
  farPortalTile.userData.graffitiWhiteWall = true;

  // Vestiários reais: parede transversal protege cada faixa de spawn. Os três vãos
  // de 3 m ficam desalinhados dos spawns x=±9/±3 e mantêm leitura imediata do salão.
  const spawnSpans = [[-17.5, -13.5], [-10.5, -1.5], [1.5, 10.5], [13.5, 17.5]];
  for (const side of [-1, 1]) {
    const z = side * SPAWN_WALL_Z;
    for (const [a, b] of spawnSpans)
      addBox(b - a, WALL_H, 0.6, side === -1 && a < -1.5 ? localCeramic : MAT.wall, (a + b) / 2, 0, z);
    for (const x of SPAWN_PORTALS) {
      const local = side === -1 && x === -12;
      const topTile = local ? localCeramic : side === 1 && x === -12 ? farPortalTile : MAT.wall;
      recordTrimReference('portal-opening-top', addBox(3, WALL_H - 3.1, 0.6, topTile, x, 3.1, z));
      // Moldura naval de alto contraste: o vão continua 3 m e a colisão continua na parede.
      const jamb = trimConstructionLayout.portal.jamb, header = trimConstructionLayout.portal.header;
      for (const dx of [-jamb.offset, jamb.offset])
        addTrimBox('portal-jamb', jamb.width, jamb.height, jamb.depth, x + dx, jamb.bottom, z, local ? localMetal : MAT.navy);
      addTrimBox('portal-header', header.width, header.height, header.depth, x, header.bottom, z, local ? localMetal : MAT.navy);
      const route = x < 0 ? 'OESTE' : x > 0 ? 'LESTE' : 'PISCINA';
      const routeMat = lam({ map: signTexture('#1b3566', '#e8f6ff', route, 'ACESSO'), side: THREE.DoubleSide });
      addPlane(2.35, 0.72, routeMat, x, 3.72, z - side * 0.32, 0);
    }
  }
  for (const x of [-13.48, -10.52])
    addBox(0.06, 3.0, 0.12, localMetal, x, 0, -14.66, { collide: false, cast: false });
  addBox(2.95, 0.04, 0.42, localMetal, -12, 0.01, -15, { collide: false, cast: false });
  for (const x of [-12.65, -11.35])
    addBox(0.035, 2.7, 0.035, localMetal, x, 4.28, -15.58, { collide: false, cast: false });
  addBox(1.7, 0.16, 0.26, localMetal, -12, 4.12, -15.42, { collide: false, cast: false });
  addBox(1.45, 0.09, 0.12, new THREE.MeshLambertMaterial({ color: 0xffdfae, emissive: 0xffb95f, emissiveIntensity: 0.8 }), -12, 4.1, -15.59, { collide: false, cast: false });
  // Placa fixada ao anteparo, fora do vão e apoiada na parede existente.
  if (paredeAtras([root], -9.3, 1.8, -15.37, Math.PI, 2.2, 1.1)) {
    const rules = document.createElement('canvas'); rules.width = 512; rules.height = 256;
    const ctx = rules.getContext('2d'); ctx.fillStyle = '#f4f0dc'; ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#253950'; ctx.lineWidth = 8; ctx.strokeRect(5, 5, 502, 246);
    ctx.textAlign = 'center'; ctx.fillStyle = '#253950'; ctx.font = 'bold 42px Arial'; ctx.fillText('REGRAS DA PISCINA', 256, 57);
    ctx.font = 'bold 24px Arial'; ['PROIBIDO CORRER NA BORDA', 'TOMAR BANHO ANTES DE ENTRAR', 'NÃO MERGULHAR NA PARTE RASA'].forEach((line, i) => ctx.fillText(line, 256, 112 + i * 50));
    const notice = lam({ map: mkTex(rules, 1, 1, true), side: THREE.DoubleSide });
    addPlane(2.2, 1.1, notice, -9.3, 1.8, -15.37, Math.PI);
  }
  if (paredeAtras([root], -9.3, 3.5, -14.63, 0, 2.2, 0.7)) {
    addPlane(2.2, 0.7, lam({ map: signTexture('#173b63', '#ffffff', 'VESTIÁRIO', '←', 52, 35), side: THREE.DoubleSide }), -9.3, 3.5, -14.63, 0);
  }
  const hose = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 24), new THREE.MeshPhongMaterial({ color: 0x426b4c, shininess: 35 }));
  hose.position.set(-15.6, 1.6, -15.4); root.add(hose);
  for (const radius of [0.26, 0.34]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.045, 6, 24), hose.material);
    loop.position.set(-15.6, 1.6, -15.43); root.add(loop);
  }
  for (const x of [-13.5, -10.5])
    addBox(0.08, 3.0, 0.6, localMetal, x, 0, -15, { collide: false, cast: false });
  const boia = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.065, 6, 16), lam({ color: 0xe58935 }));
  boia.position.set(-14.55, 1.85, -15.4);
  root.add(boia);
  occluders.push(boia);
  addBox(0.08, 0.18, 0.14, localMetal, -14.55, 2.19, -15.42, { collide: false, cast: false });
  const band = trimConstructionLayout.band;
  for (const [w, d, x, z] of [[HALF_X * 2 + 2, band.thickness, 0, -HALF_Z], [HALF_X * 2 + 2, band.thickness, 0, HALF_Z], [band.thickness, HALF_Z * 2 + 2, -HALF_X, 0], [band.thickness, HALF_Z * 2 + 2, HALF_X, 0]])
    addTrimBox('wall-band', w, band.height, d, x, 2.0, z);
  for (const corridor of SIDE_CORRIDORS) {
    const faixa = addBox(0.12, 0.6, corridor.maxZ - corridor.minZ, MAT.warning,
      corridor.axisX < 0 ? corridor.minX + 0.06 : corridor.maxX - 0.06,
      2.0, 0, { collide: false });
    if (graffitiMutant !== 'faixa') faixa.userData.graffitiSupportExcluded = true;
  }
  // clock + signage on the north wall
  {
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.2, 20), MAT.white);
    clock.rotation.x = Math.PI / 2; clock.position.set(-8, 4.6, HALF_Z); root.add(clock);
    addPlane(1.5, 1.5, MAT.white, -8, 4.6, HALF_Z - 0.06, Math.PI);
    addPlane(1.1, 1.1, MAT.navy, -8, 4.6, HALF_Z - 0.08, Math.PI);
    addPlane(6, 2.2, signTexture('#1b3566', '#dff2ff', 'PISCINÃO DA TRETA', 'CLUBE AQUÁTICO PIXELÂNDIA'), 8, 4.4, HALF_Z - 0.06, Math.PI);
  }

  /* ---------------- cartazes nas paredes de azulejo (pedido do dono, 04/08) -------------
     "precisamos meter posters da pasta posters em todos os mapas especialmente na piscina".

     Os 18 arquivos de `public/posters/` já eram carregados por textures.js (`T.posterImgs`
     + `T.posterAspects`) e só a Brasília usava — nas fachadas dos ministérios. Aqui eles
     resolvem um problema que a régua já apontava: o Piscinão é o mapa mais VAZIO de leitura,
     azulejo branco de parede a parede, sem nada que dê referência de direção. Cartaz em
     parede lisa é o truque mais antigo de level design pra isso — e de graça, porque a
     textura já está na memória.

     · base acima de y = 2,6 m: preserva a faixa navy como linha contínua de leitura;
     · 6 cm à frente do azulejo, o mesmo afastamento do relógio e da placa daqui;
     · `collide:false` por construção — `addPlane` não empurra collider, então cartaz nunca
       vira parede invisível (a lição do ônibus da Brasília, BUG-21);
     · nada em x ∈ [3, 9] na parede norte: é onde moram o relógio e a placa PISCINÃO;
     · aspecto vem de `T.posterAspects` — esticar cartaz de protesto real fica óbvio. */
  {
    const imgs = T.posterImgs || [], asp = T.posterAspects || [];
    if (imgs.length) {
      const HBASE = 2.2, OFF = 0.03;
      // [x, z, ry] de cada cartaz, já virado pra dentro do salão
      const vagas = [
        [-13, HALF_Z - OFF, Math.PI], [-3, HALF_Z - OFF, Math.PI], [11, HALF_Z - OFF, Math.PI],
        [-11, -HALF_Z + OFF, 0], [0, -HALF_Z + OFF, 0], [12, -HALF_Z + OFF, 0],
        [-HALF_X + OFF, -14, Math.PI / 2], [-HALF_X + OFF, 2.6, Math.PI / 2], [-HALF_X + OFF, 16, Math.PI / 2],
        [HALF_X - OFF, -16, -Math.PI / 2], [HALF_X - OFF, -2.8, -Math.PI / 2], [HALF_X - OFF, 14, -Math.PI / 2],
      ];
      vagas.forEach(([px, pz, ry], i) => {
        const ti = i % imgs.length, A = asp[ti] || 0.72, escP = (T.posterEscala || [])[ti] || 1;
        const h = HBASE * escP;
        const y = graffitiMutant === 'faixa' ? 2.6 : FAIXA_AZUL_Y1 + 0.15 + h / 2;
        const poster = addPlane(h * A, h, lam({ map: imgs[ti], side: THREE.DoubleSide }), px, y, pz, ry);
        poster.name = 'decal:poster:' + T.posterFiles[ti];
      });
    }
  }

  /* ---------------- murais dedicados na parede dos armários (pedido do dono, 06/08) ------
     As duas peças grandes fictícias de `textures.js` (becos da Quebrada levam as mesmas).
     ONDE: paredes leste/oeste, centradas em z=6, acima da faixa azul e dos armários.
     O z=6 não é sorteado: fica no vão entre os cartazes de z=-2 e z=14 (cada um com
     ±0,8 m) e entre os bancos de armário de z=0 e z=11. São as únicas peças COLORIDAS
     grandes do salão — exceção deliberada do dono à regra "só pixação" deste mapa;
     ficam na lateral, fora do plano de fundo do duelo axial. */
  {
    const MH = 2.3, MW = MH * 1.8333, MY = graffitiMutant === 'faixa' ? 2.2 + MH / 2 : FAIXA_AZUL_Y1 + 0.15 + MH / 2, MOFF = 0.03;   // 1408×768 medido
    // nome = quem é o arquivo: em node a textura nunca carrega e o nome é a única régua
    if (T.muralEternamente) { const a = addPlane(MW, MH, lam({ map: T.muralEternamente, side: THREE.DoubleSide }), -HALF_X + MOFF, MY, 6, Math.PI / 2); a.name = 'mural:eternamente'; }
    if (T.muralLesteVive) { const b = addPlane(MW, MH, lam({ map: T.muralLesteVive, side: THREE.DoubleSide }), HALF_X - MOFF, MY, 6, -Math.PI / 2); b.name = 'mural:leste-vive'; }
  }

  /* Segunda leva de decalque (pilastra/armário/guarita). Preenchida pelo bloco abaixo e
     DISPARADA depois que esses volumes existem — ver o comentário dentro do bloco. */
  let pintaCobertura = null;
  /* ---------------- DECALQUE RECORTADO (public/img/decals) ----------------
     Pedido do dono (04/08): aplicar os recortes de `public/img/decals` "na textura de
     todos mapas onde faz sentido: laterais de prédios, portas, portões, carros, pilastras,
     paredes, armários etc" e "num tamanho MAIOR que os posters atuais".

     ── A INVERSÃO DE 04/08, e por que ela vale mais que o comentário que estava aqui ──
     A rodada anterior CONTEVE este mapa de propósito (14 peças) porque a versão temática
     deste salão ("Piscinão de Ramos", map_piscinao_ramos.js) tinha sido reprovada pelo dono com
     "é o pior mapa de todos. Muito poluído, não dá pra entender nada". O dono olhou o
     resultado contido e pediu o OPOSTO, explicitamente: "tem que encher de mais grafite,
     especialmente na piscina, em todas as pilastras, armários e paredes". Ele decide. As
     14 viraram ~66.

     O QUE A CONTENÇÃO ANTERIOR ACERTOU E CONTINUA VALENDO — poluição não é quantidade, é
     COMPETIÇÃO DE LEITURA. O que reprovou o pool_ramos foi mural COLORIDO grande no plano
     de fundo do duelo. Então o que entra aqui é PIXAÇÃO: traço preto sobre azulejo branco,
     que é o que existe em piscina pública de verdade, e que some atrás de uma silhueta em
     vez de brigar com ela (BAR-CONSISTENCIA §2.4). Nada de mural colorido, nada no piso,
     nada dentro do vão da piscina, nada no vidro da clarabóia.

     ONDE — as três superfícies que o dono nomeou, e uma banda nova:
       · PAREDES: a banda baixa (0,40-3,40 m) é a antiga e continua desviando dos 12
         cartazes; a banda ALTA (3,90-6,50 m) é nova e não podia colidir com nada, porque
         acima de 3,7 m só existe azulejo — é onde writer real empilha peça, e resolve o
         "encher a parede" sem mexer em uma vaga de cartaz sequer.
       · PILASTRAS: as 8 de concreto (x = ∓13,6). Elas levam LETRA, não tag: a face tem
         1,10 m e uma tag deitada (aspecto 1,3-1,5) sairia com 0,75 m de altura — some. Uma
         letra de alfabeto (aspecto ~0,7) sai com 1,36 m em pé, que é exatamente como uma
         coluna pichada se lê na vida real. É também o único uso bom que este pacote tem
         para as folhas de alfabeto, que em parede grande foram descartadas por sumirem.
       · ARMÁRIOS: os 4 bancos laterais levam 3 adesivos cada (um por porta) e as 8 ilhas
         de respawn levam 1. Adesivo, não lambe-lambe: 1,0-1,25 m.
       · GUARITA do salva-vidas: as duas laterais (a frente tem vidro, e cartaz em vidro é
         justamente a reclamação nº 1 do dono).

     REGRAS (cada uma com defeito real atrás): pool por NOME via `decalIds` (índice desliza
     quando o gerador renumera — ver map_decals.js); `T.decals[i]` lido por ÍNDICE, que é
     getter memoizado (textures.js) e spread acordaria os 174 PNG de uma vez;
     `transparent: true`, senão o alpha vira retângulo preto no azulejo; `addPlane`, que NÃO
     empurra collider (decalque com colisor vira parede invisível — BUG-21, o ônibus da
     Brasília); `paredeAtras` antes de desenhar; 6-8 cm de afastamento; e escolha
     determinística por posição, porque o `botsim` é determinístico. */
  /* Os pools nascem DENTRO do bloco abaixo, mas a passada de grafite roda no fim do
     build (depois dos waypoints, que é de onde ela mira). `POOLS` é a única ponte —
     copiar as listas lá embaixo faria duas verdades sobre o mesmo pacote de arte. */
  let POOLS = null;
  {
    const D_TAG = decalIds(T, ['tag-fina.png', 'tag-flop.png', 'tag-larga.png', 'tag-money.png',
      'tag-pingo.png', 'tag-selvagem.png', 'tags-treino-02.png', 'tags-treino-05.png', 'peca-bolha.png',
      'or-stencil-capivara.png', 'or-stencil-pomba.png']);   // originais versionados
    /* LETRA DE PILASTRA — e a RESOLUÇÃO é o critério, não o estilo. A 1ª captura desta
       rodada colocou `alfabeto-reto`/`alfabeto-gotico` na pilastra e a peça saiu como um
       borrão embaçado com franja clara: MEDIDO, esses recortes têm 22 a 47 px de lado (as
       folhas de origem são miniaturas de ~340 px, e uma letra é um pedacinho delas). Esticar
       25 px para 1,0 m é 25 px/m — o jogador passa a 1 m da pilastra no corredor e vê a
       interpolação, não a letra.
       Só três recortes de alfabeto têm resolução para isso: as duas folhas de letra-bolha
       (306×512 e 284×512) e o `alfabeto-grosso-01` (92×86). As duas primeiras são tinta CLARA
       (`claro: 1`), o que aqui é a favor e não contra: elas não vão no azulejo branco, vão no
       concreto cinza da pilastra, e bomba branca em coluna de concreto é o que existe. */
    const D_LETRA = decalIds(T, ['alfabeto-bolha.png', 'alfabeto-bolha2.png', 'alfabeto-grosso-01.png']);
    /* CARTAZ (o "pôster na pilastra" que o dono pediu). Vem do tipo `cartaz` do pacote —
       são os 7 únicos recortes RETRATO (aspecto 0,64-0,84) e os únicos que leem como papel
       colado e não como tinta. `decalsDoTipo` em vez de lista à mão porque cartaz novo no
       pacote tem que entrar sozinho (é a mesma lição do BUG-08: lista fixa ignora arquivo
       novo em silêncio) — e se o tipo não existir, o pool fica vazio e nada é desenhado. */
    const D_CARTAZ = (T.decalsDoTipo ? T.decalsDoTipo('cartaz') : []);
    /* BOMBA de parede: letra-bolha + peça, o "bombs" do pedido. Só vai na BANDA ALTA
       (acima de 3,90 m), onde não briga com a silhueta do inimigo no plano do duelo —
       a contenção que reprovou o pool_ramos continua valendo (BAR-CONSISTENCIA §2.4). */
    const D_BOMBA = decalIds(T, ['peca-bolha.png', 'alfabeto-bolha.png', 'alfabeto-bolha2.png',
      'alfabeto-grosso-01.png', 'tag-flop.png', 'tags-treino-04.png',
      'or-graf-treta.png', 'or-graf-coro.png']);   // originais versionados
    // adesivo de armário: peça pequena e fechada, que aguenta 1 m sem virar borrão
    const D_ADESIVO = decalIds(T, ['tags-treino-02.png', 'tags-treino-03.png', 'tags-treino-05.png',
      'tags-treino-06.png', 'tag-money.png', 'tag-selvagem.png', 'alfabeto-reto-05.png',
      'alfabeto-reto-07.png', 'alfabeto-grosso-01.png']);
    POOLS = { D_TAG, D_LETRA, D_CARTAZ, D_BOMBA, D_ADESIVO };
    const _dmix = (n) => { let v = (n * 2654435761) >>> 0; v ^= v >>> 15; v = Math.imul(v, 2246822519) >>> 0; v ^= v >>> 13; v = Math.imul(v, 3266489917) >>> 0; return (v ^ (v >>> 16)) >>> 0; };
    const _dmat = new Map(), _usados = [];
    /* raio da anti-repetição: 6 m, era 12 m. Com 66 peças num salão de 34 × 50 m, 12 m
       esgotava o pool em toda chamada e a busca caía sempre no mesmo primeiro índice —
       ou seja, o teto grande produzia MAIS repetição, não menos. */
    const decal = (pool, x, y0, z, ry, alt, larg) => {
      if (!T.decals || !T.decalAspects || !pool.length) return null;
      const k = _dmix(_dmix(Math.round(x * 10) + 9973) + Math.round(z * 10) * 131 + 7);
      let i = pool[k % pool.length];
      for (let t = 0; t < pool.length; t++) {
        const j = pool[(k + t) % pool.length];
        if (!_usados.some((u) => u.i === j && Math.hypot(u.x - x, u.z - z) < 6)) { i = j; break; }
      }
      const a = T.decalAspects[i] || 1;
      let h = alt, w = alt * a;
      if (w > larg) { w = larg; h = larg / a; }    // encolhe inteiro; NUNCA estica
      // A faixa navy é uma linha de leitura: nenhuma arte pode compartilhar seus pixels.
      if (graffitiMutant !== 'faixa' && suporteComFaixaAzul(x, z) && y0 < FAIXA_AZUL_Y1 && y0 + h > FAIXA_AZUL_Y0) return null;
      /* Lambe em cima de lambe: o alvo é o par com sobreposição > 50% do audit de 14/08,
         não o encosto de quina — rejeitar tudo custava 119 peças (BUG-179 em KNOWN-BUGS). */
      const nx = Math.sin(ry), nz = Math.cos(ry), lx = Math.cos(ry), lz = -Math.sin(ry);
      const yc = y0 + h / 2, sc = x * lx + z * lz, dc = x * nx + z * nz;
      const _interseca = (c1, e1, c2, e2) => Math.max(0, Math.min(c1 + e1 / 2, c2 + e2 / 2) - Math.max(c1 - e1 / 2, c2 - e2 / 2));
      if (_usados.some((u) => {
        if (Math.abs(u.d - dc) >= 0.3) return false;   // planos diferentes não disputam vaga
        const area = _interseca(u.s, u.w, sc, w) * _interseca(u.y, u.h, yc, h);
        return area > 0.5 * Math.max(u.w * u.h, w * h);
      })) return null;
      // parede atrás ANTES de desenhar (map_decals.js) — sem sólido, não vira tinta
      /* `[root]` e não `colliders`: o critério mede a MALHA DESENHADA (map_decals.js). A
         lista de caixas declarava parede onde havia vão de piloti e onde havia vidro —
         as 72 peças daqui passam nos dois critérios, e é isso que prova que o novo não
         mata peça boa: medido antes 72, depois 72. */
      if (!paredeAtras([root], x, y0 + h / 2, z, ry, w, h)) return null;
      _usados.push({ i, x, z, w, h, y: yc, s: sc, d: dc });
      let m = _dmat.get(i);
      if (!m) {
        m = new THREE.MeshLambertMaterial({
          map: T.decals[i], transparent: true, alphaTest: 0.22,
          ...offsetTinta(-4, -4),   // só unidades: ver map_decals.js (offsetTinta)
        });
        _dmat.set(i, m);
      }
      const q = addPlane(w, h, m, x, y0 + h / 2, z, ry);
      recordTrimPlaneReference('wall-decal-plane', q);
      q.renderOrder = 2;
      q.name = 'decal:' + (T.decalFiles ? T.decalFiles[i] : i);
      esconderSeFaltar(q, T.decals[i]);   // PNG 404 em prod vira BRANCO CHAPADO se não sumir (ver graffiti_pass.esconderSeFaltar)
      return q;
    };
    const OFFD = 0.08;
    // --- BANDA BAIXA das 4 paredes (0,40-3,40): as 8 vagas medidas contra os 12 cartazes
    for (const x of [6, 15]) decal(D_TAG, x, 0.4, HALF_Z - OFFD, Math.PI, 3.0, 5.2);        // norte
    for (const x of [-16, 6]) decal(D_TAG, x, 0.4, -HALF_Z + OFFD, 0, 3.0, 5.2);            // sul
    for (const z of [-20, 9]) decal(D_TAG, -HALF_X + OFFD, 0.4, z, Math.PI / 2, 3.0, 5.2);  // oeste
    for (const z of [-9, 20]) decal(D_TAG, HALF_X - OFFD, 0.4, z, -Math.PI / 2, 3.0, 5.2);  // leste
    /* --- BANDA ALTA (3,90-6,50) — a que "enche a parede". Acima de 3,70 m não há cartaz,
       nem faixa azul, nem placa: o relógio (y 3,7-5,5 em x=-8) e o letreiro PISCINÃO
       (y 3,3-5,5 em x ∈ [3,9]) são os DOIS únicos objetos altos, os dois na parede norte,
       e por isso o norte leva 2 vagas e as outras três levam 5, 6 e 6. */
    for (const x of [-15, 15]) decal(D_TAG, x, 3.9, HALF_Z - OFFD, Math.PI, 2.6, 5.0);
    for (const x of [-14, -7, 0, 7, 14]) decal(D_TAG, x, 3.9, -HALF_Z + OFFD, 0, 2.6, 5.0);
    for (const z of [-21, -13, -5, 4, 13, 21]) decal(D_TAG, -HALF_X + OFFD, 3.9, z, Math.PI / 2, 2.6, 5.0);
    for (const z of [-21, -13, -4, 5, 13, 21]) decal(D_TAG, HALF_X - OFFD, 3.9, z, -Math.PI / 2, 2.6, 5.0);
    /* --- SEGUNDA FILEIRA DA BANDA ALTA (y 5,10-6,40) — "coloque mais graffitis" (05/08).
       É BOMBA (letra-bolha e peça), não tag: nesta altura a peça é vista de longe e de
       baixo, e letra fina some. Entra ENTRE as vagas da fileira de 3,90 (offset de meia
       vaga) pra ler como parede bombardeada em camadas, e não como grade. Fica ACIMA da
       linha do duelo, então não disputa leitura com a silhueta do inimigo. */
    for (const x of [-11, -3, 4, 11]) decal(D_BOMBA, x, 5.1, -HALF_Z + OFFD, 0, 1.3, 3.4);
    for (const x of [-19, 10]) decal(D_BOMBA, x, 5.1, HALF_Z - OFFD, Math.PI, 1.3, 3.4);
    for (const z of [-17, -9, 0, 9, 17]) decal(D_BOMBA, -HALF_X + OFFD, 5.1, z, Math.PI / 2, 1.3, 3.4);
    for (const z of [-17, -8, 1, 9, 17]) decal(D_BOMBA, HALF_X - OFFD, 5.1, z, -Math.PI / 2, 1.3, 3.4);
    /* --- CARTAZ NA PAREDE, na altura do olho: o lambe-lambe de vestiário. Vai nas vagas
       da banda baixa que sobraram entre os 12 cartazes de propaganda do mapa — por isso são
       poucas e escolhidas, e por isso passam pelo `paredeAtras` como qualquer outra. */
    for (const z of [-25, 16]) decal(D_CARTAZ, -HALF_X + OFFD, 0.9, z, Math.PI / 2, 1.7, 1.3);
    for (const z of [-25, 25]) decal(D_CARTAZ, HALF_X - OFFD, 0.9, z, -Math.PI / 2, 1.7, 1.3);
    for (const x of [-11, 11]) decal(D_CARTAZ, x, 0.9, -HALF_Z + OFFD, 0, 1.7, 1.3);
    // Corredores laterais: tinta nas paredes externas e tampas, sempre validada por `paredeAtras`.
    const serviceBandas = [
      [D_TAG, 0.35, 2.0, 2.45],
      [D_CARTAZ, 2.25, 1.5, 1.9],
      [D_BOMBA, 4.15, 2.0, 2.45],
    ];
    for (const corridor of SIDE_CORRIDORS) {
      const side = corridor.axisX < 0 ? -1 : 1;
      for (let z = corridor.minZ + 1.2; z <= corridor.maxZ - 1.2; z += 2.55)
        for (const [pool, y0, alt, larg] of serviceBandas)
          decal(pool, side < 0 ? corridor.minX + OFFD : corridor.maxX - OFFD, y0, z,
            side < 0 ? Math.PI / 2 : -Math.PI / 2, alt, larg);
      for (const [pool, y0, alt] of serviceBandas) {
        decal(pool, corridor.axisX, y0, corridor.minZ + OFFD, 0, alt, 3.4);
        decal(pool, corridor.axisX, y0, corridor.maxZ - OFFD, Math.PI, alt, 3.4);
      }
    }
    for (let z = -HALF_Z + 1.2; z <= HALF_Z - 1.2; z += 2.55)
      for (const [pool, y0, alt, larg] of serviceBandas)
        decal(pool, -HALF_X + OFFD, y0, z, Math.PI / 2, alt, larg);
    /* Os armários novos nascem no bloco arquitetônico abaixo. A segunda leva é função
       para que `paredeAtras` encontre a malha já construída. */
    pintaCobertura = () => {
      for (const side of [-1, 1]) for (const bz of [-7.2, 0, 7.2]) for (const dz of [-1.95, -0.65, 0.65, 1.95])
        decal(D_ADESIVO, side * 20.24, 0.5, bz + dz,
          side < 0 ? -Math.PI / 2 : Math.PI / 2, 1.15, 1.05);
      for (const sz of [-1, 1]) for (const bx of [-9.8, -8.5, -7.2, -5.9, -4.6, 4.6, 5.9, 7.2, 8.5, 9.8])
        decal(D_ADESIVO, bx, 0.5, sz * 24.19, sz > 0 ? Math.PI : 0, 1.15, 1.05);

      /* ADENSAMENTO PROCEDURAL (dono, 07/08: "parede branca é desperdício — 70-80%
         das superfícies tomadas, clima urbano degradado"). As listas acima são vagas
         escolhidas; isto aqui varre as 4 paredes perimetrais em TRÊS faixas de altura
         (pixo embaixo, lambe/stencil no olho, bomb em cima) num passo de ~2,6 m com
         jitter e ~25% de respiro. Tudo passa no `paredeAtras`: porta, vidro e vão
         continuam limpos porque a peça sem sólido atrás morre antes de nascer. */
      {
        let ck = 31;
        const bandas = [
          [D_ADESIVO, 0.35, 1.2],
          [D_TAG, 0.5, 1.6],
          [D_CARTAZ, 1.0, 1.5],
          [D_BOMBA, 3.7, 1.35],
          [D_BOMBA, 5.1, 1.3],
        ];
        const paredes = [
          ['z', -HALF_X + OFFD, Math.PI / 2],
          ['z', HALF_X - OFFD, -Math.PI / 2],
          ['x', -HALF_Z + OFFD, 0],
          ['x', HALF_Z - OFFD, Math.PI],
        ];
        for (const [eixo, c, ry] of paredes) {
          const lim = (eixo === 'z' ? HALF_Z : HALF_X) - 2.2;
          for (let t = -lim; t <= lim; t += 2.6) {
            const k = _dmix(++ck * 733 + ((t * 8) | 0));
            if (k % 100 < 25) continue;   // o respiro
            const [pool, y0, alt] = bandas[k % bandas.length];
            if (!pool || !pool.length) continue;
            const jit = ((k >> 5) % 5 - 2) * 0.18;
            const x = eixo === 'z' ? c : t + jit;
            const z = eixo === 'z' ? t + jit : c;
            decal(pool, x, y0, z, ry, alt, 2.2);
          }
        }
      }
    };
  }

  /* ---------------- glass skylight roof (keeps it enclosed) ---------------- */
  {
    const oX = 10, oZ = 15;
    addBox(HALF_X * 2 + 2, 0.35, HALF_Z - oZ, MAT.ceil, 0, CEIL, (oZ + HALF_Z) / 2, { collide: false, cast: false });
    addBox(HALF_X * 2 + 2, 0.35, HALF_Z - oZ, MAT.ceil, 0, CEIL, -(oZ + HALF_Z) / 2, { collide: false, cast: false });
    addBox(HALF_X - oX, 0.35, oZ * 2, MAT.ceil, (oX + HALF_X) / 2, CEIL, 0, { collide: false, cast: false });
    addBox(HALF_X - oX, 0.35, oZ * 2, MAT.ceil, -(oX + HALF_X) / 2, CEIL, 0, { collide: false, cast: false });
    addBox(SERVICE.maxX - SERVICE.minX, 0.35, SERVICE.maxZ - SERVICE.minZ,
      MAT.ceil, (SERVICE.minX + SERVICE.maxX) / 2, CEIL, 0, { collide: false, cast: false });
    // translucent glass panel + beams over the opening
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(oX * 2, oZ * 2), new THREE.MeshLambertMaterial({ color: 0xcfe8f2, transparent: true, opacity: 0.35 }));
    glass.rotation.x = Math.PI / 2; glass.position.set(0, CEIL - 0.05, 0); root.add(glass);
    for (let z = -oZ; z <= oZ; z += 3.75) addBox(oX * 2, 0.2, 0.2, MAT.steel, 0, CEIL - 0.15, z, { collide: false, cast: false });
    for (const x of [-oX / 2, 0, oX / 2]) addBox(0.2, 0.2, oZ * 2, MAT.steel, x, CEIL - 0.15, 0, { collide: false, cast: false });
    const luminarias = [];
    for (const x of [-13.1, 13.1]) for (const z of [-20, -12, 12, 20]) luminarias.push({ x, y: 6.56, z });
    addBoxInstances(2.5, 0.1, 0.38, MAT.steel, luminarias);
    addBoxInstances(2.2, 0.045, 0.25,
      lam({ color: 0xeafcff, emissive: 0xb9edff, emissiveIntensity: 0.75 }),
      luminarias.map(p => ({ ...p, y: 6.49 })));
  }

  /* ---------------- spawns' end signage ---------------- */
  for (const s of [1, -1]) {
    const label = s < 0 ? signTexture('#c62f2f', '#ffffff', 'PETISTAS', 'VESTIÁRIO A') : signTexture('#1faa4d', '#ffd23f', 'BOLSONARISTAS', 'VESTIÁRIO B');
    addPlane(8, 2.4, label, 0, 4.4, (HALF_Z - 0.06) * s, s < 0 ? 0 : Math.PI);
  }

  /* ---------------- lockers: cover on the decks ---------------- */
  function lockerBank(x, z, n, along, ry = 0, frente = 0) {
    const bloqueiaCamera = (bx, bz) => {
      const w = along === 'x' ? 1.3 : 0.7, d = along === 'z' ? 1.3 : 0.7;
      const box = new THREE.Box3(
        new THREE.Vector3(bx - w / 2, 0, bz - d / 2),
        new THREE.Vector3(bx + w / 2, 2.1, bz + d / 2),
      );
      box.userData = { tipo: 'armario' };
      camBlockers.push(box);
    };
    if (temProp('piscina_armarios')) {
      const L = n * 1.35 - 0.05, modulos = Math.ceil(L / 2.7 - 0.01), w = L / modulos;
      for (let i = 0; i < n; i++) {
        const bx = x + (along === 'x' ? (i - (n - 1) / 2) * 1.35 : 0);
        const bz = z + (along === 'z' ? (i - (n - 1) / 2) * 1.35 : 0);
        addBox(along === 'x' ? 1.3 : 0.7, 2.1, along === 'z' ? 1.3 : 0.7, OCULTO, bx, 0, bz, { ry, pad: -0.02, cast: false });
        bloqueiaCamera(bx, bz);
      }
      for (let k = 0; k < modulos; k++) {
        const off = (k - (modulos - 1) / 2) * w;
        encaixa('piscina_armarios', x + (along === 'x' ? off : 0), 0, z + (along === 'z' ? off : 0), w, 2.1, 0.7, frente);
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      const bx = x + (along === 'x' ? (i - (n - 1) / 2) * 1.35 : 0);
      const bz = z + (along === 'z' ? (i - (n - 1) / 2) * 1.35 : 0);
      addBox(along === 'x' ? 1.3 : 0.7, 2.1, along === 'z' ? 1.3 : 0.7, MAT.locker, bx, 0, bz, { ry, pad: -0.02 });
      addBox(along === 'x' ? 0.95 : 0.08, 1.5, along === 'z' ? 0.95 : 0.08, MAT.lockerDark, bx, 0.3, bz + (along === 'x' ? 0.36 : 0), { collide: false });
      bloqueiaCamera(bx, bz);
    }
  }
  /* As CHAMADAS de lockerBank(), as espreguiçadeiras e os boxes de chuveiro saíram daqui e
     foram para o bloco "COBERTURA" mais abaixo, junto com pilares, lixeiras e o resto.
     Motivo em duas partes:
       1. TUDO junto é a única forma de garantir simetria PET × BOL por construção — espalhado
          em 4 blocos era exatamente como o mapa acabou com armário no meio do deck do BOL
          (z=18) e nas laterais do deck do PET (z=-19), que é a assimetria que a MAP2 media
          (exposição 0,6% em x=±6 no PET contra 69-73% no BOL, e o espelho no outro lado).
       2. ORDEM: o bloco de cobertura ficava DEPOIS da geração de waypoints. Ver o comentário
          lá embaixo — o A* não enxergava pilar, banco nem chuveiro. */

  /* ---------------- fy_ weapons: rows of guns on the deck ---------------- */
  const GM = { black: lam({ color: 0x1b1d21 }), steel: lam({ color: 0x9aa0a6 }), wood: lam({ color: 0x7a5326 }), tan: lam({ color: 0xb39a63 }), green: lam({ color: 0x16432a }) };
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(geoBox(w, h, d, mat), mat); m.position.set(x, y, z); return m; };
  const cyl = (r, len, mat, x, y, z) => { const m = new THREE.Mesh(geoCil(r, len, 8, mat), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return m; };
  function buildGun(kind, x, z, yaw) {
    const g = new THREE.Group(); const add = (...ms) => ms.forEach(m => g.add(m));
    switch (kind) {
      case 'awp': add(box(0.11, 0.1, 1.35, GM.green, 0, 0.09, 0.05), box(0.11, 0.16, 0.36, GM.green, 0, 0.1, 0.6), cyl(0.05, 0.36, GM.black, 0, 0.19, 0.05), box(0.08, 0.18, 0.16, GM.black, 0, 0.03, -0.15)); break;
      case 'ak': add(box(0.1, 0.1, 1.05, GM.black, 0, 0.09, 0), box(0.11, 0.13, 0.34, GM.wood, 0, 0.1, 0.46), box(0.11, 0.12, 0.24, GM.wood, 0, 0.1, -0.12), box(0.09, 0.24, 0.14, GM.black, 0, -0.02, -0.02)); break;
      case 'm4': add(box(0.09, 0.1, 1.0, GM.black, 0, 0.09, 0), box(0.1, 0.14, 0.32, GM.black, 0, 0.1, 0.45), box(0.08, 0.06, 0.3, GM.black, 0, 0.17, 0.02), box(0.08, 0.2, 0.13, GM.black, 0, 0, -0.05)); break;
      case 'mp5': add(box(0.09, 0.11, 0.62, GM.black, 0, 0.09, 0), box(0.09, 0.1, 0.22, GM.black, 0, 0.09, 0.36), box(0.07, 0.22, 0.1, GM.black, 0, 0, -0.02)); break;
      case 'shotgun': add(box(0.1, 0.11, 1.0, GM.black, 0, 0.11, 0), box(0.1, 0.09, 0.9, GM.wood, 0, 0.02, 0.02), box(0.11, 0.15, 0.34, GM.wood, 0, 0.1, 0.5)); break;
      case 'deagle': add(box(0.09, 0.13, 0.4, GM.steel, 0, 0.1, 0), box(0.09, 0.2, 0.11, GM.tan, 0, 0.02, 0.15)); break;
      default: add(box(0.08, 0.12, 0.3, GM.black, 0, 0.09, 0), box(0.08, 0.16, 0.1, GM.black, 0, 0.03, 0.11));
    }
    g.position.set(x, 0.02, z); g.rotation.y = yaw; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); root.add(g); return g;
  }
  const RIFLES = ['awp', 'ak', 'm4', 'shotgun', 'mp5'];
  const place = (kind, x, z, yaw) => { const mesh = buildGun(kind, x, z, yaw); pickups.push({ x, z, kind, weapon: kind, readyAt: 0, mesh }); };
  let ri = 0;
  /* x = ±15,0 (era ±15,5): com o corredor de 7,00 m a faixa entre o pilar (face em ±14,15) e
     a parede de armários (face em ±15,95) tem 1,80 m — a arma agora fica no MEIO dela em vez
     de a 0,45 m da chapa do armário. Nenhuma arma saiu do chão (veto do dono). */
  for (const sx of [-1, 1]) { const x = sx * 15.0; for (const z of [-8, -4, 0, 4, 8]) place(RIFLES[ri++ % RIFLES.length], x, z, sx > 0 ? Math.PI / 2 : -Math.PI / 2); }
  for (const s of [-1, 1]) { const z = 20 * s; ['deagle', 'pistol', 'pistol', 'deagle'].forEach((k, i) => place(k, [-6, -2, 2, 6][i], z, s > 0 ? Math.PI : 0)); }
  /* As quatro do deck saíram de (±3, ±16/17) para (±7, ±16,5): em (±3, ±16) elas caíam DENTRO
     do banco de armários novo que protege a faixa de nascimento x=±3. Contagem inalterada. */
  place('awp', -7, 16.5, 0); place('ak', 7, 16.5, 0); place('m4', -7, -16.5, 0); place('shotgun', 7, -16.5, 0);

  /* ============ COBERTURA: RESPAWN E CORREDORES (pedido do dono, 04/08) ==================
     "no mapa da piscina precisamos de mais proteções especialmente no respawn, e o respawn
      tinha que ser maior, assim como os corredores laterais"

     POR QUE ESTE BLOCO ESTÁ AQUI E NÃO NO FIM DO ARQUIVO (que é onde ele estava):
     a geração de waypoints vem logo abaixo e trabalha em cima da lista `colliders`. Com o
     bloco de obstáculos DEPOIS dela, os nós e as arestas do A* eram calculados sobre um mapa
     que ainda não tinha pilar, banco de vestiário, chuveiro nem lixeira: o bot planejava rota
     ATRAVESSANDO essas peças e só descobria a peça no `_collide`, moendo contra ela. Subir o
     bloco é o conserto; é também a razão de qualquer peça nova ter que entrar AQUI.

     A RÉGUA QUE COBRA ISTO é a MAP5 (`tools/eval/map-check.mjs`): espaçamento médio entre
     peças de cobertura ≤ 7,0 m por quadrante, numa grade 4×4 sobre os bounds. Cada quadrante
     deste mapa tem ~100 m² andáveis, e √(100/d) ≤ 7 exige d ≥ 2,04 peças/100 m² — ou seja
     **≥ 3 peças por quadrante**, e é esse o número que dimensionou tudo abaixo. Antes: dois
     quadrantes com espaçamento 99 m (nenhuma peça) e o resto no máximo 10,05 m.

     NADA AQUI É GIRADO. `addBox` empurra um AABB e o motor não tem colisor rotacionado
     (BUG-21 do KNOWN-BUGS.md — o ônibus da Brasília a 31° criava parede invisível a 2,33 m
     da lataria). Peça girada exigiria decompor o colisor em grade; peça alinhada não. */
  const COV = {
    lixo: lam({ map: utilityTex('#315684', '#18334e', '#223f63') }),
    cabine: lam({ map: utilityTex('#d8d4cc', '#9b9a92', '#2d5277') }),
  };

  /* --- ARQUITETURA FY_POOL_DAY: proteção presa ao edifício ---------------------------
     O salão central fica limpo. Os pontos de cobertura são retornos de parede, armários
     e bancos encostados; nenhuma ilha solta decide o fluxo e nada nasce dentro da água. */
  /* Banco de vestiário: wx×wz é a caixa no mundo; o comprimento do GLB vira o lado maior. */
  // A faixa clara do fundo do tampo é o atlas do GLB pintando faces no plano do assento (y ≥ 0,14, atrás de
  // z −0,092 no GLB): elas passam a ler o azul do próprio assento (uv 0,36/0,65), sem caixa nem degrau.
  const pintaFaixa = (m) => {
    const g = m.isMesh && m.geometry, uv = g && g.attributes.uv, p = g && g.attributes.position, ix = g && g.index;
    if (!uv || !ix || g.userData.faixaAzul) return;
    for (let t = 0; t < ix.count; t += 3) {
      const v = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)];
      if (v.reduce((s, k) => s + p.getY(k), 0) / 3 < 0.14 || v.reduce((s, k) => s + p.getZ(k), 0) / 3 > -0.092) continue;
      for (const k of v) uv.setXY(k, 0.36, 0.65);
    }
    uv.needsUpdate = true; g.userData.faixaAzul = true;
  };
  function banco(x, z, wx, wz, frente) {
    if (!temProp('piscina_banco')) return addBox(wx, 0.58, wz, MAT.chair, x, 0, z);
    addBox(wx, 0.58, wz, OCULTO, x, 0, z, { cast: false });
    const glb = encaixa('piscina_banco', x, 0, z, Math.max(wx, wz), 0.58, Math.min(wx, wz), frente);
    if (glb) glb.traverse(pintaFaixa);
    return glb;
  }
  for (const corridor of SIDE_CORRIDORS) {
    const side = corridor.axisX < 0 ? -1 : 1;
    const lockerX = side * 20.6;
    for (const z of [-7.2, 0, 7.2]) lockerBank(lockerX, z, 4, 'z', 0, -side * Math.PI / 2);
    // Bancos baixos na parede externa entre os armários: cover de crouch, sem zigue-zague.
    for (const z of [-11.8, 11.8]) banco(side * 20.35, z, 0.65, 2.2, -side * Math.PI / 2);
    addPlane(3.0, 1.0,
      signTexture('#263f52', '#f2c84b', side < 0 ? 'CORREDOR OESTE' : 'CORREDOR LESTE', 'VESTIÁRIOS'),
      side < 0 ? corridor.minX + 0.06 : corridor.maxX - 0.06, 4.2, 0,
      side < 0 ? Math.PI / 2 : -Math.PI / 2);
    for (const z of SIDE_PORTALS)
      addPlane(2.35, 0.72, signTexture('#1b3566', '#dff2ff', 'ACESSO', z < 0 ? 'SUL' : z > 0 ? 'NORTE' : 'CENTRAL'),
        side * (wX + 0.52), 2.55, z, side < 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  // Vestiários de spawn: armários e bancos ficam nas paredes, deixando o centro livre.
  for (const sz of [-1, 1]) {
    for (const x of [-7.2, 7.2]) lockerBank(x, sz * 24.55, 5, 'x', 0, sz < 0 ? 0 : Math.PI);
    // Bancos e guias nascem colados ao anteparo: pontos de proteção e direção, não ilhas.
    for (const x of [-6, 6]) {
      banco(x, sz * 15.66, 3.2, 0.72, sz < 0 ? Math.PI : 0);
      for (const hx of [-0.95, 0, 0.95])
        addBox(0.08, 0.28, 0.08, MAT.steel, x + hx, 1.55, sz * 15.38, { collide: false });
    }
    for (const x of SPAWN_PORTALS)
      addBox(0.5, 0.025, 5.2, MAT.navy, x, 0.005, sz * 18.2,
        { collide: false, cast: false });
    for (const sx of [-1, 1]) {
      banco(sx * 16.45, sz * 19.3, 0.7, 3.0, -sx * Math.PI / 2);
      // Duas cabines de banho por vestiário, apoiadas na parede do fundo.
      addBox(2.4, 2.6, 0.16, COV.cabine, sx * 13.7, 0, sz * 24.35);
      addBox(0.16, 2.6, 1.8, COV.cabine, sx * 12.5, 0, sz * 23.45);
      addBox(0.16, 2.6, 1.8, COV.cabine, sx * 14.9, 0, sz * 23.45);
    }
    for (const tx of [-5.2, 5.2]) addBox(0.8, 1.05, 0.8, COV.lixo, tx, 0, sz * 23.4);
  }

  // Promenade: só mobiliário baixo sem colisão; a borda da piscina permanece legível.
  for (const sx of [-1, 1]) for (const z of [-8, -3, 3, 8]) {
    const chairX = sx === -1 && (z === -8 || z === -3) ? -13.2 : sx * 12.1;
    if (temProp('piscina_espreguicadeira')) {
      encaixa('piscina_espreguicadeira', chairX, 0, z - 0.1, 0.8, 0.85, 1.95, 0);
      continue;
    }
    addBox(0.85, 0.25, 1.9, MAT.chair, chairX, 0.2, z, { collide: false });
    const back = addBox(0.85, 0.85, 0.2, MAT.chair, chairX, 0.2, z - 0.85,
      { collide: false });
    back.rotation.x = -0.5;
  }

  const plastic = new THREE.MeshPhongMaterial({ color: 0xcbbd94, shininess: 42, specular: 0x77705a });
  const chairX = -15.45, chairZ = -16.05;
  addBox(0.7, 0.9, 0.7, OCULTO, chairX, 0, chairZ, { cast: false });
  const furnitureBoxes = [
    [0.68, 0.08, 0.64, chairX, 0.42, chairZ],
    [0.68, 0.48, 0.07, chairX, 0.42, chairZ + 0.28],
  ];
  for (const dx of [-0.26, 0.26]) for (const dz of [-0.24, 0.24])
    furnitureBoxes.push([0.06, 0.42, 0.06, chairX + dx, 0, chairZ + dz]);
  const tableX = -14.55, tableZ = -16.05;
  addBox(0.8, 0.72, 0.7, OCULTO, tableX, 0, tableZ, { cast: false });
  furnitureBoxes.push([0.8, 0.07, 0.7, tableX, 0.65, tableZ]);
  for (const dx of [-0.31, 0.31]) for (const dz of [-0.26, 0.26])
    furnitureBoxes.push([0.06, 0.65, 0.06, tableX + dx, 0, tableZ + dz]);
  const furniture = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), plastic, furnitureBoxes.length);
  const furnitureMatrix = new THREE.Matrix4();
  furnitureBoxes.forEach(([w, h, d, x, y, z], i) => {
    furnitureMatrix.makeScale(w, h, d).setPosition(x, y + h / 2, z);
    furniture.setMatrixAt(i, furnitureMatrix);
  });
  furniture.instanceMatrix.needsUpdate = true;
  furniture.castShadow = true; furniture.receiveShadow = true;
  root.add(furniture);
  addBox(0.5, 0.56, 0.5, OCULTO, -16.2, 0, -17.2, { cast: false });
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.56, 12), lam({ color: 0xe9e5cd }));
  bucket.position.set(-16.2, 0.28, -17.2); root.add(bucket); occluders.push(bucket);
  const bucketLabel = lam({ map: signTexture('#e9e5cd', '#174778', 'CLORO', '', 68), side: THREE.DoubleSide });
  addPlane(0.42, 0.18, bucketLabel, -16.2, 0.32, -17.46, Math.PI);
  if (paredeAtras([root], -15.55, 3.55, -15.37, Math.PI, 1.25, 0.7)) {
    const notes = document.createElement('canvas'); notes.width = 512; notes.height = 256;
    const ctx = notes.getContext('2d'); ctx.fillStyle = '#745c49'; ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#f6f1dc'; ctx.font = 'bold 38px Arial'; ctx.textAlign = 'center'; ctx.fillText('AVISOS', 256, 48);
    for (const [i, x] of [30, 188, 346].entries()) { ctx.fillStyle = '#f1ead5'; ctx.fillRect(x, 70, 135, 155); ctx.fillStyle = '#313f49'; ctx.textAlign = 'left'; ctx.font = 'bold 16px Arial'; ctx.fillText(['HORÁRIOS', 'AULAS', 'ATENÇÃO'][i], x + 8, 95); ctx.font = '12px Arial'; ['SEG A SÁB', 'CONSULTE', 'SECRETARIA'].forEach((line, j) => ctx.fillText(line, x + 8, 125 + j * 24)); }
    const board = lam({ map: mkTex(notes, 1, 1, true), side: THREE.DoubleSide });
    addPlane(1.25, 0.7, board, -15.55, 3.55, -15.37, Math.PI);
  }

  addBox(0.08, 0.16, 0.11, localMetal, -20.32, 0.95, -7.05, { collide: false, cast: false });
  addBox(0.07, 0.85, 0.07, localMetal, -7.6, 3.05, -15.39, { collide: false, cast: false });
  addBox(0.28, 0.07, 0.32, localMetal, -7.6, 3.0, -15.52, { collide: false, cast: false });
  const drops = [0, 0.55].map(() => {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: 0x9bd5ed }));
    root.add(drop); return drop;
  });
  let showerTime = 0;

  // AGORA pilastra, armário e guarita existem — só aqui o `paredeAtras` deles acha sólido.
  if (pintaCobertura) pintaCobertura();
  // Blocos de partida preservados como detalhe funcional, não como ilha de cobertura.
  for (const bx of [-0.8, 0.8]) addBox(0.6, 0.75, 0.6, MAT.white, bx, 0, sZ - 1.7);

  /* ---------------- lighting: bright, even, indoor ---------------- */
  setMapSky(scene, T, '/img/textures/sky_pool.webp', 0x9fd4ee);
  scene.fog = null;
  const hemi = new THREE.HemisphereLight(0xf2fbff, 0xb9c6d0, 1.3);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(10, 45, -6); sun.castShadow = true;
  aplicaSombraSol(sun);
  sun.shadow.camera.left = -30; sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
  sun.shadow.camera.far = 110; sun.shadow.bias = -0.0004;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfeeff, 0.55);
  fill.position.set(-15, 35, 15); scene.add(fill);

  const vestiarioLight = new THREE.PointLight(0xffbf78, 35, 4, 2);
  vestiarioLight.position.set(-12, 3.8, -19.2);
  scene.add(vestiarioLight);

  /* ---------------- ground height ---------------- */
  function groundHeightAt(x, z) { return poolDepth(x, z); }

  /* ---------------- waypoints (deck + rampas + fundo da piscina) ---------------- */
  const nodes = [], adj = [];
  const STEP = 3.4;
  const blocked = (x, z, inflate) => {
    const g = groundHeightAt(x, z);
    for (const c of colliders) {
      if (x > c.minX - inflate && x < c.maxX + inflate && z > c.minZ - inflate && z < c.maxZ + inflate && c.minY < g + 1.6 && c.maxY > g + 0.15) return true;
    }
    return false;
  };
  for (let gx = -HALF_X + 2; gx <= HALF_X - 2; gx += STEP)
    for (let gz = -HALF_Z + 2; gz <= HALF_Z - 2; gz += STEP)
      if (!blocked(gx, gz, 0.5) && groundHeightAt(gx, gz) > -0.35) nodes.push({ x: gx, z: gz });
  // Nós autorais dos dois corredores e dos três portais de cada lado.
  for (const corridor of SIDE_CORRIDORS) {
    for (const z of [-13.5, -11, -7.5, -3.8, 0, 3.8, 7.5, 11, 13.5])
      if (!blocked(corridor.axisX, z, 0.3)) nodes.push({ x: corridor.axisX, z });
    const side = corridor.axisX < 0 ? -1 : 1;
    for (const z of SIDE_PORTALS)
      if (!blocked(side * 15.7, z, 0.2)) nodes.push({ x: side * 15.7, z });
  }
  // Portais dos vestiários: um nó em cada lado da parede impede o A* de inventar
  // atravessamentos fora das três portas reais.
  for (const side of [-1, 1]) for (const x of SPAWN_PORTALS) {
    for (const z of [side * 13.35, side * 16.65])
      if (!blocked(x, z, 0.2)) nodes.push({ x, z });
  }
  // A piscina volta a ser rota de bot: rampa sul, raia central e rampa norte.
  for (const z of [-13, -11.5, -10.5, -9.5, -6.5, -3.5, -0.5, 2.5, 5.5, 8.5, 9.5, 10.5, 11.5, 13, 14])
    if (!blocked(0, z, 0.18)) nodes.push({ x: 0, z });
  const segClear = (a, b) => {
    let prevY = groundHeightAt(a.x, a.z);
    for (let i = 1; i < 6; i++) {
      const t = i / 6, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      if (blocked(x, z, 0.25)) return false;
      const y = groundHeightAt(x, z);
      if (Math.abs(y - prevY) > 0.40) return false;
      prevY = y;
    }
    return true;
  };
  for (let i = 0; i < nodes.length; i++) {
    adj.push([]);
    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      const dx = nodes[i].x - nodes[j].x, dz = nodes[i].z - nodes[j].z, d2 = dx * dx + dz * dz;
      if (d2 < STEP * STEP * 2.4 && segClear(nodes[i], nodes[j])) adj[i].push(j);
    }
  }
  function nearestWaypoint(x, z) { let best = 0, bd = 1e9; for (let i = 0; i < nodes.length; i++) { const dx = nodes[i].x - x, dz = nodes[i].z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } } return best; }
  function findPath(fromIdx, toIdx) {
    if (fromIdx === toIdx) return [toIdx];
    const prev = new Int16Array(nodes.length).fill(-1);
    const q = [fromIdx]; prev[fromIdx] = fromIdx;
    while (q.length) {
      const n = q.shift();
      for (const m of adj[n]) if (prev[m] === -1) {
        prev[m] = n;
        if (m === toIdx) { const path = [m]; let c = n; while (c !== fromIdx) { path.unshift(c); c = prev[c]; } path.unshift(fromIdx); return path; }
        q.push(m);
      }
    }
    return [fromIdx];
  }

  /* spawns nas duas pontas, no deck.
     x abriu de {-6,-2,2,6} para {-9,-3,3,9}: 18 m de frente em vez de 12 m ("o respawn tinha
     que ser maior"). z continua em ±21 DE PROPÓSITO — as bandeiras de CTF do layout padrão
     saem de `spawns.X[0] * 0,42` (game.js:3855), então mexer no z moveria as três bandeiras
     junto e a CTF1 mudaria por efeito colateral, não por decisão.
     Efeito colateral MEDIDO e desejado do x: com spawns[0].x indo de -6 para -9, a altura
     mínima do triângulo das bandeiras (CTF1, o teste de colinearidade) sobe de 5,02 m para
     ~6,3 m — as três ficam MENOS alinhadas, que é o lado bom da régua.

     O bloco de obstáculos que ficava AQUI (pilares, bancos, chuveiros, lixeiras) subiu para
     antes da geração de waypoints — ver o comentário "COBERTURA" lá em cima. */
  const mk = s => [-9, -3, 3, 9].map(x => ({ x, z: (HALF_Z - 4) * s, yaw: s < 0 ? 0 : Math.PI }));
  const spawns = { E: mk(-1), B: mk(1) };

  // Jogador e bots usam o mesmo chão, A* e penalidade dentro d'água.
  const slowAt = (x, z) => groundHeightAt(x, z) < -0.35;
  const waterSurfaceAt = (x, z) => slowAt(x, z) ? -0.4 : null;

  /* ═══ PASSADA DE GRAFITE (07/08) ══════════════════════════════════════════
     Reprovação do dono: "na piscina ainda tem muito muro e obstáculos e armários
     sem". A régua nova (`tools/eval/graffiti-census.mjs`, que mede NO NAVEGADOR)
     confirmou: 42,1% das placas de parede visíveis tinham arte — as 66 vagas à mão
     acima cobrem as 4 paredes grandes e param aí.
     A passada acha parede por raio a partir dos waypoints e pinta o que achar, então
     armário, pilastra, bloco de partida e mureta entram sem ninguém escrever
     coordenada. Ver `public/js/graffiti_pass.js` pro porquê de ser assado. */
  const graffitiLayoutSalvo = GRAFITE.piscina_treta;
  let graffitiLayout = graffitiLayoutSalvo;
  if (graffitiMutant !== 'repeticao') graffitiLayout = filtrarRepeticoesGrafite(graffitiLayout);
  if (graffitiMutant !== 'faixa') graffitiLayout = filtrarFaixaGrafite(graffitiLayout);
  root.traverse(mesh => {
    if (mesh.isMesh && !mesh.userData.graffitiWhiteWall) mesh.userData.graffitiSupportExcluded = true;
  });
  batchAuthoredProps();
  batchStaticBoxes();
  GRAFITE.piscina_treta = graffitiLayout;
  try {
    grafitar({
      id: 'piscina_treta',
      root, T, waypoints: nodes, seed: 7717, passo: 0.9, alcance: 9, cobre: 0.06, minLarg: 0.3,
      bandas: [
        // Lambe-lambe na banda do olho, sem virar outdoor; curadoria em GRAFITE-REGUA.md.
        { y0: 0.4, y1: 2.6, larg: 1.9, alturas: [1.5, 1.15, 0.85], chance: 28, fonte: 'poster', margem: 1.0,
          pool: (T.posterFiles || []).map((_, i) => i) },
        // banda do olho: azulejo e concreto do deck — tag, cartaz e letra
        { y0: 0.3, y1: 2.5, larg: 3.4, alturas: [2.0, 1.5, 1.1, 0.8, 0.6],
          pool: POOLS.D_TAG.concat(POOLS.D_CARTAZ, POOLS.D_LETRA) },
        // banda alta das 4 paredes do salão: bomba, que é o que lê do outro lado da piscina
        { y0: 2.4, y1: 4.6, larg: 4.6, alturas: [2.2, 1.6, 1.1],
          pool: POOLS.D_BOMBA.concat(POOLS.D_TAG) },
        { y0: 4.5, y1: 7.4, larg: 4.8, alturas: [2.2, 1.5, 1.0], chance: 75,
          pool: POOLS.D_BOMBA },
        // resgate: canto de armário, pilastra fina, lateral de bloco de partida
        { y0: 0.3, y1: 2.9, larg: 1.6, alturas: [0.9, 0.7, 0.5, 0.38], planura: 0.5,
          pool: POOLS.D_ADESIVO.concat(POOLS.D_TAG) },
      ],
      murais: { texturas: T.muraisHom, nomes: T.muraisHomNomes, seed: 53, separacao: 11 },
    });
  } finally {
    GRAFITE.piscina_treta = graffitiLayoutSalvo;
  }

  /* BUG-57: pombo de borda de piscina + rato de vestiário. */
  const ambience = createFavelaAmbience(root, {
    map: 'piscina_treta',
    rats: [
      { pos: [-14, 0, -20], to: [-12, 0, -17.5], phase: .4 },
      { pos: [13.5, 0, 19], to: [11.5, 0, 21.5], phase: 1.6 },
    ],
    pigeons: [
      { mode: 'ground', pos: [-13, 0, 10], phase: .3 }, { mode: 'ground', pos: [12, 0, -12], phase: 1.4 },
      { mode: 'ground', pos: [-11.8, 0, 9], phase: .8 },
    ],
  });

  /* Referências guardam as dimensões autorais; grafite já mediu a geometria
     final dos lotes usada pelo renderizador e pelos tiros. */
  root.userData.piscinaTrimContract = {
    layout: trimLayout,
    constructionMutant: trimConstructionMutant,
    evidence: trimEvidence,
    references: trimReferenceEvidence,
  };

  return {
    ambience,
    root, colliders, occluders, camBlockers, decalSolids: [root], groundHeightAt, slowAt, waterSurfaceAt,
    update(dt) {
      for (const w of scene.userData.waters || []) w.update(dt);
      showerTime += dt;
      drops.forEach((drop, i) => drop.position.set(-7.6, 2.95 - ((showerTime * 1.3 + i * 0.55) % 2.8), -15.55));
    },
    spawns, sun, hemi, pickups,
    /* BANDEIRAS DO CTF — DECLARADAS (06/08, defeito do dono: "bandeiras com nome do pátio
       brasília" jogando aqui). O fallback do game.js punha as 3 bandeiras de spawn×0,42 —
       que NESTE mapa caíam DENTRO da lâmina d'água (|x|<7,5, |z|<9,5; P ficava em
       −3,78/−8,82): capturável só da beirada, com anel e mastro flutuando na piscina.
       Agora as três ficam no DECK, em marcos reais do mapa:
       · PARTIDA   (0, −13): o bloco de partida do lado sul (espelho da prancha);
       · ARMÁRIOS  (12, 0): pista leste, ao lado dos bancos de armário (x 16,3);
       · TRAMPOLIM (0, 14): a prancha do lado norte (pés em z 11,2).
       Triângulo com altura 12 m (CTF1 folgada) e nenhuma bandeira a <4,5 m de spawn. */
    ctfPoints: [
      { id: 'E', label: 'PARTIDA', x: 0, z: -13 },
      { id: 'MID', label: 'ARMÁRIOS', x: 12, z: 0 },
      { id: 'B', label: 'TRAMPOLIM', x: 0, z: 14 },
    ],
    waypoints: { nodes, adj }, nearestWaypoint, findPath,
    sound: {
      bioma: 'indoor',
      loops: [
        { src: AMB_LOOPS.piscina, pos: [0, 0, 0], radius: 30, vol: 0.24 },
        { src: AMB_LOOPS.hum, pos: [SERVICE.axisX, 0, 0], radius: 18, vol: 0.08 },
      ],
    },
    bounds: { minX: SERVICE.minX, maxX: EAST_SERVICE.maxX, minZ: -HALF_Z + 0.5, maxZ: HALF_Z - 0.5 },
  };
}
