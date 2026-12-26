/* Praça dos Três Poderes HD em volume cinza. A planta mora em map_brasilia_hd_lugares.js;
   aqui ela vira malha, colisão, chão e rota. */
import * as THREE from 'three';
import { AMB_LOOPS } from './soundscape.js';
import { LUGARES, LIMITES, NASCIMENTOS, BANDEIRAS, ROTAS, ARMAS } from './map_brasilia_hd_lugares.js';
import { gradeColisores, candidatosColisao } from './collider_grid.js';
import { aplicaSombraSol } from './mapquality.js';
import { applyLook } from './map_sky.js';
import { acervoPronto, preloadBrasiliaHd } from './map_brasilia_hd_pecas.js';
import { vestePraca } from './map_brasilia_hd_vestir.js';
import { uvEmMetros } from './map_brasilia_hd_chao.js';
import { postosDasArvores } from './map_brasilia_hd_postos.js';
import { anelNoChao } from './map_brasilia_hd_vivos.js';

export { preloadBrasiliaHd };

export const BRASILIA_HD_PROPS = [];

const RAIO_ROTA = 0.44;
const DEGRAU = 0.3;
const PASSO_GRADE = 4.2;
const ALCANCE_ARESTA = PASSO_GRADE * 1.45;
const JUNTA_M = 6;
/* A calçada clara devolve sol para forro e colunas; a cor do hemisfério não passa de 1 e fica curta. */
const REBOTE = 2.2;

/* `bala`: segura tiro e visada. `solto`: enfeite sem corpo, que a régua de sólido ignora. */
const ACABAMENTOS = {
  piso: { cor: 0xcfc9bb, bala: true, junta: true }, cerrado: { cor: 0x9a8a5c }, grama: { cor: 0x6f8a48 }, asfalto: { cor: 0x55585c, sobe: 1 },
  branco: { cor: 0xf2f0ea, bala: true }, baixo: { cor: 0x9b9a95, bala: true }, escuro: { cor: 0x3b3e44, bala: true }, sebe: { cor: 0x3f5f33, bala: true },
  madeira: { cor: 0x7a5a3a, bala: true }, bronze: { cor: 0x5a4a35, bala: true }, tronco: { cor: 0x7d7264, bala: true }, lona: { cor: 0xc8713a, bala: true },
  folhagem: { cor: 0x55773c, solto: true }, agua: { cor: 0x4f8aa3, solto: true, brilho: 0.15 },
  fume: { cor: 0x2c3a44, bala: true, brilho: 0.25 }, vidro: { cor: 0xbfe0e8, alfa: 0.22, brilho: 0.1 }, blindado: { cor: 0x3f8f8a, alfa: 0.62, bala: true, brilho: 0.2 },
};

const girar = (geo, { ang, cx, cz }) => geo.translate(-cx, 0, -cz).rotateY(ang).translate(cx, 0, cz);
const FORMAS = {
  caixa: (v) => new THREE.BoxGeometry(v.x1 - v.x0, v.y1 - v.y0, v.z1 - v.z0).translate((v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2, (v.z0 + v.z1) / 2),
  cilindro: (v) => new THREE.CylinderGeometry(v.r1, v.r, v.y1 - v.y0, v.lados).translate(v.x, (v.y0 + v.y1) / 2, v.z),
  prisma: (v) => {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(v.perfil.map(([u, y]) => new THREE.Vector2(u, y))), { depth: v.ate - v.de, bevelEnabled: false, steps: 1 });
    return v.eixo === 'z' ? geo.translate(0, 0, v.de) : geo.rotateY(-Math.PI / 2).translate(v.ate, 0, 0);
  },
  torno: (v) => new THREE.LatheGeometry(v.perfil.map(([r, y]) => new THREE.Vector2(r, y)), v.lados).translate(v.x, 0, v.z),
  copa: (v) => new THREE.IcosahedronGeometry(1, 0).scale(v.rx, v.ry, v.rz).translate(v.x, v.y, v.z),
};

/* Desenho de UM lugar. É esta função que um GLB aprovado substitui, linha por linha da tabela. */
function desenhaLugar(lugar, pincel) {
  for (const v of lugar.volumes) {
    const geo = FORMAS[v.forma](v);
    if (v.giro) girar(geo, v.giro);
    const solta = geo.index ? geo.toNonIndexed() : geo;
    solta.computeVertexNormals();
    pincel(v.mat, solta, { lugar: lugar.id, peca: v.peca }, v);
    if (solta !== geo) geo.dispose();
    solta.dispose();
  }
}

