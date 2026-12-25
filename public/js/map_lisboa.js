/* Lisboa: Rossio. Baseado em Lisboa, de ricardosilva1998 (Apache-2.0); créditos em public/models/lisboa/FONTE.md e NOTICE-lisboa-walk.txt. */
import * as THREE from 'three';
import { AMB_LOOPS } from './soundscape.js';
import { aplicaSombraSol } from './mapquality.js';
import { applyLook } from './map_sky.js';
import { campoDePiso, colisor, navegacao } from './map_navegacao.js';
import { LIMITES, PREDIOS, PISOS, ESCADAS, PECAS, POSTES, ARVORES, FONTES, NASCIMENTOS, BANDEIRAS, ROTAS, ARMAS, CANDEEIROS, ANUNCIOS, ARRANJOS, EM_LOTE, corposSolidos, desmonta } from './map_lisboa_lugares.js';
import { ergueCasario, pincel } from './map_lisboa_fachadas.js';
import { trocaPorDistancia } from './map_lisboa_perto.js';
import { armaBancas } from './map_lisboa_flores.js';
import { ergueTeatro, ergueArco, ergueColuna, ergueFontes, PE_DO_REI } from './map_lisboa_obras.js';
import { calcaChao, assentaEscadas, pendura, montaTapumes, ergueColina } from './map_lisboa_rua.js';
import { acervoPronto, baixaDensas, kitDeMateriais, montaPeca, preloadLisboa } from './map_lisboa_pecas.js';

export { preloadLisboa };
export const LISBOA_PROPS = [];

const ENFEITE = new Set(['grade', 'lona', 'agua', 'aco', 'ouro', 'sulco', 'luz', 'longe', 'ferro']);
const SEM_SOMBRA = new Set(['mural', 'vaos', 'grade', 'agua', 'aco', 'ouro', 'forro', 'sulco', 'luz', 'longe', 'ferro', 'calcada', 'paralelo', 'salao', 'frontao']);
const COM_RELEVO_PROPRIO = new Set(['pedestal', 'rei', 'fonte', 'eletrico', 'quiosque', 'flores', 'galo', 'tuktuk', 'esplanada', 'barris', 'poste', 'arvore', 'vasos', 'castanhas', 'morris']);

