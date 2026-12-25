// UPA 24h da Treta: pronto-socorro 100% interno (paródia), salas em cruz no corredor central.
// E na recepção (sul-oeste), B na emergência (norte-leste). Colisão só AABB. Contrato build(scene, T).
import * as THREE from 'three';
import { decalIds } from './map_decals.js';
import { grafitar } from './graffiti_pass.js';
import { createFavelaAmbience } from './ambientlife.js';
import { AMB_LOOPS } from './soundscape.js';
import { hasProp, placeProp } from './mapprops.js';
import { TEXEL_ALVO, metrosPorUV, caixaUV } from './map_uv.js';
import { withSurfaceAllocation } from './map_surface_finish.js';

export const UPA_PROPS = ['upa_maca', 'upa_monitor', 'upa_soro', 'upa_oxigenio', 'upa_biombo', 'upa_longarina', 'upa_cadeira_rodas', 'upa_armario', 'upa_balcao'];

const HALF_X = 30, HALF_Z = 36, CEIL = 4.2, WH = 4.2, WT = 0.3, DH = 2.4;   // pé-direito 4,2 m; porta 2,4 m

function signTex(bg, fg, title, sub, W = 512, H = 160) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.strokeStyle = fg; x.lineWidth = W * 0.02; x.strokeRect(W * 0.015, H * 0.05, W * 0.97, H * 0.9);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg;
  const pad = W * 0.08;
  const fit = (t, base, fam) => { let fs = base; x.font = `bold ${fs}px ${fam}`; while (x.measureText(t).width > W - pad && fs > 8) { fs -= 2; x.font = `bold ${fs}px ${fam}`; } };
  fit(title, H * 0.42, '"Arial Black",Impact,sans-serif'); x.fillText(title, W / 2, sub ? H * 0.4 : H * 0.5);
  if (sub) { fit(sub, H * 0.2, 'Arial,sans-serif'); x.fillText(sub, W / 2, H * 0.72); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildUpa(scene, T) {
  const colliders = [];
  const occluders = [];
  const pickups = [];
  const upaClinicalCover = [];
  const upaClinicalSectors = ['recepcao', 'triagem', 'consultorios', 'observacao', 'emergencia', 'farmacia'];
  const root = new THREE.Group();
  scene.add(root);

  const lam = (opts) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...opts });
  const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

  const semente = (n) => () => ((n = Math.imul(n, 1664525) + 1013904223 >>> 0) / 4294967296);
  const ladrilho = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  // Textura extra não pode sortear uuid no RNG da partida (eval:map-surface-upgrade).
  const texIsolada = (c) => withSurfaceAllocation(() => { const t = ladrilho(tex(c)); t.anisotropy = 4; return t; }, true);
  // Repete a pincelada nas bordas para o ladrilho não mostrar emenda.
  const emVolta = (S, px, py, r, desenha) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (px + ox > -r && px + ox < S + r && py + oy > -r && py + oy < S + r) desenha(px + ox, py + oy); };

  // Granilite: 512 px cobrem 4 m, com junta de dilatação a cada metro.
  function granilite() {
    const S = 512, [c, x] = mkCanvas(S, S), r = semente(4127);
    x.fillStyle = '#a9a69b'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 9; i++) {
      const px = r() * S, py = r() * S, raio = S * (.16 + r() * .2), cor = i % 2 ? '84,80,72' : '204,200,188';
      emVolta(S, px, py, raio, (ax, ay) => { const g = x.createRadialGradient(ax, ay, 0, ax, ay, raio); g.addColorStop(0, `rgba(${cor},.16)`); g.addColorStop(1, `rgba(${cor},0)`); x.fillStyle = g; x.fillRect(0, 0, S, S); });
    }
    const pedras = ['#e9e6dc', '#d6d1c2', '#77736a', '#4c4a45', '#b08f62', '#8f9794', '#f4f2ea', '#5f5a50'];
    for (let i = 0; i < 9000; i++) {
      const px = r() * S, py = r() * S, w = .8 + r() * r() * 4.2, h = .8 + r() * r() * 3.4, cor = pedras[(r() * pedras.length) | 0], giro = r() * Math.PI;
      emVolta(S, px, py, 6, (ax, ay) => { x.save(); x.translate(ax, ay); x.rotate(giro); x.fillStyle = cor; x.globalAlpha = .55 + r() * .4; x.fillRect(-w / 2, -h / 2, w, h); x.restore(); });
    }
    x.globalAlpha = 1;
    for (let j = 0; j < 4; j++) for (const [cor, dx, lw] of [['rgba(52,48,40,.75)', 0, 1.6], ['rgba(232,226,208,.35)', 1.4, 1]]) {
      x.strokeStyle = cor; x.lineWidth = lw; const p = j * S / 4 + dx + .8;
      x.beginPath(); x.moveTo(p, 0); x.lineTo(p, S); x.moveTo(0, p); x.lineTo(S, p); x.stroke();
    }
    const t = ladrilho(tex(c)); t.repeat.set(HALF_X * 2 * TEXEL_ALVO / S, HALF_Z * 2 * TEXEL_ALVO / S); return t;
  }
  // Barra hospitalar: o perfil ocupa a altura inteira da parede e o comprimento corre em metros.
  function paredeTex() {
    const S = 512, [c, x] = mkCanvas(S, S), r = semente(977), y = (m) => S - m / WH * S;
    x.fillStyle = '#e4e2d8'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,250,.07)' : 'rgba(120,116,104,.06)'; x.fillRect(r() * S, r() * y(1.2), 1 + r() * 2, 4 + r() * 26); }
    for (let i = 0; i < 3; i++) { const px = r() * S, w = 26 + r() * 70, g = x.createLinearGradient(0, 0, 0, y(1.2)); g.addColorStop(0, 'rgba(96,88,66,.08)'); g.addColorStop(.5 + r() * .4, 'rgba(96,88,66,0)'); x.fillStyle = g; emVolta(S, px, 0, w, (ax) => x.fillRect(ax - w / 2, 0, w, y(1.2))); }
    x.fillStyle = '#84b8a3'; x.fillRect(0, y(1.2), S, y(.1) - y(1.2));
    for (let i = 0; i < 2200; i++) { x.fillStyle = i % 2 ? 'rgba(214,236,226,.09)' : 'rgba(40,70,58,.08)'; x.fillRect(r() * S, y(1.2) + r() * (y(.1) - y(1.2)), 2 + r() * 16, 1 + r() * 2); }
    const friso = x.createLinearGradient(0, y(1.2) - 4, 0, y(1.2) + 5); friso.addColorStop(0, 'rgba(228,226,216,1)'); friso.addColorStop(.45, '#6f9a89'); friso.addColorStop(1, 'rgba(132,184,163,1)'); x.fillStyle = friso; x.fillRect(0, y(1.2) - 4, S, 9);
    for (let i = 0; i < 46; i++) { const px = r() * S, py = y(.25 + r() * .8), w = 10 + r() * 70; x.strokeStyle = `rgba(48,52,50,${.1 + r() * .22})`; x.lineWidth = .6 + r() * 1.6; emVolta(S, px, py, w, (ax, ay) => { x.beginPath(); x.moveTo(ax, ay); x.lineTo(ax + w, ay + (r() - .5) * 3); x.stroke(); }); }
    x.fillStyle = 'rgba(30,34,32,.35)'; x.fillRect(0, y(.82), S, 5);
    const maca = x.createLinearGradient(0, y(.98), 0, y(.83)); maca.addColorStop(0, '#aab6bc'); maca.addColorStop(.25, '#8795a0'); maca.addColorStop(1, '#5d6973');
    x.fillStyle = maca; x.fillRect(0, y(.98), S, y(.83) - y(.98));
    for (const px of [64, 320]) { x.fillStyle = 'rgba(38,44,50,.5)'; x.fillRect(px, y(.98), 2, y(.83) - y(.98)); }
    x.fillStyle = '#5b5d5a'; x.fillRect(0, y(.1), S, S - y(.1)); x.fillStyle = 'rgba(214,214,206,.3)'; x.fillRect(0, y(.1), S, 1.5);
    const pe = x.createLinearGradient(0, y(.55), 0, S); pe.addColorStop(0, 'rgba(28,30,26,0)'); pe.addColorStop(1, 'rgba(28,30,26,.5)'); x.fillStyle = pe; x.fillRect(0, y(.55), S, S - y(.55));
    const alto = x.createLinearGradient(0, 0, 0, y(WH - .45)); alto.addColorStop(0, 'rgba(40,44,46,.3)'); alto.addColorStop(1, 'rgba(40,44,46,0)'); x.fillStyle = alto; x.fillRect(0, 0, S, y(WH - .45));
    const t = ladrilho(tex(c)); t.anisotropy = 4; return t;
  }
  function vergaTex() {
    const W = 512, H = 256, [c, x] = mkCanvas(W, H), r = semente(613);
    x.fillStyle = '#e4e2d8'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 1300; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,250,.07)' : 'rgba(120,116,104,.06)'; x.fillRect(r() * W, r() * H, 1 + r() * 2, 4 + r() * 26); }
    const alto = x.createLinearGradient(0, 0, 0, H * .25); alto.addColorStop(0, 'rgba(40,44,46,.3)'); alto.addColorStop(1, 'rgba(40,44,46,0)'); x.fillStyle = alto; x.fillRect(0, 0, W, H * .25);
    const vao = x.createLinearGradient(0, H * .86, 0, H); vao.addColorStop(0, 'rgba(40,44,46,0)'); vao.addColorStop(1, 'rgba(40,44,46,.4)'); x.fillStyle = vao; x.fillRect(0, H * .86, W, H * .14);
    return texIsolada(c);
  }
  // Forro mineral em placas: 4×4 placas por textura, perfil T claro com sombra de encaixe.
  function forroTex() {
    const S = 512, N = 4, P = S / N, [c, x] = mkCanvas(S, S), r = semente(2203);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const v = 236 + Math.round((r() - .5) * 14); x.fillStyle = `rgb(${v},${v},${v - 5})`; x.fillRect(i * P, j * P, P, P);
      for (let k = 0; k < 150; k++) { x.fillStyle = `rgba(92,92,84,${.14 + r() * .3})`; x.fillRect(i * P + 5 + r() * (P - 10), j * P + 5 + r() * (P - 10), 1 + r() * 3.5, 1 + r() * 1.4); }
    }
    for (let i = 0; i <= N; i++) for (const [cor, dx, lw] of [['rgba(70,72,70,.55)', 3.2, 2.2], ['#fbfbf6', 0, 4.6]]) {
      x.strokeStyle = cor; x.lineWidth = lw; const p = i * P + dx;
      x.beginPath(); x.moveTo(p, 0); x.lineTo(p, S); x.moveTo(0, p); x.lineTo(S, p); x.stroke();
    }
    return texIsolada(c);
  }

  const MAT = {
    piso: lam({ map: granilite(), roughness: 0.24 }), parede: lam({ map: paredeTex() }), paredeAlta: lam({ map: vergaTex() }),
    teto: lam({ color: 0xc6cac4, map: forroTex() }), maca: lam({ color: 0xf2f5f7, roughness: 0.5 }), aco: lam({ color: 0x9aa0a6, roughness: 0.38, metalness: 0.75 }),
    mesa: lam({ color: 0xc9b896 }), cadeira: lam({ color: 0x2f4a63 }), armario: lam({ color: 0xd6dbe0 }),
    verde: lam({ color: 0x3f9a86 }), vermelho: lam({ color: 0xc0392b }), vidro: lam({ color: 0x9fd0e6, transparent: true, opacity: 0.4, roughness: 0.08 }),
  };
  MAT.parede.userData.uvElevacao = MAT.paredeAlta.userData.uvElevacao = true;
  // 192 px/m: quatro placas de 2/3 m por textura; o passo de 8 m das luminárias cai sempre em encaixe.
  const UV_METROS = new Map([[MAT.parede, metrosPorUV(MAT.parede)], [MAT.paredeAlta, metrosPorUV(MAT.paredeAlta)], [MAT.teto, metrosPorUV(MAT.teto, 192)]]);
  const LUZ = new THREE.MeshBasicMaterial({ color: 0xfbfdff });

  function addBox(w, h, d, mat, x, y, z, opts = {}) {
    const m = new THREE.Mesh(caixaUV(new THREE.BoxGeometry(w, h, d), w, h, d, UV_METROS.get(mat)), mat);
    m.position.set(x, y + h / 2, z); m.castShadow = opts.cast !== false; m.receiveShadow = true;
    if (opts.ry) m.rotation.y = opts.ry;
    if (opts.name) m.name = opts.name;
    root.add(m);
    if (opts.collide !== false) {
      let hx = w / 2, hz = d / 2;
      if (opts.ry) { const cs = Math.abs(Math.cos(opts.ry)), sn = Math.abs(Math.sin(opts.ry)); hx = w / 2 * cs + d / 2 * sn; hz = w / 2 * sn + d / 2 * cs; }   // AABB gira com o mesh (senão o corpo entra na quina)
      colliders.push({ minX: x - hx, maxX: x + hx, minY: y, maxY: y + h, minZ: z - hz, maxZ: z + hz, tag: opts.name || undefined }); occluders.push(m);
    }
    return m;
  }
  const col = (x, z, hx, hz, h) => colliders.push({ minX: x - hx, maxX: x + hx, minY: 0, maxY: h, minZ: z - hz, maxZ: z + hz });
  let clinicalIndex = 0;
  const clinicalProp = (id, x, z, ry = 0, parent = root) => {
    if (!hasProp(id)) return null;
    const group = placeProp(id, { x, z, ry, targetH: 1 });
    // Os GLBs clínicos já têm escala e pivô corrigidos offline (ficha 27).
    group.scale.setScalar(1); group.position.set(x, 0, z);
    group.name = `upa-prop-${id}-${++clinicalIndex}`;
    group.userData.upaProp = { id, ry };
    parent.add(group); root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    colliders.push({ minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y, minZ: box.min.z, maxZ: box.max.z, tag: group.name });
    group.traverse(mesh => { if (mesh.isMesh) occluders.push(mesh); });
    return group;
  };
  let coverIndex = 0;
  const cover = (kind, x, z, mesh) => {
    const name = `upa-cover-${kind}-${++coverIndex}`;
    const oldName = mesh?.name;
    if (mesh) mesh.name = name;
    const tags = [];
    if (mesh?.userData.upaModules) tags.push(...mesh.userData.upaModules);
    else {
      for (let i = colliders.length - 1; i >= 0; i--) {
        const c = colliders[i];
        if ((oldName && c.tag === oldName) || (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ)) { c.tag = name; tags.push(name); break; }
      }
    }
    upaClinicalCover.push({ kind, x, z, name, colliderTags: tags });
  };
  const signMesh = (w, h, tx2, x, y, z, ry) => {
    const g = new THREE.Group(); const geo = new THREE.PlaneGeometry(w, h);
    const f = new THREE.Mesh(geo, lam({ map: tx2 })); f.position.z = 0.02;
    const bk = new THREE.Mesh(geo, lam({ map: tx2 })); bk.position.z = -0.02; bk.rotation.y = Math.PI;
    g.add(f, bk); g.position.set(x, y, z); g.rotation.y = ry; root.add(g); return g;
  };
  // PAREDE ao longo de Z (em x fixo) com VÃOS de porta; verga acima da porta (não barra o player)
  function wallZ(x, z0, z1, doors = []) {
    let zc = z0; const ds = [...doors].sort((a, b) => a[0] - b[0]);
    for (const [d0, d1] of ds) { if (d0 > zc) addBox(WT, WH, d0 - zc, MAT.parede, x, 0, (zc + d0) / 2); addBox(WT, WH - DH, d1 - d0, MAT.paredeAlta, x, DH, (d0 + d1) / 2, { collide: false }); zc = d1; }
    if (z1 > zc) addBox(WT, WH, z1 - zc, MAT.parede, x, 0, (zc + z1) / 2);
  }
  // PAREDE ao longo de X (em z fixo) com vãos
  function wallX(z, x0, x1, doors = []) {
    let xc = x0; const ds = [...doors].sort((a, b) => a[0] - b[0]);
    for (const [d0, d1] of ds) { if (d0 > xc) addBox(d0 - xc, WH, WT, MAT.parede, (xc + d0) / 2, 0, z); addBox(d1 - d0, WH - DH, WT, MAT.paredeAlta, (d0 + d1) / 2, DH, z, { collide: false }); xc = d1; }
    if (x1 > xc) addBox(x1 - xc, WH, WT, MAT.parede, (xc + x1) / 2, 0, z);
  }
  const label = (txt, x, z, ry, cor = '#3f9a86') => {
    const mesh = signMesh(3.4, 0.7, signTex(cor, '#ffffff', txt, '', 512, 130), x, 3.1, z, ry);
    mesh.name = `upa-sector-${txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    return mesh;
  };

  scene.background = new THREE.Color(0x14181c); scene.fog = null;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF_X * 2, HALF_Z * 2), MAT.piso); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
  addBox(HALF_X * 2, 0.3, HALF_Z * 2, MAT.teto, 0, CEIL, 0, { collide: false, cast: false });   // laje do teto
  const panelPositions = [];
  for (let x = -24; x <= 24; x += 8) for (let z = -30; z <= 30; z += 8) panelPositions.push([x, z]);
  const panels = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.6, 2.6), LUZ, panelPositions.length);
  const panelMatrix = new THREE.Matrix4(); const panelQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  panelPositions.forEach(([x, z], i) => panels.setMatrixAt(i, panelMatrix.compose(new THREE.Vector3(x, CEIL - 0.05, z), panelQuat, new THREE.Vector3(1, 1, 1))));
  panels.name = 'upa-clinical-ceiling-panels'; root.add(panels);
  for (const [x, z, color] of [[-18, -23, 0xf0fbff], [18, -23, 0xe9fff4], [-18, 0, 0xf0fbff], [18, 0, 0xfff5e0], [-18, 24, 0xf0fbff], [18, 24, 0xffeeee]]) {
    const light = new THREE.PointLight(color, 0.9, 30, 2); light.position.set(x, CEIL - 0.35, z); root.add(light);
  }

  const wX = HALF_X - 0.4, wZ = HALF_Z - 0.4;
  // perímetro (entrada principal no sul)
  wallZ(-wX, -wZ, wZ); wallZ(wX, -wZ, wZ);
  wallX(-wZ, -wX, wX); wallX(wZ, -wX, wX);   // perímetro SÓLIDO (mapa interno, sem vão pro vazio)
  // portas de vidro (entrada sul · saída de ambulância norte): encostadas na face interna, sem buraco pro escuro
  const portaVidro = (z, sgn) => {
    const zf = z - sgn * 0.18;
    for (const px of [-3, 0, 3]) addBox(0.16, 2.5, 0.16, MAT.aco, px, 0, zf);
    addBox(6.3, 0.16, 0.16, MAT.aco, 0, 2.5, zf, { collide: false });
    for (const px of [-1.5, 1.5]) addBox(2.7, 2.4, 0.06, MAT.vidro, px, 0, zf, { collide: false });
  };
  portaVidro(-wZ, -1); portaVidro(wZ, 1);
  // (a faixa lilás + rodapé de madeira já vêm na textura da parede)
  // corredor central longitudinal (x = ∓3,5) com portas pras salas. A ponta SUL é
  // HALL aberto (sem parede em z < −23): sem isso, todo caminho B→E afunilava no
  // bico do corredor e a CTF2 via rota única.
  wallZ(-3.5, -wZ, wZ, [[-wZ, -23], [-2, 2], [23, 27]]);   // portas: hall sul · consultórios · enfermaria
  wallZ(3.5, -wZ, wZ, [[-wZ, -23], [-2, 2], [23, 27]]);    // portas: hall sul · triagem/raio-x · emergência
  // divisórias das salas (z = ∓14) nos dois lados, com passagem interna
  wallX(-14, -wX, -3.5, [[-24, -20], [-17, -14], [-10, -7]]); wallX(14, -wX, -3.5, [[-24, -20], [-17, -14], [-10, -7]]);   // oeste
  wallX(-14, 3.5, wX, [[7, 10], [14, 17], [20, 24]]); wallX(14, 3.5, wX, [[7, 10], [14, 17], [20, 24]]);                   // leste
  // sub-divisória dos consultórios (oeste-meio) e triagem/raio-x (leste-meio)
  wallX(0, -wX, -3.5, [[-24, -21]]); wallX(0, 3.5, wX, [[21, 24]]);

  // largura 6 (não 9): senão as pontas do letreiro somem ATRÁS das paredes do corredor (x=∓3,5)
  signMesh(6, 1.5, signTex('#c0392b', '#ffffff', 'UPA 24H DA TRETA', 'PRONTO-SOCORRO', 640, 160), 0, 3.35, -wZ + 0.3, 0);
  label('RECEPÇÃO', -3.3, -25, Math.PI / 2); label('CONSULTÓRIOS', -3.3, 0, Math.PI / 2); label('OBSERVAÇÃO', -3.3, 25, Math.PI / 2);
  label('FARMÁCIA', 3.3, -25, -Math.PI / 2, '#2f6fb0'); label('TRIAGEM', 3.3, 0, -Math.PI / 2, '#e0902a'); label('EMERGÊNCIA', 3.3, 25, -Math.PI / 2, '#c0392b');

  // móveis: todo helper sai com collider REAL — sem colisor, o corpo atravessa o móvel.
  const maca = (x, z, ry = 0) => { let m = clinicalProp('upa_maca', x, z, ry); if (!m) { m = addBox(0.9, 0.7, 2.0, MAT.maca, x, 0.3, z, { ry }); addBox(0.7, 0.15, 0.5, lam({ color: 0xdfe6ec }), x, 1.0, z + Math.cos(ry) * -0.7, { collide: false, ry }); } cover('maca', x, z, m); return m; };
  const soro = (x, z) => clinicalProp('upa_soro', x, z) || addBox(0.24, 1.5, 0.24, MAT.aco, x, 0, z);
  const soroAoLeito = (bed, x, z, side) => {
    if (!bed.userData.upaProp || !hasProp('upa_soro')) return soro(x, z);
    const template = placeProp('upa_soro', { targetH: 1 }); template.scale.setScalar(1);
    const size = new THREE.Box3().setFromObject(template).getSize(new THREE.Vector3());
    const bounds = new THREE.Box3().setFromObject(bed);
    const group = soro(bounds.max.x + size.x / 2 - .02, side < 0 ? bounds.min.z - size.z / 2 + .02 : bounds.max.z + size.z / 2 - .02);
    group.userData.upaBedside = bed.name;
    return group;
  };
  const mesa = (x, z, ry = 0) => { const m = addBox(1.4, 0.75, 0.8, MAT.mesa, x, 0, z, { ry }); const cx = x + Math.sin(ry) * 0.85, cz = z + Math.cos(ry) * 0.85; addBox(0.5, 0.9, 0.5, MAT.cadeira, cx, 0, cz); cover('mesa', x, z, m); };   // mesa + cadeira (cadeira colide)
  const armario = (x, z, ry = 0) => { let m = clinicalProp('upa_armario', x, z, ry); if (!m) { m = addBox(1.2, 1.9, 0.6, MAT.armario, x, 0, z, { ry }); addBox(1.24, 0.5, 0.62, MAT.verde, x, 1.9, z, { collide: false, ry }); } cover('armario-clinico', x, z, m); };
  const biombo = (x, z, ry = 0) => { const m = clinicalProp('upa_biombo', x, z, ry) || addBox(0.12, 1.8, 2.2, MAT.armario, x, 0, z, { ry }); cover('biombo', x, z, m); };
  const planta = (x, z) => { addBox(0.5, 0.5, 0.5, MAT.armario, x, 0, z); addBox(0.85, 1.0, 0.85, MAT.verde, x, 0.5, z, { collide: false }); };
  const banco = (x, z, ry = 0) => { const m = clinicalProp('upa_longarina', x, z, ry) || addBox(2.2, 0.5, 0.55, MAT.cadeira, x, 0, z, { ry }); cover('banco', x, z, m); };
  // fileira de cadeiras de espera: o col() da faixa é o bloqueador; os assentos são só visual
  const cadeiras = (x, z, n, ry = 0) => { if (clinicalProp('upa_longarina', x, z, ry)) return; for (let i = 0; i < n; i++) { const dx = ry ? 0 : (i - (n - 1) / 2) * 0.7, dz = ry ? (i - (n - 1) / 2) * 0.7 : 0; addBox(0.55, 0.45, 0.55, MAT.cadeira, x + dx, 0.15, z + dz, { collide: false }); addBox(0.55, 0.6, 0.08, MAT.cadeira, x + dx, 0.65, z + dz - (ry ? 0 : 0.24), { collide: false, ry }); } col(x, z, ry ? 0.4 : n * 0.35, ry ? n * 0.35 : 0.4, 0.6); };

  const cyl = (r, h, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, o.seg || 16), mat); m.position.set(x, y + h / 2, z); if (o.rz) m.rotation.z = o.rz; if (o.rx) m.rotation.x = o.rx; m.castShadow = o.cast !== false; m.receiveShadow = true; root.add(m); occluders.push(m); return m; };
  const MTELA = lam({ color: 0x0d1722, roughness: 0.15 }), GLOW_G = new THREE.MeshBasicMaterial({ color: 0x35e07a }), GLOW_R = new THREE.MeshBasicMaterial({ color: 0xff5555 }), MRODA = lam({ color: 0x15181c });
  const caster = (x, z, ry, w, d) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(0.1, 0.14, 0.1, MRODA, x + sx * w, 0, z + sz * d, { collide: false, ry, cast: false }); };
  // monitor de sinais vitais num carrinho (tela escura + traço de ECG verde)
  const monitor = (x, z, ry = 0) => { const group = clinicalProp('upa_monitor', x, z, ry); if (group) return group; addBox(0.42, 0.9, 0.42, MAT.aco, x, 0.14, z, { ry, name: 'upa-monitor' }); caster(x, z, ry, 0.16, 0.16); addBox(0.5, 0.42, 0.12, MTELA, x, 1.06, z, { collide: false, ry }); addBox(0.4, 0.04, 0.13, GLOW_G, x, 1.09, z, { collide: false, ry }); col(x, z, 0.24, 0.24, 1.3); };
  const monitorAoLeito = (bed, x, z) => {
    if (!bed.userData.upaProp || !hasProp('upa_monitor')) return monitor(x, z);
    const template = placeProp('upa_monitor', { targetH: 1 }); template.scale.setScalar(1);
    const width = new THREE.Box3().setFromObject(template).getSize(new THREE.Vector3()).x;
    return monitor(new THREE.Box3().setFromObject(bed).min.x - width / 2 + .02, z);
  };
  // respirador/ventilador (gabinete alto + tela + traqueia)
  const respirador = (x, z, ry = 0) => { addBox(0.55, 1.2, 0.5, MAT.armario, x, 0.14, z, { ry }); caster(x, z, ry, 0.22, 0.18); addBox(0.46, 0.3, 0.1, MTELA, x, 1.42, z, { collide: false, ry }); addBox(0.36, 0.04, 0.11, GLOW_G, x, 1.45, z, { collide: false, ry }); cyl(0.04, 0.7, MRODA, x + 0.28, 0.9, z, { rz: 1.1, cast: false }); col(x, z, 0.3, 0.28, 1.6); };
  // carrinho de emergência vermelho (gavetas) com desfibrilador em cima
  const crashCart = (x, z, ry = 0) => { addBox(0.6, 0.95, 0.5, MAT.vermelho, x, 0.14, z, { ry }); caster(x, z, ry, 0.24, 0.18); for (let i = 0; i < 4; i++) addBox(0.62, 0.02, 0.52, MTELA, x, 0.32 + i * 0.18, z, { collide: false, ry }); addBox(0.42, 0.24, 0.34, MAT.aco, x, 1.11, z, { collide: false, ry }); addBox(0.3, 0.03, 0.1, GLOW_R, x, 1.24, z, { collide: false, ry }); col(x, z, 0.32, 0.28, 1.3); };
  // desfibrilador de bancada / DEA na parede
  const desfib = (x, y, z, ry = 0) => { addBox(0.4, 0.5, 0.16, lam({ color: 0xe0b81a }), x, y, z, { collide: false, ry }); addBox(0.3, 0.04, 0.17, GLOW_R, x, y + 0.42, z, { collide: false, ry }); };
  // cadeira de rodas (rodas grandes de verdade)
  const cadeiraRodas = (x, z, ry = 0) => { if (clinicalProp('upa_cadeira_rodas', x, z, ry)) return; addBox(0.5, 0.12, 0.5, MAT.aco, x, 0.42, z, { collide: false, ry }); addBox(0.5, 0.55, 0.06, MAT.aco, x, 0.5, z + Math.cos(ry) * -0.22 + Math.sin(ry) * 0, { collide: false, ry }); for (const s of [-1, 1]) cyl(0.28, 0.05, MRODA, x + Math.cos(ry) * s * 0.3, 0.28, z + Math.sin(ry) * s * 0.3, { rz: Math.PI / 2 + (ry ? ry : 0), seg: 18, cast: false }); col(x, z, 0.34, 0.34, 0.9); };
  // balança com coluna e display
  const balanca = (x, z) => { addBox(0.5, 0.12, 0.62, MAT.aco, x, 0, z); addBox(0.08, 1.05, 0.08, MAT.aco, x, 0.12, z - 0.26, { collide: false }); addBox(0.32, 0.2, 0.1, MTELA, x, 1.2, z - 0.26, { collide: false }); col(x, z, 0.28, 0.33, 0.9); };
  // cilindro de oxigênio verde no carrinho
  const cilindroO2 = (x, z) => { if (clinicalProp('upa_oxigenio', x, z)) return; addBox(0.42, 0.1, 0.42, MAT.aco, x, 0, z, { collide: false }); cyl(0.14, 0.95, MAT.verde, x, 0.1, z); addBox(0.12, 0.16, 0.12, MAT.aco, x, 1.05, z, { collide: false }); col(x, z, 0.2, 0.2, 1.1); };
  // negatoscópio (visor de raio-x aceso na parede)
  const negato = (x, y, z, ry = 0) => addBox(0.95, 0.72, 0.06, LUZ, x, y, z, { collide: false, ry });

  const balcao = (x, z, modules, w, h, d) => {
    if (!hasProp('upa_balcao')) return addBox(w, h, d, MAT.armario, x, 0, z);
    if (modules === 1) return clinicalProp('upa_balcao', x, z);
    const template = placeProp('upa_balcao', { targetH: 1 }); template.scale.setScalar(1);
    const width = new THREE.Box3().setFromObject(template).getSize(new THREE.Vector3()).x;
    const group = new THREE.Group(); group.position.set(x, 0, z); root.add(group);
    group.userData.upaModules = [];
    for (let i = 0; i < modules; i++) group.userData.upaModules.push(clinicalProp('upa_balcao', (i - (modules - 1) / 2) * width, 0, 0, group).name);
    return group;
  };
  const balcaoRecepcao = balcao(-18, -17, 2, 6, 1.1, 1); if (!hasProp('upa_balcao')) addBox(6.2, 0.1, 1.1, MAT.mesa, -18, 1.1, -17, { collide: false }); cover('balcao-recepcao', -18, -17, balcaoRecepcao);
  monitor(-15, -17);
  cadeiras(-24, -23, 4); cadeiras(-24, -20, 4);                                        // espera oeste (encostada na parede)
  banco(-9, -24); banco(-9, -21);                                                      // bancos perto da porta do corredor
  signMesh(2.2, 1.2, signTex('#111417', '#35e07a', 'CHAMADA', 'SENHA 999', 300, 260), -29.1, 2.2, -22, Math.PI / 2);
  signMesh(2.2, 1.2, signTex('#111417', '#ff4d4d', 'SENHA', '999', 300, 260), -6, 2.4, -16, Math.PI / 2);
  cadeiraRodas(-7, -27, 0); planta(-28, -33); planta(-6, -33);
  armario(-28, -29); armario(-28, -18); armario(-6, -32); cilindroO2(-18, -18); cadeiraRodas(-5, -29, 0);

  for (const cz of [-7, 7]) { maca(-25, cz, 0); soro(-23, cz + 1); mesa(-9, cz, Math.PI); armario(-27, cz + 5); biombo(-16, cz); monitor(-22.5, cz); negato(-29.3, 2.1, cz, Math.PI / 2); }
  balanca(-12, -11); cadeiraRodas(-12, 11, Math.PI); planta(-6, 0);

  for (const mx of [-26, -20, -14, -8]) soroAoLeito(maca(mx, 22, 0), mx + 1, 20.6, -1);
  for (const mx of [-26, -18, -10]) soroAoLeito(maca(mx, 30, Math.PI), mx + 1, 31.6, 1);
  monitor(-23, 22); monitor(-11, 22); cilindroO2(-28, 26); cilindroO2(-6, 20); negato(-29.3, 2.1, 26, Math.PI / 2);
  armario(-28, 33); biombo(hasProp('upa_biombo') ? -4.05 : -4.6, 26); planta(-28, 17);

  for (const gz of [-32, -28, -24, -20]) { armario(11, gz, Math.PI / 2); armario(22, gz, Math.PI / 2); }
  balcao(16, -16, 2, 5, 1.1, 1); signMesh(3.2, 0.7, signTex('#2f6fb0', '#fff', 'DISPENSA CLÍNICA', '', 640, 150), 16, 2.0, -15.4, 0);
  cilindroO2(28, -18); cilindroO2(6, -14); planta(6, -33); planta(28, -33);

  mesa(10, -9, Math.PI); armario(27, -11); biombo(6, -9);   // triagem
  balanca(20, -6); monitor(26, -7); cadeiraRodas(8, -12, 0);
  addBox(2.0, 2.4, 1.4, MAT.armario, 24, 0, 8); addBox(1.4, 2.0, 0.9, MAT.aco, 22.2, 0, 8, { collide: false }); maca(16, 8, Math.PI / 2);   // raio-x
  negato(29.3, 2.1, 8, -Math.PI / 2); respirador(8, 11); biombo(19, 10); label('RAIO-X', 12, 12, -Math.PI / 2, '#e0902a'); planta(6, 8);

  for (const mx of [8, 14, 20]) { const bed = maca(mx, 22, 0); soroAoLeito(bed, mx + 1, 20.6, -1); monitorAoLeito(bed, mx - .65, 22); }
  crashCart(24, 22); respirador(4.6, 20); desfib(29.2, 1.7, 22, -Math.PI / 2);
  const bancadaEmergencia = balcao(27, 18, 1, 4, 1, 1.5); cover('bancada-emergencia', 27, 18, bancadaEmergencia); biombo(7, 26); armario(26, 16);
  cadeiraRodas(8, 27, 0);
  planta(6, 33); planta(28, 33);

  // Duas ilhas baixas quebram a visada do hall sem bloquear o fluxo dos quatro spawns.
  const ilhaObservacao = balcao(-7, -19, 1, 1.8, 1.05, .8); cover('ilha-enfermagem', -7, -19, ilhaObservacao);
  const ilhaTriagem = balcao(7, -19, 1, 1.8, 1.05, .8); cover('ilha-enfermagem', 7, -19, ilhaTriagem);
  signMesh(3.4, 1.0, signTex('#c0392b', '#fff', 'CADÊ O MÉDICO?', '', 512, 200), 14, 2.6, wZ - 0.5, Math.PI);

  for (const cz of [-20, -8, 8, 20]) { maca(cz % 16 ? -2.6 : 2.6, cz, 0); banco(cz % 16 ? 2.6 : -2.6, cz + 3, Math.PI / 2); }
  for (const cz of [-28, -2, 14, 28]) planta(cz % 4 ? 2.7 : -2.7, cz);

  const avisos = [['TEMPO DE ESPERA', '8 HORAS'], ['AGUARDE', 'SUA VEZ'], ['SEM MÉDICO', 'DE PLANTÃO'], ['FALTA', 'REMÉDIO']];
  avisos.forEach(([t, s], i) => signMesh(2.6, 1.0, signTex('#e0b81a', '#1a1a1a', t, s, 512, 200), 0, 2.6, [-14, -4, 8, 18][i], (i % 2) ? 0 : Math.PI));

  const GM = { black: lam({ color: 0x1b1d21 }), steel: lam({ color: 0x9aa0a6, roughness: 0.38, metalness: 0.75 }), wood: lam({ color: 0x7a5326 }), tan: lam({ color: 0xb39a63 }), green: lam({ color: 0x16432a }) };
  const gbox = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
  const gcyl = (r, len, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return m; };
  function buildGun(kind, x, z, yaw) {
    const g = new THREE.Group(); const add = (...ms) => ms.forEach(m => g.add(m));
    switch (kind) {
      case 'awp': add(gbox(0.11, 0.1, 1.35, GM.green, 0, 0.09, 0.05), gbox(0.11, 0.16, 0.36, GM.green, 0, 0.1, 0.6), gcyl(0.05, 0.36, GM.black, 0, 0.19, 0.05)); break;
      case 'ak': add(gbox(0.1, 0.1, 1.05, GM.black, 0, 0.09, 0), gbox(0.11, 0.13, 0.34, GM.wood, 0, 0.1, 0.46), gbox(0.09, 0.24, 0.14, GM.black, 0, -0.02, -0.02)); break;
      case 'm4': add(gbox(0.09, 0.1, 1.0, GM.black, 0, 0.09, 0), gbox(0.1, 0.14, 0.32, GM.black, 0, 0.1, 0.45), gbox(0.08, 0.2, 0.13, GM.black, 0, 0, -0.05)); break;
      case 'mp5': add(gbox(0.09, 0.11, 0.62, GM.black, 0, 0.09, 0), gbox(0.09, 0.1, 0.22, GM.black, 0, 0.09, 0.36), gbox(0.07, 0.22, 0.1, GM.black, 0, 0, -0.02)); break;
      case 'shotgun': add(gbox(0.1, 0.11, 1.0, GM.black, 0, 0.11, 0), gbox(0.1, 0.09, 0.9, GM.wood, 0, 0.02, 0.02), gbox(0.11, 0.15, 0.34, GM.wood, 0, 0.1, 0.5)); break;
      case 'deagle': add(gbox(0.09, 0.13, 0.4, GM.steel, 0, 0.1, 0), gbox(0.09, 0.2, 0.11, GM.tan, 0, 0.02, 0.15)); break;
      default: add(gbox(0.08, 0.12, 0.3, GM.black, 0, 0.09, 0), gbox(0.08, 0.16, 0.1, GM.black, 0, 0.03, 0.11));
    }
    g.position.set(x, 0.02, z); g.rotation.y = yaw; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); root.add(g); return g;
  }
  const place = (kind, x, z, yaw = 0) => { const mesh = buildGun(kind, x, z, yaw); pickups.push({ x, z, kind, weapon: kind, readyAt: 0, mesh }); };
  const ARSENAL = ['awp', 'ak', 'm4', 'shotgun', 'mp5', 'deagle', 'pistol'];
  ARSENAL.forEach((k, i) => place(k, -25 + i * 3, -34, 0));    // recepção (Time E), faixa junto à parede sul
  ARSENAL.forEach((k, i) => place(k, 25 - i * 3, 34, Math.PI)); // emergência (Time B), faixa junto à parede norte
  place('ak', -1.6, 3, 0); place('m4', 1.6, -3, 0);            // disputadas no cruzamento central

  const hemi = new THREE.HemisphereLight(0xf1f8f4, 0xd9d5c8, 0.7); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 0.4);
  // Ambiente integralmente coberto: iluminação setorial dá volume sem redesenhar o mapa
  // inteiro num shadow pass a cada quadro (diferença relevante no 8×8 WebGL).
  sun.position.set(6, 30, -8); sun.castShadow = false; scene.add(sun);

  const groundHeightAt = () => 0;
  const slowAt = () => false;

  const nodes = [], adj = [];
  const STEP = 2.8;
  const blocked = (x, z, inflate) => { for (const c of colliders) if (x > c.minX - inflate && x < c.maxX + inflate && z > c.minZ - inflate && z < c.maxZ + inflate && c.minY < 1.6 && c.maxY > 0.15) return true; return false; };
  // Margens maiores impedem bots de tangenciar macas e biombos nas quinas.
  // Nós e arestas respeitam o raio de colisão inteiro do bot.
  for (let gx = -HALF_X + 2; gx <= HALF_X - 2; gx += STEP) for (let gz = -HALF_Z + 2; gz <= HALF_Z - 2; gz += STEP) if (!blocked(gx, gz, 0.65)) nodes.push({ x: gx, z: gz });
  const segClear = (a, b) => { for (let i = 1; i < 6; i++) { const t = i / 6, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (blocked(x, z, 0.45)) return false; } return true; };
  for (let i = 0; i < nodes.length; i++) { adj.push([]); for (let j = 0; j < nodes.length; j++) { if (i === j) continue; const dx = nodes[i].x - nodes[j].x, dz = nodes[i].z - nodes[j].z, d2 = dx * dx + dz * dz; if (d2 < STEP * STEP * 2.4 && segClear(nodes[i], nodes[j])) adj[i].push(j); } }
  function nearestWaypoint(x, z) { let best = 0, bd = 1e9; for (let i = 0; i < nodes.length; i++) { const dx = nodes[i].x - x, dz = nodes[i].z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } } return best; }
  function findPath(fromIdx, toIdx) {
    if (fromIdx === toIdx) return [toIdx];
    const prev = new Int16Array(nodes.length).fill(-1); const q = [fromIdx]; prev[fromIdx] = fromIdx;
    while (q.length) { const n = q.shift(); for (const m of adj[n]) if (prev[m] === -1) { prev[m] = n; if (m === toIdx) { const path = [m]; let c = n; while (c !== fromIdx) { path.unshift(c); c = prev[c]; } path.unshift(fromIdx); return path; } q.push(m); } }
    return [fromIdx];
  }

  const D_TAG = decalIds(T, ['tag-fina.png', 'tag-flop.png', 'tag-selvagem.png', 'or-graf-treta.png', 'or-graf-coro.png']);
  grafitar({
    id: 'upa_24h', root, T, waypoints: nodes, seed: 7373, passo: 2.2, alcance: 6, cobre: 0.04, minLarg: 0.35,
    bandas: [
      { y0: 0.6, y1: 2.6, larg: 2.2, alturas: [1.4, 1.0, 0.7], chance: 38, pool: D_TAG },
      { y0: 0.9, y1: 2.4, larg: 1.6, alturas: [1.2, 0.9], chance: 16, fonte: 'poster', pool: (T.posterFiles || []).map((_, i) => i) },
    ],
  });

  // Faixas de setor e sombra de contato numa camada só, esticada no piso inteiro por cima do granilite.
  function pisoCamada() {
    const W = 1024, H = 1229, [c, x] = mkCanvas(W, H);
    const px = (wx) => (wx + HALF_X) / (HALF_X * 2) * W, py = (wz) => (wz + HALF_Z) / (HALF_Z * 2) * H;
    for (const [cor, x0, z0, x1, z1] of [['#c9a86a', -HALF_X, -HALF_Z, -3.5, -14], ['#8fa3ad', -HALF_X, 14, -3.5, HALF_Z], ['#8fa3ad', 3.5, 14, HALF_X, HALF_Z], ['#b9ad84', 3.5, -HALF_Z, HALF_X, -14]]) {
      x.globalAlpha = .16; x.fillStyle = cor; x.fillRect(px(x0), py(z0), px(x1) - px(x0), py(z1) - py(z0));
    }
    x.globalAlpha = 1; x.fillStyle = '#000';
    // O retângulo é desenhado fora da tela: só a sombra borrada cai no canvas.
    const LONGE = 4 * W; x.shadowOffsetX = LONGE;
    for (const col of colliders) {
      if (col.minY > .45) continue;
      const parede = col.maxY - col.minY > 3;
      x.shadowColor = parede ? 'rgba(14,16,14,.5)' : 'rgba(14,16,14,.42)'; x.shadowBlur = parede ? 10 : 6;
      const m = parede ? .3 : .1;
      x.fillRect(px(col.minX - m) - LONGE, py(col.minZ - m), px(col.maxX + m) - px(col.minX - m), py(col.maxZ + m) - py(col.minZ - m));
    }
    x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetX = 0;
    // CADA cor é o CAMINHO até um setor: desce o corredor na sua faixa e VIRA pra dentro da porta
    // (portas do corredor em x=∓3,5, z ∈ {-25, 0, 25}). Fina e sem cruzar parede.
    const linha = (cor, pts) => { x.strokeStyle = cor; x.lineWidth = 3; x.lineJoin = 'round'; x.lineCap = 'round'; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(px(a), py(b)) : x.moveTo(px(a), py(b))); x.stroke(); };
    linha('#2f9e5e', [[-2.6, -33], [-2.6, -25], [-7, -25]]);
    linha('#2f6fb0', [[-1.7, -33], [-1.7, 0], [-7, 0]]);
    linha('#8e44ad', [[-0.8, -33], [-0.8, 25], [-7, 25]]);
    linha('#e0a92a', [[2.6, -33], [2.6, -25], [7, -25]]);
    linha('#e07b2a', [[1.7, -33], [1.7, 0], [7, 0]]);
    linha('#c0392b', [[0.8, -33], [0.8, 25], [7, 25]]);
    // Sem espaço de cor: o sampler entrega o RGB premultiplicado ainda em sRGB e o shader desfaz nessa ordem.
    const t = withSurfaceAllocation(() => tex(c), true); t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.anisotropy = 4; return t;
  }
  // O slot de emissão carrega a camada com a UV crua do piso; o shader a compõe sobre o albedo.
  MAT.piso.emissiveMap = pisoCamada();
  MAT.piso.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      `vec4 upaCamada = texture2D( emissiveMap, vEmissiveMapUv );
	vec3 upaCor = upaCamada.rgb / max( upaCamada.a, 0.004 );
	upaCor = mix( pow( ( upaCor + 0.055 ) / 1.055, vec3( 2.4 ) ), upaCor / 12.92, vec3( lessThanEqual( upaCor, vec3( 0.04045 ) ) ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, upaCor, upaCamada.a );`);
  };
  MAT.piso.customProgramCacheKey = () => 'upa-piso-camada';

  const spawns = {
    E: [-25, -20, -15, -10].map(x => ({ x, z: -31, yaw: 0 })),
    B: [10, 15, 20, 25].map(x => ({ x, z: 31, yaw: Math.PI })),
  };

  /* BUG-57: UPA é interna — rato de corredor, sem pombo (não há céu). */
  const ambience = createFavelaAmbience(root, {
    map: 'upa_24h',
    rats: [
      { pos: [-20, 0, -28], to: [-17.5, 0, -25.5], phase: .3 },
      { pos: [20, 0, 28], to: [17.5, 0, 25.5], phase: 1.4 },
      { pos: [-3, 0, 2], to: [-.5, 0, 4.5], phase: 2.3 },
    ],
    pigeons: [],
  });
  const upaAccesses = [
    { id: 'oeste-sul-externo', x: -22, z: -14 }, { id: 'oeste-sul-interno', x: -8.5, z: -14 },
    { id: 'oeste-sul-meio', x: -15.5, z: -14 }, { id: 'oeste-norte-externo', x: -22, z: 14 },
    { id: 'oeste-norte-meio', x: -15.5, z: 14 }, { id: 'oeste-norte-interno', x: -8.5, z: 14 },
    { id: 'leste-sul-interno', x: 8.5, z: -14 }, { id: 'leste-sul-meio', x: 15.5, z: -14 },
    { id: 'leste-sul-externo', x: 22, z: -14 }, { id: 'leste-norte-interno', x: 8.5, z: 14 },
    { id: 'leste-norte-meio', x: 15.5, z: 14 }, { id: 'leste-norte-externo', x: 22, z: 14 },
  ];

  return {
    ambience,sound:{loops:[{src:AMB_LOOPS.hum,pos:[0,3,0],radius:45,vol:.22}],bioma:'indoor'},
    root, colliders, occluders, decalSolids: [root], groundHeightAt, slowAt, spawns, sun, hemi, pickups,
    // MID fora da diagonal E–B (senão o triângulo é colinear e a régua reprova): puxado pro sul do corredor.
    ctfPoints: [
      { id: 'E', label: 'RECEPÇÃO', x: -18, z: -28 },
      { id: 'MID', label: 'CORREDOR', x: 0, z: -8 },
      { id: 'B', label: 'EMERGÊNCIA', x: 18, z: 28 },
    ],
    waypoints: { nodes, adj }, nearestWaypoint, findPath, upaClinicalSectors, upaClinicalCover, upaAccesses,
    bounds: { minX: -HALF_X + 1, maxX: HALF_X - 1, minZ: -HALF_Z + 1, maxZ: HALF_Z - 1 },
  };
}