function texturaJunta() {
  const tela = document.createElement('canvas'), n = 512;
  tela.width = tela.height = n;
  const c = tela.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, n, n);
  c.fillStyle = '#b9b2a2'; c.fillRect(0, 0, n, 17); c.fillRect(0, n - 17, n, 17); c.fillRect(0, 0, 17, n); c.fillRect(n - 17, 0, 17, n);
  const t = new THREE.CanvasTexture(tela);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/* O tronco cinza fica escondido dentro da árvore pronta, inclinado como ela: é ele que segura a bala, em qualquer nível de detalhe.
   O do cerrado é curvo: o cinza anda estes metros para o lado a cada metro de altura e para na forquilha. */
const EIXO = new THREE.Object3D(), CURVA = { 'arvore-cerrado': [0, -0.21], 'arvore-cerrado-b': [0.15, 0.05] }, FORQUILHA = 2;
function tronco(geo, v, arvores) {
  const p = arvores.find((q) => q.x === v.x && q.z === v.z), curva = CURVA[p.id]; EIXO.position.set(v.x, 0, v.z); EIXO.rotation.set(p.tx || 0, p.ang, p.tz || 0); EIXO.scale.setScalar(curva ? p.ey : 1); EIXO.updateMatrix();
  geo.translate(-v.x, 0, -v.z).scale(0.62, curva ? FORQUILHA / v.y1 : 1, 0.62);
  if (curva) { const q = geo.attributes.position; for (let k = 0; k < q.count; k++) q.setXYZ(k, q.getX(k) + curva[0] * q.getY(k), q.getY(k), q.getZ(k) + curva[1] * q.getY(k)); }
  geo.applyMatrix4(EIXO.matrix);
}

function malhasDosLugares(root, occluders, veste) {
  const baldes = new Map(), arvores = Object.entries(postosDasArvores(LUGARES)).flatMap(([id, l]) => l.map((p) => ({ ...p, id })));
  for (const lugar of LUGARES) if (!veste?.vestidos.has(lugar.id)) desenhaLugar(lugar, (nome, geo, dono, volume) => {
    const arvore = veste?.soTronco && (lugar.id === 'palmeira-imperial' || lugar.id === 'arvore-cerrado');
    if ((arvore && nome === 'folhagem') || (veste && ['asfalto', 'agua', 'sebe'].includes(nome)) || (veste?.estatua && lugar.id === 'justica' && nome !== 'baixo')) return;
    const pano = arvore ? null : veste?.materialDoVolume(nome, lugar.id), mat = pano?.chave || nome;
    if (!baldes.has(mat)) baldes.set(mat, { nome, pano, pos: [], nor: [], faixas: [], n: 0 });
    if (arvore) tronco(geo, volume, arvores);
    const b = baldes.get(mat), total = geo.attributes.position.count;
    b.pos.push(geo.attributes.position.array.slice()); b.nor.push(geo.attributes.normal.array.slice());
    b.faixas.push({ ...dono, inicio: b.n, total }); b.n += total;
  });
  const recursos = [];
  for (const [chave, b] of baldes) {
    const { nome, pano } = b, a = ACABAMENTOS[nome], junta = (listas) => { const r = new Float32Array(b.n * 3); let k = 0; for (const l of listas) { r.set(l, k); k += l.length; } return r; };
    const pos = junta(b.pos), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(junta(b.nor), 3));
    if (pano) uvEmMetros(geo, pano.metros);
    const mat = pano?.mat || new THREE.MeshStandardMaterial({ color: a.cor, roughness: a.brilho ? 0.25 : 0.92, metalness: 0, transparent: !!a.alfa, opacity: a.alfa ?? 1, depthWrite: !a.alfa, polygonOffset: !!a.sobe, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    if (a.junta && !pano) {
      const uv = new Float32Array(b.n * 2);
      for (let k = 0; k < b.n; k++) { uv[2 * k] = pos[3 * k] / JUNTA_M; uv[2 * k + 1] = pos[3 * k + 2] / JUNTA_M; }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); mat.map = texturaJunta(); recursos.push(mat.map);
    }
    const malha = new THREE.Mesh(geo, mat);
    malha.name = `hd-${chave}`; malha.castShadow = !a.alfa && nome !== 'cerrado' && nome !== 'agua'; malha.receiveShadow = true;
    malha.userData.faixas = b.faixas; if (a.solto) malha.userData.nonSolidSurface = true;
    root.add(malha); recursos.push(geo); if (!pano) recursos.push(mat); if (a.bala) occluders.push(malha);
  }
  return recursos;
}