export function buildLisboa(scene, T) {
  const root = new THREE.Group(), occluders = [], recursos = [];
  root.name = 'lisboa_rossio'; scene.add(root);
  const groundHeightAt = campoDePiso([...PISOS, ...ESCADAS]), corpos = corposSolidos(groundHeightAt), colliders = corpos.map(colisor);

  const { hemi, sun } = applyLook(scene, T, 'lisboa_rossio');
  Object.assign(sun.shadow.camera, { left: -92, right: 92, top: 78, bottom: -78, near: 1, far: 330 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  aplicaSombraSol(sun);
  const ceu = scene.background?.isTexture ? scene.background : null, kit = kitDeMateriais(ceu), pronto = !!acervoPronto();
  const adota = (m, segura) => { if (!segura) m.userData.nonSolidSurface = true; root.add(m); if (segura) occluders.push(m); };

  const t = pincel();
  ergueCasario(t, PREDIOS); ergueTeatro(t); ergueArco(t); ergueColuna(t); ergueFontes(t);
  calcaChao(t); assentaEscadas(t); pendura(t); armaBancas(t, groundHeightAt); montaTapumes(t, groundHeightAt); ergueColina(t);
  t.malhas(kit.material, (m) => { const { mat } = m.userData; m.castShadow = !SEM_SOMBRA.has(mat); m.receiveShadow = mat !== 'longe' && mat !== 'luz'; recursos.push(m.geometry); adota(m, !ENFEITE.has(mat)); });

  const y = (x, z) => groundHeightAt(x, z), postos = (id) => PECAS.filter((p) => p.id === id).map((p) => ({ x: p.x, y: y(p.x, p.z), z: p.z, ang: p.ang }));
  const troca = trocaPorDistancia(), espera = []; let vivo = true;
  const ergue = (id, lista, segura, extra = {}) => { const malhas = pronto && montaPeca(id, lista, { ceu, ...extra }); for (const m of malhas || []) { if (m.isInstancedMesh) recursos.push(m); adota(m, segura); } if (malhas) espera.push([id, lista, malhas, extra.materialDe]); return !!malhas; };
  const faltou = new Set();
  for (const id of new Set(PECAS.filter((p) => !ARRANJOS[p.id]).map((p) => p.id))) if (!ergue(id, postos(id), !EM_LOTE.has(id), { junto: EM_LOTE.has(id) })) faltou.add(id);
  const soltas = desmonta(groundHeightAt);
  for (const id of new Set(soltas.map((p) => p.id))) {
    const lista = soltas.filter((p) => p.id === id);
    if (!ergue(id, lista, false, { junto: true })) { for (const dono in ARRANJOS) if (ARRANJOS[dono].some(([peca]) => peca === id)) faltou.add(dono); continue; }
    for (const m of montaPeca(id, lista, { ceu })) { m.name = 'lisboa-alvo'; m.visible = m.castShadow = false; adota(m, true); }
  }
  if (!ergue('morris', ANUNCIOS.map(([x, z], k) => ({ x, y: y(x, z), z, ang: k * 1.3 })), true)) faltou.add('morris');
  if (!ergue('poste', POSTES.map(([x, z, g]) => ({ x, y: y(x, z), z, ang: g * Math.PI / 180 })), false, { junto: true })) faltou.add('poste');
  ergue('candeeiro', CANDEEIROS.map(([x, z, alto, g]) => ({ x, y: alto, z, ang: g * Math.PI / 180 })), false, { junto: true });
  ergue('rei', [{ x: 0, y: PE_DO_REI, z: 0 }], true); ergue('fonte', FONTES.map((f) => ({ x: f.x, y: f.agua + 0.3, z: f.z })), true); ergue('elevador', [{ x: -84, y: 0, z: 30, ang: Math.PI / 2 }], false);
  const folha = { junto: true, materialDe: (n) => kit.material(n) }, mudas = (resto) => ARVORES.filter((_, k) => k % 2 === resto).map(([x, z, g]) => ({ x, y: y(x, z), z, ang: g, e: 1.05 + (g % 0.3) }));
  if (!ergue('arvore', mudas(0), false, folha) || !ergue('arvore-b', mudas(1), false, folha)) faltou.add('arvore');

  if (pronto) baixaDensas().then((cenas) => {
    if (!vivo || !cenas) return;
    for (const [id, lista, leves, materialDe] of espera) { const densas = cenas.has(id) && montaPeca(id, lista, { ceu, junto: true, materialDe, cena: cenas.get(id) }); if (!densas) continue; for (const m of densas) { m.count = 0; recursos.push(m); adota(m, false); } troca.acrescenta(id, lista, leves, densas); }
  });
  /* O detalhe segue a câmera que desenha, seja a do jogador, a do espectador ou a de foto. */
  const piso = root.children.find((m) => m.userData.mat === 'calcada'); if (piso) { piso.frustumCulled = false; piso.onBeforeRender = (_, __, camera) => { if (camera.isPerspectiveCamera) troca.reparte(camera.position); }; }

  /* Peça que não baixou vira a caixa do próprio corpo: cobertura nunca é invisível. */
  for (const c of corpos) if (faltou.has(c.dono) && COM_RELEVO_PROPRIO.has(c.dono)) {
    const g = new THREE.BoxGeometry(c.x1 - c.x0, c.y1 - c.y0, c.z1 - c.z0), m = new THREE.Mesh(g, kit.material('ferro'));
    const cor = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const dono = c.giro || { cx: 0, cz: 0, ang: 0 }, dx = (c.x0 + c.x1) / 2 - dono.cx, dz = (c.z0 + c.z1) / 2 - dono.cz, cs = Math.cos(dono.ang), sn = Math.sin(dono.ang);
    m.position.set(dono.cx + dx * cs + dz * sn, (c.y0 + c.y1) / 2, dono.cz - dx * sn + dz * cs); m.rotation.y = dono.ang; m.castShadow = m.receiveShadow = true; recursos.push(g); adota(m, true);
  }

  const marcador = new THREE.BoxGeometry(0.14, 0.12, 1), marcadorMat = new THREE.MeshStandardMaterial({ color: 0xc9a227 });
  recursos.push(marcador, marcadorMat);
  const pickups = ARMAS.map(({ rota, arma, x, z }, k) => {
    const mesh = new THREE.Mesh(marcador, marcadorMat);
    mesh.position.set(x, y(x, z) + 0.07, z); mesh.rotation.y = k * 0.7; mesh.userData.nonSolidSurface = true; root.add(mesh);
    return { x, z, kind: arma, weapon: arma, rota, readyAt: 0, mesh };
  });

  const onda = kit.tex('agua.normal');
  return {
    root, colliders, occluders, decalSolids: [root], groundHeightAt, slowAt: () => false, sun, hemi, pickups,
    spawns: { E: NASCIMENTOS.E.map((s) => ({ ...s })), B: NASCIMENTOS.B.map((s) => ({ ...s })) },
    sound: { loops: [{ src: AMB_LOOPS.cidade, global: true, pos: [0, 3, 0], radius: 240, vol: 0.1 }, ...FONTES.map((f) => ({ src: AMB_LOOPS.corrego, pos: [f.x, 1, f.z], radius: 26, vol: 0.32 })), { src: AMB_LOOPS.passaros, pos: [0, 9, 0], radius: 70, vol: 0.16 }], bioma: 'urbano' },
    ctfPoints: BANDEIRAS.map((b) => ({ ...b })), rotas: ROTAS, bounds: { ...LIMITES }, waterSurfaceAt: () => null,
    authoredSpawnYaw: true, snapDownSteps: true, layeredNavigation: true, botLayeredNavigation: true,
    ...navegacao({ colliders, groundHeightAt, limites: LIMITES, pontos: [...NASCIMENTOS.E, ...NASCIMENTOS.B, ...BANDEIRAS], rotas: Object.values(ROTAS) }),
    update(dt) { if (onda) { onda.offset.x = (onda.offset.x + dt * 0.02) % 1; onda.offset.y = (onda.offset.y + dt * 0.013) % 1; } },
    dispose() { vivo = false; scene.remove(root, hemi, sun, sun.target); sun.shadow.dispose(); for (const r of recursos.splice(0)) r.dispose(); kit.desfaz(); },
  };
}