function colisoresDosLugares() {
  return LUGARES.flatMap((lugar) => lugar.colisores.map((c) => {
    const base = { minX: c.x0, maxX: c.x1, minY: c.y0, maxY: c.y1, minZ: c.z0, maxZ: c.z1, lugar: lugar.id };
    if (!c.giro) return base;
    const cos = Math.cos(c.giro.ang), sin = Math.sin(c.giro.ang), hx = (c.x1 - c.x0) / 2, hz = (c.z1 - c.z0) / 2;
    const lx = (c.x0 + c.x1) / 2 - c.giro.cx, lz = (c.z0 + c.z1) / 2 - c.giro.cz;
    const cx = c.giro.cx + lx * cos + lz * sin, cz = c.giro.cz - lx * sin + lz * cos;
    const ax = Math.abs(hx * cos) + Math.abs(hz * sin), az = Math.abs(hx * sin) + Math.abs(hz * cos);
    return { ...base, minX: cx - ax, maxX: cx + ax, minZ: cz - az, maxZ: cz + az, ry: c.giro.ang, cos, sin, cx, cz, hx, hz };
  }));
}

/* Os pisos ficam em células de 4 m: a altura do chão é perguntada por todo corpo, todo quadro. */
function campoDePiso() {
  const LADO = 4, celulas = new Map(), chave = (x, z) => Math.floor(x / LADO) * 1000 + Math.floor(z / LADO);
  const espalha = (r, campo) => {
    for (let x = Math.floor(r.x0 / LADO); x <= Math.floor(r.x1 / LADO); x++) for (let z = Math.floor(r.z0 / LADO); z <= Math.floor(r.z1 / LADO); z++) {
      const k = x * 1000 + z; if (!celulas.has(k)) celulas.set(k, { pisos: [], lentos: [] }); celulas.get(k)[campo].push(r);
    }
  };
  for (const l of LUGARES) { for (const p of l.pisos) espalha(p, 'pisos'); for (const p of l.lentos) espalha(p, 'lentos'); }
  const dentro = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
  const altura = (p, x, z) => {
    if (!p.eixo) return p.y;
    const [a, ya] = p.de, [b, yb] = p.ate, t = ((p.eixo === 'x' ? x : z) - a) / (b - a);
    return ya + (yb - ya) * Math.max(0, Math.min(1, t));
  };
  return {
    groundHeightAt(x, z) {
      const c = celulas.get(chave(x, z));
      let alto = 0, cava = -Infinity;
      if (c) for (const p of c.pisos) if (dentro(p, x, z)) { const y = altura(p, x, z); if (p.cava) cava = Math.max(cava, y); else alto = Math.max(alto, y); }
      return cava > -Infinity ? cava : alto;
    },
    slowAt(x, z) {
      const c = celulas.get(chave(x, z));
      return !!c && c.lentos.some((p) => dentro(p, x, z)) && !c.pisos.some((p) => dentro(p, x, z));
    },
  };
}

function navegacao(colliders, groundHeightAt) {
  const grade = gradeColisores(colliders);
  const cabe = (x, z, y) => {
    if (x < LIMITES.minX + RAIO_ROTA || x > LIMITES.maxX - RAIO_ROTA || z < LIMITES.minZ + RAIO_ROTA || z > LIMITES.maxZ - RAIO_ROTA) return false;
    const n = candidatosColisao(grade, x, z, RAIO_ROTA);
    for (let k = 0; k < n; k++) {
      const c = colliders[grade.ids[k]];
      if (y + 1.5 <= c.minY || y + 0.3 >= c.maxY) continue;
      let dx, dz;
      if (c.ry) {
        const wx = x - c.cx, wz = z - c.cz, lx = wx * c.cos - wz * c.sin, lz = wx * c.sin + wz * c.cos;
        dx = Math.max(0, Math.abs(lx) - c.hx); dz = Math.max(0, Math.abs(lz) - c.hz);
      } else { dx = Math.max(c.minX - x, 0, x - c.maxX); dz = Math.max(c.minZ - z, 0, z - c.maxZ); }
      if (dx * dx + dz * dz < RAIO_ROTA * RAIO_ROTA) return false;
    }
    return true;
  };
  const passa = (a, b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25));
    let y = a.y;
    for (let k = 1; k <= n; k++) {
      const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n, h = groundHeightAt(x, z);
      if (Math.abs(h - y) > DEGRAU || !cabe(x, z, h)) return false;
      y = h;
    }
    return true;
  };

  let nodes = [];
  const novo = (x, z) => { const y = groundHeightAt(x, z); if (cabe(x, z, y) && !nodes.some((n) => (n.x - x) ** 2 + (n.z - z) ** 2 < 1)) nodes.push({ x, z, y }); };
  for (const s of [...NASCIMENTOS.E, ...NASCIMENTOS.B, ...BANDEIRAS]) novo(s.x, s.z);
  for (const rota of Object.values(ROTAS)) rota.forEach(([x, z], k) => {
    const [ax, az] = rota[k - 1] || [x, z], trechos = Math.max(1, Math.ceil(Math.hypot(x - ax, z - az) / PASSO_GRADE));
    for (let t = 1; t <= trechos; t++) novo(ax + (x - ax) * t / trechos, az + (z - az) * t / trechos);
  });
  for (const z of [-15.5, -12, -8, -4.6]) novo(-28, z);
  for (const s of [-1, 1]) for (const x of [23.5, 20, 16.5]) novo(s * x, 81.75);
  for (let x = LIMITES.minX + 1.2; x < LIMITES.maxX; x += PASSO_GRADE) for (let z = LIMITES.minZ + 1; z < LIMITES.maxZ; z += PASSO_GRADE) novo(x, z);

  const celula = new Map(), chave = (i, k) => i * 1000 + k, em = (v) => Math.floor(v / ALCANCE_ARESTA);
  nodes.forEach((n, i) => { const k = chave(em(n.x), em(n.z)); if (!celula.has(k)) celula.set(k, []); celula.get(k).push(i); });
  let adj = nodes.map(() => []);
  nodes.forEach((n, i) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of celula.get(chave(em(n.x) + a, em(n.z) + b)) || [])
      if (j > i && (n.x - nodes[j].x) ** 2 + (n.z - nodes[j].z) ** 2 <= ALCANCE_ARESTA ** 2 && passa(n, nodes[j]) && passa(nodes[j], n)) { adj[i].push(j); adj[j].push(i); }
  });

  /* Só fica o que o nascimento alcança: nó ilhado vira destino impossível para o bot. */
  const base = Math.max(0, nodes.findIndex((n) => NASCIMENTOS.E.some((s) => s.x === n.x && s.z === n.z)));
  const novoIndice = new Int32Array(nodes.length).fill(-1), fila = [base];
  novoIndice[base] = 0;
  for (let k = 0; k < fila.length; k++) for (const j of adj[fila[k]]) if (novoIndice[j] < 0) { novoIndice[j] = fila.length; fila.push(j); }
  adj = fila.map((i) => adj[i].map((j) => novoIndice[j])); nodes = fila.map((i) => nodes[i]);

  const D = (a, b) => Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
  const nearestWaypoint = (x, z, y) => {
    let melhor = 0, custo = Infinity;
    nodes.forEach((n, i) => { const c = (n.x - x) ** 2 + (n.z - z) ** 2 + (Number.isFinite(y) ? 9 * (n.y - y) ** 2 : 0); if (c < custo) { custo = c; melhor = i; } });
    return melhor;
  };
  const findPath = (de, para) => {
    if (de === para) return [para];
    const g = new Float32Array(nodes.length).fill(Infinity), antes = new Int32Array(nodes.length).fill(-1), feito = new Uint8Array(nodes.length);
    const fila = [[D(de, para), de]];
    const sobe = (item) => { let k = fila.push(item) - 1; while (k) { const p = (k - 1) >> 1; if (fila[p][0] <= item[0]) break; fila[k] = fila[p]; k = p; } fila[k] = item; };
    const desce = () => {
      const topo = fila[0], item = fila.pop();
      if (!fila.length) return topo;
      let k = 0;
      for (;;) { let f = 2 * k + 1; if (f >= fila.length) break; if (f + 1 < fila.length && fila[f + 1][0] < fila[f][0]) f++; if (fila[f][0] >= item[0]) break; fila[k] = fila[f]; k = f; }
      fila[k] = item;
      return topo;
    };
    g[de] = 0;
    while (fila.length) {
      const atual = desce()[1];
      if (atual === para) { const cam = [atual]; for (let c = antes[atual]; c !== -1; c = antes[c]) cam.push(c); return cam.reverse(); }
      if (feito[atual]) continue;
      feito[atual] = 1;
      for (const j of adj[atual]) { const t = g[atual] + D(atual, j); if (t < g[j]) { g[j] = t; antes[j] = atual; sobe([t + D(j, para), j]); } }
    }
    return [de];
  };
  return { waypoints: { nodes, adj }, nearestWaypoint, findPath };
}

function ajustaMastro(ponto) {
  const { mastro } = BANDEIRAS.find((b) => b.id === ponto.id);
  if (!mastro) return;
  const chao = ponto.pole.position.y - ponto.pole.geometry.parameters.height / 2;
  ponto.pole.scale.y = mastro / ponto.pole.geometry.parameters.height;
  ponto.pole.position.y = chao + mastro / 2; ponto.flag.position.y = chao + mastro - ponto.flag.geometry.parameters.height / 2 - 0.1;
}

export function buildBrasiliaHd(scene, T) {
  const root = new THREE.Group(), occluders = [];
  root.name = 'praca_poderes_hd';
  scene.add(root);
  const colliders = colisoresDosLugares();
  const { groundHeightAt, slowAt } = campoDePiso();

  const { look, hemi, sun } = applyLook(scene, T, 'praca_poderes_hd');
  hemi.groundColor.multiplyScalar(REBOTE);
  Object.assign(sun.shadow.camera, { left: -128, right: 126, top: 70, bottom: -60, near: 1, far: 262 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  aplicaSombraSol(sun);

  const acervo = acervoPronto(), veste = acervo && vestePraca(acervo, LUGARES, root, { ambiente: scene.background?.isTexture ? scene.background : null, sol: sun, alturaEm: groundHeightAt, eletrica: !!look.eletrica });
  if (veste) occluders.push(...veste.seguraTiro);
  const recursos = malhasDosLugares(root, occluders, veste);
  veste?.assa();

  const anel = new THREE.TorusGeometry(1, 0.014, 6, 96), marcador = new THREE.BoxGeometry(0.14, 0.12, 1), marcadorMat = new THREE.MeshStandardMaterial({ color: 0xc9a227 });
  recursos.push(anel, marcador, marcadorMat);
  const pickups = ARMAS.map(({ rota, arma, x, z }, k) => {
    const mesh = new THREE.Mesh(marcador, marcadorMat);
    mesh.position.set(x, groundHeightAt(x, z) + 0.07, z); mesh.rotation.y = k * 0.7; mesh.userData.nonSolidSurface = true; root.add(mesh);
    return { x, z, kind: arma, weapon: arma, rota, readyAt: 0, mesh };
  });

  return {
    root, colliders, occluders, decalSolids: [root], groundHeightAt, slowAt, sun, hemi, pickups,
    spawns: { E: NASCIMENTOS.E.map((s) => ({ ...s })), B: NASCIMENTOS.B.map((s) => ({ ...s })) },
    sound: { loops: [
      { src: AMB_LOOPS.vento, global: true, pos: [0, 3, 0], radius: 240, vol: 0.1 },
      ...[-39, 39].map((z) => ({ src: AMB_LOOPS.passaros, pos: [-48, 13, z], radius: 60, vol: 0.22 })),
    ], bioma: 'campo' },
    ctfPoints: BANDEIRAS.map((b) => ({ ...b })), configureCTFPoint(p) { ajustaMastro(p); if (veste) { p.zone.visible = false; const g = anelNoChao(anel, p, groundHeightAt); if (g !== anel) recursos.push(g); p.ring.geometry = g; veste.captura.veste(p, groundHeightAt); } }, rotas: ROTAS, bounds: { ...LIMITES },
    waterSurfaceAt: (x, z) => (slowAt(x, z) ? 0.08 : null),
    authoredSpawnYaw: true, snapDownSteps: true, layeredNavigation: true, botLayeredNavigation: true,
    ...navegacao(colliders, groundHeightAt),
    ...(veste ? { update: (dt) => veste.update(dt) } : {}),
    dispose() { veste?.desfaz(); scene.remove(root, hemi, sun, sun.target); sun.shadow.dispose(); for (const r of recursos.splice(0)) r.dispose(); },
  };
}
